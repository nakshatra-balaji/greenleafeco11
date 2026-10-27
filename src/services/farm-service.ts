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

type FarmServiceClient = Pick<typeof supabase, 'auth' | 'from'>;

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

  return { getMyFarm, createFarm };
}

const defaultFarmService = createFarmService(supabase);

export const { getMyFarm, createFarm } = defaultFarmService;
