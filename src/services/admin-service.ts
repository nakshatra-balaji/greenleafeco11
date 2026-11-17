import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';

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
}

export interface AdminFarmsPage {
  farms: AdminFarm[];
  /** Pass as `after` for the next page; null after the last page. */
  nextAfter: string | null;
}

/** Farms per page of the waiting list. */
export const FARMS_AWAITING_PAGE_SIZE = 50;
export const ADMIN_FARMS_PAGE_SIZE = 50;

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
  badge_types: { name: string } | { name: string }[];
};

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

  /** All badges held by one farm, including expired and revoked ones. */
  async function listFarmBadges(farmId: string): Promise<AdminFarmBadge[]> {
    const id = farmId.trim();
    if (!UUID_PATTERN.test(id)) throw validationError('farmId', 'Farm ID is not valid.');
    let result;
    try {
      result = await client
        .from('badges')
        .select('public_id, status, granted_at, expires_at, revoked_at, badge_types(name)')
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
    }));
  }

  return { listFarmsAwaitingApproval, approveFarm, listFarms, listFarmBadges };
}

const defaultAdminService = createAdminService(supabase);

export const { listFarmsAwaitingApproval, approveFarm, listFarms, listFarmBadges } = defaultAdminService;
