import { supabase } from '@/lib/supabase';
import { mapError } from '@/services/errors';
import type { Tables } from '@/types/database';

export type Farm = Tables<'farms'>;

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
      result = await client.from('farms').select('*').maybeSingle();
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
        .select('*')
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
    produce_selections?: string[];
    farm_name?: string;
    contact_person?: string | null;
    contact_phone?: string | null;
    contact_email?: string | null;
    address_street?: string;
    address_city?: string;
    address_state?: string;
    address_zip?: string;
  }): Promise<Farm> {
    try {
      const result = await client.from('farms').update(fields).eq('id', id).select('*').single();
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

  async function saveProduce(id: string, selections: string[]): Promise<Farm> {
    const values = [...new Set(selections.map((value) => value.trim()).filter(Boolean))];
    if (!values.length || values.length > 50 || values.some((value) => value.length > 80)) {
      throw mapError({ code: '22023' });
    }
    return updateFarm(id, { produce_selections: values });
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

  return { getMyFarm, createFarm, updateContact, saveLocation, saveProduce, completeSetup };
}

const defaultFarmService = createFarmService(supabase);

export const { getMyFarm, createFarm, updateContact, saveLocation, saveProduce, completeSetup } = defaultFarmService;
