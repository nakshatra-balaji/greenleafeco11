// Labeled sample wallets for the community Wallet screens (Figma
// community-wallet*), and the in-memory redeem state that development builds
// use to show the redeem flow. Nothing here is stored or sent anywhere: a
// reload resets it. Tokens are per farm and redeemable only for that farm's
// items, so every balance here belongs to exactly one farm.

import type { FarmWallet, RewardItem, WalletActivity } from '@/hooks/use-wallet';

export interface SampleFarmWallet {
  wallet: FarmWallet;
  items: RewardItem[];
  /** Newest first. */
  activity: WalletActivity[];
}

export const SAMPLE_CLOVER_CREEK = 'sample-farm-clover-creek';
export const SAMPLE_SUNBEAM = 'sample-farm-sunbeam-acres';
export const SAMPLE_WILLOW_BEND = 'sample-farm-willow-bend';

/** The frames' wallets. Public farm fields only: no contact details and no street address. */
export function sampleFarmWallets(): SampleFarmWallet[] {
  return [
    {
      wallet: { farmId: SAMPLE_CLOVER_CREEK, name: 'Clover Creek Farm', city: 'Asheville', state: 'NC', balance: 11, lastEarned: '2026-10-12' },
      items: [
        { id: 'sample-item-produce-box', name: 'Seasonal produce box', description: 'Fresh vegetables in season.', cost: 5, status: 'available' },
        { id: 'sample-item-eggs', name: 'Dozen eggs', description: 'A dozen farm-fresh eggs.', cost: 4, status: 'available' },
        { id: 'sample-item-honey', name: 'Jar of local honey', description: 'A jar of honey from this farm.', cost: 14, status: 'available' },
        { id: 'sample-item-herbs', name: 'Herb bundle', description: 'Freshly gathered kitchen herbs.', cost: 2, status: 'sold_out' },
      ],
      activity: [
        { id: 'sample-activity-cc-1', type: 'earned', title: 'Harvest help', date: '2026-10-12', amount: 2 },
        { id: 'sample-activity-cc-2', type: 'redeemed', title: 'Seasonal produce box', date: '2026-10-10', amount: 5 },
        { id: 'sample-activity-cc-3', type: 'earned', title: 'Garden help', date: '2026-10-08', amount: 4 },
        { id: 'sample-activity-cc-4', type: 'redeemed', title: 'Dozen eggs', date: '2026-10-06', amount: 4 },
        { id: 'sample-activity-cc-5', type: 'earned', title: 'Planting help', date: '2026-10-04', amount: 6 },
      ],
    },
    {
      // The no-rewards frame's case: this farm offers nothing to redeem yet.
      wallet: { farmId: SAMPLE_SUNBEAM, name: 'Sunbeam Acres', city: 'Athens', state: 'GA', balance: 2, lastEarned: '2026-10-12' },
      items: [],
      activity: [{ id: 'sample-activity-sa-1', type: 'earned', title: 'Compost help', date: '2026-10-12', amount: 2 }],
    },
    {
      wallet: { farmId: SAMPLE_WILLOW_BEND, name: 'Willow Bend Farm', city: 'Durham', state: 'NC', balance: 6, lastEarned: '2026-10-12' },
      items: [
        { id: 'sample-item-flowers', name: 'Cut flower bunch', description: 'A bunch of flowers from the field.', cost: 3, status: 'available' },
        { id: 'sample-item-willow-box', name: 'Seasonal produce box', description: 'Fresh vegetables in season.', cost: 8, status: 'available' },
      ],
      activity: [
        { id: 'sample-activity-wb-1', type: 'earned', title: 'Cover crop help', date: '2026-10-12', amount: 4 },
        { id: 'sample-activity-wb-2', type: 'earned', title: 'Seed sorting', date: '2026-10-02', amount: 2 },
      ],
    },
  ];
}

let state: SampleFarmWallet[] = sampleFarmWallets();
let redeemCount = 0;
const listeners = new Set<() => void>();

function setState(next: SampleFarmWallet[]) {
  state = next;
  listeners.forEach((listener) => listener());
}

export function subscribeSampleWallet(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSampleWallet(): SampleFarmWallet[] {
  return state;
}

/**
 * Redeems one item in the sample state: lowers only that farm's balance and
 * adds a redeemed row at the top of its activity. Refuses a sold-out item, an
 * unknown one, and any redeem that would take the balance below zero.
 */
export function redeemSample(farmId: string, itemId: string, date: string): boolean {
  const farm = state.find((entry) => entry.wallet.farmId === farmId);
  const item = farm?.items.find((entry) => entry.id === itemId);
  if (!farm || !item || item.status === 'sold_out' || farm.wallet.balance - item.cost < 0) return false;
  redeemCount += 1;
  const entry: WalletActivity = { id: `sample-activity-redeemed-${redeemCount}`, type: 'redeemed', title: item.name, date, amount: item.cost };
  setState(
    state.map((candidate) =>
      candidate === farm
        ? { ...farm, wallet: { ...farm.wallet, balance: farm.wallet.balance - item.cost }, activity: [entry, ...farm.activity] }
        : candidate,
    ),
  );
  return true;
}

/** Back to the frames' starting state (tests). */
export function resetSampleWallet() {
  redeemCount = 0;
  setState(sampleFarmWallets());
}
