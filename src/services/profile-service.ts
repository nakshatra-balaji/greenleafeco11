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

/**
 * Whether the signed-in reviewer's access is turned off (plan entry 8.4): they
 * can sign in but not review, and their home says so. Always on for other roles.
 */
export interface MyReviewerAccess {
  disabled: boolean;
  /** When an administrator turned it off; null while it's on. */
  disabledAt: string | null;
}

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

  async function getMyReviewerAccess(): Promise<MyReviewerAccess> {
    let result;

    try {
      result = await client.from('profiles').select('role, disabled_at').maybeSingle();
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      throw mapError(result.error);
    }

    if (!result.data) {
      throw missingProfileError;
    }

    const disabledAt = result.data.role === 'reviewer' ? result.data.disabled_at : null;
    return { disabled: disabledAt !== null, disabledAt };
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

  return { getCurrentProfile, getMyReviewerAccess, updateMyName };
}

const defaultProfileService = createProfileService(supabase);

export const { getCurrentProfile, getMyReviewerAccess, updateMyName } = defaultProfileService;
