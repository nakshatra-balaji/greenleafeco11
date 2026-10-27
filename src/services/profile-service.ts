import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';
import type { Tables } from '@/types/database';

export type CurrentProfile = Pick<Tables<'profiles'>, 'id' | 'name' | 'role'>;

type ProfileServiceClient = Pick<typeof supabase, 'from'>;

const missingProfileError: AppError = {
  code: 'NOT_FOUND',
  message: 'Your profile could not be found.',
  retryable: false,
};

export function createProfileService(client: ProfileServiceClient) {
  async function getCurrentProfile(): Promise<CurrentProfile> {
    let result;

    try {
      result = await client.from('profiles').select('id, name, role').maybeSingle();
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      throw mapError(result.error);
    }

    if (!result.data) {
      throw missingProfileError;
    }

    return result.data;
  }

  return { getCurrentProfile };
}

const defaultProfileService = createProfileService(supabase);

export const { getCurrentProfile } = defaultProfileService;
