import { supabase } from '@/lib/supabase';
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

type CriteriaServiceClient = Pick<typeof supabase, 'from'>;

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

  return { listActiveCriteria };
}

const defaultCriteriaService = createCriteriaService(supabase);

export const { listActiveCriteria } = defaultCriteriaService;
