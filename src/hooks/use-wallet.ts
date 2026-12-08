import { useCallback, useSyncExternalStore } from 'react';

import { SHOW_SAMPLE_HOME_DATA } from '@/constants/role-home';
import { isSampleId } from '@/constants/volunteer-samples';
import { getSampleWallet, redeemSample, type SampleFarmWallet, subscribeSampleWallet } from '@/constants/wallet-samples';
import { useFocusedLoad } from '@/hooks/use-focused-load';
import type { HomeData } from '@/hooks/use-role-home-data';
import { type FarmTokenBalance, listMyBalances, listMyHistory, type TokenHistoryEntry } from '@/services/token-service';
import { localToday } from '@/utils/volunteer';

/**
 * The community Wallet screens (Figma community-wallet*), connected to the
 * token service (admin and volunteering plan entry 6.3). Tokens are per farm.
 * Members can't spend them in the app yet: exchanges are later work, recorded
 * by the farm (the plan's Later volunteering work), so a real farm's wallet
 * has no items to redeem. The labeled samples stay as previews in development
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
  id: string;
  name: string;
  description: string;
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
}

export interface FarmWalletData {
  wallet: FarmWallet;
  /** The farm's items to redeem; null when redeeming isn't in the app yet (every real farm, for now). */
  items: RewardItem[] | null;
  /** Newest first. */
  activity: WalletActivity[];
}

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
  return 'Adjustment by Green Leaf';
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
  /** Redeems one item and reports whether it went through. Samples only: undefined for a real farm. */
  redeem?: (itemId: string) => boolean;
}

/** One farm's wallet, by the farm's public ID (a sample's is its own `sample-` ID). */
export function useFarmWallet(farmId: string | undefined, today: string = localToday()): FarmWalletResult {
  const sampleData = useSample();
  const sample = isSampleId(farmId);

  const load = useCallback(async (): Promise<FarmWalletData> => {
    const [balances, history] = await Promise.all([listMyBalances(), loadTokenHistory()]);
    const balance = balances.find((entry) => entry.farm.publicId === farmId);
    if (!balance) throw { code: 'NOT_FOUND', message: WALLET_NOT_FOUND, retryable: false };
    const mine = history.filter((entry) => entry.farm.publicId === farmId);
    // TODO: token exchanges (remaining work plan, section 2). Until then a real
    // farm has no items; a read-only list of its products could go here first.
    return { wallet: walletFrom(balance, mine), items: null, activity: mine.map(activityFrom) };
  }, [farmId]);

  const { state, reload } = useFocusedLoad(sample ? null : load, 'This wallet could not be loaded.');
  const redeem = useCallback((itemId: string) => (farmId ? redeemSample(farmId, itemId, today) : false), [farmId, today]);

  if (sample) {
    if (!SHOW_SAMPLE_HOME_DATA) return { state: { status: 'unavailable' }, refetch: () => undefined };
    const entry = sampleData.find((candidate) => candidate.wallet.farmId === farmId);
    if (!entry) return { state: { status: 'error', message: WALLET_NOT_FOUND }, refetch: () => undefined };
    return {
      state: { status: 'ready', sample: true, data: { wallet: { ...entry.wallet }, items: entry.items, activity: entry.activity } },
      refetch: () => undefined,
      redeem,
    };
  }
  return { state, refetch: reload };
}
