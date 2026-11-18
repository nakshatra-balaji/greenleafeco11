import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';
import type { Enums } from '@/types/database';

// Administrator-only operations (admin and volunteering plan entry 1.1). The
// database refuses every other caller (42501); a screen's route guard is not
// the check.

/**
 * A farm that has finished setup and is waiting for approval, with what an
 * administrator needs to check that it exists (api.md §6.12, decided
 * 2026-11-13). Private farm details: show them only on administrator screens.
 */
export interface FarmAwaitingApproval {
  id: string;
  name: string;
  contactPerson: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  address: {
    street: string | null;
    city: string | null;
    state: string | null;
    zip: string | null;
  };
  description: string | null;
  /** When the farm's account was created. */
  signedUpAt: string;
  /** When the farm finished setup; the list is oldest first by this. */
  setupAt: string;
}

export interface FarmsAwaitingApprovalPage {
  farms: FarmAwaitingApproval[];
  /** Pass as `after` for the next page; null when no more farms are waiting. */
  nextAfter: string | null;
}

export interface ApprovedFarm {
  id: string;
  name: string;
  /** Null only for a farm approved by SQL before approval times were recorded. */
  approvedAt: string | null;
}

/** A farm as shown to administrators (admin plan entry 3.1). */
export interface AdminFarm {
  id: string;
  publicId: string;
  name: string;
  description: string | null;
  setupAt: string | null;
  listed: boolean;
  approved: boolean;
  approvedAt: string | null;
  contactPerson: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  address: {
    street: string | null;
    city: string | null;
    state: string | null;
    zip: string | null;
  };
  timeZone: string | null;
  signedUpAt: string;
}

export interface AdminFarmBadge {
  publicId: string;
  badgeType: string;
  status: 'valid' | 'expired' | 'revoked';
  grantedAt: string;
  expiresAt: string;
  revokedAt: string | null;
  /** The administrator's reason for a revoked badge; never shown publicly. Null otherwise. */
  revokedReason: string | null;
}

/**
 * One manual change to a badge's status (iteration plan 4C): a valid badge
 * revoked or expired early, or an expired one revoked, by an administrator,
 * with a reason. It took effect when the administrator made it.
 */
export interface BadgeStatusChange {
  id: string;
  from: 'valid' | 'expired';
  to: 'revoked' | 'expired';
  reason: string;
  effectiveAt: string;
  /** The administrator's name; null for a revocation made by SQL before the history was kept. */
  changedBy: string | null;
}

type BadgeStatusChangeRow = {
  id: string;
  from_status: 'valid' | 'expired';
  to_status: 'revoked' | 'expired';
  reason: string;
  effective_at: string;
  changed_by_name: string | null;
};

export type UserRole = Enums<'user_role'>;

/**
 * Where an account or invitation stands (plan entries 8.1, 8.3, and 8.4):
 * active; a reviewer whose access is turned off; or an invitation not yet
 * accepted that's still open, has expired, or was revoked.
 */
export type UserStatus = 'active' | 'disabled' | 'invited' | 'invitation_expired' | 'revoked';

/** The result of turning a reviewer's access off or on (plan entry 8.4). */
export interface ReviewerAccess {
  /** When it was turned off; null when it's on. */
  disabledAt: string | null;
  /** How many reviews in progress turning it off released back to the queue. */
  releasedReviews: number;
}

/**
 * One account, or one invitation not yet accepted, as administrators see it
 * on the Users tab (api.md §6.18). Private: show it only on administrator
 * screens.
 */
export interface AdminUser {
  /** The profile's ID, or the invitation's when its login no longer exists. */
  id: string;
  /** Null for an open invitation whose login no longer exists. */
  profileId: string | null;
  /** The account's invitation, if it had one; for revoking (entry 8.3). */
  invitationId: string | null;
  /** The farm's name for a farm account (decided 2026-11-17), else the person's. */
  name: string;
  /** The person's own name; a farm account's contact person. */
  personName: string;
  farmName: string | null;
  /** A farm account's farm, for opening its badges (entry 9.2); null for everyone else, and before setup starts. */
  farmId: string | null;
  email: string;
  role: UserRole;
  status: UserStatus;
  /** When the account was made; for an open invitation, when it was last sent; for a revoked one, when it was revoked. */
  since: string;
}

