import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';
import type { Enums } from '@/types/database';

export type ProductCategory = Enums<'product_category'>;

export interface PublicFarmLocation {
  city: string | null;
  state: string | null;
}

/**
 * A farm's public point on the map (api.md §5.1, farm map plan): its exact
 * point only when the farm chose to show it (`exact`), and otherwise rounded
 * to about 1 km. Distances are worked out from this point, never sent
 * anywhere.
 */
export interface PublicFarmPoint {
  latitude: number;
  longitude: number;
  exact: boolean;
}

export interface PublicFarmBadge {
  publicId: string;
  badgeType: string;
  grantedAt: string;
  expiresAt: string;
}

export interface PublicFarmSummary {
  publicId: string;
  name: string;
  location: PublicFarmLocation;
  /** Null when the farm has no point yet; it isn't on the map. */
  point: PublicFarmPoint | null;
  productCategories: ProductCategory[];
  badges: PublicFarmBadge[];
  /** At least one upcoming opportunity accepting volunteers has a spot left (decided 2026-11-16). */
  volunteersNeeded: boolean;
}

export interface PublicFarmProduct {
  /** Names the product when a member redeems it. */
  publicId: string;
  name: string;
  category: ProductCategory;
  tokenValue: number;
  description: string | null;
  /** Marked sold out, or none left; how many are left is never public. */
  soldOut: boolean;
}

export interface PublicFarmDetail {
  publicId: string;
  name: string;
  description: string | null;
  location: PublicFarmLocation;
  point: PublicFarmPoint | null;
  products: PublicFarmProduct[];
  badges: PublicFarmBadge[];
}

/**
 * Where to find a farm and how to reach it (api.md §6.25). Not public: only a
 * member with an open signup at the farm, or a redemption there waiting for
 * pickup, gets them. Fields the farm left blank are null.
 */
export interface FarmVisitDetails {
  name: string;
  contactPerson: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  address: { street: string | null; city: string | null; state: string | null; zip: string | null };
  /**
   * The farm's own pin, or the point its street address matched. Null
   * otherwise, such as a point that matched only the ZIP code, and directions
   * then use the address.
   */
  point: { latitude: number; longitude: number } | null;
}

export interface ListFarmsOptions {
  search?: string;
  productCategory?: ProductCategory;
  badgeTypeId?: string;
  state?: string;
  /** Opaque cursor returned as `nextAfter` by the preceding page. */
  after?: string;
}

export interface PublicFarmPage {
  farms: PublicFarmSummary[];
  nextAfter: string | null;
}

export const FARM_PAGE_SIZE = 20;
export const MAX_FARM_SEARCH_LENGTH = 100;
export const MAX_FARM_STATE_LENGTH = 100;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type FarmDiscoveryClient = Pick<typeof supabase, 'rpc'>;

type PublicFarmBadgeRow = {
  public_id: string;
  badge_type: string;
  granted_at: string;
  expires_at: string;
};

type PublicLocationRow = {
  city: string | null;
  state: string | null;
};

type PublicPointRow = {
  latitude?: unknown;
  longitude?: unknown;
  exact?: unknown;
} | null;

type PublicFarmSummaryRow = {
  public_id: string;
  farm_name: string;
  public_location: PublicLocationRow;
  location?: PublicPointRow;
  product_categories: ProductCategory[];
  badges: PublicFarmBadgeRow[];
  volunteers_needed?: boolean;
};

type PublicFarmDetailRow = {
  public_id: string;
  farm_name: string;
  description: string | null;
  public_location: PublicLocationRow;
  location?: PublicPointRow;
  products: {
    public_id: string;
    name: string;
    category: ProductCategory;
    token_value: number;
    description?: string | null;
    sold_out?: boolean;
  }[];
  badges: PublicFarmBadgeRow[];
};

type FarmVisitRow = {
  farm_name: string;
  contact_person: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  address_street: string | null;
  address_city: string | null;
  address_state: string | null;
  address_zip: string | null;
  latitude: unknown;
  longitude: unknown;
};

type FarmCursorRow = {
  farm_name: string;
  public_id: string;
};

type PublicFarmPageRow = {
  farms: PublicFarmSummaryRow[];
  next_after: FarmCursorRow | null;
};

function validationError(field: string, message: string): AppError {
  return {
    code: 'VALIDATION_FAILED',
    message,
    fieldErrors: { [field]: message },
    retryable: false,
  };
}

function optionalText(
  value: string | undefined,
  maximum: number,
  field: 'search' | 'state'
): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > maximum) {
    const label = field === 'search' ? 'Search' : 'State';
    throw validationError(field, `${label} must be ${maximum} characters or fewer.`);
  }
  return trimmed;
}

function validUuid(value: string, field: string, label: string): string {
  const trimmed = value.trim();
  if (!UUID_PATTERN.test(trimmed)) {
    throw validationError(field, `${label} is not valid.`);
  }
  return trimmed.toLowerCase();
}

function encodeCursor(cursor: FarmCursorRow): string {
  return encodeURIComponent(JSON.stringify(cursor));
}

