import { useCallback, useSyncExternalStore } from 'react';

import { SHOW_SAMPLE_HOME_DATA } from '@/constants/role-home';
import { isSampleId } from '@/constants/volunteer-samples';
import { getSampleWallet, redeemSample, type SampleFarmWallet, subscribeSampleWallet } from '@/constants/wallet-samples';
import { messageOf, useFocusedLoad } from '@/hooks/use-focused-load';
import type { HomeData } from '@/hooks/use-role-home-data';
import { type FarmVisitDetails, getFarmVisitDetails } from '@/services/farm-discovery-service';
import {
  type FarmTokenBalance,
  listMyBalances,
  listMyHistory,
  listWalletProducts,
  redeemProduct,
  type TokenHistoryEntry,
  type WalletProduct,
} from '@/services/token-service';
import { localToday } from '@/utils/volunteer';

/**
 * The community Wallet screens (Figma community-wallet*), connected to the
 * token service (admin and volunteering plan entry 6.3). Tokens are per farm.
 * A farm's wallet lists its products, and redeeming one spends the tokens at
 * once (decided 2026-12-08; api.md §6.8); it then waits for pickup until the
 * farm hands it over. The labeled samples stay as previews in development
 * builds (the Wallet tab's `?preview=sample`, and any `sample-` farm ID), and
 * redeeming there changes only that sample state in memory.
 */

/** The member's balance at one farm, with the farm's public details only: no contact details and no street address. */
export interface FarmWallet {
  /** The farm's public ID; a sample's is its own. */
  farmId: string;
  name: string;
  /** Empty when the farm hasn't given one. */
  city: string;
  /** Two-letter code, such as NC; empty when the farm hasn't given one. */
  state: string;
  balance: number;
  /** YYYY-MM-DD, or null before anything is earned there. */
  lastEarned: string | null;
}

/** One of a farm's items to redeem. */
export interface RewardItem {
  /** A real product's public ID; a sample's own ID. */
  id: string;
  name: string;
  /** Null when the farm hasn't written one. */
  description: string | null;
  /** In that farm's tokens. */
  cost: number;
  status: 'available' | 'sold_out';
}

/** One row of a farm's activity. `amount` is always positive; `type` gives the sign. */
export interface WalletActivity {
  id: string;
  type: 'earned' | 'redeemed';
  title: string;
  /** YYYY-MM-DD */
  date: string;
  amount: number;
  /** A redemption's pickup: waiting until the farm hands it over. Samples have none. */
  pickup?: 'waiting' | 'collected';
}

export interface FarmWalletData {
  wallet: FarmWallet;
  /** The farm's items to redeem, by name. */
  items: RewardItem[];
  /** Newest first. */
  activity: WalletActivity[];
  /**
   * Where to pick up and who to contact, while a redemption is waiting for
   * pickup (api.md §6.25); null or absent otherwise, and on samples.
   */
  visit?: FarmVisitDetails | null;
}

/**
 * How a redemption went: done, with the balance afterwards when the server
 * gave it, or why not, in words for the member.
 */
export type RedeemResult = { ok: true; balance?: number } | { ok: false; message: string };

/** History pages read for a wallet; plenty for a member's history. */
const MAX_HISTORY_PAGES = 10;

export const WALLET_NOT_FOUND = 'That wallet could not be found.';

/** The member's whole token history, newest first. */
export async function loadTokenHistory(): Promise<TokenHistoryEntry[]> {
  const entries: TokenHistoryEntry[] = [];
  let before: string | undefined;
  for (let page = 0; page < MAX_HISTORY_PAGES; page += 1) {
    const result = await listMyHistory({ before });
    entries.push(...result.entries);
    if (!result.nextBefore) break;
    before = result.nextBefore;
  }
  return entries;
}

/** What a ledger row was for, in words. */
export function historyTitle(entry: TokenHistoryEntry): string {
  if (entry.kind === 'credit') return entry.opportunityTitle ?? 'Volunteering';
  if (entry.kind === 'exchange') {
    const product = entry.productName ?? 'An item';
    return entry.quantity && entry.quantity > 1 ? `${product} × ${entry.quantity}` : product;
  }
  return 'Adjustment by Wundergrow';
}

