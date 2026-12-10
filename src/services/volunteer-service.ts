import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';
import type { Enums } from '@/types/database';

// A farm's own volunteer opportunities (admin and volunteering plan entry
// 4.1; decisions 2026-11-15), and cancelling one (entry 4.3; decisions
// 2026-11-17). The database enforces every rule here: only the owning,
// approved farm posts, changes, or cancels one, the terms lock while anyone
// is signed up, and a cancelled one can't change. The checks below are for
// clearer messages.

export type OpportunityStatus = Enums<'volunteer_opportunity_status'>;
export type SignupStatus = Enums<'volunteer_signup_status'>;

export type AccessibilityFeature = 'wheelchair_accessible' | 'moderate_physical_activity' | 'outdoor_terrain';

/** The Create opportunity form's three choices, in its order. */
export const ACCESSIBILITY_FEATURES: { value: AccessibilityFeature; label: string }[] = [
  { value: 'wheelchair_accessible', label: 'Wheelchair accessible' },
  { value: 'moderate_physical_activity', label: 'Moderate physical activity' },
  { value: 'outdoor_terrain', label: 'Outdoor terrain' },
];

export const MAX_OPPORTUNITY_TITLE_LENGTH = 100;
export const MAX_OPPORTUNITY_TEXT_LENGTH = 1000;
export const MIN_OPPORTUNITY_CAPACITY = 1;
export const MAX_OPPORTUNITY_CAPACITY = 500;
/** Opportunities per page of the farm's list. */
export const MY_OPPORTUNITIES_PAGE_SIZE = 50;
/** Signups per page of the member's list. */
export const MY_SIGNUPS_PAGE_SIZE = 50;
/** Opportunities per page when a member finds them. */
export const FIND_OPPORTUNITIES_PAGE_SIZE = 20;
/** The farm's reason for marking a volunteer incomplete (decided 2026-11-15). */
export const MAX_INCOMPLETE_REASON_LENGTH = 500;
/** The farm's optional reason for cancelling, which its volunteers see (decided 2026-11-17). */
export const MAX_CANCEL_REASON_LENGTH = 500;

// The token column is a 32-bit integer.
const MAX_TOKEN_AMOUNT = 2147483647;

export interface OpportunityInput {
  title: string;
  description: string;
  capacity: number;
  /**
   * The start and end as instants (ISO 8601). The screen turns the date and
   * times the farm typed, in the farm's own zone, into these.
   */
  startAt: string;
  endAt: string;
  /** Tokens of this farm credited per completed signup. */
  tokenAmount: number;
  completionRequirements: string;
  safetyInfo: string;
  accessibilityFeatures: AccessibilityFeature[];
  accessibilityInfo: string;
}

