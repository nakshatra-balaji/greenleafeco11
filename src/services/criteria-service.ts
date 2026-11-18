import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';
import type { Enums, Tables } from '@/types/database';

export type EvidenceFieldType = Enums<'evidence_field_type'>;

export interface EvidenceField {
  id: string;
  label: string;
  fieldType: EvidenceFieldType;
  required: boolean;
  position: number;
  helpText: string | null;
}

export interface Criterion {
  id: string;
  name: string;
  description: string | null;
  rubric: string | null;
  version: number;
  /** The one badge type this criterion counts toward. */
  badgeTypeId: string;
  fields: EvidenceField[];
}

/**
 * Where a criterion stands for the administrator (decided 2026-11-15): a draft
 * is an inactive criterion no farm has started a submission for; inactive is
 * one some farm has.
 */
export type CriterionStatus = 'active' | 'draft' | 'inactive';

/** A criterion as the administrator's Criteria tab sees it (admin plan entry 2.1). */
export interface AdminCriterion extends Criterion {
  active: boolean;
  status: CriterionStatus;
  /**
   * A farm has started a submission for it, even an unsubmitted draft, so it
   * can only be turned on or off now (simplified 2026-11-16).
   */
  hasSubmissions: boolean;
}

export interface EvidenceFieldInput {
  label: string;
  fieldType: EvidenceFieldType;
  required: boolean;
  helpText: string;
}

export interface CriterionInput {
  badgeTypeId: string;
  name: string;
  description: string;
  rubric: string;
  /** In display order. */
  fields: EvidenceFieldInput[];
}

const FIELD_TYPES: readonly EvidenceFieldType[] = ['image', 'file', 'date', 'text'];
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOCKED =
  'Farms have started submitting evidence for this criterion, so it can only be turned on or off.';

const CRITERION_COLUMNS =
  'id, name, description, rubric, version, badge_type_id, evidence_fields(id, label, field_type, required, position, help_text)';

type EvidenceFieldRow = Pick<
  Tables<'evidence_fields'>,
  'id' | 'label' | 'field_type' | 'required' | 'position' | 'help_text'
>;

type CriterionRow = Pick<
  Tables<'criteria'>,
  'id' | 'name' | 'description' | 'rubric' | 'version' | 'badge_type_id'
> & {
  evidence_fields: EvidenceFieldRow[];
};

type CriteriaServiceClient = Pick<typeof supabase, 'from' | 'rpc'>;

type AdminCriterionRow = {
  id: string;
  badge_type_id: string;
  name: string;
  description: string | null;
  rubric: string | null;
  active: boolean;
  version: number;
  has_submissions: boolean;
  fields: EvidenceFieldRow[];
};

function toAdminCriterion(row: AdminCriterionRow): AdminCriterion {
  return {
    ...toCriterion({ ...row, evidence_fields: row.fields ?? [] }),
    active: row.active,
    status: row.active ? 'active' : row.has_submissions ? 'inactive' : 'draft',
    hasSubmissions: row.has_submissions,
  };
}

function validationError(fieldErrors: Record<string, string>): AppError {
  const messages = Object.values(fieldErrors);
  return {
    code: 'VALIDATION_FAILED',
    message: messages.length === 1 ? messages[0] : 'Please check the highlighted fields.',
    fieldErrors,
    retryable: false,
  };
}

function validId(value: string, field: string, label: string): string {
  const id = value.trim();
  if (!UUID_PATTERN.test(id)) throw validationError({ [field]: `${label} is not valid.` });
  return id.toLowerCase();
}

/** The database's 22023 messages for these operations are written to be shown. */
function mapAdminError(error: unknown, locked?: string): AppError {
  const mapped = mapError(error);
  const message = (error as { message?: string } | null)?.message;
  if (mapped.code === 'VALIDATION_FAILED' && (error as { code?: string } | null)?.code === '22023' && message) {
    return { ...mapped, message: `${message}.` };
  }
  if (mapped.code === 'INVALID_STATE_TRANSITION' && locked) return { ...mapped, message: locked };
  if (mapped.code === 'FORBIDDEN') return { ...mapped, message: "This criterion couldn't be found, or your account can't manage criteria." };
  return mapped;
}