/** The day a row was made, on this device's calendar, YYYY-MM-DD. */
function dayOf(instant: string): string {
  const date = new Date(instant);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function activityFrom(entry: TokenHistoryEntry): WalletActivity {
  return {
    id: entry.id,
    type: entry.amount < 0 ? 'redeemed' : 'earned',
    title: historyTitle(entry),
    date: dayOf(entry.createdAt),
    amount: Math.abs(entry.amount),
    ...(entry.kind === 'exchange' ? { pickup: entry.handedOverAt ? 'collected' : 'waiting' } : {}),
  };
}

function itemFrom(product: WalletProduct): RewardItem {
  return {
    id: product.publicId,
    name: product.name,
    description: product.description,
    cost: product.tokenValue,
    status: product.soldOut ? 'sold_out' : 'available',
  };
}

function walletFrom(balance: FarmTokenBalance, history: TokenHistoryEntry[]): FarmWallet {
  const earned = history.find((entry) => entry.farm.publicId === balance.farm.publicId && entry.kind === 'credit' && entry.amount > 0);
  return {
    farmId: balance.farm.publicId,
    name: balance.farm.name,
    city: balance.farm.city ?? '',
    state: balance.farm.state ?? '',
    balance: balance.balance,
    lastEarned: earned ? dayOf(earned.createdAt) : null,
  };
}

function useSample(): SampleFarmWallet[] {
  return useSyncExternalStore(subscribeSampleWallet, getSampleWallet, getSampleWallet);
}

async function loadWallets(): Promise<FarmWallet[]> {
  const [balances, history] = await Promise.all([listMyBalances(), loadTokenHistory()]);
  return balances.map((balance) => walletFrom(balance, history));
}

/** One card per farm, by farm name. There is deliberately no total across farms. */
export function useWallet(options: { sample?: boolean } = {}): { state: HomeData<FarmWallet[]>; refetch: () => void } {
  const sampleData = useSample();
  const sample = !!options.sample;
  const { state, reload } = useFocusedLoad(sample ? null : loadWallets, 'Your wallet could not be loaded.');

  if (sample) {
    return {
      state: SHOW_SAMPLE_HOME_DATA ? { status: 'ready', sample: true, data: sampleData.map((entry) => ({ ...entry.wallet })) } : { status: 'unavailable' },
      refetch: () => undefined,
    };
  }
  return { state, refetch: reload };
}

export interface FarmWalletResult {
  state: HomeData<FarmWalletData>;
  refetch: () => void;
  /**
   * Redeems one of the farm's items, at the price shown on it. `requestId` is
   * one per attempt: send the same one again to retry, so it's spent once.
   */
  redeem: (item: RewardItem, requestId: string) => Promise<RedeemResult>;
}

/** One farm's wallet, by the farm's public ID (a sample's is its own `sample-` ID). */
export function useFarmWallet(farmId: string | undefined, today: string = localToday()): FarmWalletResult {
  const sampleData = useSample();
  const sample = isSampleId(farmId);

  const load = useCallback(async (): Promise<FarmWalletData> => {
    const [balances, history, products] = await Promise.all([
      listMyBalances(),
      loadTokenHistory(),
      farmId ? listWalletProducts(farmId) : Promise.resolve([]),
    ]);
    const balance = balances.find((entry) => entry.farm.publicId === farmId);
    if (!balance) throw { code: 'NOT_FOUND', message: WALLET_NOT_FOUND, retryable: false };
    const mine = history.filter((entry) => entry.farm.publicId === farmId);
    // Only while something is waiting for pickup; an open signup alone doesn't show it here.
    const waiting = mine.some((entry) => entry.kind === 'exchange' && !entry.handedOverAt);
    const visit = waiting && farmId ? await getFarmVisitDetails(farmId) : null;
    return { wallet: walletFrom(balance, mine), items: products.map(itemFrom), activity: mine.map(activityFrom), visit };
  }, [farmId]);

  const { state, reload, run } = useFocusedLoad(sample ? null : load, 'This wallet could not be loaded.');

  const redeemReal = useCallback(async (item: RewardItem, requestId: string): Promise<RedeemResult> => {
    try {
      const redemption = await redeemProduct({ productPublicId: item.id, tokenValue: item.cost, requestId });
      return { ok: true, balance: redemption.balance };
    } catch (error) {
      return { ok: false, message: messageOf(error, 'This couldn’t be redeemed. Please try again.') };
    } finally {
      // Quietly, so the open sheet stays: the new balance, the item's state, and the activity.
      run();
    }
  }, [run]);

  const redeemSampleItem = useCallback(
    async (item: RewardItem): Promise<RedeemResult> =>
      farmId && redeemSample(farmId, item.id, today) ? { ok: true } : { ok: false, message: 'This couldn’t be redeemed.' },
    [farmId, today],
  );

  if (sample) {
    const none = { refetch: () => undefined, redeem: redeemSampleItem };
    if (!SHOW_SAMPLE_HOME_DATA) return { state: { status: 'unavailable' }, ...none };
    const entry = sampleData.find((candidate) => candidate.wallet.farmId === farmId);
    if (!entry) return { state: { status: 'error', message: WALLET_NOT_FOUND }, ...none };
    return {
      state: { status: 'ready', sample: true, data: { wallet: { ...entry.wallet }, items: entry.items, activity: entry.activity } },
      ...none,
    };
  }
  return { state, refetch: reload, redeem: redeemReal };
}
