import { isUsTimeZone } from '@/constants/us-time-zones';
import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';
import type { Tables } from '@/types/database';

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

// Optional text: trimmed, and blank saved as empty (null).
function optional(value: string): string | null {
  return value.trim() || null;
}

type FarmServiceClient = Pick<typeof supabase, 'auth' | 'from' | 'rpc'>;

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

  return { getMyFarm, createFarm, updateContact, saveLocation, saveSettings, setListed, completeSetup };
}

const defaultFarmService = createFarmService(supabase);

export const { getMyFarm, createFarm, updateContact, saveLocation, saveSettings, setListed, completeSetup } =
  defaultFarmService;
