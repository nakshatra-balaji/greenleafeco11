import { isUsTimeZone } from '@/constants/us-time-zones';
import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError, mapFunctionError } from '@/services/errors';
import type { Enums, Tables } from '@/types/database';

/**
 * Every farm column a farm can read. `approved_by`, the administrator who
 * approved the farm, is left out: farms can't read it (GLE-149).
 */
// One string literal, so the Supabase client can type the result from it.
const FARM_COLUMNS = 'id, public_id, profile_id, farm_name, description, setup_at, listed_status, approval_status, approved_at, contact_phone, contact_email, contact_person, address_street, address_city, address_state, address_zip, time_zone, latitude, longitude, location_source, location_precision, show_exact_location, located_at, created_at, updated_at';

/** The farm's own row. Who approved it, and when geocoding last tried its address, aren't readable by the farm. */
export type Farm = Omit<Tables<'farms'>, 'approved_by' | 'geocode_attempted_at'>;

export interface CreateFarmInput {
  farmName: string;
  contactPerson?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
}

export interface FarmLocationInput {
  street: string;
  city: string;
  state: string;
  zip: string;
}

// Everything Farm settings edits, saved together after setup.
export interface FarmSettingsInput extends FarmLocationInput {
  farmName: string;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
  description: string;
  /**
   * One of US_TIME_ZONES. Leave it out, or send the farm's current zone, to
   * keep the zone; changing the state then sets the new state's zone. A
   * different zone is the farm's own choice and wins (admin plan entry 4.1).
   */
  timeZone?: string;
}

export const MAX_FARM_DESCRIPTION_LENGTH = 2000;

/** A farm's own point on the map (farm map plan). Private to the farm. */
export interface FarmPoint {
  latitude: number;
  longitude: number;
}

/** A pin the farm placed, as set_farm_location() saves it (api.md §6.21). */
export interface SavedFarmPin extends FarmPoint {
  source: Enums<'farm_location_source'>;
  precision: Enums<'farm_location_precision'>;
  locatedAt: string;
}

/**
 * What geocoding the farm's saved address found (api.md §6.22). A match is
 * already saved; `matchedAddress` is the address as the geocoder matched it,
 * which can differ from the one saved, for the farm to confirm on the map.
 * With no match, the farm places its pin itself.
 */
export type FarmGeocodeResult =
  | { status: 'matched'; point: FarmPoint; precision: 'address' | 'zip'; matchedAddress: string }
  | { status: 'not_found' };

/**
 * Where set_farm_location() takes a pin: the United States, with its states
 * and Puerto Rico. The database checks the same bounds.
 */
export const US_PIN_BOUNDS = { minLatitude: 18, maxLatitude: 72, minLongitude: -180, maxLongitude: -65 } as const;

// Optional text: trimmed, and blank saved as empty (null).
function optional(value: string): string | null {
  return value.trim() || null;
}

function isCoordinate(value: unknown, minimum: number, maximum: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= minimum && value <= maximum;
}

type FarmServiceClient = Pick<typeof supabase, 'auth' | 'from' | 'rpc' | 'functions'>;

function hasErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === code
  );
}

