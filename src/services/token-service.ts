import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';
import type { Enums } from '@/types/database';

// A community member's tokens (admin and volunteering plan entry 6.1; api.md
// §6.6), and redeeming them for a farm's products, at once (decided
// 2026-12-08; api.md §6.8, §6.23, §6.24). Tokens are per farm: each farm
// issues its own, spendable only on its products. The ledger is append-only
// and written only by the database; the member reads their own, and a farm
// reads only its redemptions, never a balance.

export type TokenTransactionKind = Enums<'token_transaction_kind'>;
export type ProductCategory = Enums<'product_category'>;

/** One card of the Wallet: the member's balance at one farm. */
export interface FarmTokenBalance {
  /** The farm's public details; its public ID opens the farm's page. */
  farm: { publicId: string; name: string; city: string | null; state: string | null };
  balance: number;
}

/** One row of the member's token history. */
export interface TokenHistoryEntry {
  id: string;
  kind: TokenTransactionKind;
  /** Positive for a credit, negative for an exchange; either for a correction. */
  amount: number;
  createdAt: string;
  farm: { publicId: string; name: string };
  /** A credit's opportunity. */
  opportunityTitle: string | null;
  /** An exchange's product and quantity. */
  productName: string | null;
  quantity: number | null;
  /** When the farm handed an exchange's product over; null while it waits. */
  handedOverAt: string | null;
}

export interface TokenHistoryPage {
  entries: TokenHistoryEntry[];
  /** Pass as `before` for the next page; null when there are no more. */
  nextBefore: string | null;
}

/** History rows per page. */
export const TOKEN_HISTORY_PAGE_SIZE = 50;

/** One of a farm's products, as the member's wallet there shows it. */
export interface WalletProduct {
  publicId: string;
  name: string;
  description: string | null;
  category: ProductCategory;
  tokenValue: number;
  /** Marked sold out by the farm, or none left. How many are left is private. */
  soldOut: boolean;
}

/** A finished redemption. */
export interface Redemption {
  exchangeId: string;
  /** Negative: the tokens spent. */
  amount: number;
  /** The member's balance at the farm afterwards. */
  balance: number;
  createdAt: string;
}

/** One redemption of the signed-in farm's products, for handing it over. */
export interface FarmRedemption {
  exchangeId: string;
  memberName: string;
  productName: string;
  quantity: number;
  createdAt: string;
  /** Null while it waits for pickup. */
  handedOverAt: string | null;
}

export interface FarmRedemptionPage {
  redemptions: FarmRedemption[];
  /** Pass as `before` for the next page; null when there are no more. */
  nextBefore: string | null;
}

/** Redemptions per page of the farm's list. */
export const FARM_REDEMPTIONS_PAGE_SIZE = 50;

type TokenServiceClient = Pick<typeof supabase, 'rpc'>;

type BalanceRow = {
  farm_public_id: string;
  farm_name: string;
  farm_city: string | null;
  farm_state: string | null;
  token_balance: number;
};

type HistoryRow = {
  id: string;
  kind: TokenTransactionKind;
  amount: number;
  created_at: string;
  farm_public_id: string;
  farm_name: string;
  opportunity_title: string | null;
  product_name: string | null;
  quantity: number | null;
  handed_over_at: string | null;
};

type WalletProductRow = {
  public_id: string;
  name: string;
  description: string | null;
  category: ProductCategory;
  token_value: number;
  sold_out: boolean;
};

type RedemptionRow = { exchange_id: string; amount: number; token_balance: number; created_at: string };

