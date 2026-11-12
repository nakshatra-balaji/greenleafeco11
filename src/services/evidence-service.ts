import { supabase } from '@/lib/supabase';
import type { Criterion, EvidenceField, EvidenceFieldType } from '@/services/criteria-service';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';
import type { Enums, Tables, TablesInsert, TablesUpdate } from '@/types/database';

export type EvidenceSubmissionStatus = Enums<'evidence_submission_status'>;
export type ReviewDecisionOutcome = Exclude<Enums<'review_decision_outcome'>, 'in_progress'>;

export interface EvidenceSubmission {
  id: string;
  farmId: string;
  criterionId: string;
  status: EvidenceSubmissionStatus;
  criteriaVersion: number | null;
  summary: string | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EvidenceDecision {
  id: string;
  outcome: ReviewDecisionOutcome;
  reason: string | null;
  submittedAt: string;
}

export interface EvidenceSubmissionSummary extends EvidenceSubmission {
  criterionName: string;
  latestDecision: EvidenceDecision | null;
}

export interface EvidenceAnswer {
  fieldId: string;
  textValue: string | null;
  dateValue: string | null;
  description: string | null;
  path: string | null;
}

export interface EvidenceSubmissionDetail extends EvidenceSubmission {
  criterion: Criterion;
  answers: EvidenceAnswer[];
  latestDecision: EvidenceDecision | null;
}

export interface SaveAnswerInput {
  textValue?: string | null;
  dateValue?: string | null;
  description?: string | null;
}

const SUBMISSION_COLUMNS =
  'id, farm_id, criteria_id, status, criteria_version, summary, submitted_at, created_at, updated_at';
const ANSWER_COLUMNS =
  'evidence_field_id, text_value, date_value, description, path';
const LIST_COLUMNS = `${SUBMISSION_COLUMNS}, criterion:criteria_id(name)`;
const DETAIL_COLUMNS = `${SUBMISSION_COLUMNS}, criterion:criteria_id(id, name, description, rubric, version, badge_type_id, evidence_fields(id, label, field_type, required, position, help_text)), answers:evidence_submission_fields(evidence_field_id, text_value, date_value, description, path)`;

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

type AnswerRow = Pick<
  Tables<'evidence_submission_fields'>,
  'evidence_field_id' | 'text_value' | 'date_value' | 'description' | 'path'
>;

type EvidenceFieldRow = Pick<
  Tables<'evidence_fields'>,
  'id' | 'label' | 'field_type' | 'required' | 'position' | 'help_text'
>;

type CriterionDetailRow = Pick<
  Tables<'criteria'>,
  'id' | 'name' | 'description' | 'rubric' | 'version' | 'badge_type_id'
> & { evidence_fields: EvidenceFieldRow[] };

type SubmissionListRow = SubmissionRow & { criterion: { name: string } | null };
type SubmissionDetailRow = SubmissionRow & {
  criterion: CriterionDetailRow | null;
  answers: AnswerRow[];
};

type DecisionRow = {
  id: string;
  decision: Enums<'review_decision_outcome'>;
  reason: string | null;
  submitted_at: string | null;
};

type EvidenceServiceClient = Pick<typeof supabase, 'from' | 'rpc'>;

const missingFarmError: AppError = {
  code: 'NOT_FOUND',
  message: 'Your farm could not be found.',
  retryable: false,
};

const missingSubmissionError: AppError = {
  code: 'NOT_FOUND',
  message: 'That evidence submission could not be found.',
  retryable: false,
};

const closedSubmissionError: AppError = {
  code: 'INVALID_STATE_TRANSITION',
  message: 'This evidence submission can no longer be changed.',
  retryable: false,
};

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

function toCriterion(row: CriterionDetailRow): Criterion {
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

function errorDetails(error: unknown): { code?: string; details?: string } {
  if (typeof error !== 'object' || error === null) return {};
  const value = error as Record<string, unknown>;
  return {
    code: typeof value.code === 'string' ? value.code : undefined,
    details: typeof value.details === 'string' ? value.details : undefined,
  };
}

function hasErrorCode(error: unknown, code: string): boolean {
  return errorDetails(error).code === code;
}

function mapSubmitError(error: unknown): AppError {
  const details = errorDetails(error);
  const fieldIds = details.details?.split(',').map((id) => id.trim()).filter(Boolean) ?? [];

  if (details.code === '23514' && fieldIds.length > 0) {
    return {
      code: 'VALIDATION_FAILED',
      message: 'Complete every required evidence field before submitting.',
      fieldErrors: Object.fromEntries(
        fieldIds.map((id) => [id, 'This evidence is required.'])
      ),
      retryable: false,
    };
  }

  return mapError(error);
}

function invalidAnswer(message: string): AppError {
  return {
    code: 'VALIDATION_FAILED',
    message,
    retryable: false,
  };
}

export function createEvidenceService(client: EvidenceServiceClient) {
  async function ensureEditableSubmission(id: string): Promise<void> {
    let result;

    try {
      result = await client
        .from('evidence_submissions')
        .select('status')
        .eq('id', id)
        .maybeSingle();
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    if (!result.data) throw missingSubmissionError;
    if (!['draft', 'needs_clarification'].includes(result.data.status)) {
      throw closedSubmissionError;
    }
  }

  async function latestDecision(submissionId: string): Promise<EvidenceDecision | null> {
    let result;

    try {
      result = await client.rpc('farm_review_decisions', { p_submission_id: submissionId });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    const decisions = (result.data ?? []) as DecisionRow[];
    const row = decisions.at(-1);
    if (!row || row.decision === 'in_progress' || !row.submitted_at) return null;

    return {
      id: row.id,
      outcome: row.decision,
      reason: row.reason,
      submittedAt: row.submitted_at,
    };
  }

  async function startSubmission(criterionId: string): Promise<EvidenceSubmission> {
    let farmResult;

    try {
      farmResult = await client.from('farms').select('id').maybeSingle();
    } catch (error) {
      throw mapError(error);
    }

    if (farmResult.error) throw mapError(farmResult.error);
    if (!farmResult.data) throw missingFarmError;

    let result;
    try {
      result = await client
        .from('evidence_submissions')
        .insert({ farm_id: farmResult.data.id, criteria_id: criterionId })
        .select(SUBMISSION_COLUMNS)
        .single();
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    return toSubmission(result.data);
  }

  async function getSubmission(id: string): Promise<EvidenceSubmissionDetail> {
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

    const row = result.data as unknown as SubmissionDetailRow;
    if (!row.criterion) throw missingSubmissionError;

    return {
      ...toSubmission(row),
      criterion: toCriterion(row.criterion),
      answers: row.answers.map(toAnswer),
      latestDecision: await latestDecision(id),
    };
  }

  async function listMySubmissions(): Promise<EvidenceSubmissionSummary[]> {
    let result;

    try {
      result = await client
        .from('evidence_submissions')
        .select(LIST_COLUMNS)
        .order('created_at', { ascending: false });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    const rows = (result.data ?? []) as unknown as SubmissionListRow[];

    return Promise.all(rows.map(async (row) => ({
      ...toSubmission(row),
      criterionName: row.criterion?.name ?? 'Criterion unavailable',
      latestDecision: await latestDecision(row.id),
    })));
  }

  async function saveAnswer(
    submissionId: string,
    fieldId: string,
    input: SaveAnswerInput
  ): Promise<EvidenceAnswer> {
    if (input.textValue !== undefined && input.dateValue !== undefined) {
      throw invalidAnswer('An evidence answer cannot contain both text and a date.');
    }
    if (
      input.textValue === undefined &&
      input.dateValue === undefined &&
      input.description === undefined
    ) {
      throw invalidAnswer('Provide an answer or caption to save.');
    }

    await ensureEditableSubmission(submissionId);

    const changes: TablesUpdate<'evidence_submission_fields'> = {};
    if (input.textValue !== undefined) changes.text_value = input.textValue?.trim() || null;
    if (input.dateValue !== undefined) changes.date_value = input.dateValue?.trim() || null;
    if (input.description !== undefined) changes.description = input.description?.trim() || null;

    async function updateExistingAnswer(): Promise<EvidenceAnswer> {
      let updateResult;
      try {
        updateResult = await client
          .from('evidence_submission_fields')
          .update(changes)
          .eq('evidence_submission_id', submissionId)
          .eq('evidence_field_id', fieldId)
          .select(ANSWER_COLUMNS)
          .maybeSingle();
      } catch (error) {
        throw mapError(error);
      }

      if (updateResult.error) throw mapError(updateResult.error);
      if (!updateResult.data) throw missingSubmissionError;
      return toAnswer(updateResult.data);
    }

    let existingResult;
    try {
      existingResult = await client
        .from('evidence_submission_fields')
        .select('evidence_field_id')
        .eq('evidence_submission_id', submissionId)
        .eq('evidence_field_id', fieldId)
        .maybeSingle();
    } catch (error) {
      throw mapError(error);
    }

    if (existingResult.error) throw mapError(existingResult.error);
    if (existingResult.data) return updateExistingAnswer();

    const values: TablesInsert<'evidence_submission_fields'> = {
      evidence_submission_id: submissionId,
      evidence_field_id: fieldId,
      ...changes,
    };
    let insertResult;
    try {
      insertResult = await client
        .from('evidence_submission_fields')
        .insert(values)
        .select(ANSWER_COLUMNS)
        .single();
    } catch (error) {
      throw mapError(error);
    }

    // Two autosaves can both see no answer. If the other insert wins, update
    // the answer it created rather than surfacing a duplicate-key failure.
    if (hasErrorCode(insertResult.error, '23505')) return updateExistingAnswer();
    if (insertResult.error) throw mapError(insertResult.error);
    return toAnswer(insertResult.data);
  }

  async function saveSummary(id: string, summary: string): Promise<EvidenceSubmission> {
    await ensureEditableSubmission(id);
    let result;

    try {
      result = await client
        .from('evidence_submissions')
        .update({ summary: summary.trim() || null })
        .eq('id', id)
        .select(SUBMISSION_COLUMNS)
        .maybeSingle();
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    if (!result.data) throw missingSubmissionError;
    return toSubmission(result.data);
  }

  async function submit(id: string): Promise<EvidenceSubmission> {
    let result;

    try {
      result = await client.rpc('submit_evidence', { p_submission_id: id });
    } catch (error) {
      throw mapSubmitError(error);
    }

    if (result.error) throw mapSubmitError(result.error);
    return toSubmission(result.data);
  }

  return {
    startSubmission,
    getSubmission,
    listMySubmissions,
    saveAnswer,
    saveSummary,
    submit,
  };
}

const defaultEvidenceService = createEvidenceService(supabase);

export const {
  startSubmission,
  getSubmission,
  listMySubmissions,
  saveAnswer,
  saveSummary,
  submit,
} = defaultEvidenceService;
