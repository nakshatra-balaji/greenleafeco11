// Rules and text for the community Volunteer screens (GLE-181). Pure functions:
// the screens and the sample hook both use them, and tests pass "today" in.

import { usStateName } from '@/constants/us-states';
import type { AccessibilityFeature, CurrentStatus, OpportunityItem } from '@/hooks/use-volunteer';

/** The reason a disabled Sign up gives (Figma community-volunteer-opportunity-blocked). */
export const BLOCKED_REASON = 'Finish or cancel your current opportunity first.';
export const FULL_REASON = 'Full';

export const ACCESSIBILITY_FEATURE_LABELS: Record<AccessibilityFeature, string> = {
  wheelchair_accessible: 'Wheelchair accessible',
  moderate_physical_activity: 'Moderate physical activity',
  outdoor_terrain: 'Outdoor terrain',
};

/** Today on this device, as YYYY-MM-DD. TODO: the real service shows times in the farm's zone. */
export function localToday(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * Signed up before the day, Today on it, and Completed after it, by date alone
 * (the frames' rule). TODO(design): in the volunteer service the farm confirms
 * completion; until then a past signup is "awaiting confirmation".
 */
export function currentStatus(date: string, today: string): CurrentStatus {
  if (date > today) return 'signed_up';
  return date === today ? 'today' : 'completed';
}

export const STATUS_LABELS: Record<CurrentStatus, string> = { signed_up: 'Signed up', today: 'Today', completed: 'Completed' };

export function spotsLeft(opportunity: OpportunityItem): number {
  return Math.max(0, opportunity.spotsTotal - opportunity.spotsFilled);
}

export function isFull(opportunity: OpportunityItem): boolean {
  return spotsLeft(opportunity) === 0;
}

/** One current opportunity at a time: an unfinished one blocks the others. A completed one doesn't. */
export function isBlocked(opportunityId: string, current: { id: string; status: CurrentStatus } | null): boolean {
  return !!current && current.status !== 'completed' && current.id !== opportunityId;
}

export type SignUpAvailability = { kind: 'open' } | { kind: 'full' } | { kind: 'blocked' } | { kind: 'signed_up' };

export function signUpAvailability(opportunity: OpportunityItem, current: { id: string; status: CurrentStatus } | null): SignUpAvailability {
  if (current?.id === opportunity.id) return { kind: 'signed_up' };
  if (isFull(opportunity)) return { kind: 'full' };
  if (isBlocked(opportunity.id, current)) return { kind: 'blocked' };
  return { kind: 'open' };
}

function utcDate(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

function format(date: string, options: Intl.DateTimeFormatOptions) {
  return utcDate(date).toLocaleDateString('en-US', { timeZone: 'UTC', ...options });
}

/** "Sat, Nov 21" (the cards and sheets). */
export function shortDate(date: string): string {
  return format(date, { weekday: 'short', month: 'short', day: 'numeric' });
}

/** "Sat, Nov 21, 2026" (the opportunity page). */
export function longDate(date: string): string {
  return format(date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

/** "Saturday, November 21" (screen readers). */
export function spokenDate(date: string): string {
  return format(date, { weekday: 'long', month: 'long', day: 'numeric' });
}

function clock(time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  const meridiem = hours < 12 ? 'am' : 'pm';
  const hour = hours % 12 === 0 ? 12 : hours % 12;
  return { text: minutes ? `${hour}:${String(minutes).padStart(2, '0')}` : String(hour), meridiem };
}

/** "9–11 am", or "9 am–12 pm" when the times cross noon. */
export function timeRange(start: string, end: string): string {
  const from = clock(start);
  const to = clock(end);
  return from.meridiem === to.meridiem ? `${from.text}–${to.text} ${to.meridiem}` : `${from.text} ${from.meridiem}–${to.text} ${to.meridiem}`;
}

/** "9 am to 11 am" (screen readers). */
export function spokenTimeRange(start: string, end: string): string {
  const from = clock(start);
  const to = clock(end);
  return `${from.text} ${from.meridiem} to ${to.text} ${to.meridiem}`;
}

/** "Sat, Nov 21 · 9 am–12 pm" */
export function cardSchedule(opportunity: OpportunityItem): string {
  return `${shortDate(opportunity.date)} · ${timeRange(opportunity.startTime, opportunity.endTime)}`;
}

/** "Clover Creek Farm · Asheville, NC" */
export function farmLine(opportunity: OpportunityItem): string {
  return `${opportunity.farm.name} · ${opportunity.farm.city}, ${opportunity.farm.state}`;
}

export function spotsLeftText(left: number): string {
  return `${left} ${left === 1 ? 'spot' : 'spots'} left`;
}

/** "3 of 5 spots filled" — the progress bar's text equivalent. */
export function spotsFilledText(opportunity: OpportunityItem): string {
  return `${opportunity.spotsFilled} of ${opportunity.spotsTotal} ${opportunity.spotsTotal === 1 ? 'spot' : 'spots'} filled`;
}

function spokenWhereAndWhen(opportunity: OpportunityItem) {
  return [
    opportunity.title,
    opportunity.farm.name,
    opportunity.farm.city,
    usStateName(opportunity.farm.state),
    spokenDate(opportunity.date),
    spokenTimeRange(opportunity.startTime, opportunity.endTime),
  ];
}

/** The open-opportunity card's one label, ending in its spots or "Full". */
export function opportunityCardLabel(opportunity: OpportunityItem): string {
  return [...spokenWhereAndWhen(opportunity), isFull(opportunity) ? FULL_REASON : spotsLeftText(spotsLeft(opportunity))].join(', ');
}

/** The current-opportunity card's one label, ending in its status. */
export function currentCardLabel(opportunity: OpportunityItem, status: CurrentStatus): string {
  return ['Your current opportunity', ...spokenWhereAndWhen(opportunity), STATUS_LABELS[status]].join(', ');
}