type FarmRedemptionRow = {
  exchange_id: string;
  member_name: string;
  product_name: string;
  quantity: number;
  created_at: string;
  handed_over_at: string | null;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// `created_at` stays the database's own text in the cursor, so its
// microseconds survive and the next page starts exactly after the last row.
type HistoryCursor = { created_at: string; id: string };

function encodeCursor(createdAt: string, id: string): string {
  const cursor: HistoryCursor = { created_at: createdAt, id };
  return encodeURIComponent(JSON.stringify(cursor));
}

function decodeCursor(value: string, message: string): HistoryCursor {
  try {
    const cursor = JSON.parse(decodeURIComponent(value)) as Partial<HistoryCursor>;
    if (typeof cursor.created_at !== 'string' || Number.isNaN(Date.parse(cursor.created_at))
      || typeof cursor.id !== 'string' || !UUID_PATTERN.test(cursor.id)) {
      throw new Error('Invalid cursor');
    }
    return { created_at: cursor.created_at, id: cursor.id.toLowerCase() };
  } catch {
    throw { code: 'VALIDATION_FAILED', message, fieldErrors: { before: message }, retryable: false } satisfies AppError;
  }
}

/** Runs one database call, turning any failure into an application error. */
async function call<T>(run: () => PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  let result;
  try {
    result = await run();
  } catch (error) {
    throw mapError(error);
  }
  if (result.error) throw mapError(result.error);
  return result.data as T;
}

export function createTokenService(client: TokenServiceClient) {
  /** The member's balance at each farm they have tokens or history with, by farm name. */
  async function listMyBalances(): Promise<FarmTokenBalance[]> {
    let result;
    try {
      result = await client.rpc('my_token_balances');
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    return ((result.data ?? []) as unknown as BalanceRow[]).map((row) => ({
      farm: { publicId: row.farm_public_id, name: row.farm_name, city: row.farm_city, state: row.farm_state },
      balance: row.token_balance,
    }));
  }

  /** The member's token history, newest first, a page at a time. */
  async function listMyHistory(options: { before?: string } = {}): Promise<TokenHistoryPage> {
    const cursor = options.before
      ? decodeCursor(options.before, 'That page of your token history is no longer valid. Start again.')
      : undefined;

    let result;
    try {
      result = await client.rpc('my_token_history', {
        p_limit: TOKEN_HISTORY_PAGE_SIZE + 1,
        p_before_created_at: cursor?.created_at,
        p_before_id: cursor?.id,
      });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    const rows = (result.data ?? []) as unknown as HistoryRow[];
    const shown = rows.slice(0, TOKEN_HISTORY_PAGE_SIZE);
    return {
      entries: shown.map((row) => ({
        id: row.id,
        kind: row.kind,
        amount: row.amount,
        createdAt: row.created_at,
        farm: { publicId: row.farm_public_id, name: row.farm_name },
        opportunityTitle: row.opportunity_title,
        productName: row.product_name,
        quantity: row.quantity,
        handedOverAt: row.handed_over_at ?? null,
      })),
      nextBefore: rows.length > TOKEN_HISTORY_PAGE_SIZE
        ? encodeCursor(shown[shown.length - 1].created_at, shown[shown.length - 1].id)
        : null,
    };
  }

  /**
   * A farm's products, for the member's wallet there: only for a member with
   * tokens or history at the farm, while it's approved, even once it has
   * unlisted. By name; empty for anyone else.
   */
  async function listWalletProducts(farmPublicId: string): Promise<WalletProduct[]> {
    const rows = await call<WalletProductRow[] | null>(() =>
      client.rpc('farm_wallet_products', { p_farm_public_id: farmPublicId }));
    return (rows ?? []).map((row) => ({
      publicId: row.public_id,
      name: row.name,
      description: row.description,
      category: row.category,
      tokenValue: row.token_value,
      soldOut: row.sold_out,
    }));
  }

  /**
   * Redeems a product at once (api.md §6.8). `tokenValue` is the price the
   * member was shown, so a price the farm has changed since spends nothing;
   * `requestId` is one per attempt, so a retry spends only once.
   */
  async function redeemProduct(input: {
    productPublicId: string;
    tokenValue: number;
    requestId: string;
    quantity?: number;
  }): Promise<Redemption> {
    let result;
    try {
      result = await client.rpc('exchange_tokens_for_product', {
        p_product_public_id: input.productPublicId,
        p_quantity: input.quantity ?? 1,
        p_token_value: input.tokenValue,
        p_request_id: input.requestId,
      });
    } catch (error) {
      throw mapError(error);
    }
    // P0002: the product was removed, or its farm isn't approved.
    if (result.error?.code === 'P0002') {
      throw { code: 'NOT_FOUND', message: 'This product isn’t available any more.', retryable: false } satisfies AppError;
    }
    if (result.error) throw mapError(result.error);
    const row = (result.data as unknown as RedemptionRow[] | null)?.[0];
    if (!row) {
      throw { code: 'UNKNOWN', message: 'Something went wrong. Please try again.', retryable: true } satisfies AppError;
    }
    return { exchangeId: row.exchange_id, amount: row.amount, balance: row.token_balance, createdAt: row.created_at };
  }

  /**
   * The signed-in farm's redemptions (api.md §6.23): those waiting for pickup,
   * or those handed over, newest first, a page at a time.
   */
  async function listFarmRedemptions(options: { waiting: boolean; before?: string }): Promise<FarmRedemptionPage> {
    const cursor = options.before
      ? decodeCursor(options.before, 'That page of redemptions is no longer valid. Start again.')
      : undefined;
    const rows = (await call<FarmRedemptionRow[] | null>(() => client.rpc('farm_redemptions', {
      p_waiting: options.waiting,
      p_limit: FARM_REDEMPTIONS_PAGE_SIZE + 1,
      p_before_created_at: cursor?.created_at,
      p_before_id: cursor?.id,
    }))) ?? [];
    const shown = rows.slice(0, FARM_REDEMPTIONS_PAGE_SIZE);
    const last = shown[shown.length - 1];
    return {
      redemptions: shown.map((row) => ({
        exchangeId: row.exchange_id,
        memberName: row.member_name,
        productName: row.product_name,
        quantity: row.quantity,
        createdAt: row.created_at,
        handedOverAt: row.handed_over_at ?? null,
      })),
      nextBefore: rows.length > FARM_REDEMPTIONS_PAGE_SIZE ? encodeCursor(last.created_at, last.exchange_id) : null,
    };
  }

  /** The farm marks a redemption handed over; returns when. Repeating it returns the first time. */
  async function markRedemptionHandedOver(exchangeId: string): Promise<string> {
    return call<string>(() => client.rpc('mark_redemption_handed_over', { p_exchange_id: exchangeId }));
  }

  return { listMyBalances, listMyHistory, listWalletProducts, redeemProduct, listFarmRedemptions, markRedemptionHandedOver };
}

const defaultTokenService = createTokenService(supabase);

export const {
  listMyBalances,
  listMyHistory,
  listWalletProducts,
  redeemProduct,
  listFarmRedemptions,
  markRedemptionHandedOver,
} = defaultTokenService;
