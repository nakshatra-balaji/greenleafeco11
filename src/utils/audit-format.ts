import type { AuditActor, AuditEvent, AuditFieldChange, AuditRowChange, AuditSubjectKind } from '@/services/audit-service';

// Wording and formatting for the audit log screens (audit log plan step 3).

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function clock(date: Date): string {
  const hours = date.getHours();
  return `${hours % 12 === 0 ? 12 : hours % 12}:${String(date.getMinutes()).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
}

/** "Sep 27, 9:15 AM", as on the audit log's cards; the year is added when it isn't this year's. */
export function formatAuditCardTime(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const day = `${MONTHS[date.getMonth()].slice(0, 3)} ${date.getDate()}`;
  return date.getFullYear() === now.getFullYear() ? `${day}, ${clock(date)}` : `${day}, ${date.getFullYear()}, ${clock(date)}`;
}

/** "September 27, 2026 at 8:30 AM", as on Log Detail. */
export function formatAuditTimestamp(iso: string): string {
  const date = new Date(iso);
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()} at ${clock(date)}`;
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const CODE = /^[a-z]+(_[a-z]+)*$/;

/** A value the log recorded, for people: dates, yes or no, and codes such as `not_accepting_volunteers` in words. */
export function formatAuditValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.length ? value.map(formatAuditValue).join(', ') : '—';
  if (typeof value === 'string') {
    if (DATE_ONLY.test(value)) {
      const [year, month, day] = value.split('-').map(Number);
      return `${MONTHS[month - 1].slice(0, 3)} ${day}, ${year}`;
    }
    if (DATE_TIME.test(value) && !Number.isNaN(Date.parse(value))) return formatAuditCardTime(value, new Date(0));
    if (CODE.test(value)) {
      const words = value.replace(/_/g, ' ');
      return words.charAt(0).toUpperCase() + words.slice(1);
    }
    return value;
  }
  return JSON.stringify(value);
}

/** Who acted, as the screens name them. */
export function auditActorName(actor: AuditActor): string {
  if (actor.kind === 'system') return 'System';
  if (actor.kind === 'deleted') return 'Deleted user';
  return actor.name;
}

const SUBJECT_LABELS: Record<AuditSubjectKind, string> = {
  profile: 'Account',
  invitation: 'Invitation',
  farm: 'Farm',
  product: 'Product',
  criterion: 'Criterion',
  badge_type: 'Badge type',
  submission: 'Criterion',
  badge: 'Badge',
  opportunity: 'Opportunity',
  signup: 'Opportunity',
  token: 'For',
};

/** What a subject's name is, as a row label on Log Detail: a submission is named for its criterion. */
export function auditSubjectLabel(kind: AuditSubjectKind): string {
  return SUBJECT_LABELS[kind];
}

/** A deleted account's name, wherever it would appear. */
export function auditPersonName(name: string | null): string {
  return name ?? 'Deleted user';
}

/** The card's last line: what the event is about, then its farm or volunteer. */
export function auditContextLine(event: AuditEvent): string {
  const subject = event.subject.kind === 'profile' ? auditPersonName(event.subject.name) : event.subject.name;
  const parts = [subject, event.farm?.name ?? null, event.member ? auditPersonName(event.member.name) : null];
  return parts.filter((part, index): part is string => !!part && parts.indexOf(part) === index).join(' — ');
}

/** One line for the admin home's Recent activity. */
export function auditActivitySummary(event: AuditEvent): string {
  const subject = event.subject.kind === 'profile' ? auditPersonName(event.subject.name) : event.subject.name;
  return subject ? `${event.title} · ${subject}` : event.title;
}

const STATUS_FIELDS = ['decision', 'status', 'approval_status', 'listed_status', 'active'];

/** The field Log Detail shows as its Status Change, if the event changed one. */
export function auditStatusChange(event: AuditEvent): AuditFieldChange | null {
  for (const field of STATUS_FIELDS) {
    for (const change of event.changes) {
      if (change.action !== 'update') continue;
      const found = change.fields.find((candidate) => candidate.field === field && !candidate.private);
      if (found) return found;
    }
  }
  return null;
}

const ROW_LABELS: Record<string, string> = {
  profiles: 'Account',
  consents: 'Consent',
  invitations: 'Invitation',
  farms: 'Farm',
  products: 'Product',
  criteria: 'Criterion',
  evidence_fields: 'Evidence field',
  badge_types: 'Badge type',
  evidence_submissions: 'Submission',
  evidence_submission_fields: 'Answer',
  review_decisions: 'Review',
  badges: 'Badge',
  badge_submissions: 'Approval that earned it',
  badge_status_changes: 'Status change',
  volunteer_opportunities: 'Opportunity',
  volunteer_opportunity_terms: 'Terms version',
  volunteer_signups: 'Signup',
  token_transactions: 'Token record',
};

const ACTION_WORDS: Record<AuditRowChange['action'], string> = { create: 'added', update: 'changed', delete: 'deleted' };

/** A changed row's heading on Log Detail, such as "Answer · What you did — added". */
export function auditRowHeading(change: AuditRowChange): string {
  const what = ROW_LABELS[change.table] ?? change.table;
  return `${change.label ? `${what} · ${change.label}` : what} — ${ACTION_WORDS[change.action]}`;
}

/** One changed field's value on Log Detail: before → after, one side for a create or delete; a private value only says so. */
export function auditFieldValue(field: AuditFieldChange, action: AuditRowChange['action']): string {
  if (field.private) return action === 'update' ? 'Changed (private)' : 'Private';
  if (action === 'create') return formatAuditValue(field.after);
  if (action === 'delete') return formatAuditValue(field.before);
  return `${formatAuditValue(field.before)} → ${formatAuditValue(field.after)}`;
}
