import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';
import type { Enums } from '@/types/database';

// The audit log, as events, for administrators (audit log plan step 2;
// api.md §6.17). The database groups the log's rows into events, names who
// and what each is about, and hides private values; this service words
// each event and pages through them. The database refuses every caller but
// an administrator (42501).

/** The type filter's choices, in the order the screen lists them. */
export const AUDIT_EVENT_TYPES = [
  'accounts',
  'invitations',
  'farms',
  'products',
  'criteria',
  'evidence',
  'reviews',
  'badges',
  'volunteering',
  'tokens',
] as const;

export type AuditEventType = (typeof AUDIT_EVENT_TYPES)[number];

/** Each type's name on the screen. Four are the design's. */
export const AUDIT_EVENT_TYPE_LABELS: Record<AuditEventType, string> = {
  accounts: 'Accounts',
  invitations: 'Invitations',
  farms: 'Farms',
  products: 'Products',
  criteria: 'Criteria and badge types',
  evidence: 'Evidence',
  reviews: 'Evidence Review',
  badges: 'Badge Change',
  volunteering: 'Volunteering',
  tokens: 'Token Transaction',
};

// "Showing 1–10 of 142 events", then Load More (Figma audit-log; decided 2026-11-17).
export const AUDIT_EVENTS_PAGE_SIZE = 10;

export const AUDIT_SEARCH_MAX_LENGTH = 100;

export type AuditSubjectKind =
  | 'profile'
  | 'invitation'
  | 'farm'
  | 'product'
  | 'criterion'
  | 'badge_type'
  | 'submission'
  | 'badge'
  | 'opportunity'
  | 'signup'
  | 'token';

/** Who made the change. "Deleted user" and "System" are for the screen to word. */
export type AuditActor =
  | { kind: 'user'; id: string; name: string; role: Enums<'user_role'> | null }
  | { kind: 'deleted'; id: string }
  | { kind: 'system' };

export interface AuditFieldChange {
  /** The column, as the database names it. */
  field: string;
  /** A readable name for it. */
  label: string;
  /** A private value is never sent: only that it changed. */
  private: boolean;
  /** Null when the field was empty, or for a create's before and a delete's after. Absent when private. */
  before?: unknown;
  after?: unknown;
}

export interface AuditRowChange {
  table: string;
  action: 'create' | 'update' | 'delete';
  /** What the row is when the subject doesn't say: an answer's field, an evidence field, or the criterion that earned a badge. */
  label: string | null;
  fields: AuditFieldChange[];
}

export interface AuditEvent {
  id: string;
  type: AuditEventType;
  title: string;
  occurredAt: string;
  performedBy: AuditActor;
  /** What the event is about. A deleted account's name is null. */
  subject: { kind: AuditSubjectKind; id: string; name: string | null };
  farm: { id: string; name: string | null } | null;
  /** The volunteer, for volunteering and token events. A deleted account's name is null. */
  member: { id: string; name: string | null } | null;
  /** Every row the event changed, in order. */
  changes: AuditRowChange[];
  /** A reason the change recorded: a review's, an incomplete volunteer's, a revoked badge's, or a cancelled opportunity's. */
  notes: string | null;
}

export interface AuditEventsPage {
  events: AuditEvent[];
  /** Every event the filters match, across all pages. */
  total: number;
  /** Pass as `after` for the next page; null after the last page. */
  nextAfter: string | null;
}

export interface AuditEventFilters {
  /** None, or an empty list, for every type. */
  types?: AuditEventType[];
  /** Matches the person who acted, the subject, its farm, and its volunteer. */
  search?: string;
  /** ISO date-times; `from` is included, `to` isn't. */
  from?: string;
  to?: string;
  after?: string;
}

type AuditClient = Pick<typeof supabase, 'rpc'>;

type RawFieldChange = { name: string; private: boolean; old?: unknown; new?: unknown };
type RawRowChange = { table: string; action: AuditRowChange['action']; label: string | null; fields: RawFieldChange[] };

type AuditEventRow = {
  event_id: string;
  event_type: AuditEventType;
  occurred_at: string;
  actor_id: string | null;
  actor_name: string | null;
  actor_role: Enums<'user_role'> | null;
  subject_kind: AuditSubjectKind;
  subject_id: string;
  subject_name: string | null;
  farm_id: string | null;
  farm_name: string | null;
  member_id: string | null;
  member_name: string | null;
  changes: RawRowChange[];
  total_count: number;
};