export function createFarmService(client: FarmServiceClient) {
  async function getMyFarm(): Promise<Farm | null> {
    let result;

    try {
      result = await client.from('farms').select(FARM_COLUMNS).maybeSingle();
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      throw mapError(result.error);
    }

    return result.data;
  }

  async function createFarm(input: CreateFarmInput): Promise<Farm> {
    let userResult;

    try {
      userResult = await client.auth.getUser();
    } catch (error) {
      throw mapError(error);
    }

    if (userResult.error) {
      throw mapError(userResult.error);
    }

    if (!userResult.data.user) {
      throw mapError({ code: 'session_not_found' });
    }

    let insertResult;

    try {
      insertResult = await client
        .from('farms')
        .insert({
          profile_id: userResult.data.user.id,
          farm_name: input.farmName,
          contact_person: input.contactPerson ?? null,
          contact_phone: input.contactPhone ?? null,
          contact_email: input.contactEmail ?? null,
        })
        .select(FARM_COLUMNS)
        .single();
    } catch (error) {
      throw mapError(error);
    }

    if (insertResult.error) {
      if (hasErrorCode(insertResult.error, '23505')) {
        const existingFarm = await getMyFarm();

        if (existingFarm) {
          return existingFarm;
        }
      }

      throw mapError(insertResult.error);
    }

    if (!insertResult.data) {
      throw mapError(new Error('Farm creation returned no farm.'));
    }

    return insertResult.data;
  }

  async function updateContact(id: string, input: CreateFarmInput): Promise<Farm> {
    return updateFarm(id, {
      farm_name: input.farmName,
      contact_person: input.contactPerson ?? null,
      contact_phone: input.contactPhone ?? null,
      contact_email: input.contactEmail ?? null,
    });
  }

  async function updateFarm(id: string, fields: {
    farm_name?: string;
    contact_person?: string | null;
    contact_phone?: string | null;
    contact_email?: string | null;
    address_street?: string;
    address_city?: string;
    address_state?: string;
    address_zip?: string;
    description?: string | null;
    time_zone?: string;
  }): Promise<Farm> {
    try {
      const result = await client.from('farms').update(fields).eq('id', id).select(FARM_COLUMNS).single();
      if (result.error) throw result.error;
      if (!result.data) throw new Error('Farm update returned no farm.');
      return result.data;
    } catch (error) {
      throw mapError(error);
    }
  }

  async function saveLocation(id: string, input: FarmLocationInput): Promise<Farm> {
    return updateFarm(id, {
      address_street: input.street.trim(),
      address_city: input.city.trim(),
      address_state: input.state.trim(),
      address_zip: input.zip.trim(),
    });
  }

  // One update, so a failed save changes nothing. The database keeps the
  // address complete and the bio within its limit after setup.
  async function saveSettings(id: string, input: FarmSettingsInput): Promise<Farm> {
    if (input.timeZone !== undefined && !isUsTimeZone(input.timeZone)) {
      const message = 'Choose a US time zone.';
      throw { code: 'VALIDATION_FAILED', message, fieldErrors: { timeZone: message }, retryable: false } satisfies AppError;
    }
    return updateFarm(id, {
      farm_name: input.farmName.trim(),
      contact_person: optional(input.contactPerson),
      contact_phone: optional(input.contactPhone),
      contact_email: optional(input.contactEmail),
      address_street: input.street.trim(),
      address_city: input.city.trim(),
      address_state: input.state.trim(),
      address_zip: input.zip.trim(),
      description: optional(input.description),
      ...(input.timeZone !== undefined && { time_zone: input.timeZone }),
    });
  }

  async function setListed(listed: boolean): Promise<Farm> {
    const farm = await getMyFarm();
    if (!farm?.approval_status) {
      throw { code: 'FORBIDDEN', message: 'Your farm must be approved before changing its public listing.', retryable: false };
    }
    try {
      const result = await client.from('farms').update({ listed_status: listed }).eq('id', farm.id).select(FARM_COLUMNS).single();
      if (result.error) throw result.error;
      if (!result.data) throw new Error('Listing update returned no farm.');
      return result.data;
    } catch (error) {
      throw mapError(error);
    }
  }

  async function completeSetup(description: string): Promise<Farm> {
    try {
      const result = await client.rpc('complete_farm_setup', { p_description: description.trim() });
      if (result.error) throw result.error;
      return result.data;
    } catch (error) {
      throw mapError(error);
    }
  }

  /**
   * Has the server geocode the farm's saved address (api.md §6.22), after
   * saving it. A failure never undoes the saved address: the farm can place
   * its pin itself, and the hourly job tries again.
   */
  async function geocodeMyFarm(): Promise<FarmGeocodeResult> {
    let result;
    try {
      result = await client.functions.invoke('geocode-farm', { body: {} });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      throw await mapFunctionError(
        result.error,
        'The map lookup is unavailable right now. Your address is saved; you can place your pin yourself or try again later.'
      );
    }

    const data = (typeof result.data === 'object' && result.data !== null ? result.data : {}) as {
      status?: unknown;
      location?: { latitude?: unknown; longitude?: unknown; precision?: unknown } | null;
      matchedAddress?: unknown;
    };

    if (data.status === 'not_found') {
      return { status: 'not_found' };
    }

    const location = data.location;
    if (
      data.status === 'matched' &&
      location &&
      isCoordinate(location.latitude, -90, 90) &&
      isCoordinate(location.longitude, -180, 180) &&
      (location.precision === 'address' || location.precision === 'zip')
    ) {
      return {
        status: 'matched',
        point: { latitude: location.latitude, longitude: location.longitude },
        precision: location.precision,
        matchedAddress: typeof data.matchedAddress === 'string' ? data.matchedAddress : '',
      };
    }

    throw mapError(new Error('The geocoding function returned an unexpected response.'));
  }

  /**
   * Places or moves the farm's own pin (api.md §6.21), such as at its gate.
   * Geocoding never replaces it until the address changes. Points outside
   * the United States are refused before calling Supabase.
   */
  async function setFarmLocation(latitude: number, longitude: number): Promise<SavedFarmPin> {
    if (
      !isCoordinate(latitude, US_PIN_BOUNDS.minLatitude, US_PIN_BOUNDS.maxLatitude) ||
      !isCoordinate(longitude, US_PIN_BOUNDS.minLongitude, US_PIN_BOUNDS.maxLongitude)
    ) {
      const message = 'Place the pin in the United States.';
      throw { code: 'VALIDATION_FAILED', message, fieldErrors: { location: message }, retryable: false } satisfies AppError;
    }

    let result;
    try {
      result = await client.rpc('set_farm_location', { p_latitude: latitude, p_longitude: longitude });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) throw mapError(result.error);
    const [row] = (result.data ?? []) as {
      latitude: number;
      longitude: number;
      location_source: Enums<'farm_location_source'>;
      location_precision: Enums<'farm_location_precision'>;
      located_at: string;
    }[];
    if (!row) throw mapError(new Error('Placing the pin returned no point.'));
    return {
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      source: row.location_source,
      precision: row.location_precision,
      locatedAt: row.located_at,
    };
  }

  /**
   * The farm's choice of whether farm browsing shows its exact point, or the
   * point rounded to about 1 km (decided 2026-12-02; off by default).
   */
  async function setShowExactLocation(id: string, show: boolean): Promise<Farm> {
    try {
      const result = await client.from('farms').update({ show_exact_location: show }).eq('id', id).select(FARM_COLUMNS).single();
      if (result.error) throw result.error;
      if (!result.data) throw new Error('Location choice update returned no farm.');
      return result.data;
    } catch (error) {
      throw mapError(error);
    }
  }

  return {
    getMyFarm,
    createFarm,
    updateContact,
    saveLocation,
    saveSettings,
    setListed,
    completeSetup,
    geocodeMyFarm,
    setFarmLocation,
    setShowExactLocation,
  };
}

const defaultFarmService = createFarmService(supabase);

export const {
  getMyFarm,
  createFarm,
  updateContact,
  saveLocation,
  saveSettings,
  setListed,
  completeSetup,
  geocodeMyFarm,
  setFarmLocation,
  setShowExactLocation,
} = defaultFarmService;
