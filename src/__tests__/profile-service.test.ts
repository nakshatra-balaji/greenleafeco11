import { createProfileService } from '@/services/profile-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({
  supabase: {},
}));

describe('profileService', () => {
  describe('getMyReviewerAccess', () => {
    it('says when the signed-in reviewer’s access is off, and when', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.maybeSingle.mockResolvedValue({ data: { role: 'reviewer', disabled_at: '2026-11-17T21:00:00Z' }, error: null });
      await expect(createProfileService(fake.client).getMyReviewerAccess()).resolves.toEqual({
        disabled: true, disabledAt: '2026-11-17T21:00:00Z',
      });
      expect(fake.query.select).toHaveBeenCalledWith('role, disabled_at');
    });

    it('is on for a reviewer whose access is on, and for every other role', async () => {
      for (const data of [{ role: 'reviewer', disabled_at: null }, { role: 'farm', disabled_at: null }]) {
        const fake = createFakeSupabaseClient();
        fake.query.maybeSingle.mockResolvedValue({ data, error: null });
        await expect(createProfileService(fake.client).getMyReviewerAccess()).resolves.toEqual({ disabled: false, disabledAt: null });
      }
    });

    it('reports a missing profile', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.maybeSingle.mockResolvedValue({ data: null, error: null });
      await expect(createProfileService(fake.client).getMyReviewerAccess()).rejects.toMatchObject({ code: 'NOT_FOUND' });
    });
  });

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
