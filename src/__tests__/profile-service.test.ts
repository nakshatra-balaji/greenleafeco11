import { createProfileService } from '@/services/profile-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({
  supabase: {},
}));

describe('profileService', () => {
  it('returns the current profile projection', async () => {
    const fake = createFakeSupabaseClient();
    const profile = {
      id: 'profile-id',
      name: 'Ana',
      role: 'community_member' as const,
    };
    fake.query.maybeSingle.mockResolvedValue({ data: profile, error: null });
    const service = createProfileService(fake.client);

    await expect(service.getCurrentProfile()).resolves.toEqual(profile);
    expect(fake.from).toHaveBeenCalledWith('profiles');
    expect(fake.query.select).toHaveBeenCalledWith('id, name, role');
  });

  it('returns an explicit error when the profile is missing', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.maybeSingle.mockResolvedValue({ data: null, error: null });
    const service = createProfileService(fake.client);

    await expect(service.getCurrentProfile()).rejects.toEqual({
      code: 'NOT_FOUND',
      message: 'Your profile could not be found.',
      retryable: false,
    });
  });

  it('maps profile query failures', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.maybeSingle.mockResolvedValue({
      data: null,
      error: { code: '42501', message: 'permission denied' },
    });
    const service = createProfileService(fake.client);

    await expect(service.getCurrentProfile()).rejects.toMatchObject({
      code: 'FORBIDDEN',
      retryable: false,
    });
  });

  it('trims and updates the current profile name', async () => {
    const fake = createFakeSupabaseClient();
    const updatedProfile = {
      id: 'profile-id',
      name: 'Ana Briceno',
      role: 'community_member' as const,
    };
    fake.query.maybeSingle.mockResolvedValue({ data: updatedProfile, error: null });
    const service = createProfileService(fake.client);

    await expect(service.updateMyName('  Ana Briceno  ')).resolves.toEqual(updatedProfile);
    expect(fake.from).toHaveBeenCalledWith('profiles');
    expect(fake.query.update).toHaveBeenCalledWith({ name: 'Ana Briceno' });
    expect(fake.query.select).toHaveBeenCalledWith('id, name, role');
  });

  it('returns an explicit error when the profile to update is missing', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.maybeSingle.mockResolvedValue({ data: null, error: null });
    const service = createProfileService(fake.client);

    await expect(service.updateMyName('Ana')).rejects.toEqual({
      code: 'NOT_FOUND',
      message: 'Your profile could not be found.',
      retryable: false,
    });
  });

  it('maps profile update failures', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.maybeSingle.mockResolvedValue({
      data: null,
      error: { code: '23514', message: 'profiles_name_not_blank' },
    });
    const service = createProfileService(fake.client);

    await expect(service.updateMyName(' ')).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
      retryable: false,
    });
  });
});