export interface AdminUsersPage {
  users: AdminUser[];
  /** How many users the search and filters match, across every page. */
  total: number;
  /** Pass as `after` for the next page; null after the last page. */
  nextAfter: string | null;
}

export interface ListUsersOptions {
  /** Matches a name, a farm's name, or an email, ignoring case. */
  search?: string;
  role?: UserRole;
  status?: UserStatus;
  /** From the previous page's `nextAfter`. */
  after?: string;
}

/** Users per page of the Users tab, with Load more for the rest. */
export const ADMIN_USERS_PAGE_SIZE = 10;
export const MAX_USER_SEARCH_LENGTH = 100;

const USER_ROLES: UserRole[] = ['community_member', 'farm', 'reviewer', 'admin'];
const USER_STATUSES: UserStatus[] = ['active', 'disabled', 'invited', 'invitation_expired', 'revoked'];

export interface AdminFarmsPage {
  farms: AdminFarm[];
  /** Pass as `after` for the next page; null after the last page. */
  nextAfter: string | null;
}

/** Farms per page of the waiting list. */
export const FARMS_AWAITING_PAGE_SIZE = 50;
export const ADMIN_FARMS_PAGE_SIZE = 50;

/**
 * The admin home's counts that administrators can already read (plan, Later
 * admin work: real numbers on the admin home). Tokens credited isn't here:
 * administrators can't read the ledger, so it waits on the administrator-only
 * aggregate function the plan describes.
 */
export interface AdminHomeCounts {
  /** Every farm, approved or not. */
  farms: number;
  /** Submissions waiting for a reviewer. */
  pendingEvidence: number;
  /** Of those, the ones submitted at least `waitingDays` ago. */
  waitingEvidence: number;
  /** Every badge ever issued, whatever its status now. */
  badgesIssued: number;
  /** Invitations still open, not accepted yet. */
  pendingInvites: number;
}

/** Pages of farms read for the count; plenty for the pilot. */
const MAX_FARM_PAGES = 40;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type AdminServiceClient = Pick<typeof supabase, 'from' | 'rpc'>;

// The table's columns may be null even though setup requires most of them, so
// these aren't taken from the generated types, which mark every column present.
type FarmAwaitingApprovalRow = {
  id: string;
  farm_name: string;
  contact_person: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  address_street: string | null;
  address_city: string | null;
  address_state: string | null;
  address_zip: string | null;
  description: string | null;
  signed_up_at: string;
  setup_at: string;
};

type ApprovedFarmRow = {
  id: string;
  farm_name: string;
  approved_at: string | null;
};

type AdminFarmRow = {
  id: string;
  public_id: string;
  farm_name: string;
  description: string | null;
  setup_at: string | null;
  listed_status: boolean;
  approval_status: boolean;
  approved_at: string | null;
  contact_person: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  address_street: string | null;
  address_city: string | null;
  address_state: string | null;
  address_zip: string | null;
  time_zone: string | null;
  signed_up_at: string;
};

type AdminFarmBadgeRow = {
  public_id: string;
  status: 'valid' | 'revoked';
  granted_at: string;
  expires_at: string;
  revoked_at: string | null;
  revoked_reason?: string | null;
  badge_types: { name: string } | { name: string }[];
};

type AdminUserRow = {
  id: string;
  profile_id: string | null;
  invitation_id: string | null;
  name: string;
  person_name: string;
  farm_name: string | null;
  farm_id: string | null;
  email: string;
  role: UserRole;
  status: UserStatus;
  since: string;
  total_count: number;
};

type AdminUsersCursor = { name: string; id: string };

// `setup_at` stays the database's own text, never a Date, so its microseconds
// survive and the next page starts exactly after the last row.
type WaitingCursor = { setup_at: string; id: string };
type AdminFarmsCursor = { farm_name: string; id: string };

function validationError(field: string, message: string): AppError {
  return { code: 'VALIDATION_FAILED', message, fieldErrors: { [field]: message }, retryable: false };
}

function encodeCursor(row: FarmAwaitingApprovalRow): string {
  const cursor: WaitingCursor = { setup_at: row.setup_at, id: row.id };
  return encodeURIComponent(JSON.stringify(cursor));
}