// `at` stays the database's own text, so its microseconds survive.
type AuditCursor = { at: string; id: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validationError(field: string, message: string): AppError {
  return { code: 'VALIDATION_FAILED', message, fieldErrors: { [field]: message }, retryable: false };
}

const FIELD_LABELS: Record<string, string> = {
  'evidence_submission_fields.text_value': 'Answer',
  'evidence_submission_fields.date_value': 'Date',
  'evidence_submission_fields.description': 'Caption',
  'evidence_submission_fields.path': 'Files',
  'farms.description': 'Bio',
  approval_status: 'Approved',
  listed_status: 'Listed',
  setup_at: 'Setup finished',
  address_street: 'Street address',
  address_city: 'City',
  address_state: 'State',
  address_zip: 'ZIP code',
  token_amt: 'Tokens',
  token_value: 'Token value',
  duration_months: 'Duration (months)',
  reason_incomplete: 'Reason',
  revoked_reason: 'Reason',
  cancelled_reason: 'Reason',
  cancelled_at: 'Cancelled',
  disabled_at: 'Reviewing turned off',
  terms_version: 'Terms version',
  'volunteer_opportunity_terms.version': 'Terms version',
  terms_accepted_at: 'Terms accepted',
  decided_at: 'Decided',
  decided_by: 'Decided by',
  from_status: 'From',
  to_status: 'To',
  changed_by: 'Changed by',
  effective_at: 'Effective',
  approved_at: 'Approved',
  review_decision_id: 'Review',
  reason: 'Reason',
  handed_over_at: 'Handed over',
  exchange_id: 'Redemption',
};

/** A readable name for a column: from the list above, or its name in words. */
export function auditFieldLabel(table: string, field: string): string {
  const known = FIELD_LABELS[`${table}.${field}`] ?? FIELD_LABELS[field];
  if (known) return known;
  const words = field.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function toFieldChange(table: string, raw: RawFieldChange): AuditFieldChange {
  const label = auditFieldLabel(table, raw.name);
  if (raw.private) return { field: raw.name, label, private: true };
  return { field: raw.name, label, private: false, before: raw.old ?? null, after: raw.new ?? null };
}

function rows(changes: AuditRowChange[], table: string, action?: AuditRowChange['action']) {
  return changes.filter((change) => change.table === table && (!action || change.action === action));
}

/** The first change to a field in the event's rows of one table, if any. */
function fieldIn(changes: AuditRowChange[], table: string, field: string): AuditFieldChange | undefined {
  for (const change of rows(changes, table, 'update')) {
    const found = change.fields.find((candidate) => candidate.field === field);
    if (found) return found;
  }
  return undefined;
}

function becomes(changes: AuditRowChange[], table: string, field: string): unknown {
  const found = fieldIn(changes, table, field);
  return found && !found.private ? found.after : undefined;
}

/** A field's value after the event, whether a row was made with it or changed to it. */
function endsAs(changes: AuditRowChange[], table: string, field: string): unknown {
  let value: unknown;
  for (const change of rows(changes, table)) {
    if (change.action === 'delete') continue;
    const found = change.fields.find((candidate) => candidate.field === field);
    if (found && !found.private) value = found.after;
  }
  return value;
}

function accountTitle(changes: AuditRowChange[], actor: AuditActor, subjectId: string): string {
  if (rows(changes, 'profiles', 'create').length) {
    return actor.kind !== 'system' && actor.id === subjectId ? 'Signed up' : 'Account created';
  }
  if (rows(changes, 'profiles', 'delete').length) return 'Account deleted';
  const access = fieldIn(changes, 'profiles', 'disabled_at');
  if (access && !access.private) return access.after ? 'Reviewing turned off' : 'Reviewing turned on';
  if (fieldIn(changes, 'profiles', 'role')) return 'Role changed';
  if (fieldIn(changes, 'profiles', 'name')) return 'Name changed';
  if (rows(changes, 'profiles').length) return 'Account changed';
  if (rows(changes, 'consents', 'create').length) return 'Consent given';
  if (becomes(changes, 'consents', 'revoked_at')) return 'Consent withdrawn';
  return 'Consent changed';
}

function invitationTitle(changes: AuditRowChange[], actor: AuditActor): string {
  if (rows(changes, 'invitations', 'create').length) return 'Invitation sent';
  if (rows(changes, 'invitations', 'delete').length) return 'Invitation cancelled';
  if (becomes(changes, 'invitations', 'accepted_at')) return 'Invitation accepted';
  if (becomes(changes, 'invitations', 'revoked_at')) return 'Invitation revoked';
  if (fieldIn(changes, 'invitations', 'expires_at') && actor.kind !== 'system') return 'Invitation re-sent';
  return 'Invitation changed';
}

function farmTitle(changes: AuditRowChange[]): string {
  if (rows(changes, 'farms', 'create').length) return 'Farm created';
  if (rows(changes, 'farms', 'delete').length) return 'Farm deleted';
  const approved = becomes(changes, 'farms', 'approval_status');
  if (approved === true) return 'Farm approved';
  if (approved === false) return 'Farm approval removed';
  if (becomes(changes, 'farms', 'setup_at')) return 'Farm setup finished';
  const listed = becomes(changes, 'farms', 'listed_status');
  if (listed === true) return 'Farm listed';
  if (listed === false) return 'Farm unlisted';
  return 'Farm details changed';
}

function onOff(value: unknown, on: string, off: string, otherwise: string): string {
  if (value === true) return on;
  if (value === false) return off;
  return otherwise;
}

function criteriaTitle(changes: AuditRowChange[], kind: AuditSubjectKind): string {
  if (kind === 'badge_type') {
    if (rows(changes, 'badge_types', 'create').length) return 'Badge type added';
    if (rows(changes, 'badge_types', 'delete').length) return 'Badge type deleted';
    return onOff(becomes(changes, 'badge_types', 'active'), 'Badge type turned on', 'Badge type turned off', 'Badge type edited');
  }
  if (rows(changes, 'criteria', 'create').length) return 'Criterion added';
  if (rows(changes, 'criteria', 'delete').length) return 'Criterion deleted';
  const turned = becomes(changes, 'criteria', 'active');
  const otherEdits = changes.some(
    (change) => change.table !== 'criteria' || change.fields.some((field) => field.field !== 'active'),
  );
  return otherEdits ? 'Criterion edited' : onOff(turned, 'Criterion turned on', 'Criterion turned off', 'Criterion edited');
}

function evidenceTitle(changes: AuditRowChange[]): string {
  if (rows(changes, 'evidence_submissions', 'create').length) {
    // SQL, such as the seed, can make a submission that's already submitted.
    return endsAs(changes, 'evidence_submissions', 'status') === 'submitted' ? 'Evidence submitted' : 'Evidence draft started';
  }
  if (rows(changes, 'evidence_submissions', 'delete').length) return 'Evidence deleted';
  const status = becomes(changes, 'evidence_submissions', 'status');
  if (status === 'submitted') return 'Evidence submitted';
  if (status !== undefined) return 'Evidence status changed';
  const answers = rows(changes, 'evidence_submission_fields');
  if (answers.some((change) => change.fields.some((field) => field.field === 'path'))) return 'Evidence files changed';
  if (answers.length) return 'Evidence answers saved';
  return 'Evidence summary edited';
}

function reviewTitle(changes: AuditRowChange[]): string {
  if (rows(changes, 'evidence_submissions', 'delete').length) return 'Evidence deleted';
  // A finished review can be made in one go by SQL, such as the seed.
  const decision = endsAs(changes, 'review_decisions', 'decision');
  if (decision === 'approved') return 'Evidence approved';
  if (decision === 'rejected') return 'Evidence rejected';
  if (decision === 'requires_clarification') return 'Clarification requested';
  if (rows(changes, 'review_decisions', 'create').length) return 'Review started';
  if (rows(changes, 'review_decisions', 'delete').length) return 'Review released';
  return 'Review changed';
}

function badgeTitle(changes: AuditRowChange[]): string {
  if (rows(changes, 'badges', 'create').length) return 'Badge issued';
  if (rows(changes, 'badges', 'delete').length) return 'Badge deleted';
  if (becomes(changes, 'badges', 'status') === 'revoked') return 'Badge revoked';
  // An early expiry moves expires_at too, so it's checked before renewing.
  if (rows(changes, 'badge_status_changes', 'create').some((change) =>
    change.fields.some((field) => field.field === 'to_status' && field.after === 'expired'))) return 'Badge expired early';
  if (fieldIn(changes, 'badges', 'expires_at')) return 'Badge renewed';
  return 'Badge changed';
}

function volunteeringTitle(changes: AuditRowChange[], kind: AuditSubjectKind): string {
  if (kind === 'opportunity') {
    if (rows(changes, 'volunteer_opportunities', 'create').length) return 'Opportunity posted';
    if (rows(changes, 'volunteer_opportunities', 'delete').length) return 'Opportunity deleted';
    // Cancelling also stops it accepting volunteers, so it's checked first.
    if (endsAs(changes, 'volunteer_opportunities', 'cancelled_at')) return 'Opportunity cancelled';
    const status = becomes(changes, 'volunteer_opportunities', 'status');
    if (status === 'accepting_volunteers') return 'Opportunity opened to volunteers';
    if (status === 'not_accepting_volunteers') return 'Opportunity closed to volunteers';
    if (rows(changes, 'volunteer_opportunity_terms', 'create').length) return 'Opportunity terms changed';
    return 'Opportunity edited';
  }
  if (rows(changes, 'volunteer_signups', 'create').length) return 'Volunteer signed up';
  if (rows(changes, 'volunteer_signups', 'delete').length) return 'Signup deleted';
  const status = becomes(changes, 'volunteer_signups', 'status');
  if (status === 'cancelled') return 'Volunteer withdrew';
  if (status === 'complete') return 'Volunteer marked complete';
  if (status === 'incomplete') return 'Volunteer marked incomplete';
  if (status === 'signed_up') return 'Volunteer signed up again';
  return 'Signup changed';
}

function tokenTitle(changes: AuditRowChange[]): string {
  const created = rows(changes, 'token_transactions', 'create')[0];
  // A hand-over is logged against its exchange.
  if (!created && rows(changes, 'redemption_handovers', 'create').length) return 'Redemption handed over';
  if (!created) return 'Token record deleted';
  const kind = created.fields.find((field) => field.field === 'kind')?.after;
  if (kind === 'exchange') return 'Tokens exchanged';
  if (kind === 'correction') return 'Token correction';
  return 'Tokens credited';
}

/** The event's title, from what it changed. */
export function auditEventTitle(event: Pick<AuditEvent, 'type' | 'changes' | 'performedBy' | 'subject'>): string {
  const { changes, performedBy, subject } = event;
  switch (event.type) {
    case 'accounts':
      return accountTitle(changes, performedBy, subject.id);
    case 'invitations':
      return invitationTitle(changes, performedBy);
    case 'farms':
      return farmTitle(changes);
    case 'products':
      if (rows(changes, 'products', 'create').length) return 'Product added';
      if (rows(changes, 'products', 'delete').length) return 'Product deleted';
      return 'Product changed';
    case 'criteria':
      return criteriaTitle(changes, subject.kind);
    case 'evidence':
      return evidenceTitle(changes);
    case 'reviews':
      return reviewTitle(changes);
    case 'badges':
      return badgeTitle(changes);
    case 'volunteering':
      return volunteeringTitle(changes, subject.kind);
    case 'tokens':
      return tokenTitle(changes);
  }
}

const NOTE_FIELDS = ['reason', 'reason_incomplete', 'revoked_reason', 'cancelled_reason'];

function notesOf(changes: AuditRowChange[]): string | null {
  for (const change of changes) {
    for (const field of change.fields) {
      if (NOTE_FIELDS.includes(field.field) && typeof field.after === 'string' && field.after.trim()) {
        return field.after;
      }
    }
  }
  return null;
}

function toActor(row: AuditEventRow): AuditActor {
  if (!row.actor_id) return { kind: 'system' };
  if (row.actor_name === null) return { kind: 'deleted', id: row.actor_id };
  return { kind: 'user', id: row.actor_id, name: row.actor_name, role: row.actor_role };
}

function toAuditEvent(row: AuditEventRow): AuditEvent {
  const changes = (row.changes ?? []).map((change) => ({
    table: change.table,
    action: change.action,
    label: change.label ?? null,
    fields: (change.fields ?? []).map((field) => toFieldChange(change.table, field)),
  }));
  const event = {
    id: row.event_id,
    type: row.event_type,
    occurredAt: row.occurred_at,
    performedBy: toActor(row),
    subject: { kind: row.subject_kind, id: row.subject_id, name: row.subject_name },
    farm: row.farm_id ? { id: row.farm_id, name: row.farm_name } : null,
    member: row.member_id ? { id: row.member_id, name: row.member_name } : null,
    changes,
    notes: notesOf(changes),
  };
  return { ...event, title: auditEventTitle(event) };
}

function encodeCursor(row: AuditEventRow): string {
  const cursor: AuditCursor = { at: row.occurred_at, id: row.event_id };
  return encodeURIComponent(JSON.stringify(cursor));
}

function decodeCursor(value: string): AuditCursor {
  try {
    const cursor = JSON.parse(decodeURIComponent(value)) as Partial<AuditCursor>;
    if (
      typeof cursor.at !== 'string' ||
      Number.isNaN(Date.parse(cursor.at)) ||
      typeof cursor.id !== 'string' ||
      !UUID_PATTERN.test(cursor.id)
    ) {
      throw new Error('Invalid cursor');
    }
    return { at: cursor.at, id: cursor.id.toLowerCase() };
  } catch {
    throw validationError('after', 'That page of events is no longer valid. Start again.');
  }
}

function checkFilters(filters: AuditEventFilters) {
  const types = filters.types ?? [];
  if (types.some((type) => !AUDIT_EVENT_TYPES.includes(type))) {
    throw validationError('types', 'Choose event types from the list.');
  }
  const search = filters.search?.trim() ?? '';
  if (search.length > AUDIT_SEARCH_MAX_LENGTH) {
    throw validationError('search', `Search for at most ${AUDIT_SEARCH_MAX_LENGTH} characters.`);
  }
  for (const field of ['from', 'to'] as const) {
    const value = filters[field];
    if (value !== undefined && Number.isNaN(Date.parse(value))) {
      throw validationError(field, 'Choose a valid date.');
    }
  }
  if (filters.from && filters.to && Date.parse(filters.from) >= Date.parse(filters.to)) {
    throw validationError('to', 'The end date must be after the start date.');
  }
  return { types, search };
}

export function createAuditService(client: AuditClient) {
  /**
   * One page of events, newest first, with the number of events the filters
   * match (api.md §6.17). Asks for one more than a page to tell whether
   * another follows.
   */
  async function listAuditEvents(filters: AuditEventFilters = {}): Promise<AuditEventsPage> {
    const { types, search } = checkFilters(filters);
    const cursor = filters.after ? decodeCursor(filters.after) : undefined;

    let result;
    try {
      result = await client.rpc('admin_audit_events', {
        p_types: types.length ? types : undefined,
        p_search: search || undefined,
        p_from: filters.from,
        p_to: filters.to,
        p_limit: AUDIT_EVENTS_PAGE_SIZE + 1,
        p_before_at: cursor?.at,
        p_before_id: cursor?.id,
      });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    const found = (result.data ?? []) as unknown as AuditEventRow[];
    const shown = found.slice(0, AUDIT_EVENTS_PAGE_SIZE);
    return {
      events: shown.map(toAuditEvent),
      total: found[0]?.total_count ?? 0,
      nextAfter: found.length > AUDIT_EVENTS_PAGE_SIZE ? encodeCursor(shown[shown.length - 1]) : null,
    };
  }

  /** One event, for Log Detail. */
  async function getAuditEvent(eventId: string): Promise<AuditEvent> {
    const id = eventId.trim();
    if (!UUID_PATTERN.test(id)) throw validationError('eventId', 'Event ID is not valid.');

    let result;
    try {
      result = await client.rpc('admin_audit_events', { p_event_id: id.toLowerCase() });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    const row = ((result.data ?? []) as unknown as AuditEventRow[])[0];
    if (!row) {
      throw { code: 'NOT_FOUND', message: "This event can't be found.", retryable: false } satisfies AppError;
    }
    return toAuditEvent(row);
  }

  return { listAuditEvents, getAuditEvent };
}

const defaultAuditService = createAuditService(supabase);

export const { listAuditEvents, getAuditEvent } = defaultAuditService;
