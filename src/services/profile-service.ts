import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';
import type { Tables } from '@/types/database';

export type CurrentProfile = Pick<Tables<'profiles'>, 'id' | 'name' | 'role'>;

type ProfileServiceClient = Pick<typeof supabase, 'from'>;

const PROFILE_COLUMNS = 'id, name, role';

const missingProfileError: AppError = {
  code: 'NOT_FOUND',
  message: 'Your profile could not be found.',
  retryable: false,
};

export function createProfileService(client: ProfileServiceClient) {
  async function getCurrentProfile(): Promise<CurrentProfile> {
    let result;

    try {
      result = await client.from('profiles').select(PROFILE_COLUMNS).maybeSingle();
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

  async function updateMyName(name: string): Promise<CurrentProfile> {
    let result;

    try {
      // RLS limits the update to the signed-in user's profile, and column
      // privileges allow the client to change only the name—not the role.
      result = await client
        .from('profiles')
        .update({ name: name.trim() })
        .select(PROFILE_COLUMNS)
        .maybeSingle();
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

  return { getCurrentProfile, updateMyName };
}

const defaultProfileService = createProfileService(supabase);

export const { getCurrentProfile, updateMyName } = defaultProfileService;
