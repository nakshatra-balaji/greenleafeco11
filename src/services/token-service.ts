import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';
import type { Enums } from '@/types/database';

// A community member's tokens (admin and volunteering plan entry 6.1; api.md
// §6.6). Tokens are per farm: each farm issues its own, spendable only on its
// products. The ledger is append-only and written only by the database; the
// member reads their own, and farms read none.

export type TokenTransactionKind = Enums<'token_transaction_kind'>;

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
}

export interface TokenHistoryPage {
  entries: TokenHistoryEntry[];
  /** Pass as `before` for the next page; null when there are no more. */
  nextBefore: string | null;
}

/** History rows per page. */
export const TOKEN_HISTORY_PAGE_SIZE = 50;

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
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// `created_at` stays the database's own text in the cursor, so its
// microseconds survive and the next page starts exactly after the last row.
type HistoryCursor = { created_at: string; id: string };

function encodeCursor(row: HistoryRow): string {
  const cursor: HistoryCursor = { created_at: row.created_at, id: row.id };
  return encodeURIComponent(JSON.stringify(cursor));
}

function decodeCursor(value: string): HistoryCursor {
  try {
    const cursor = JSON.parse(decodeURIComponent(value)) as Partial<HistoryCursor>;
    if (typeof cursor.created_at !== 'string' || Number.isNaN(Date.parse(cursor.created_at))
      || typeof cursor.id !== 'string' || !UUID_PATTERN.test(cursor.id)) {
      throw new Error('Invalid cursor');
    }
    return { created_at: cursor.created_at, id: cursor.id.toLowerCase() };
  } catch {
    const message = 'That page of your token history is no longer valid. Start again.';
    throw { code: 'VALIDATION_FAILED', message, fieldErrors: { before: message }, retryable: false } satisfies AppError;
  }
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
    const cursor = options.before ? decodeCursor(options.before) : undefined;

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
      })),
      nextBefore: rows.length > TOKEN_HISTORY_PAGE_SIZE ? encodeCursor(shown[shown.length - 1]) : null,
    };
  }

  return { listMyBalances, listMyHistory };
}

const defaultTokenService = createTokenService(supabase);

export const { listMyBalances, listMyHistory } = defaultTokenService;
