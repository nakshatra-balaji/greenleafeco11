// Rules and text for the community Volunteer screens (GLE-181). Pure functions:
// the screens and the hooks both use them, and tests pass "today" in.

import { usStateName } from '@/constants/us-states';
import type { AccessibilityFeature, CurrentStatus, OpportunityItem } from '@/hooks/use-volunteer';
import type { SignupStanding } from '@/services/volunteer-service';
import { opportunityParts } from '@/utils/opportunity-time';

export const FULL_REASON = 'Full';

export const ACCESSIBILITY_FEATURE_LABELS: Record<AccessibilityFeature, string> = {
  wheelchair_accessible: 'Wheelchair accessible',
  moderate_physical_activity: 'Moderate physical activity',
  outdoor_terrain: 'Outdoor terrain',
};

/** Today on this device, as YYYY-MM-DD. The samples use it; real opportunities use their farm's zone (`farmToday`). */
export function localToday(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** The zone a farm without one shows its times in. */
export const FALLBACK_TIME_ZONE = 'UTC';

/** The day and HH:mm of an instant in a farm's zone. */
export function farmParts(instant: string, timeZone: string | null): { date: string; time: string } {
  return opportunityParts(instant, timeZone ?? FALLBACK_TIME_ZONE);
}

/** Today in a farm's zone, as YYYY-MM-DD, so "Today" matches the farm's calendar. */
export function farmToday(timeZone: string | null, now: Date = new Date()): string {
  return farmParts(now.toISOString(), timeZone).date;
}

/**
 * The samples' status, by date alone (the frames' rule): Signed up before the
 * day, Today on it, and Completed after it.
 */
export function currentStatus(date: string, today: string): CurrentStatus {
  if (date > today) return 'signed_up';
  return date === today ? 'today' : 'completed';
}

/**
 * A real signup's status. The server works out its standing (api.md §6.5);
 * an upcoming one shows Today on its day in the farm's zone.
 */
export function signupStatus(standing: SignupStanding, date: string, today: string): CurrentStatus {
  if (standing === 'upcoming') return date === today ? 'today' : 'signed_up';
  return standing;
}

export const STATUS_LABELS: Record<CurrentStatus, string> = {
  signed_up: 'Signed up',
  today: 'Today',
  awaiting_confirmation: 'Awaiting confirmation',
  completed: 'Completed',
  not_completed: 'Not completed',
  cancelled_by_farm: 'Cancelled by the farm',
};

/** Only an upcoming signup can be given back: the server refuses once it starts or the farm decides. */
export function canWithdraw(status: CurrentStatus): boolean {
  return status === 'signed_up' || status === 'today';
}

export function spotsLeft(opportunity: OpportunityItem): number {
  return Math.max(0, opportunity.spotsTotal - opportunity.spotsFilled);
}

export function isFull(opportunity: OpportunityItem): boolean {
  return spotsLeft(opportunity) === 0;
}

/**
 * A member can hold several signups (the API allows it; decided 2026-11-18),
 * so the only things that stop a sign-up are being signed up already and a
 * full opportunity. The server checks both again.
 */
export type SignUpAvailability = { kind: 'open' } | { kind: 'full' } | { kind: 'signed_up' };

export function signUpAvailability(opportunity: OpportunityItem, signedUp: boolean): SignUpAvailability {
  if (signedUp) return { kind: 'signed_up' };
  if (isFull(opportunity)) return { kind: 'full' };
  return { kind: 'open' };
}

/** "What you'll do", one item per line of the farm's text. */
export function requirementLines(text: string | null): string[] {
  return (text ?? '').split('\n').map((line) => line.trim()).filter(Boolean);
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

/** "Nov" and "21" (the date cards). */
export function monthAndDay(date: string): { month: string; day: string } {
  return { month: format(date, { month: 'short' }), day: format(date, { day: 'numeric' }) };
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

/** "Asheville, NC", leaving out what the farm hasn't given. */
export function placeText(city: string, state: string): string {
  return [city, state].filter(Boolean).join(', ');
}

/** "Clover Creek Farm · Asheville, NC" */
export function farmLine(opportunity: OpportunityItem): string {
  const place = placeText(opportunity.farm.city, opportunity.farm.state);
  return place ? `${opportunity.farm.name} · ${place}` : opportunity.farm.name;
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
    opportunity.farm.state && usStateName(opportunity.farm.state),
    spokenDate(opportunity.date),
    spokenTimeRange(opportunity.startTime, opportunity.endTime),
  ].filter(Boolean);
}

/** The open-opportunity card's one label, ending in its spots or "Full". */
export function opportunityCardLabel(opportunity: OpportunityItem): string {
  return [...spokenWhereAndWhen(opportunity), isFull(opportunity) ? FULL_REASON : spotsLeftText(spotsLeft(opportunity))].join(', ');
}

/** A signup card's one label, ending in its status. */
export function currentCardLabel(opportunity: OpportunityItem, status: CurrentStatus): string {
  return ['Your opportunity', ...spokenWhereAndWhen(opportunity), STATUS_LABELS[status]].join(', ');
}