function decodeCursor(value: string): WaitingCursor {
  try {
    const cursor = JSON.parse(decodeURIComponent(value)) as Partial<WaitingCursor>;
    if (
      typeof cursor.setup_at !== 'string' ||
      Number.isNaN(Date.parse(cursor.setup_at)) ||
      typeof cursor.id !== 'string' ||
      !UUID_PATTERN.test(cursor.id)
    ) {
      throw new Error('Invalid cursor');
    }
    return { setup_at: cursor.setup_at, id: cursor.id.toLowerCase() };
  } catch {
    throw validationError('after', 'That page of waiting farms is no longer valid. Start again.');
  }
}

function toFarmAwaitingApproval(row: FarmAwaitingApprovalRow): FarmAwaitingApproval {
  return {
    id: row.id,
    name: row.farm_name,
    contactPerson: row.contact_person,
    contactPhone: row.contact_phone,
    contactEmail: row.contact_email,
    address: {
      street: row.address_street,
      city: row.address_city,
      state: row.address_state,
      zip: row.address_zip,
    },
    description: row.description,
    signedUpAt: row.signed_up_at,
    setupAt: row.setup_at,
  };
}

function encodeAdminFarmsCursor(row: AdminFarmRow): string {
  const cursor: AdminFarmsCursor = { farm_name: row.farm_name, id: row.id };
  return encodeURIComponent(JSON.stringify(cursor));
}

function decodeAdminFarmsCursor(value: string): AdminFarmsCursor {
  try {
    const cursor = JSON.parse(decodeURIComponent(value)) as Partial<AdminFarmsCursor>;
    if (typeof cursor.farm_name !== 'string' || !cursor.farm_name || typeof cursor.id !== 'string' || !UUID_PATTERN.test(cursor.id)) {
      throw new Error('Invalid cursor');
    }
    return { farm_name: cursor.farm_name, id: cursor.id.toLowerCase() };
  } catch {
    throw validationError('after', 'That page of farms is no longer valid. Start again.');
  }
}

function encodeUsersCursor(row: AdminUserRow): string {
  const cursor: AdminUsersCursor = { name: row.name, id: row.id };
  return encodeURIComponent(JSON.stringify(cursor));
}

function decodeUsersCursor(value: string): AdminUsersCursor {
  try {
    const cursor = JSON.parse(decodeURIComponent(value)) as Partial<AdminUsersCursor>;
    if (typeof cursor.name !== 'string' || !cursor.name || typeof cursor.id !== 'string' || !UUID_PATTERN.test(cursor.id)) {
      throw new Error('Invalid cursor');
    }
    return { name: cursor.name, id: cursor.id.toLowerCase() };
  } catch {
    throw validationError('after', 'That page of users is no longer valid. Start again.');
  }
}

function toAdminUser(row: AdminUserRow): AdminUser {
  return {
    id: row.id,
    profileId: row.profile_id,
    invitationId: row.invitation_id,
    name: row.name,
    personName: row.person_name,
    farmName: row.farm_name,
    farmId: row.farm_id ?? null,
    email: row.email,
    role: row.role,
    status: row.status,
    since: row.since,
  };
}

function toAdminFarm(row: AdminFarmRow): AdminFarm {
  return {
    id: row.id,
    publicId: row.public_id,
    name: row.farm_name,
    description: row.description,
    setupAt: row.setup_at,
    listed: row.listed_status,
    approved: row.approval_status,
    approvedAt: row.approved_at,
    contactPerson: row.contact_person,
    contactPhone: row.contact_phone,
    contactEmail: row.contact_email,
    address: {
      street: row.address_street,
      city: row.address_city,
      state: row.address_state,
      zip: row.address_zip,
    },
    timeZone: row.time_zone,
    signedUpAt: row.signed_up_at,
  };
}

// The database gives the same code for an unknown farm as for a caller who
// isn't an administrator. The screen is administrator-only, so the likely
// cause is a farm deleted since the list loaded.
function mapApproveError(error: unknown): AppError {
  const mapped = mapError(error);
  if (mapped.code === 'INVALID_STATE_TRANSITION') {
    return { ...mapped, message: "This farm hasn't finished setup yet, so it can't be approved." };
  }
  if (mapped.code === 'FORBIDDEN') {
    return { ...mapped, message: "This farm can't be approved. It may have been removed; refresh the list." };
  }
  return mapped;
}

