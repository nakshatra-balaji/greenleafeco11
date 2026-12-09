// The community Wallet's rules and wording (Figma community-wallet*). Tokens
// are per farm: nothing here adds balances from different farms together.

import { usStateName } from '@/constants/us-states';
import type { FarmWallet, RewardItem, WalletActivity } from '@/hooks/use-wallet';

export type RewardState = { kind: 'available' } | { kind: 'short'; need: number } | { kind: 'sold_out' };

/** Available only when this farm's balance covers the cost; Sold out wins over both. */
export function rewardState(balance: number, item: RewardItem): RewardState {
  if (item.status === 'sold_out') return { kind: 'sold_out' };
  return balance >= item.cost ? { kind: 'available' } : { kind: 'short', need: item.cost - balance };
}

/** The sheet's "Balance after". Negative means the redeem can't be confirmed. */
export function balanceAfter(balance: number, cost: number): number {
  return balance - cost;
}

export function tokenCount(count: number): string {
  return `${count} ${count === 1 ? 'token' : 'tokens'}`;
}

/** "3 more tokens", for a disabled Redeem button's reason. */
export function moreTokens(count: number): string {
  return `${count} more ${count === 1 ? 'token' : 'tokens'}`;
}

function utcDate(date: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/** "Oct 12" */
export function walletDate(date: string): string {
  return utcDate(date).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
}

/** "October 12", for screen readers. */
export function spokenWalletDate(date: string): string {
  return utcDate(date).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric' });
}

/** "Asheville, NC", leaving out what the farm hasn't given. */
export function walletLocation(wallet: Pick<FarmWallet, 'city' | 'state'>): string {
  return [wallet.city, wallet.state].filter(Boolean).join(', ');
}

/** "Asheville, North Carolina" */
export function spokenWalletLocation(wallet: Pick<FarmWallet, 'city' | 'state'>): string {
  return [wallet.city, wallet.state && usStateName(wallet.state)].filter(Boolean).join(', ');
}

/** The wallet card's one label: "Clover Creek Farm, Asheville, North Carolina, 11 tokens, last earned October 12". */
export function walletCardLabel(wallet: FarmWallet): string {
  const parts = [wallet.name, spokenWalletLocation(wallet), tokenCount(wallet.balance)].filter(Boolean);
  if (wallet.lastEarned) parts.push(`last earned ${spokenWalletDate(wallet.lastEarned)}`);
  return parts.join(', ');
}

/** "+2" or "−5" (a real minus sign). */
export function signedAmount(entry: WalletActivity): string {
  return `${entry.type === 'earned' ? '+' : '−'}${entry.amount}`;
}

/** A redemption's pickup, "Waiting for pickup" until the farm hands it over; null for other rows. */
export function pickupLabel(entry: WalletActivity): string | null {
  if (!entry.pickup) return null;
  return entry.pickup === 'waiting' ? 'Waiting for pickup' : 'Collected';
}

/** States the sign in words: "Harvest help, October 12, earned 2 tokens", then any pickup. */
export function tokenRowLabel(entry: WalletActivity): string {
  const label = `${entry.title}, ${spokenWalletDate(entry.date)}, ${entry.type} ${tokenCount(entry.amount)}`;
  const pickup = pickupLabel(entry);
  return pickup ? `${label}, ${pickup.toLowerCase()}` : label;
}
