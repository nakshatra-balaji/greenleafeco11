import type { User } from '@supabase/supabase-js';

import { createFarmService, type Farm } from '@/services/farm-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({
  supabase: {},
}));

const user = { id: 'profile-id' } as User;
const farm: Farm = {
  id: 'farm-id',
  public_id: '00000000-0000-0000-0000-000000000001',
  profile_id: user.id,
  farm_name: 'Green Acres',
  description: null,
  setup_at: null,
  listed_status: false,
  approval_status: false,
  approved_at: null,
  contact_phone: '555-0100',
  contact_email: 'farm@example.com',
  contact_person: 'Ana',
  address_street: null,
  address_city: null,
  address_state: null,
  address_zip: null,
  time_zone: null,
  latitude: null,
  longitude: null,
  location_source: null,
  location_precision: null,
  show_exact_location: false,
  located_at: null,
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
    // By name, without approved_by, which farms can't read (GLE-149).
    const columns = (fake.query.select.mock.calls[0][0] as string).split(',').map((column) => column.trim());
    expect(columns).toEqual(expect.arrayContaining(['id', 'public_id', 'approval_status', 'approved_at', 'listed_status', 'setup_at']));
    expect(columns).not.toContain('approved_by');
    expect(columns).not.toContain('*');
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

  it('saves trimmed location fields without changing protected columns', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.single.mockResolvedValue({ data: farm, error: null });
    const service = createFarmService(fake.client);

    await expect(service.saveLocation(farm.id, {
      street: ' 1420 Meadowbrook Road ', city: ' Salinas ', state: ' California ', zip: ' 93901 ',
    })).resolves.toEqual(farm);
    expect(fake.query.update).toHaveBeenCalledWith({
      address_street: '1420 Meadowbrook Road', address_city: 'Salinas',
      address_state: 'California', address_zip: '93901',
    });
    expect(fake.query.eq).toHaveBeenCalledWith('id', farm.id);
  });

  it('surfaces a denied location update instead of reporting success', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.single.mockResolvedValue({ data: null, error: { code: '42501' } });
    const service = createFarmService(fake.client);

    await expect(service.saveLocation('another-farm', {
      street: '1420 Meadowbrook Road', city: 'Salinas', state: 'California', zip: '93901',
    })).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('updates contact details when returning to an existing farm', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.single.mockResolvedValue({ data: farm, error: null });
    const service = createFarmService(fake.client);

    await expect(service.updateContact(farm.id, { farmName: 'New farm name' })).resolves.toEqual(farm);
    expect(fake.query.update).toHaveBeenCalledWith({
      farm_name: 'New farm name', contact_person: null, contact_phone: null, contact_email: null,
    });
    expect(fake.query.eq).toHaveBeenCalledWith('id', farm.id);
  });

  it('saves every settings field in one update, trimmed, with blank optional fields cleared', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.single.mockResolvedValue({ data: farm, error: null });
    const service = createFarmService(fake.client);

    await expect(service.saveSettings(farm.id, {
      farmName: ' Green Acres ', contactPerson: ' Ana ', contactPhone: '  ', contactEmail: '',
      street: ' 1 Road ', city: ' Salinas ', state: 'California', zip: ' 93901 ', description: '  ',
    })).resolves.toEqual(farm);
    expect(fake.query.update).toHaveBeenCalledTimes(1);
    expect(fake.query.update).toHaveBeenCalledWith({
      farm_name: 'Green Acres', contact_person: 'Ana', contact_phone: null, contact_email: null,
      address_street: '1 Road', address_city: 'Salinas', address_state: 'California', address_zip: '93901',
      description: null,
    });
    expect(fake.query.eq).toHaveBeenCalledWith('id', farm.id);
  });

  it('saves a time zone the farm picked, and leaves the zone alone when none is given', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.single.mockResolvedValue({ data: farm, error: null });
    const service = createFarmService(fake.client);
    const settings = {
      farmName: 'Green Acres', contactPerson: 'Ana', contactPhone: '', contactEmail: '',
      street: '1 Road', city: 'Salinas', state: 'California', zip: '93901', description: '',
    };

    await service.saveSettings(farm.id, { ...settings, timeZone: 'America/Phoenix' });
    expect(fake.query.update).toHaveBeenLastCalledWith(expect.objectContaining({ time_zone: 'America/Phoenix' }));

    await service.saveSettings(farm.id, settings);
    expect(fake.query.update.mock.lastCall?.[0]).not.toHaveProperty('time_zone');
  });

  it('refuses a time zone outside the US list before calling Supabase', async () => {
    const fake = createFakeSupabaseClient();
    const service = createFarmService(fake.client);

    await expect(service.saveSettings(farm.id, {
      farmName: 'Green Acres', contactPerson: '', contactPhone: '', contactEmail: '',
      street: '1 Road', city: 'Salinas', state: 'California', zip: '93901', description: '', timeZone: 'Europe/London',
    })).rejects.toMatchObject({ code: 'VALIDATION_FAILED', fieldErrors: { timeZone: expect.any(String) } });
    expect(fake.query.update).not.toHaveBeenCalled();
  });

  it('reports a settings value the database rejects as a validation failure', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.single.mockResolvedValue({ data: null, error: { code: '23514' } });
    const service = createFarmService(fake.client);

    await expect(service.saveSettings(farm.id, {
      farmName: 'Green Acres', contactPerson: '', contactPhone: '', contactEmail: '',
      street: '1 Road', city: '', state: 'California', zip: '93901', description: '',
    })).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  });

  it('completes setup through the server operation without accepting an owner or timestamp', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValue({ data: farm, error: null });
    await expect(createFarmService(fake.client).completeSetup(' Bio ')).resolves.toEqual(farm);
    expect(fake.rpc).toHaveBeenCalledWith('complete_farm_setup', { p_description: 'Bio' });
    expect(fake.query.update).not.toHaveBeenCalled();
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

it('rejects listing changes while the farm is unapproved', async () => {
  const fake = createFakeSupabaseClient();
  fake.query.maybeSingle.mockResolvedValue({ data: farm, error: null });
  await expect(createFarmService(fake.client).setListed(true)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  expect(fake.query.update).not.toHaveBeenCalled();
});

it('saves only listing visibility for the approved owning farm', async () => {
  const fake = createFakeSupabaseClient();
  fake.query.maybeSingle.mockResolvedValue({ data: { ...farm, approval_status: true }, error: null });
  fake.query.single.mockResolvedValue({ data: { ...farm, approval_status: true, listed_status: true }, error: null });
  await expect(createFarmService(fake.client).setListed(true)).resolves.toMatchObject({ listed_status: true });
  expect(fake.query.update).toHaveBeenCalledWith({ listed_status: true });
  expect(fake.query.eq).toHaveBeenCalledWith('id', farm.id);
});