export function createAdminService(client: AdminServiceClient) {
  /**
   * One page of farms waiting for approval, oldest first (api.md §6.12).
   * Asks for one more than a page to tell whether another page follows.
   */
  async function listFarmsAwaitingApproval(options: { after?: string } = {}): Promise<FarmsAwaitingApprovalPage> {
    const cursor = options.after ? decodeCursor(options.after) : undefined;

    let result;
    try {
      result = await client.rpc('farms_awaiting_approval', {
        p_limit: FARMS_AWAITING_PAGE_SIZE + 1,
        p_after_setup_at: cursor?.setup_at,
        p_after_id: cursor?.id,
      });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    const rows = (result.data ?? []) as unknown as FarmAwaitingApprovalRow[];
    const shown = rows.slice(0, FARMS_AWAITING_PAGE_SIZE);
    return {
      farms: shown.map(toFarmAwaitingApproval),
      nextAfter: rows.length > FARMS_AWAITING_PAGE_SIZE ? encodeCursor(shown[shown.length - 1]) : null,
    };
  }

  /**
   * Approves a farm that has finished setup (api.md §6.12). Approval is
   * one-way; approving a farm that's already approved returns it unchanged.
   */
  async function approveFarm(farmId: string): Promise<ApprovedFarm> {
    const id = farmId.trim();
    if (!UUID_PATTERN.test(id)) {
      throw validationError('farmId', 'Farm ID is not valid.');
    }

    let result;
    try {
      result = await client.rpc('approve_farm', { p_farm_id: id.toLowerCase() });
    } catch (error) {
      throw mapApproveError(error);
    }

    if (result.error) throw mapApproveError(result.error);
    const row = result.data as unknown as ApprovedFarmRow;
    return { id: row.id, name: row.farm_name, approvedAt: row.approved_at };
  }

  /** Lists every farm by name for administrators, one stable page at a time. */
  async function listFarms(options: { after?: string } = {}): Promise<AdminFarmsPage> {
    const cursor = options.after ? decodeAdminFarmsCursor(options.after) : undefined;
    let result;
    try {
      result = await client.rpc('admin_farms', {
        p_limit: ADMIN_FARMS_PAGE_SIZE + 1,
        p_after_name: cursor?.farm_name,
        p_after_id: cursor?.id,
      });
    } catch (error) {
      throw mapError(error);
    }
    if (result.error) throw mapError(result.error);
    const rows = (result.data ?? []) as unknown as AdminFarmRow[];
    const shown = rows.slice(0, ADMIN_FARMS_PAGE_SIZE);
    return {
      farms: shown.map(toAdminFarm),
      nextAfter: rows.length > ADMIN_FARMS_PAGE_SIZE ? encodeAdminFarmsCursor(shown[shown.length - 1]) : null,
    };
  }

  /**
   * The admin home's counts (AdminHomeCounts). Submitted evidence and badges
   * are read directly, as administrators may; farms are counted from
   * `listFarms()`, and open invitations come from `listUsers()`'s total.
   */
  async function getHomeCounts(options: { waitingDays: number; now?: Date }): Promise<AdminHomeCounts> {
    const now = options.now ?? new Date();
    const waitingSince = new Date(now.getTime() - options.waitingDays * 24 * 60 * 60 * 1000).getTime();

    async function countFarms(): Promise<number> {
      let count = 0;
      let after: string | undefined;
      for (let page = 0; page < MAX_FARM_PAGES; page += 1) {
        const result = await listFarms({ after });
        count += result.farms.length;
        if (!result.nextAfter) break;
        after = result.nextAfter;
      }
      return count;
    }

    let submissions;
    let badges;
    try {
      [submissions, badges] = await Promise.all([
        client.from('evidence_submissions').select('submitted_at').eq('status', 'submitted'),
        client.from('badges').select('id'),
      ]);
    } catch (error) {
      throw mapError(error);
    }
    if (submissions.error) throw mapError(submissions.error);
    if (badges.error) throw mapError(badges.error);

    const [farms, invited] = await Promise.all([countFarms(), listUsers({ status: 'invited' })]);
    const submittedAt = ((submissions.data ?? []) as { submitted_at: string | null }[]).map((row) => row.submitted_at);
    return {
      farms,
      pendingEvidence: submittedAt.length,
      waitingEvidence: submittedAt.filter((at) => at !== null && Date.parse(at) <= waitingSince).length,
      badgesIssued: (badges.data ?? []).length,
      pendingInvites: invited.total,
    };
  }

  /**
   * Every account and every invitation not yet accepted, by name, 10 a page,
   * with the total the search and filters match (api.md §6.18). The search,
   * filters, and cursor are checked before any call. Administrators only.
   */
  async function listUsers(options: ListUsersOptions = {}): Promise<AdminUsersPage> {
    const search = options.search?.trim() || undefined;
    if (search && search.length > MAX_USER_SEARCH_LENGTH) {
      throw validationError('search', `Search for at most ${MAX_USER_SEARCH_LENGTH} characters.`);
    }
    if (options.role !== undefined && !USER_ROLES.includes(options.role)) {
      throw validationError('role', 'Choose a role from the list.');
    }
    if (options.status !== undefined && !USER_STATUSES.includes(options.status)) {
      throw validationError('status', 'Choose a status from the list.');
    }
    const cursor = options.after ? decodeUsersCursor(options.after) : undefined;

    let result;
    try {
      result = await client.rpc('admin_users', {
        p_search: search,
        p_role: options.role,
        p_status: options.status,
        p_limit: ADMIN_USERS_PAGE_SIZE + 1,
        p_after_name: cursor?.name,
        p_after_id: cursor?.id,
      });
    } catch (error) {
      throw mapError(error);
    }
    if (result.error) throw mapError(result.error);
    const rows = (result.data ?? []) as unknown as AdminUserRow[];
    const shown = rows.slice(0, ADMIN_USERS_PAGE_SIZE);
    return {
      users: shown.map(toAdminUser),
      total: rows[0]?.total_count ?? 0,
      nextAfter: rows.length > ADMIN_USERS_PAGE_SIZE ? encodeUsersCursor(shown[shown.length - 1]) : null,
    };
  }

  /**
   * Turns a reviewer's access off or on (plan entry 8.4, api.md §6.19). Off,
   * they can still sign in but can't review or read submissions, and their
   * reviews in progress go back to the queue; on restores everything. Only an
   * accepted reviewer: a pending invitation is revoked instead. Repeating
   * either changes nothing. Administrators only.
   */
  async function setReviewerAccess(profileId: string, enabled: boolean): Promise<ReviewerAccess> {
    const id = profileId.trim();
    if (!UUID_PATTERN.test(id)) throw validationError('profileId', 'Account ID is not valid.');

    let result;
    try {
      result = await client.rpc('set_reviewer_access', { p_profile_id: id.toLowerCase(), p_enabled: enabled });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      const code = (result.error as { code?: string }).code;
      const mapped = mapError(result.error);
      if (code === 'P0002') throw { code: 'NOT_FOUND', message: "This account couldn't be found.", retryable: false } satisfies AppError;
      if (code === '22023') throw { ...mapped, message: "Only a reviewer's access can be turned off or on." };
      // Not yet accepted: written to be shown.
      const message = (result.error as { message?: string }).message;
      if (mapped.code === 'INVALID_STATE_TRANSITION' && message) throw { ...mapped, message: `${message}.` };
      throw mapped;
    }
    const [row] = (result.data ?? []) as unknown as { disabled_at: string | null; released_reviews: number }[];
    return { disabledAt: row?.disabled_at ?? null, releasedReviews: row?.released_reviews ?? 0 };
  }

  /** All badges held by one farm, including expired and revoked ones. */
  async function listFarmBadges(farmId: string): Promise<AdminFarmBadge[]> {
    const id = farmId.trim();
    if (!UUID_PATTERN.test(id)) throw validationError('farmId', 'Farm ID is not valid.');
    let result;
    try {
      result = await client
        .from('badges')
        .select('public_id, status, granted_at, expires_at, revoked_at, revoked_reason, badge_types(name)')
        .eq('farm_id', id.toLowerCase())
        .order('granted_at', { ascending: false });
    } catch (error) {
      throw mapError(error);
    }
    if (result.error) throw mapError(result.error);
    const now = Date.now();
    return ((result.data ?? []) as unknown as AdminFarmBadgeRow[]).map((row) => ({
      publicId: row.public_id,
      badgeType: (Array.isArray(row.badge_types) ? row.badge_types[0] : row.badge_types)?.name ?? 'Badge',
      status: row.status === 'revoked' ? 'revoked' : Date.parse(row.expires_at) <= now ? 'expired' : 'valid',
      grantedAt: row.granted_at,
      expiresAt: row.expires_at,
      revokedAt: row.revoked_at,
      revokedReason: row.revoked_reason ?? null,
    }));
  }

  function validBadgeId(publicId: string): string {
    const id = publicId.trim();
    if (!UUID_PATTERN.test(id)) throw validationError('badgeId', 'Badge ID is not valid.');
    return id.toLowerCase();
  }

  /**
   * Revokes or expires a badge early (api.md §6.7), by its public ID, with a
   * reason. The database records it in the badge's history with the
   * administrator and the time.
   */
  async function changeBadgeStatus(fn: 'revoke_badge' | 'expire_badge', publicId: string, reason: string): Promise<void> {
    const id = validBadgeId(publicId);
    const trimmed = reason.trim();
    if (!trimmed) throw validationError('reason', 'Give a reason.');

    let result;
    try {
      const badge = await client.from('badges').select('id').eq('public_id', id).maybeSingle();
      if (badge.error) throw badge.error;
      if (!badge.data) throw { code: '42501' };
      result = await client.rpc(fn, { p_badge_id: badge.data.id, p_reason: trimmed });
    } catch (error) {
      const mapped = mapError(error);
      throw mapped.code === 'FORBIDDEN' ? { ...mapped, message: "This badge couldn't be found." } : mapped;
    }

    if (result.error) {
      const mapped = mapError(result.error);
      if (mapped.code === 'FORBIDDEN') throw { ...mapped, message: "This badge couldn't be found." };
      // The database says which rule applies: already revoked, revoked, or
      // already expired. It's written to be shown.
      const message = (result.error as { message?: string }).message;
      if (mapped.code === 'INVALID_STATE_TRANSITION' && message) throw { ...mapped, message: `${message}.` };
      throw mapped;
    }
  }

  /** Revokes a badge, with a reason (api.md §6.7). Administrators only. */
  async function revokeBadge(publicId: string, reason: string): Promise<void> {
    return changeBadgeStatus('revoke_badge', publicId, reason);
  }

  /**
   * Expires a valid badge early, with a reason (api.md §6.7). It verifies as
   * expired, and the farm's earlier approvals stop counting toward its type.
   * Administrators only.
   */
  async function expireBadge(publicId: string, reason: string): Promise<void> {
    return changeBadgeStatus('expire_badge', publicId, reason);
  }

  /** A badge's manual status changes, newest first (iteration plan 4C). Administrators only. */
  async function listBadgeStatusHistory(publicId: string): Promise<BadgeStatusChange[]> {
    const id = validBadgeId(publicId);

    let result;
    try {
      result = await client.rpc('badge_status_history', { p_public_id: id });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      const mapped = mapError(result.error);
      throw mapped.code === 'FORBIDDEN' ? { ...mapped, message: "This badge couldn't be found." } : mapped;
    }
    return ((result.data ?? []) as unknown as BadgeStatusChangeRow[]).map((row) => ({
      id: row.id,
      from: row.from_status,
      to: row.to_status,
      reason: row.reason,
      effectiveAt: row.effective_at,
      changedBy: row.changed_by_name,
    }));
  }

  return { listFarmsAwaitingApproval, approveFarm, listFarms, listFarmBadges, revokeBadge, expireBadge, listBadgeStatusHistory, listUsers, setReviewerAccess, getHomeCounts };
}

const defaultAdminService = createAdminService(supabase);

export const {
  listFarmsAwaitingApproval,
  approveFarm,
  listFarms,
  listFarmBadges,
  revokeBadge,
  expireBadge,
  listBadgeStatusHistory,
  listUsers,
  getHomeCounts,
  setReviewerAccess,
} = defaultAdminService;
