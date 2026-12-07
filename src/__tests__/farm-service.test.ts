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

// Farm map plan step 2: the farm's point.
describe('the farm\'s point', () => {
  it('reads the farm\'s own point, but never when geocoding last tried its address', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.maybeSingle.mockResolvedValue({ data: farm, error: null });
    await createFarmService(fake.client).getMyFarm();
    const columns = (fake.query.select.mock.calls[0][0] as string).split(',').map((column) => column.trim());
    expect(columns).toEqual(expect.arrayContaining(['latitude', 'longitude', 'location_source', 'location_precision', 'show_exact_location', 'located_at']));
    expect(columns).not.toContain('geocode_attempted_at');
  });

  describe('geocodeMyFarm', () => {
    it('asks the geocode-farm function, and returns the saved point with the address the geocoder matched', async () => {
      const fake = createFakeSupabaseClient();
      fake.functions.invoke.mockResolvedValue({
        data: { status: 'matched', location: { latitude: 38.898703, longitude: -77.035189, precision: 'address' }, matchedAddress: '1600 PENNSYLVANIA AVE NW, WASHINGTON, DC, 20500' },
        error: null,
      });

      await expect(createFarmService(fake.client).geocodeMyFarm()).resolves.toEqual({
        status: 'matched',
        point: { latitude: 38.898703, longitude: -77.035189 },
        precision: 'address',
        matchedAddress: '1600 PENNSYLVANIA AVE NW, WASHINGTON, DC, 20500',
      });
      expect(fake.functions.invoke).toHaveBeenCalledWith('geocode-farm', { body: {} });
    });

    it('says when the address couldn\'t be matched', async () => {
      const fake = createFakeSupabaseClient();
      fake.functions.invoke.mockResolvedValue({ data: { status: 'not_found' }, error: null });
      await expect(createFarmService(fake.client).geocodeMyFarm()).resolves.toEqual({ status: 'not_found' });
    });

    it('passes on the function\'s own error, such as a changed address', async () => {
      const fake = createFakeSupabaseClient();
      const body = { error: { code: 'CONFLICT', message: 'Your farm’s address or pin changed while we looked it up. Please try again.', retryable: false } };
      fake.functions.invoke.mockResolvedValue({ data: null, error: { context: { json: async () => body } } });
      await expect(createFarmService(fake.client).geocodeMyFarm()).rejects.toEqual(body.error);
    });

    it('is retryable, saying the address is saved, when the function can\'t be reached', async () => {
      const fake = createFakeSupabaseClient();
      fake.functions.invoke.mockResolvedValue({ data: null, error: new Error('Failed to send a request to the Edge Function') });
      await expect(createFarmService(fake.client).geocodeMyFarm()).rejects.toMatchObject({
        code: 'UNAVAILABLE',
        retryable: true,
        message: expect.stringContaining('Your address is saved'),
      });
    });

    it('refuses a reply that isn\'t a usable point', async () => {
      const fake = createFakeSupabaseClient();
      fake.functions.invoke.mockResolvedValue({ data: { status: 'matched', location: { latitude: 'north', longitude: -77, precision: 'address' } }, error: null });
      // As the invitation service treats an unexpected reply.
      await expect(createFarmService(fake.client).geocodeMyFarm()).rejects.toMatchObject({ code: 'UNKNOWN' });
    });
  });

  describe('setFarmLocation', () => {
    it('places the farm\'s pin through set_farm_location() and returns the point it saved', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: [{ latitude: 42.034568, longitude: -93.620123, location_source: 'farm', location_precision: 'farm', located_at: '2026-12-04T15:00:00Z' }],
        error: null,
      });

      await expect(createFarmService(fake.client).setFarmLocation(42.03456789, -93.62012345)).resolves.toEqual({
        latitude: 42.034568,
        longitude: -93.620123,
        source: 'farm',
        precision: 'farm',
        locatedAt: '2026-12-04T15:00:00Z',
      });
      expect(fake.rpc).toHaveBeenCalledWith('set_farm_location', { p_latitude: 42.03456789, p_longitude: -93.62012345 });
    });

    it.each([
      ['outside the United States', 48.8566, 2.3522],
      ['south of Puerto Rico', 10, -66],
      ['not a number', Number.NaN, -93],
      ['infinite', 42, Number.NEGATIVE_INFINITY],
    ])('refuses a point %s before calling Supabase', async (_name, latitude, longitude) => {
      const fake = createFakeSupabaseClient();
      await expect(createFarmService(fake.client).setFarmLocation(latitude, longitude)).rejects.toMatchObject({
        code: 'VALIDATION_FAILED',
        fieldErrors: { location: 'Place the pin in the United States.' },
      });
      expect(fake.rpc).not.toHaveBeenCalled();
    });

    it('maps the database\'s refusals', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: null, error: { code: '55000', message: 'Start your farm\'s setup first' } });
      await expect(createFarmService(fake.client).setFarmLocation(42, -93)).rejects.toMatchObject({ code: 'INVALID_STATE_TRANSITION' });
    });
  });

  it('saves only the exact-location choice, for the farm', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.single.mockResolvedValue({ data: { ...farm, show_exact_location: true }, error: null });
    await expect(createFarmService(fake.client).setShowExactLocation(farm.id, true)).resolves.toMatchObject({ show_exact_location: true });
    expect(fake.query.update).toHaveBeenCalledWith({ show_exact_location: true });
    expect(fake.query.eq).toHaveBeenCalledWith('id', farm.id);
  });
});
