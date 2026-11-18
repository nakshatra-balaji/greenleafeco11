import { Colors } from '@/constants/theme';
import type { AuditEventType } from '@/services/audit-service';

// The audit log's type dots and date ranges (audit log plan step 3).

// The four design types keep the Figma audit-log frame's own dot colors
// (ui-spec: Blue / Green / Purple / Orange). The six added on 2026-11-17 come
// from the app's palette and pair with a related type: a ring in that type's
// color, or a palette color for the farm and account pairs.
const DESIGN_BLUE = '#2196F3';
const DESIGN_PURPLE = '#9C27B0';

export interface AuditEventDot {
  color: string;
  /** A ring rather than a filled dot, for the paired type. */
  ring: boolean;
}

export const AUDIT_EVENT_DOTS: Record<AuditEventType, AuditEventDot> = {
  reviews: { color: DESIGN_BLUE, ring: false },
  evidence: { color: DESIGN_BLUE, ring: true },
  badges: { color: Colors.light.primary, ring: false },
  criteria: { color: Colors.light.primary, ring: true },
  tokens: { color: DESIGN_PURPLE, ring: false },
  volunteering: { color: Colors.light.warning, ring: false },
  farms: { color: Colors.light.warningText, ring: false },
  products: { color: Colors.light.warningText, ring: true },
  accounts: { color: Colors.light.gray3, ring: false },
  invitations: { color: Colors.light.gray3, ring: true },
};

/** The date range filter's presets (decided 2026-11-17). */
export const AUDIT_DATE_RANGES = [
  { key: 'week', label: 'Last 7 days', days: 7 },
  { key: 'month', label: 'Last 30 days', days: 30 },
  { key: 'quarter', label: 'Last 90 days', days: 90 },
  { key: 'all', label: 'All time', days: null },
] as const;

export type AuditDateRange = (typeof AUDIT_DATE_RANGES)[number]['key'];

/** The screen opens on the last 30 days. */
export const DEFAULT_AUDIT_DATE_RANGE: AuditDateRange = 'month';

/** Where a range starts, counted back from `now`; undefined for all time. */
export function auditRangeFrom(range: AuditDateRange, now: Date = new Date()): string | undefined {
  const days = AUDIT_DATE_RANGES.find((item) => item.key === range)?.days ?? null;
  return days === null ? undefined : new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
}

export function auditDateRangeLabel(range: AuditDateRange): string {
  return AUDIT_DATE_RANGES.find((item) => item.key === range)?.label ?? 'All time';
}
