import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';
import type { Enums } from '@/types/database';

// A farm's own volunteer opportunities (admin and volunteering plan entry
// 4.1; decisions 2026-11-15). The database enforces every rule here: only the
// owning, approved farm posts or changes one, and the terms lock while anyone
// is signed up. The checks below are for clearer messages.

export type OpportunityStatus = Enums<'volunteer_opportunity_status'>;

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
  createdAt: string;
  updatedAt: string;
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

type VolunteerServiceClient = Pick<typeof supabase, 'from' | 'rpc'>;

const OPPORTUNITY_COLUMNS =
  'id, title, description, capacity, start_at, end_at, status, token_amt, completion_requirements, safety_info, accessibility_features, accessibility_info, created_at, updated_at';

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

function encodeCursor(row: MyOpportunityRow): string {
  const cursor: ListCursor = { start_at: row.start_at, id: row.id };
  return encodeURIComponent(JSON.stringify(cursor));
}

function decodeCursor(value: string): ListCursor {
  try {
    const cursor = JSON.parse(decodeURIComponent(value)) as Partial<ListCursor>;
    if (typeof cursor.start_at !== 'string' || Number.isNaN(Date.parse(cursor.start_at))
      || typeof cursor.id !== 'string' || !UUID_PATTERN.test(cursor.id)) {
      throw new Error('Invalid cursor');
    }
    return { start_at: cursor.start_at, id: cursor.id.toLowerCase() };
  } catch {
    throw validationError({ before: 'That page of opportunities is no longer valid. Start again.' });
  }
}

function validId(value: string): string {
  const id = value.trim();
  if (!UUID_PATTERN.test(id)) throw validationError({ id: 'Opportunity ID is not valid.' });
  return id.toLowerCase();
}

/** Keeps mapError's code but gives the message this operation needs. */
function withMessages(error: unknown, messages: Partial<Record<AppError['code'], string>>, startField = false): AppError {
  const mapped = mapError(error);
  if (mapped.code === 'VALIDATION_FAILED' && startField && (error as { code?: string } | null)?.code === '22023') {
    return validationError({ startAt: START_IN_FUTURE });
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

  return { listMyOpportunities, postOpportunity, updateOpportunity, setAcceptingVolunteers, deleteOpportunity };
}

const defaultVolunteerService = createVolunteerService(supabase);

export const { listMyOpportunities, postOpportunity, updateOpportunity, setAcceptingVolunteers, deleteOpportunity } =
  defaultVolunteerService;
