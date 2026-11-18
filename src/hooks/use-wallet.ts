import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';

import { SHOW_SAMPLE_HOME_DATA } from '@/constants/role-home';
import { getSampleWallet, redeemSample, type SampleFarmWallet, subscribeSampleWallet } from '@/constants/wallet-samples';
import type { HomeData } from '@/hooks/use-role-home-data';
import { localToday } from '@/utils/volunteer';

/**
 * The community Wallet screens (Figma community-wallet*). Tokens are per farm
 * and are redeemed for that farm's items. No service backs redeeming yet:
 * development builds show labeled sample data, and redeeming changes only that
 * sample state in memory, so the flow can be shown. Production builds show
 * "not connected yet" and offer no redeem. Nothing here calls Supabase.
 */

/** The member's balance at one farm, with the farm's public details only: no contact details and no street address. */
export interface FarmWallet {
  farmId: string;
  name: string;
  city: string;
  /** Two-letter code in the samples, such as NC. */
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
  items: RewardItem[];
  /** Newest first. */
  activity: WalletActivity[];
}

function useSample(): SampleFarmWallet[] {
  return useSyncExternalStore(subscribeSampleWallet, getSampleWallet, getSampleWallet);
}

/** Refetch reloads the sample, giving a new object as a real load would. */
function useReload() {
  const [version, setVersion] = useState(0);
  const refetch = useCallback(() => setVersion((value) => value + 1), []);
  return { version, refetch };
}

/** One card per farm. There is deliberately no total across farms. */
export function useWallet(): { state: HomeData<FarmWallet[]>; refetch: () => void } {
  const sample = useSample();
  const { version, refetch } = useReload();
  const state = useMemo<HomeData<FarmWallet[]>>(() => {
    void version;
    if (!SHOW_SAMPLE_HOME_DATA) return { status: 'unavailable' };
    return { status: 'ready', sample: true, data: sample.map((entry) => ({ ...entry.wallet })) };
  }, [sample, version]);
  return { state, refetch };
}

export interface FarmWalletResult {
  state: HomeData<FarmWalletData>;
  refetch: () => void;
  /** Redeems one item and reports whether it went through. Undefined in production builds. */
  redeem?: (itemId: string) => boolean;
}

export const WALLET_NOT_FOUND = 'That wallet could not be found.';

export function useFarmWallet(farmId: string | undefined, today: string = localToday()): FarmWalletResult {
  const sample = useSample();
  const { version, refetch } = useReload();
  const state = useMemo<HomeData<FarmWalletData>>(() => {
    void version;
    if (!SHOW_SAMPLE_HOME_DATA) return { status: 'unavailable' };
    const entry = sample.find((candidate) => candidate.wallet.farmId === farmId);
    if (!entry) return { status: 'error', message: WALLET_NOT_FOUND };
    return { status: 'ready', sample: true, data: { wallet: { ...entry.wallet }, items: entry.items, activity: entry.activity } };
  }, [farmId, sample, version]);

  const redeem = useCallback((itemId: string) => (farmId ? redeemSample(farmId, itemId, today) : false), [farmId, today]);
  return { state, refetch, redeem: state.status === 'ready' ? redeem : undefined };
}