export interface VolunteerOpportunity {
  id: string;
  title: string;
  description: string | null;
  capacity: number;
  startAt: string;
  endAt: string;
  status: OpportunityStatus;
  /** Worked out from the end time; ended isn't a stored state. */
  ended: boolean;
  tokenAmount: number;
  completionRequirements: string | null;
  safetyInfo: string | null;
  accessibilityFeatures: AccessibilityFeature[];
  accessibilityInfo: string | null;
  /** When the farm cancelled it, which is final; null if it hasn't. */
  cancelledAt: string | null;
  /** The farm's reason for cancelling, if it gave one. */
  cancelledReason: string | null;
  /** The current version of its terms: 1 when posted, one more for each change to a term (entry 5.4). */
  termsVersion: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * One version of an opportunity's disclosed terms (iteration plan 3B): the
 * schedule, tokens, completion requirements, safety, and accessibility. A
 * version never changes; a signup keeps the one its member accepted.
 */
export interface OpportunityTerms {
  opportunityId: string;
  version: number;
  startAt: string;
  endAt: string;
  tokenAmount: number;
  completionRequirements: string | null;
  safetyInfo: string | null;
  accessibilityFeatures: AccessibilityFeature[];
  accessibilityInfo: string | null;
  createdAt: string;
}

/** One of the farm's own opportunities, with what it needs from the signups. */
export interface MyOpportunity extends VolunteerOpportunity {
  /** Signups holding a spot: signed up or complete. */
  spotsTaken: number;
  full: boolean;
  /** Someone is signed up, so the tokens, date and times, and completion requirements can't change. */
  termsLocked: boolean;
  /** Nobody has ever signed up, so it can be deleted. */
  deletable: boolean;
}

export interface MyOpportunitiesPage {
  opportunities: MyOpportunity[];
  /** Pass as `before` for the next page; null when there are no more. */
  nextBefore: string | null;
}

/** A member's signup, as joining and withdrawing return it (entry 5.1). */
export interface Signup {
  id: string;
  opportunityId: string;
  status: SignupStatus;
  signedUpAt: string;
  cancelledAt: string | null;
  /** The farm's reason, when it marked the signup incomplete. */
  reasonIncomplete: string | null;
  /** The terms version the member accepted, and when. */
  termsVersion: number;
  termsAcceptedAt: string;
  /** When the farm marked it complete or incomplete, which is final; null until then. */
  decidedAt: string | null;
}

/**
 * Where a signup stands for the member (decided 2026-11-15), worked out from
 * its status, the opportunity's end, and whether the farm cancelled it
 * (decided 2026-11-17), not stored.
 */
export type SignupStanding = 'upcoming' | 'awaiting_confirmation' | 'completed' | 'not_completed' | 'cancelled_by_farm';

/** One of the member's own signups, for My volunteering. Withdrawn ones aren't listed. */
export interface MySignup {
  id: string;
  status: SignupStatus;
  standing: SignupStanding;
  signedUpAt: string;
  /** The farm's reason, when it marked the signup incomplete. */
  reasonIncomplete: string | null;
  /** The tokens credited for a completed signup; null until then. */
  tokensEarned: number | null;
  /** The terms version the member accepted, and when. */
  termsVersion: number;
  termsAcceptedAt: string;
  /** When the farm decided, which is final; null until then. */
  decidedAt: string | null;
  opportunity: {
    id: string;
    title: string;
    startAt: string;
    endAt: string;
    status: OpportunityStatus;
    /** The token amount of the terms the member accepted, which is what completing credits. */
    tokenAmount: number;
    /** When the farm cancelled it; null if it hasn't. */
    cancelledAt: string | null;
    /** The farm's reason for cancelling, if it gave one. */
    cancelledReason: string | null;
  };
  /**
   * The farm's public details, and the zone its times are shown in. The
   * public ID asks for its address and contact details while the signup is
   * open (api.md §6.25).
   */
  farm: { publicId: string; name: string; city: string | null; state: string | null; timeZone: string | null };
}

export interface MySignupsPage {
  signups: MySignup[];
  /** Pass as `before` for the next page; null when there are no more. */
  nextBefore: string | null;
}

/**
 * An opportunity a community member can find (entry 5.2): upcoming and
 * accepting volunteers, from an approved, listed farm. Full ones are listed
 * too. Public fields only.
 */
export interface FoundOpportunity {
  id: string;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string;
  tokenAmount: number;
  capacity: number;
  spotsLeft: number;
  /** Worked out by the server when read; joining checks again. */
  full: boolean;
  completionRequirements: string | null;
  safetyInfo: string | null;
  accessibilityFeatures: AccessibilityFeature[];
  accessibilityInfo: string | null;
  /** The version these terms are. Joining sends it back, to accept exactly them. */
  termsVersion: number;
  /** The farm's public details, and the zone its times are shown in. */
  farm: { publicId: string; name: string; city: string | null; state: string | null; timeZone: string | null };
  /** The caller's active signup, for Withdraw; null when they aren't signed up. */
  mySignupId: string | null;
}

export interface FoundOpportunitiesPage {
  opportunities: FoundOpportunity[];
  /** Pass as `after` for the next page; null when there are no more. */
  nextAfter: string | null;
}

/**
 * One volunteer on a farm's own opportunity: the name and status (decided
 * 2026-11-15), the terms version they accepted, and when the farm decided.
 */
export interface OpportunityVolunteer {
  signupId: string;
  name: string;
  status: SignupStatus;
  signedUpAt: string;
  termsVersion: number;
  termsAcceptedAt: string;
  decidedAt: string | null;
}

type VolunteerServiceClient = Pick<typeof supabase, 'from' | 'rpc'>;

type SignupRow = {
  id: string;
  volunteer_opportunity_id: string;
  status: SignupStatus;
  signed_up_at: string;
  cancelled_at: string | null;
  reason_incomplete: string | null;
  terms_version: number;
  terms_accepted_at: string;
  decided_at?: string | null;
};

type MySignupRow = {
  id: string;
  status: SignupStatus;
  signed_up_at: string;
  reason_incomplete: string | null;
  opportunity_id: string;
  title: string;
  start_at: string;
  end_at: string;
  opportunity_status: OpportunityStatus;
  token_amt: number;
  farm_name: string;
  farm_city: string | null;
  farm_state: string | null;
  farm_time_zone: string | null;
  farm_public_id: string;
  tokens_earned: number | null;
  opportunity_cancelled_at?: string | null;
  opportunity_cancelled_reason?: string | null;
  terms_version: number;
  terms_accepted_at: string;
  decided_at: string | null;
};

type VolunteerRow = {
  signup_id: string;
  name: string;
  status: SignupStatus;
  signed_up_at: string;
  terms_version: number;
  terms_accepted_at: string;
  decided_at: string | null;
};

type TermsRow = {
  volunteer_opportunity_id: string;
  version: number;
  start_at: string;
  end_at: string;
  token_amt: number;
  completion_requirements: string | null;
  safety_info: string | null;
  accessibility_features: string[];
  accessibility_info: string | null;
  created_at: string;
};

type FoundOpportunityRow = {
  id: string;
  title: string;
  description: string | null;
  start_at: string;
  end_at: string;
  token_amt: number;
  capacity: number;
  spots_left: number;
  is_full: boolean;
  completion_requirements: string | null;
  safety_info: string | null;
  accessibility_features: string[];
  accessibility_info: string | null;
  farm_public_id: string;
  farm_name: string;
  farm_city: string | null;
  farm_state: string | null;
  farm_time_zone: string | null;
  terms_version: number;
  my_signup_id: string | null;
};

const OPPORTUNITY_COLUMNS =
  'id, title, description, capacity, start_at, end_at, status, token_amt, completion_requirements, safety_info, accessibility_features, accessibility_info, cancelled_at, cancelled_reason, terms_version, created_at, updated_at';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FEATURE_VALUES = new Set<string>(ACCESSIBILITY_FEATURES.map((feature) => feature.value));

type OpportunityRow = {
  id: string;
  title: string;
  description: string | null;
  capacity: number;
  start_at: string;
  end_at: string;
  status: OpportunityStatus;
  token_amt: number;
  completion_requirements: string | null;
  safety_info: string | null;
  accessibility_features: string[];
  accessibility_info: string | null;
  cancelled_at?: string | null;
  cancelled_reason?: string | null;
  terms_version: number;
  created_at: string;
  updated_at: string;
};

type MyOpportunityRow = OpportunityRow & {
  spots_taken: number;
  terms_locked: boolean;
  deletable: boolean;
};

type OpportunityFields = {
  title: string;
  description: string | null;
  capacity: number;
  start_at: string;
  end_at: string;
  token_amt: number;
  completion_requirements: string | null;
  safety_info: string | null;
  accessibility_features: AccessibilityFeature[];
  accessibility_info: string | null;
};

// `start_at` stays the database's own text in the cursor, so its microseconds
// survive and the next page starts exactly after the last row.
type ListCursor = { start_at: string; id: string };

const START_IN_FUTURE = 'The start must be in the future.';
const LOCKED_TERMS =
  "People have signed up, so the tokens, date and times, and completion requirements can't change, and capacity can't go below the number signed up.";
const NOT_FOUND = "This opportunity couldn't be found.";
const CANCELLED = "This opportunity was cancelled, so it can't be changed.";

function validationError(fieldErrors: Record<string, string>): AppError {
  const messages = Object.values(fieldErrors);
  return {
    code: 'VALIDATION_FAILED',
    message: messages.length === 1 ? messages[0] : 'Please check the highlighted fields.',
    fieldErrors,
    retryable: false,
  };
}

function optionalText(value: string): string | null {
  return value.trim() || null;
}

/** The fields to save, or a validation error naming each field that's wrong. */
function toFields(input: OpportunityInput, options: { requireFutureStart: boolean }): OpportunityFields {
  const errors: Record<string, string> = {};
  const title = input.title.trim();
  if (!title) errors.title = 'Add a title.';
  else if (title.length > MAX_OPPORTUNITY_TITLE_LENGTH) errors.title = `The title must be ${MAX_OPPORTUNITY_TITLE_LENGTH} characters or fewer.`;

  for (const key of ['description', 'completionRequirements', 'safetyInfo', 'accessibilityInfo'] as const) {
    if (input[key].trim().length > MAX_OPPORTUNITY_TEXT_LENGTH) {
      errors[key] = `This must be ${MAX_OPPORTUNITY_TEXT_LENGTH.toLocaleString('en-US')} characters or fewer.`;
    }
  }

  if (!Number.isInteger(input.capacity) || input.capacity < MIN_OPPORTUNITY_CAPACITY || input.capacity > MAX_OPPORTUNITY_CAPACITY) {
    errors.capacity = `Capacity must be a whole number from ${MIN_OPPORTUNITY_CAPACITY} to ${MAX_OPPORTUNITY_CAPACITY}.`;
  }
  if (!Number.isInteger(input.tokenAmount) || input.tokenAmount < 0 || input.tokenAmount > MAX_TOKEN_AMOUNT) {
    errors.tokenAmount = 'Tokens must be a whole number, 0 or more.';
  }

  const start = Date.parse(input.startAt);
  const end = Date.parse(input.endAt);
  if (Number.isNaN(start)) errors.startAt = 'Add a start date and time.';
  else if (options.requireFutureStart && start <= Date.now()) errors.startAt = START_IN_FUTURE;
  if (Number.isNaN(end)) errors.endAt = 'Add an end time.';
  else if (!Number.isNaN(start) && end <= start) errors.endAt = 'The end must be after the start.';

  if (input.accessibilityFeatures.some((feature) => !FEATURE_VALUES.has(feature))) {
    errors.accessibilityFeatures = 'Choose from the listed accessibility options.';
  }

  if (Object.keys(errors).length > 0) throw validationError(errors);

  return {
    title,
    description: optionalText(input.description),
    capacity: input.capacity,
    start_at: new Date(start).toISOString(),
    end_at: new Date(end).toISOString(),
    token_amt: input.tokenAmount,
    completion_requirements: optionalText(input.completionRequirements),
    safety_info: optionalText(input.safetyInfo),
    // In the form's order, each once.
    accessibility_features: ACCESSIBILITY_FEATURES.map((feature) => feature.value)
      .filter((value) => input.accessibilityFeatures.includes(value)),
    accessibility_info: optionalText(input.accessibilityInfo),
  };
}

function toOpportunity(row: OpportunityRow): VolunteerOpportunity {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    capacity: row.capacity,
    startAt: row.start_at,
    endAt: row.end_at,
    status: row.status,
    ended: Date.parse(row.end_at) <= Date.now(),
    tokenAmount: row.token_amt,
    completionRequirements: row.completion_requirements,
    safetyInfo: row.safety_info,
    accessibilityFeatures: row.accessibility_features.filter((value): value is AccessibilityFeature => FEATURE_VALUES.has(value)),
    accessibilityInfo: row.accessibility_info,
    cancelledAt: row.cancelled_at ?? null,
    cancelledReason: row.cancelled_reason ?? null,
    termsVersion: row.terms_version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toMyOpportunity(row: MyOpportunityRow): MyOpportunity {
  return {
    ...toOpportunity(row),
    spotsTaken: row.spots_taken,
    full: row.spots_taken >= row.capacity,
    termsLocked: row.terms_locked,
    deletable: row.deletable,
  };
}

function encodeCursor(row: { start_at: string; id: string }): string {
  const cursor: ListCursor = { start_at: row.start_at, id: row.id };
  return encodeURIComponent(JSON.stringify(cursor));
}

function decodeCursor(
  value: string,
  message = 'That page of opportunities is no longer valid. Start again.',
  field: 'before' | 'after' = 'before',
): ListCursor {
  try {
    const cursor = JSON.parse(decodeURIComponent(value)) as Partial<ListCursor>;
    if (typeof cursor.start_at !== 'string' || Number.isNaN(Date.parse(cursor.start_at))
      || typeof cursor.id !== 'string' || !UUID_PATTERN.test(cursor.id)) {
      throw new Error('Invalid cursor');
    }
    return { start_at: cursor.start_at, id: cursor.id.toLowerCase() };
  } catch {
    throw validationError({ [field]: message });
  }
}

function validId(value: string, label = 'Opportunity'): string {
  const id = value.trim();
  if (!UUID_PATTERN.test(id)) throw validationError({ id: `${label} ID is not valid.` });
  return id.toLowerCase();
}

function toSignup(row: SignupRow): Signup {
  return {
    id: row.id,
    opportunityId: row.volunteer_opportunity_id,
    status: row.status,
    signedUpAt: row.signed_up_at,
    cancelledAt: row.cancelled_at,
    reasonIncomplete: row.reason_incomplete ?? null,
    termsVersion: row.terms_version,
    termsAcceptedAt: row.terms_accepted_at,
    decidedAt: row.decided_at ?? null,
  };
}

function toTerms(row: TermsRow): OpportunityTerms {
  return {
    opportunityId: row.volunteer_opportunity_id,
    version: row.version,
    startAt: row.start_at,
    endAt: row.end_at,
    tokenAmount: row.token_amt,
    completionRequirements: row.completion_requirements,
    safetyInfo: row.safety_info,
    accessibilityFeatures: row.accessibility_features.filter((value): value is AccessibilityFeature => FEATURE_VALUES.has(value)),
    accessibilityInfo: row.accessibility_info,
    createdAt: row.created_at,
  };
}

function validVersion(value: number): number {
  if (!Number.isInteger(value) || value < 1) throw validationError({ termsVersion: 'Terms version is not valid.' });
  return value;
}

function standingOf(status: SignupStatus, endAt: string, cancelledAt: string | null): SignupStanding {
  if (status === 'complete') return 'completed';
  if (status === 'incomplete') return 'not_completed';
  if (cancelledAt) return 'cancelled_by_farm';
  return Date.parse(endAt) <= Date.now() ? 'awaiting_confirmation' : 'upcoming';
}

function toFoundOpportunity(row: FoundOpportunityRow): FoundOpportunity {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    startAt: row.start_at,
    endAt: row.end_at,
    tokenAmount: row.token_amt,
    capacity: row.capacity,
    spotsLeft: row.spots_left,
    full: row.is_full,
    completionRequirements: row.completion_requirements,
    safetyInfo: row.safety_info,
    accessibilityFeatures: row.accessibility_features.filter((value): value is AccessibilityFeature => FEATURE_VALUES.has(value)),
    accessibilityInfo: row.accessibility_info,
    termsVersion: row.terms_version,
    farm: {
      publicId: row.farm_public_id,
      name: row.farm_name,
      city: row.farm_city,
      state: row.farm_state,
      timeZone: row.farm_time_zone,
    },
    mySignupId: row.my_signup_id,
  };
}

function toMySignup(row: MySignupRow): MySignup {
  return {
    id: row.id,
    status: row.status,
    standing: standingOf(row.status, row.end_at, row.opportunity_cancelled_at ?? null),
    signedUpAt: row.signed_up_at,
    reasonIncomplete: row.reason_incomplete,
    tokensEarned: row.tokens_earned ?? null,
    termsVersion: row.terms_version,
    termsAcceptedAt: row.terms_accepted_at,
    decidedAt: row.decided_at,
    opportunity: {
      id: row.opportunity_id,
      title: row.title,
      startAt: row.start_at,
      endAt: row.end_at,
      status: row.opportunity_status,
      tokenAmount: row.token_amt,
      cancelledAt: row.opportunity_cancelled_at ?? null,
      cancelledReason: row.opportunity_cancelled_reason ?? null,
    },
    farm: { publicId: row.farm_public_id, name: row.farm_name, city: row.farm_city, state: row.farm_state, timeZone: row.farm_time_zone },
  };
}

/** Keeps mapError's code but gives the message this operation needs. */
function withMessages(error: unknown, messages: Partial<Record<AppError['code'], string>>, startField = false): AppError {
  const mapped = mapError(error);
  if (mapped.code === 'VALIDATION_FAILED' && startField && (error as { code?: string } | null)?.code === '22023') {
    return validationError({ startAt: START_IN_FUTURE });
  }
  // Every change to a cancelled opportunity is refused with this one message.
  if (mapped.code === 'INVALID_STATE_TRANSITION' && /was cancelled/.test((error as { message?: string } | null)?.message ?? '')) {
    return { ...mapped, message: CANCELLED };
  }
  const message = messages[mapped.code];
  return message ? { ...mapped, message } : mapped;
}

export function createVolunteerService(client: VolunteerServiceClient) {
  /** The farm's own opportunities, latest start first, a page at a time. */
  async function listMyOpportunities(options: { before?: string } = {}): Promise<MyOpportunitiesPage> {
    const cursor = options.before ? decodeCursor(options.before) : undefined;

    let result;
    try {
      result = await client.rpc('my_volunteer_opportunities', {
        p_limit: MY_OPPORTUNITIES_PAGE_SIZE + 1,
        p_before_start_at: cursor?.start_at,
        p_before_id: cursor?.id,
      });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    const rows = (result.data ?? []) as unknown as MyOpportunityRow[];
    const shown = rows.slice(0, MY_OPPORTUNITIES_PAGE_SIZE);
    return {
      opportunities: shown.map(toMyOpportunity),
      nextBefore: rows.length > MY_OPPORTUNITIES_PAGE_SIZE ? encodeCursor(shown[shown.length - 1]) : null,
    };
  }

  /** Posts an opportunity at once; there are no drafts. Approved farms only. */
  async function postOpportunity(input: OpportunityInput): Promise<VolunteerOpportunity> {
    const fields = toFields(input, { requireFutureStart: true });
    const notApproved = 'Your farm must be approved before it can post volunteer opportunities.';

    try {
      const farm = await client.from('farms').select('id').maybeSingle();
      if (farm.error) throw farm.error;
      if (!farm.data) throw { code: '42501' };

      const result = await client
        .from('volunteer_opportunities')
        .insert({ farm_id: farm.data.id, ...fields })
        .select(OPPORTUNITY_COLUMNS)
        .single();
      if (result.error) throw result.error;
      return toOpportunity(result.data as unknown as OpportunityRow);
    } catch (error) {
      throw withMessages(error, { FORBIDDEN: notApproved }, true);
    }
  }

  /**
   * Saves every editable field. While anyone is signed up, the database
   * refuses changes to the locked terms (`INVALID_STATE_TRANSITION`).
   */
  async function updateOpportunity(id: string, input: OpportunityInput): Promise<VolunteerOpportunity> {
    const opportunityId = validId(id);
    // An opportunity already under way keeps its start; the database refuses a
    // past start only when the schedule changes.
    const fields = toFields(input, { requireFutureStart: false });

    try {
      const result = await client
        .from('volunteer_opportunities')
        .update(fields)
        .eq('id', opportunityId)
        .select(OPPORTUNITY_COLUMNS)
        .single();
      if (result.error) throw result.error;
      return toOpportunity(result.data as unknown as OpportunityRow);
    } catch (error) {
      throw withMessages(error, { INVALID_STATE_TRANSITION: LOCKED_TERMS, NOT_FOUND }, true);
    }
  }

  /** Stops or restarts accepting volunteers. */
  async function setAcceptingVolunteers(id: string, accepting: boolean): Promise<VolunteerOpportunity> {
    const opportunityId = validId(id);
    const status: OpportunityStatus = accepting ? 'accepting_volunteers' : 'not_accepting_volunteers';

    try {
      const result = await client
        .from('volunteer_opportunities')
        .update({ status })
        .eq('id', opportunityId)
        .select(OPPORTUNITY_COLUMNS)
        .single();
      if (result.error) throw result.error;
      return toOpportunity(result.data as unknown as OpportunityRow);
    } catch (error) {
      throw withMessages(error, { NOT_FOUND });
    }
  }

  /** Deletes an opportunity nobody has ever signed up for. */
  async function deleteOpportunity(id: string): Promise<void> {
    const opportunityId = validId(id);

    let result;
    try {
      result = await client.from('volunteer_opportunities').delete().eq('id', opportunityId).select('id');
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      throw withMessages(result.error, {
        INVALID_STATE_TRANSITION: "People have signed up for this opportunity, so it can't be deleted. Stop accepting volunteers instead.",
      });
    }
    if (!result.data?.length) {
      throw { code: 'NOT_FOUND', message: NOT_FOUND, retryable: false } satisfies AppError;
    }
  }

  /**
   * Cancels one of the farm's opportunities before it starts, with an
   * optional reason its volunteers see (api.md §6.13). It's final: it stops
   * accepting volunteers and can't be edited, reopened, or marked, and its
   * signups are kept, shown to the volunteers as cancelled by the farm.
   * Cancelling again returns it unchanged.
   */
  async function cancelOpportunity(id: string, reason?: string): Promise<VolunteerOpportunity> {
    const opportunityId = validId(id);
    const trimmed = reason?.trim() ?? '';
    if (trimmed.length > MAX_CANCEL_REASON_LENGTH) {
      throw validationError({ reason: `The reason must be ${MAX_CANCEL_REASON_LENGTH} characters or fewer.` });
    }

    let result;
    try {
      result = await client.rpc('cancel_volunteer_opportunity', {
        p_opportunity_id: opportunityId,
        ...(trimmed && { p_reason: trimmed }),
      });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      throw withMessages(result.error, {
        FORBIDDEN: NOT_FOUND,
        INVALID_STATE_TRANSITION: "This opportunity has already started, so it can't be cancelled.",
      });
    }
    return toOpportunity(result.data as unknown as OpportunityRow);
  }

  /**
   * A community member joins an opportunity (api.md §6.4), accepting the
   * terms version they were shown (`termsVersion` from `findOpportunities`).
   * If the farm has changed the terms since, joining is refused (`CONFLICT`)
   * so the member can read them again. Joining again returns the same signup;
   * after a withdrawal it reuses it, with the version accepted now, if
   * there's room.
   */
  async function joinOpportunity(opportunityId: string, termsVersion: number): Promise<Signup> {
    const id = validId(opportunityId);
    const version = validVersion(termsVersion);

    let result;
    try {
      result = await client.rpc('join_volunteer_opportunity', { p_opportunity_id: id, p_terms_version: version });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      throw withMessages(result.error, {
        FORBIDDEN: "This opportunity isn't available to join.",
        INVALID_STATE_TRANSITION: 'Signups for this opportunity are closed.',
        CONFLICT: 'The farm has changed the terms since you opened this opportunity. Review them, then sign up again.',
      });
    }
    return toSignup(result.data as unknown as SignupRow);
  }

  /** The member withdraws their own signup before the opportunity starts (api.md §6.5). */
  async function withdrawSignup(signupId: string): Promise<Signup> {
    const id = validId(signupId, 'Signup');

    let result;
    try {
      result = await client.rpc('withdraw_volunteer_signup', { p_signup_id: id });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      throw withMessages(result.error, {
        FORBIDDEN: "This signup couldn't be found.",
        INVALID_STATE_TRANSITION: "You can't withdraw once the opportunity has started, or the farm has marked your signup or cancelled the opportunity.",
      });
    }
    return toSignup(result.data as unknown as SignupRow);
  }

  /** The member's own signups for My volunteering, latest start first, a page at a time. */
  async function listMySignups(options: { before?: string } = {}): Promise<MySignupsPage> {
    const cursor = options.before
      ? decodeCursor(options.before, 'That page of signups is no longer valid. Start again.')
      : undefined;

    let result;
    try {
      result = await client.rpc('my_volunteer_signups', {
        p_limit: MY_SIGNUPS_PAGE_SIZE + 1,
        p_before_start_at: cursor?.start_at,
        p_before_id: cursor?.id,
      });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    const rows = (result.data ?? []) as unknown as MySignupRow[];
    const shown = rows.slice(0, MY_SIGNUPS_PAGE_SIZE);
    const last = shown[shown.length - 1];
    return {
      signups: shown.map(toMySignup),
      nextBefore: rows.length > MY_SIGNUPS_PAGE_SIZE ? encodeCursor({ start_at: last.start_at, id: last.id }) : null,
    };
  }

  /**
   * Opportunities a community member can join, soonest first, a page at a
   * time (api.md §5.3). `farmPublicId` narrows them to one farm, for farm
   * detail. Other roles get none.
   */
  async function findOpportunities(options: { farmPublicId?: string; after?: string } = {}): Promise<FoundOpportunitiesPage> {
    const farmPublicId = options.farmPublicId ? validId(options.farmPublicId, 'Farm') : undefined;
    const cursor = options.after
      ? decodeCursor(options.after, 'That page of opportunities is no longer valid. Start again.', 'after')
      : undefined;

    let result;
    try {
      result = await client.rpc('list_volunteer_opportunities', {
        p_farm_public_id: farmPublicId,
        p_limit: FIND_OPPORTUNITIES_PAGE_SIZE + 1,
        p_after_start_at: cursor?.start_at,
        p_after_id: cursor?.id,
      });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    const rows = (result.data ?? []) as unknown as FoundOpportunityRow[];
    const shown = rows.slice(0, FIND_OPPORTUNITIES_PAGE_SIZE);
    const last = shown[shown.length - 1];
    return {
      opportunities: shown.map(toFoundOpportunity),
      nextAfter: rows.length > FIND_OPPORTUNITIES_PAGE_SIZE ? encodeCursor({ start_at: last.start_at, id: last.id }) : null,
    };
  }

  async function verifyCompletion(signupId: string, outcome: 'complete' | 'incomplete', reason?: string): Promise<Signup> {
    const id = validId(signupId, 'Signup');

    let result;
    try {
      result = await client.rpc('verify_volunteer_completion', {
        p_signup_id: id,
        p_outcome: outcome,
        ...(reason !== undefined && { p_reason: reason }),
      });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      const mapped = withMessages(result.error, { FORBIDDEN: "This signup couldn't be found." });
      // The database's message says which rule applies: not started yet,
      // withdrawn, or already marked. It's written to be shown.
      const message = (result.error as { message?: string }).message;
      if (mapped.code === 'INVALID_STATE_TRANSITION' && message) throw { ...mapped, message: `${message}.` };
      throw mapped;
    }
    return toSignup(result.data as unknown as SignupRow);
  }

  /**
   * The owning farm marks a volunteer complete, from the opportunity's start
   * onward (api.md §6.6). It's final, and credits once the token amount of
   * the terms the volunteer accepted; completing again returns the signup
   * unchanged.
   */
  async function completeSignup(signupId: string): Promise<Signup> {
    return verifyCompletion(signupId, 'complete');
  }

  /**
   * The owning farm marks a volunteer incomplete, with a reason the volunteer
   * sees. It's final, like complete (iteration plan 3C, decided 2026-11-17),
   * and credits nothing; repeating it with the same reason returns the signup
   * unchanged.
   */
  async function markSignupIncomplete(signupId: string, reason: string): Promise<Signup> {
    const trimmed = reason.trim();
    if (!trimmed) throw validationError({ reason: 'Give a reason. The volunteer will see it.' });
    if (trimmed.length > MAX_INCOMPLETE_REASON_LENGTH) {
      throw validationError({ reason: `The reason must be ${MAX_INCOMPLETE_REASON_LENGTH} characters or fewer.` });
    }
    return verifyCompletion(signupId, 'incomplete', trimmed);
  }

  /** The volunteers on one of the farm's own opportunities, in sign-up order. */
  async function listOpportunityVolunteers(opportunityId: string): Promise<OpportunityVolunteer[]> {
    const id = validId(opportunityId);

    let result;
    try {
      result = await client.rpc('opportunity_volunteers', { p_opportunity_id: id });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw withMessages(result.error, { FORBIDDEN: NOT_FOUND });
    return ((result.data ?? []) as unknown as VolunteerRow[]).map((row) => ({
      signupId: row.signup_id,
      name: row.name,
      status: row.status,
      signedUpAt: row.signed_up_at,
      termsVersion: row.terms_version,
      termsAcceptedAt: row.terms_accepted_at,
      decidedAt: row.decided_at,
    }));
  }

  /**
   * One version of an opportunity's terms: any version, for the owning farm;
   * the version their signup accepted, for a member (api.md §6.4).
   */
  async function getOpportunityTerms(opportunityId: string, version: number): Promise<OpportunityTerms> {
    const id = validId(opportunityId);
    const termsVersion = validVersion(version);

    let result;
    try {
      result = await client.rpc('volunteer_opportunity_terms_version', { p_opportunity_id: id, p_version: termsVersion });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw withMessages(result.error, { FORBIDDEN: "These terms couldn't be found." });
    return toTerms(result.data as unknown as TermsRow);
  }

  return {
    listMyOpportunities,
    postOpportunity,
    updateOpportunity,
    setAcceptingVolunteers,
    deleteOpportunity,
    cancelOpportunity,
    joinOpportunity,
    withdrawSignup,
    listMySignups,
    findOpportunities,
    listOpportunityVolunteers,
    getOpportunityTerms,
    completeSignup,
    markSignupIncomplete,
  };
}

const defaultVolunteerService = createVolunteerService(supabase);

export const {
  listMyOpportunities,
  postOpportunity,
  updateOpportunity,
  setAcceptingVolunteers,
  deleteOpportunity,
  cancelOpportunity,
  joinOpportunity,
  withdrawSignup,
  listMySignups,
  findOpportunities,
  listOpportunityVolunteers,
  getOpportunityTerms,
  completeSignup,
  markSignupIncomplete,
} = defaultVolunteerService;
