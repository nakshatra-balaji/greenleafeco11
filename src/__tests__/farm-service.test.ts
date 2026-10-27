import type { User } from '@supabase/supabase-js';

import { createFarmService, type Farm } from '@/services/farm-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({
  supabase: {},
}));

const user = { id: 'profile-id' } as User;
const farm: Farm = {
  id: 'farm-id',
  profile_id: user.id,
  farm_name: 'Green Acres',
  description: null,
  setup_at: null,
  listed_status: false,
  approval_status: false,
  contact_phone: '555-0100',
  contact_email: 'farm@example.com',
  contact_person: 'Ana',
  address_street: null,
  address_city: null,
  address_state: null,
  address_zip: null,
  created_at: '2026-10-27T12:00:00Z',
  updated_at: '2026-10-27T12:00:00Z',
};

describe('farmService', () => {
  it('returns the current user\'s farm', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.maybeSingle.mockResolvedValue({ data: farm, error: null });
    const service = createFarmService(fake.client);

    await expect(service.getMyFarm()).resolves.toEqual(farm);
    expect(fake.from).toHaveBeenCalledWith('farms');
    expect(fake.query.select).toHaveBeenCalledWith('*');
  });

  it('returns null when the current user has no farm', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.maybeSingle.mockResolvedValue({ data: null, error: null });
    const service = createFarmService(fake.client);

    await expect(service.getMyFarm()).resolves.toBeNull();
  });

  it('maps farm query failures', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.maybeSingle.mockRejectedValue(new TypeError('Network request failed'));
    const service = createFarmService(fake.client);

    await expect(service.getMyFarm()).rejects.toMatchObject({
      code: 'UNAVAILABLE',
      retryable: true,
    });
  });

  it('creates a farm owned by the authenticated user', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.getUser.mockResolvedValue({ data: { user }, error: null });
    fake.query.single.mockResolvedValue({ data: farm, error: null });
    const service = createFarmService(fake.client);

    await expect(
      service.createFarm({
        farmName: 'Green Acres',
        contactPerson: 'Ana',
        contactPhone: '555-0100',
        contactEmail: 'farm@example.com',
      })
    ).resolves.toEqual(farm);
    expect(fake.query.insert).toHaveBeenCalledWith({
      profile_id: user.id,
      farm_name: 'Green Acres',
      contact_person: 'Ana',
      contact_phone: '555-0100',
      contact_email: 'farm@example.com',
    });
  });

  it('returns the existing farm when creation is retried', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.getUser.mockResolvedValue({ data: { user }, error: null });
    fake.query.single.mockResolvedValue({
      data: null,
      error: { code: '23505', message: 'duplicate profile_id' },
    });
    fake.query.maybeSingle.mockResolvedValue({ data: farm, error: null });
    const service = createFarmService(fake.client);

    await expect(service.createFarm({ farmName: 'Green Acres' })).resolves.toEqual(farm);
    expect(fake.query.maybeSingle).toHaveBeenCalledTimes(1);
  });

  it('requires an authenticated user to create a farm', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.getUser.mockResolvedValue({ data: { user: null }, error: null });
    const service = createFarmService(fake.client);

    await expect(service.createFarm({ farmName: 'Green Acres' })).rejects.toEqual({
      code: 'AUTH_REQUIRED',
      message: 'Please sign in to continue.',
      retryable: false,
    });
    expect(fake.query.insert).not.toHaveBeenCalled();
  });

  it('maps farm creation permission failures', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.getUser.mockResolvedValue({ data: { user }, error: null });
    fake.query.single.mockResolvedValue({
      data: null,
      error: { code: '42501', message: 'permission denied' },
    });
    const service = createFarmService(fake.client);

    await expect(service.createFarm({ farmName: 'Green Acres' })).rejects.toMatchObject({
      code: 'FORBIDDEN',
      retryable: false,
    });
  });
});
