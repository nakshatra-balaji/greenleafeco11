import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';
import type { Tables } from '@/types/database';

/** The practice icons a badge type can use (data model, badge_types). */
export type BadgeIcon = 'soil' | 'cover' | 'leaf' | 'water' | 'flower' | 'community';

export interface BadgeType {
  id: string;
  name: string;
  description: string | null;
  icon: BadgeIcon;
  /** Order on the Badges tab. */
  position: number;
  /** How long a badge of this type stays valid. */
  durationMonths: number;
}

/**
 * Where a farm stands on one criterion of a badge type. An open submission
 * wins over an earlier approval, since it's what the farm is working on now;
 * `approved` still says whether an approval counts toward the badge.
 */
export type BadgeCriterionStatus =
  | 'approved'
  | 'submitted'
  | 'needs_clarification'
  | 'draft'
  | 'not_started';

export interface BadgeCriterionProgress {
  id: string;
  name: string;
  status: BadgeCriterionStatus;
  /** Whether the farm has an approval that counts toward the badge. */
  approved: boolean;
  /** The submission behind `status`: the open one, else the approved one. */
  submissionId: string | null;
}

export interface FarmBadge {
  /** The badge's public ID, for verification. */
  publicId: string;
  status: 'valid' | 'expired';
  grantedAt: string;
  expiresAt: string;
}

export interface BadgeProgress {
  badgeType: BadgeType;
  criteria: BadgeCriterionProgress[];
  approvedCount: number;
  totalCount: number;
  /** The farm's latest badge of this type; null if none, or if it was revoked. */
  badge: FarmBadge | null;
  /** Whether the farm holds a valid badge of this type now. */
  earned: boolean;
}

export type BadgeVerificationStatus = 'valid' | 'expired' | 'revoked';

export interface BadgeVerification {
  publicId: string;
  status: BadgeVerificationStatus;
  /** The badge type's name, such as Soil Health. */
  badgeType: string;
  grantedAt: string;
  expiresAt: string;
  revokedAt: string | null;
  farm: { name: string; city: string | null; state: string | null };
  /** The criteria the badge was issued or last renewed for. */
  criteria: { name: string; version: number | null }[];
}

const BADGE_TYPE_COLUMNS = 'id, name, description, icon, position, duration_months';

type BadgeTypeRow = Pick<
  Tables<'badge_types'>,
  'id' | 'name' | 'description' | 'icon' | 'position' | 'duration_months'
>;

type ProgressRow = BadgeTypeRow & {
  badge: {
    public_id: string;
    status: 'valid' | 'expired';
    granted_at: string;
    expires_at: string;
  } | null;
  criteria: {
    id: string;
    name: string;
    approved_submission_id: string | null;
    open_submission: { id: string; status: 'draft' | 'submitted' | 'needs_clarification' } | null;
  }[];
};

type VerificationRow = {
  public_id: string;
  status: BadgeVerificationStatus;
  badge_type: string;
  granted_at: string;
  expires_at: string;
  revoked_at: string | null;
  farm: { farm_name: string; public_location: { city: string | null; state: string | null } };
  criteria: { name: string; version: number | null }[];
};

type BadgeServiceClient = Pick<typeof supabase, 'from' | 'rpc'>;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function invalidBadgeId(message: string): AppError {
  return { code: 'VALIDATION_FAILED', message, fieldErrors: { badgeId: message }, retryable: false };
}

function toBadgeType(row: BadgeTypeRow): BadgeType {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    icon: row.icon as BadgeIcon,
    position: row.position,
    durationMonths: row.duration_months,
  };
}

function toCriterionProgress(row: ProgressRow['criteria'][number]): BadgeCriterionProgress {
  const approved = row.approved_submission_id !== null;
  return {
    id: row.id,
    name: row.name,
    status: row.open_submission?.status ?? (approved ? 'approved' : 'not_started'),
    approved,
    submissionId: row.open_submission?.id ?? row.approved_submission_id,
  };
}

function toBadgeProgress(row: ProgressRow): BadgeProgress {
  const criteria = row.criteria.map(toCriterionProgress);
  const badge = row.badge && {
    publicId: row.badge.public_id,
    status: row.badge.status,
    grantedAt: row.badge.granted_at,
    expiresAt: row.badge.expires_at,
  };
  return {
    badgeType: toBadgeType(row),
    criteria,
    approvedCount: criteria.filter((criterion) => criterion.approved).length,
    totalCount: criteria.length,
    badge,
    earned: badge?.status === 'valid',
  };
}

function toVerification(row: VerificationRow): BadgeVerification {
  return {
    publicId: row.public_id,
    status: row.status,
    badgeType: row.badge_type,
    grantedAt: row.granted_at,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
    farm: {
      name: row.farm.farm_name,
      city: row.farm.public_location.city,
      state: row.farm.public_location.state,
    },
    criteria: row.criteria.map((criterion) => ({ name: criterion.name, version: criterion.version })),
  };
}

export function createBadgeService(client: BadgeServiceClient) {
  /** The active badge types, in the Badges tab's order. */
  async function listBadgeTypes(): Promise<BadgeType[]> {
    let result;

    try {
      result = await client
        .from('badge_types')
        .select(BADGE_TYPE_COLUMNS)
        // Administrators can read inactive types, so this filter is required
        // even though RLS hides them from everyone else.
        .eq('active', true)
        .order('position');
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    return ((result.data ?? []) as BadgeTypeRow[]).map(toBadgeType);
  }

  /**
   * The signed-in farm's progress toward each active badge type, in the
   * Badges tab's order. The database decides which approvals count (within
   * the type's duration and after any revocation), by the same rule that
   * issues badges. Other roles get an empty list.
   */
  async function getMyBadgeProgress(): Promise<BadgeProgress[]> {
    let result;

    try {
      result = await client.rpc('my_badge_progress');
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    return ((result.data ?? []) as unknown as ProgressRow[]).map(toBadgeProgress);
  }

  /**
   * Verifies a badge by its public ID, for anyone, signed in or out. Returns
   * null when no badge has that ID. An ID that's blank or isn't a badge ID
   * fails with `VALIDATION_FAILED` without asking the server.
   */
  async function verifyBadge(publicId: string): Promise<BadgeVerification | null> {
    const id = publicId.trim();
    if (!id) throw invalidBadgeId('Enter a badge ID.');
    if (!UUID_PATTERN.test(id)) {
      throw invalidBadgeId("That doesn't look like a badge ID. Check it and try again.");
    }

    let result;

    try {
      result = await client.rpc('get_public_badge', { p_public_id: id.toLowerCase() });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    return result.data ? toVerification(result.data as unknown as VerificationRow) : null;
  }

  return { listBadgeTypes, getMyBadgeProgress, verifyBadge };
}

const defaultBadgeService = createBadgeService(supabase);

export const { listBadgeTypes, getMyBadgeProgress, verifyBadge } = defaultBadgeService;