function decodeCursor(value: string): FarmCursorRow {
  try {
    const cursor = JSON.parse(decodeURIComponent(value)) as Partial<FarmCursorRow>;
    if (
      typeof cursor.farm_name !== 'string' ||
      !cursor.farm_name ||
      typeof cursor.public_id !== 'string' ||
      !UUID_PATTERN.test(cursor.public_id)
    ) {
      throw new Error('Invalid cursor');
    }
    return { farm_name: cursor.farm_name, public_id: cursor.public_id.toLowerCase() };
  } catch {
    throw validationError('after', 'That farm page link is not valid. Start again.');
  }
}

function toBadge(row: PublicFarmBadgeRow): PublicFarmBadge {
  return {
    publicId: row.public_id,
    badgeType: row.badge_type,
    grantedAt: row.granted_at,
    expiresAt: row.expires_at,
  };
}

// The public point, or null when there's none or it isn't a usable point.
function toPoint(row: PublicPointRow | undefined): PublicFarmPoint | null {
  if (!row) return null;
  const { latitude, longitude, exact } = row;
  if (
    typeof latitude !== 'number' || typeof longitude !== 'number' ||
    !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
    latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180
  ) {
    return null;
  }
  return { latitude, longitude, exact: exact === true };
}

// Farm settings saves blank optional fields as empty text.
function filled(value: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function toVisit(row: FarmVisitRow): FarmVisitDetails {
  const point = toPoint({ latitude: row.latitude, longitude: row.longitude });
  return {
    name: row.farm_name,
    contactPerson: filled(row.contact_person),
    contactPhone: filled(row.contact_phone),
    contactEmail: filled(row.contact_email),
    address: {
      street: filled(row.address_street),
      city: filled(row.address_city),
      state: filled(row.address_state),
      zip: filled(row.address_zip),
    },
    point: point && { latitude: point.latitude, longitude: point.longitude },
  };
}

function toSummary(row: PublicFarmSummaryRow): PublicFarmSummary {
  return {
    publicId: row.public_id,
    name: row.farm_name,
    location: row.public_location,
    point: toPoint(row.location),
    productCategories: row.product_categories,
    badges: row.badges.map(toBadge),
    volunteersNeeded: row.volunteers_needed === true,
  };
}

function toDetail(row: PublicFarmDetailRow): PublicFarmDetail {
  return {
    publicId: row.public_id,
    name: row.farm_name,
    description: row.description,
    location: row.public_location,
    point: toPoint(row.location),
    products: row.products.map((product) => ({
      publicId: product.public_id,
      name: product.name,
      category: product.category,
      tokenValue: product.token_value,
      description: product.description ?? null,
      soldOut: product.sold_out ?? false,
    })),
    badges: row.badges.map(toBadge),
  };
}

export function createFarmDiscoveryService(client: FarmDiscoveryClient) {
  async function listFarms(options: ListFarmsOptions = {}): Promise<PublicFarmPage> {
    const search = optionalText(
      options.search,
      MAX_FARM_SEARCH_LENGTH,
      'search'
    );
    const state = optionalText(options.state, MAX_FARM_STATE_LENGTH, 'state');
    const badgeTypeId = options.badgeTypeId
      ? validUuid(options.badgeTypeId, 'badgeTypeId', 'Badge type')
      : undefined;
    const cursor = options.after ? decodeCursor(options.after) : undefined;

    let result;
    try {
      result = await client.rpc('list_public_farms', {
        p_search: search,
        p_product_category: options.productCategory,
        p_badge_type_id: badgeTypeId,
        p_state: state,
        p_after_name: cursor?.farm_name,
        p_after_public_id: cursor?.public_id,
        p_limit: FARM_PAGE_SIZE,
      });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    const page = result.data as unknown as PublicFarmPageRow;
    return {
      farms: (page.farms ?? []).map(toSummary),
      nextAfter: page.next_after ? encodeCursor(page.next_after) : null,
    };
  }

  async function getFarm(publicId: string): Promise<PublicFarmDetail | null> {
    const id = validUuid(publicId, 'farmId', 'Farm ID');
    let result;

    try {
      result = await client.rpc('get_public_farm', { p_public_id: id });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    return result.data
      ? toDetail(result.data as unknown as PublicFarmDetailRow)
      : null;
  }

  /**
   * A farm's address and contact details, for a member who has an open
   * signup there or a redemption waiting for pickup (api.md §6.25). Null for
   * anyone else, and once neither is open.
   */
  async function getFarmVisitDetails(publicId: string): Promise<FarmVisitDetails | null> {
    const id = validUuid(publicId, 'farmId', 'Farm ID');
    let result;

    try {
      result = await client.rpc('farm_visit_details', { p_farm_public_id: id });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    const row = (result.data as unknown as FarmVisitRow[] | null)?.[0];
    return row ? toVisit(row) : null;
  }

  return { listFarms, getFarm, getFarmVisitDetails };
}

const defaultFarmDiscoveryService = createFarmDiscoveryService(supabase);

export const { listFarms, getFarm, getFarmVisitDetails } = defaultFarmDiscoveryService;