function toEvidenceField(row: EvidenceFieldRow): EvidenceField {
  return {
    id: row.id,
    label: row.label,
    fieldType: row.field_type,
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

export function createCriteriaService(client: CriteriaServiceClient) {
  /** Every active criterion, or only one badge type's when `badgeTypeId` is given. */
  async function listActiveCriteria(options: { badgeTypeId?: string } = {}): Promise<Criterion[]> {
    let result;

    try {
      let query = client
        .from('criteria')
        .select(CRITERION_COLUMNS)
        // Administrators can read retired criteria, so this filter is required
        // even though RLS hides them from farms and reviewers.
        .eq('active', true);
      if (options.badgeTypeId) query = query.eq('badge_type_id', options.badgeTypeId);
      result = await query
        .order('name')
        .order('position', { referencedTable: 'evidence_fields' });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      throw mapError(result.error);
    }

    return (result.data ?? []).map(toCriterion);
  }

  async function readAdminCriteria(criterionId?: string): Promise<AdminCriterion[]> {
    let result;
    try {
      result = await client.rpc('admin_criteria', criterionId ? { p_criterion_id: criterionId } : {});
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapAdminError(result.error);
    return ((result.data ?? []) as unknown as AdminCriterionRow[]).map(toAdminCriterion);
  }

  /**
   * Every criterion, active or not, for the administrator's Criteria tab, by
   * badge type and then name. Administrators only.
   */
  async function listAllCriteria(): Promise<AdminCriterion[]> {
    return readAdminCriteria();
  }

  async function getAdminCriterion(criterionId: string): Promise<AdminCriterion | null> {
    const id = validId(criterionId, 'id', 'Criterion ID');
    const [criterion] = await readAdminCriteria(id);
    return criterion ?? null;
  }

  /**
   * Saves a criterion and its fields together. Leave out `criterionId` to add
   * one, which starts as a draft until it's turned on. A criterion can be
   * edited until a farm starts a submission for it. Administrators only.
   */
  async function saveCriterion(input: CriterionInput, criterionId?: string): Promise<AdminCriterion> {
    const errors: Record<string, string> = {};
    const name = input.name.trim();
    if (!name) errors.name = 'Add a name.';
    if (!UUID_PATTERN.test(input.badgeTypeId.trim())) errors.badgeTypeId = 'Choose a badge type.';
    input.fields.forEach((field, index) => {
      if (!field.label.trim()) errors[`fields.${index}.label`] = 'Add a label.';
      if (!FIELD_TYPES.includes(field.fieldType)) errors[`fields.${index}.fieldType`] = 'Choose image, file, date, or text.';
    });
    if (Object.keys(errors).length > 0) throw validationError(errors);
    const id = criterionId === undefined ? null : validId(criterionId, 'id', 'Criterion ID');

    let result;
    try {
      result = await client.rpc('save_criterion', {
        // The generated types don't allow a null ID; the function takes one for a new criterion.
        p_criterion_id: id as string,
        p_badge_type_id: input.badgeTypeId.trim().toLowerCase(),
        p_name: name,
        p_description: input.description,
        p_rubric: input.rubric,
        p_fields: input.fields.map((field) => ({
          label: field.label.trim(),
          field_type: field.fieldType,
          required: field.required,
          help_text: field.helpText,
        })),
      });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapAdminError(result.error, LOCKED);
    const [saved] = await readAdminCriteria(result.data as unknown as string);
    return saved;
  }

  /**
   * Turns a criterion on or off, whether or not farms have submitted for it.
   * Turning it on needs a rubric and at least one evidence field.
   * Administrators only.
   */
  async function setCriterionActive(criterionId: string, active: boolean): Promise<AdminCriterion> {
    const id = validId(criterionId, 'id', 'Criterion ID');

    let result;
    try {
      result = await client.rpc('set_criterion_active', { p_criterion_id: id, p_active: active });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapAdminError(result.error);
    const [saved] = await readAdminCriteria(id);
    return saved;
  }

  return { listActiveCriteria, listAllCriteria, getAdminCriterion, saveCriterion, setCriterionActive };
}

const defaultCriteriaService = createCriteriaService(supabase);

export const { listActiveCriteria, listAllCriteria, getAdminCriterion, saveCriterion, setCriterionActive } = defaultCriteriaService;
