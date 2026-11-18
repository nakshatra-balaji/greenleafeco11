import { supabase } from '@/lib/supabase';
import type { Criterion, EvidenceField, EvidenceFieldType } from '@/services/criteria-service';
import type {
  EvidenceAnswer,
  EvidenceSubmission,
  ReviewDecisionOutcome,
} from '@/services/evidence-service';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';
import type { Enums, Tables } from '@/types/database';

export type ReviewOutcome = Enums<'review_decision_outcome'>;

export interface ReviewFarm {
  name: string;
  city: string | null;
  state: string | null;
}

export interface ReviewDecision {
  id: string;
  submissionId: string;
  reviewerId: string;
  outcome: ReviewOutcome;
  reason: string | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActiveReview {
  id: string;
  reviewerId: string;
  /** The holder's name, for "In review by {name}"; null if it couldn't be read. */
  reviewerName: string | null;
  heldByCurrentReviewer: boolean;
  startedAt: string;
}

export interface ReviewQueueItem {
  id: string;
  criterionId: string;
  criterionName: string;
  farm: ReviewFarm;
  submittedAt: string;
  resubmitted: boolean;
  activeReview: ActiveReview | null;
}

export interface ReviewStats {
  pending: number;
  awaitingFarm: number;
  reviewedThisWeek: number;
}

export interface ReviewSubmissionDetail extends EvidenceSubmission {
  criterion: Criterion;
  farm: ReviewFarm;
  answers: EvidenceAnswer[];
  decisions: ReviewDecision[];
  activeReview: ActiveReview | null;
}

export interface ReviewHistoryItem {
  id: string;
  submissionId: string;
  criterionId: string;
  criterionName: string;
  farm: ReviewFarm;
  outcome: ReviewDecisionOutcome;
  reason: string | null;
  decidedAt: string;
}

export interface RecordReviewDecisionInput {
  outcome: ReviewDecisionOutcome;
  reason?: string | null;
}

export interface ReviewServiceOptions {
  now?: () => Date;
}

type ReviewServiceClient = {
  auth: Pick<typeof supabase.auth, 'getUser'>;
  from: typeof supabase.from;
  rpc: typeof supabase.rpc;
};

type SubmissionRow = Pick<
  Tables<'evidence_submissions'>,
  | 'id'
  | 'farm_id'
  | 'criteria_id'
  | 'status'
  | 'criteria_version'
  | 'summary'
  | 'submitted_at'
  | 'created_at'
  | 'updated_at'
>;

type DecisionRow = Pick<
  Tables<'review_decisions'>,
  | 'id'
  | 'evidence_submission_id'
  | 'reviewer_id'
  | 'decision'
  | 'reason'
  | 'submitted_at'
  | 'created_at'
  | 'updated_at'
>;

type EvidenceFieldRow = Pick<
  Tables<'evidence_fields'>,
  'id' | 'label' | 'field_type' | 'required' | 'position' | 'help_text'
>;

type CriterionRow = Pick<
  Tables<'criteria'>,
  'id' | 'name' | 'description' | 'rubric' | 'version' | 'badge_type_id'
> & { evidence_fields: EvidenceFieldRow[] };

type AnswerRow = Pick<
  Tables<'evidence_submission_fields'>,
  'evidence_field_id' | 'text_value' | 'date_value' | 'description' | 'path'
>;

type FarmDetailsRow = {
  evidence_submission_id: string;
  farm_name: string;
  address_city: string | null;
  address_state: string | null;
};

type HolderRow = {
  evidence_submission_id: string;
  reviewer_id: string;
  reviewer_name: string;
};

type QueueRow = Pick<SubmissionRow, 'id' | 'criteria_id' | 'submitted_at'> & {
  criterion: { name: string } | null;
  decisions: DecisionRow[];
};

type DetailRow = SubmissionRow & {
  criterion: CriterionRow | null;
  answers: AnswerRow[];
  decisions: DecisionRow[];
};

type HistoryRow = DecisionRow & {
  submission: {
    id: string;
    criteria_id: string;
    criterion: { name: string } | null;
  } | null;
};

const QUEUE_COLUMNS =
  'id, criteria_id, submitted_at, criterion:criteria_id(name), decisions:review_decisions(id, evidence_submission_id, reviewer_id, decision, reason, submitted_at, created_at, updated_at)';
const DETAIL_COLUMNS =
  'id, farm_id, criteria_id, status, criteria_version, summary, submitted_at, created_at, updated_at, criterion:criteria_id(id, name, description, rubric, version, badge_type_id, evidence_fields(id, label, field_type, required, position, help_text)), answers:evidence_submission_fields(evidence_field_id, text_value, date_value, description, path), decisions:review_decisions(id, evidence_submission_id, reviewer_id, decision, reason, submitted_at, created_at, updated_at)';
const HISTORY_COLUMNS =
  'id, evidence_submission_id, reviewer_id, decision, reason, submitted_at, created_at, updated_at, submission:evidence_submission_id(id, criteria_id, criterion:criteria_id(name))';

const authRequiredError: AppError = {
  code: 'AUTH_REQUIRED',
  message: 'Please sign in to continue.',
  retryable: false,
};

const missingSubmissionError: AppError = {
  code: 'NOT_FOUND',
  message: 'That evidence submission could not be found.',
  retryable: false,
};

const missingFarmDetailsError: AppError = {
  code: 'NOT_FOUND',
  message: 'The submitting farm could not be found.',
  retryable: false,
};

function validationError(message: string): AppError {
  return { code: 'VALIDATION_FAILED', message, retryable: false };
}

function toSubmission(row: SubmissionRow): EvidenceSubmission {
  return {
    id: row.id,
    farmId: row.farm_id,
    criterionId: row.criteria_id,
    status: row.status,
    criteriaVersion: row.criteria_version,
    summary: row.summary,
    submittedAt: row.submitted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toEvidenceField(row: EvidenceFieldRow): EvidenceField {
  return {
    id: row.id,
    label: row.label,
    fieldType: row.field_type as EvidenceFieldType,
    required: row.required,
    position: row.position,
    helpText: row.help_text,
  };
}

function toCriterion(row: CriterionRow): Criterion {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    rubric: row.rubric,
    version: row.version,
    badgeTypeId: row.badge_type_id,
    fields: row.evidence_fields
      .map(toEvidenceField)
      .sort((left, right) => left.position - right.position),
  };
}

function toAnswer(row: AnswerRow): EvidenceAnswer {
  return {
    fieldId: row.evidence_field_id,
    textValue: row.text_value,
    dateValue: row.date_value,
    description: row.description,
    path: row.path,
  };
}

function toDecision(row: DecisionRow): ReviewDecision {
  return {
    id: row.id,
    submissionId: row.evidence_submission_id,
    reviewerId: row.reviewer_id,
    outcome: row.decision,
    reason: row.reason,
    submittedAt: row.submitted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function activeDecision(decisions: DecisionRow[]): DecisionRow | undefined {
  return decisions.find((decision) => decision.decision === 'in_progress');
}

function toActiveReview(
  decisions: DecisionRow[],
  currentReviewerId: string,
  holderNames: Map<string, string>
): ActiveReview | null {
  const active = activeDecision(decisions);
  if (!active) return null;

  return {
    id: active.id,
    reviewerId: active.reviewer_id,
    reviewerName: holderNames.get(active.reviewer_id) ?? null,
    heldByCurrentReviewer: active.reviewer_id === currentReviewerId,
    startedAt: active.created_at,
  };
}

function toFarm(row: FarmDetailsRow): ReviewFarm {
  return {
    name: row.farm_name,
    city: row.address_city,
    state: row.address_state,
  };
}

export function createReviewService(
  client: ReviewServiceClient,
  options: ReviewServiceOptions = {}
) {
  const now = options.now ?? (() => new Date());

  async function currentReviewerId(): Promise<string> {
    let result;

    try {
      result = await client.auth.getUser();
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    if (!result.data.user) throw authRequiredError;
    return result.data.user.id;
  }

  async function farmDetails(submissionIds: string[]): Promise<Map<string, ReviewFarm>> {
    if (submissionIds.length === 0) return new Map();

    let result;
    try {
      result = await client.rpc('submission_farm_details', {
        p_submission_ids: submissionIds,
      });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    const rows = (result.data ?? []) as FarmDetailsRow[];
    return new Map(rows.map((row) => [row.evidence_submission_id, toFarm(row)]));
  }

  // The names of the reviewers holding reviews on these submissions, by
  // reviewer id (review_holders; profiles are readable only by their owner).
  async function holderNames(submissionIds: string[]): Promise<Map<string, string>> {
    if (submissionIds.length === 0) return new Map();

    let result;
    try {
      result = await client.rpc('review_holders', { p_submission_ids: submissionIds });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    const rows = (result.data ?? []) as HolderRow[];
    return new Map(rows.map((row) => [row.reviewer_id, row.reviewer_name]));
  }

  async function listQueue(): Promise<ReviewQueueItem[]> {
    const reviewerId = await currentReviewerId();
    let result;

    try {
      result = await client
        .from('evidence_submissions')
        .select(QUEUE_COLUMNS)
        .eq('status', 'submitted')
        .order('submitted_at', { ascending: true });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    const rows = (result.data ?? []) as unknown as QueueRow[];
    const [farms, holders] = await Promise.all([
      farmDetails(rows.map((row) => row.id)),
      holderNames(rows.filter((row) => activeDecision(row.decisions)).map((row) => row.id)),
    ]);

    return rows.map((row) => {
      const farm = farms.get(row.id);
      if (!farm) throw missingFarmDetailsError;
      if (!row.submitted_at) throw missingSubmissionError;

      return {
        id: row.id,
        criterionId: row.criteria_id,
        criterionName: row.criterion?.name ?? 'Criterion unavailable',
        farm,
        submittedAt: row.submitted_at,
        resubmitted: row.decisions.some(
          (decision) => decision.decision === 'requires_clarification'
        ),
        activeReview: toActiveReview(row.decisions, reviewerId, holders),
      };
    });
  }

  async function getStats(): Promise<ReviewStats> {
    const reviewerId = await currentReviewerId();
    let submissionResult;
    let reviewResult;
    const weekAgo = new Date(now().getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

    try {
      submissionResult = await client
        .from('evidence_submissions')
        .select('status')
        .in('status', ['submitted', 'needs_clarification']);
      reviewResult = await client
        .from('review_decisions')
        .select('submitted_at')
        .eq('reviewer_id', reviewerId)
        .neq('decision', 'in_progress')
        .gte('submitted_at', weekAgo);
    } catch (error) {
      throw mapError(error);
    }

    if (submissionResult.error) throw mapError(submissionResult.error);
    if (reviewResult.error) throw mapError(reviewResult.error);

    const statuses = (submissionResult.data ?? []) as Pick<
      Tables<'evidence_submissions'>,
      'status'
    >[];

    return {
      pending: statuses.filter((row) => row.status === 'submitted').length,
      awaitingFarm: statuses.filter((row) => row.status === 'needs_clarification').length,
      reviewedThisWeek: reviewResult.data?.length ?? 0,
    };
  }

  async function getSubmissionForReview(id: string): Promise<ReviewSubmissionDetail> {
    const reviewerId = await currentReviewerId();
    let result;

    try {
      result = await client
        .from('evidence_submissions')
        .select(DETAIL_COLUMNS)
        .eq('id', id)
        .maybeSingle();
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    if (!result.data) throw missingSubmissionError;
    const row = result.data as unknown as DetailRow;
    if (!row.criterion) throw missingSubmissionError;

    const [farms, holders] = await Promise.all([
      farmDetails([id]),
      holderNames(activeDecision(row.decisions) ? [id] : []),
    ]);
    const farm = farms.get(id);
    if (!farm) throw missingFarmDetailsError;

    return {
      ...toSubmission(row),
      criterion: toCriterion(row.criterion),
      farm,
      answers: row.answers.map(toAnswer),
      decisions: row.decisions.map(toDecision).sort(
        (left, right) =>
          new Date(left.submittedAt ?? left.createdAt).getTime() -
          new Date(right.submittedAt ?? right.createdAt).getTime()
      ),
      activeReview: toActiveReview(row.decisions, reviewerId, holders),
    };
  }

  async function startReview(submissionId: string): Promise<ReviewDecision> {
    let result;
    try {
      result = await client.rpc('start_review', { p_submission_id: submissionId });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    return toDecision(result.data);
  }

  async function releaseReview(submissionId: string): Promise<void> {
    let result;
    try {
      result = await client.rpc('release_review', { p_submission_id: submissionId });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
  }

  async function recordDecision(
    submissionId: string,
    input: RecordReviewDecisionInput
  ): Promise<ReviewDecision> {
    if (!['approved', 'rejected', 'requires_clarification'].includes(input.outcome)) {
      throw validationError('Choose approve, reject, or request clarification.');
    }

    // Every decision needs a rationale, approval included (iteration plan 2B).
    const reason = input.reason?.trim() || null;
    if (!reason) {
      throw validationError('Add a reason before recording this decision.');
    }

    const args: {
      p_submission_id: string;
      p_decision: ReviewDecisionOutcome;
      p_reason?: string;
    } = {
      p_submission_id: submissionId,
      p_decision: input.outcome,
    };
    args.p_reason = reason;

    let result;
    try {
      result = await client.rpc('record_review_decision', args);
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    return toDecision(result.data);
  }

  async function listMyHistory(): Promise<ReviewHistoryItem[]> {
    const reviewerId = await currentReviewerId();
    let result;

    try {
      result = await client
        .from('review_decisions')
        .select(HISTORY_COLUMNS)
        .eq('reviewer_id', reviewerId)
        .neq('decision', 'in_progress')
        .order('submitted_at', { ascending: false });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    const rows = (result.data ?? []) as unknown as HistoryRow[];
    const submissionIds = rows.flatMap((row) =>
      row.submission ? [row.submission.id] : []
    );
    const farms = await farmDetails(submissionIds);

    return rows.map((row) => {
      if (
        row.decision === 'in_progress' ||
        !row.submitted_at ||
        !row.submission
      ) {
        throw missingSubmissionError;
      }
      const farm = farms.get(row.submission.id);
      if (!farm) throw missingFarmDetailsError;

      return {
        id: row.id,
        submissionId: row.submission.id,
        criterionId: row.submission.criteria_id,
        criterionName: row.submission.criterion?.name ?? 'Criterion unavailable',
        farm,
        outcome: row.decision,
        reason: row.reason,
        decidedAt: row.submitted_at,
      };
    });
  }

  return {
    listQueue,
    getStats,
    getSubmissionForReview,
    startReview,
    releaseReview,
    recordDecision,
    listMyHistory,
  };
}

const defaultReviewService = createReviewService(supabase);

export const {
  listQueue,
  getStats,
  getSubmissionForReview,
  startReview,
  releaseReview,
  recordDecision,
  listMyHistory,
} = defaultReviewService;
