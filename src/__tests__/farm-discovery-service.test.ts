import {
  createFarmDiscoveryService,
  FARM_PAGE_SIZE,
  MAX_FARM_SEARCH_LENGTH,
} from '@/services/farm-discovery-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const FARM_ID = '0f8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a34';
const NEXT_ID = '1a8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a35';
const BADGE_TYPE_ID = '2b8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a36';

const badgeRow = {
  public_id: '3c8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a37',
  badge_type: 'Soil Health',
  granted_at: '2026-11-01T12:00:00Z',
  expires_at: '2027-11-01T12:00:00Z',
};

const summaryRow = {
  public_id: FARM_ID,
  farm_name: 'Apple Acres',
  public_location: { city: 'Ithaca', state: 'New York' },
  location: { latitude: 42.44, longitude: -76.5, exact: false },
  product_categories: ['honey', 'vegetables'],
  badges: [badgeRow],
  volunteers_needed: true,
};

describe('farmDiscoveryService', () => {
  describe('listFarms', () => {
    it('maps a public farm page and uses the fixed page size', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: {
          farms: [summaryRow],
          next_after: { farm_name: 'Apple Acres', public_id: FARM_ID },
        },
        error: null,
      });

      const page = await createFarmDiscoveryService(fake.client).listFarms();

      expect(page.farms).toEqual([
        {
          publicId: FARM_ID,
          name: 'Apple Acres',
          location: { city: 'Ithaca', state: 'New York' },
          point: { latitude: 42.44, longitude: -76.5, exact: false },
          productCategories: ['honey', 'vegetables'],
          badges: [{
            publicId: badgeRow.public_id,
            badgeType: 'Soil Health',
            grantedAt: badgeRow.granted_at,
            expiresAt: badgeRow.expires_at,
          }],
          volunteersNeeded: true,
        },
      ]);
      expect(page.nextAfter).toEqual(expect.any(String));
      expect(fake.rpc).toHaveBeenCalledWith('list_public_farms', {
        p_search: undefined,
        p_product_category: undefined,
        p_badge_type_id: undefined,
        p_state: undefined,
        p_after_name: undefined,
        p_after_public_id: undefined,
        p_limit: FARM_PAGE_SIZE,
      });
    });

    it('gives no point for a farm without one, or with one that isn\'t a usable point, and reads exact only when it\'s true', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: {
          farms: [
            { ...summaryRow, location: null },
            { ...summaryRow, location: undefined },
            { ...summaryRow, location: { latitude: '42.44', longitude: -76.5, exact: false } },
            { ...summaryRow, location: { latitude: 95, longitude: -76.5, exact: false } },
            { ...summaryRow, location: { latitude: 42.44, longitude: -76.5, exact: 'yes' } },
          ],
          next_after: null,
        },
        error: null,
      });

      const page = await createFarmDiscoveryService(fake.client).listFarms();
      expect(page.farms.map((farm) => farm.point)).toEqual([
        null,
        null,
        null,
        null,
        { latitude: 42.44, longitude: -76.5, exact: false },
      ]);
    });

    it('trims filters and sends an opaque cursor back as database sort values', async () => {
      const first = createFakeSupabaseClient();
      first.rpc.mockResolvedValue({
        data: {
          farms: [summaryRow],
          next_after: { farm_name: 'Apple Acres', public_id: FARM_ID },
        },
        error: null,
      });
      const after = (await createFarmDiscoveryService(first.client).listFarms()).nextAfter!;

      const second = createFakeSupabaseClient();
      second.rpc.mockResolvedValue({
        data: {
          farms: [{ ...summaryRow, public_id: NEXT_ID, farm_name: 'Berry Barn' }],
          next_after: null,
        },
        error: null,
      });

      const page = await createFarmDiscoveryService(second.client).listFarms({
        search: '  apple  ',
        productCategory: 'vegetables',
        badgeTypeId: `  ${BADGE_TYPE_ID.toUpperCase()}  `,
        state: '  New York  ',
        after,
      });

      expect(page.nextAfter).toBeNull();
      expect(second.rpc).toHaveBeenCalledWith('list_public_farms', {
        p_search: 'apple',
        p_product_category: 'vegetables',
        p_badge_type_id: BADGE_TYPE_ID,
        p_state: 'New York',
        p_after_name: 'Apple Acres',
        p_after_public_id: FARM_ID,
        p_limit: FARM_PAGE_SIZE,
      });
    });

    it('treats blank search and state as absent', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: { farms: [], next_after: null }, error: null });

      await createFarmDiscoveryService(fake.client).listFarms({
        search: '   ',
        state: '   ',
      });

      expect(fake.rpc).toHaveBeenCalledWith(
        'list_public_farms',
        expect.objectContaining({ p_search: undefined, p_state: undefined })
      );
    });

    it('rejects an overlong search before calling Supabase', async () => {
      const fake = createFakeSupabaseClient();

      await expect(
        createFarmDiscoveryService(fake.client).listFarms({
          search: 'x'.repeat(MAX_FARM_SEARCH_LENGTH + 1),
        })
      ).rejects.toMatchObject({
        code: 'VALIDATION_FAILED',
        fieldErrors: { search: expect.any(String) },
      });
      expect(fake.rpc).not.toHaveBeenCalled();
    });

    it('rejects an invalid badge type or cursor before calling Supabase', async () => {
      const fake = createFakeSupabaseClient();
      const service = createFarmDiscoveryService(fake.client);

      await expect(service.listFarms({ badgeTypeId: 'not-an-id' }))
        .rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
      await expect(service.listFarms({ after: 'not-a-cursor' }))
        .rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
      expect(fake.rpc).not.toHaveBeenCalled();
    });

    it('maps database and transport failures safely', async () => {
      const database = createFakeSupabaseClient();
      database.rpc.mockResolvedValue({
        data: null,
        error: { code: '42501', message: 'permission denied' },
      });
      await expect(createFarmDiscoveryService(database.client).listFarms())
        .rejects.toMatchObject({ code: 'FORBIDDEN' });

      const transport = createFakeSupabaseClient();
      transport.rpc.mockRejectedValue(new TypeError('Failed to fetch'));
      await expect(createFarmDiscoveryService(transport.client).listFarms())
        .rejects.toMatchObject({ code: 'UNAVAILABLE', retryable: true });
    });
  });

  describe('getFarm', () => {
    it('maps a public farm detail', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: {
          public_id: FARM_ID,
          farm_name: 'Apple Acres',
          description: 'Apples and vegetables.',
          public_location: { city: 'Ithaca', state: 'New York' },
          location: { latitude: 42.443961, longitude: -76.501881, exact: true },
          products: [
            { public_id: 'ca000000-3c1d-4e6f-9a7b-2d5c8e1f0a34', name: 'Carrots', category: 'vegetables', token_value: 4, description: 'Crunchy.', sold_out: false },
            { public_id: 'cb000000-3c1d-4e6f-9a7b-2d5c8e1f0a34', name: 'Honey', category: 'honey', token_value: 9, description: null, sold_out: true },
          ],
          badges: [badgeRow],
        },
        error: null,
      });

      await expect(createFarmDiscoveryService(fake.client).getFarm(FARM_ID))
        .resolves.toEqual({
          publicId: FARM_ID,
          name: 'Apple Acres',
          description: 'Apples and vegetables.',
          location: { city: 'Ithaca', state: 'New York' },
          point: { latitude: 42.443961, longitude: -76.501881, exact: true },
          products: [
            { publicId: 'ca000000-3c1d-4e6f-9a7b-2d5c8e1f0a34', name: 'Carrots', category: 'vegetables', tokenValue: 4, description: 'Crunchy.', soldOut: false },
            { publicId: 'cb000000-3c1d-4e6f-9a7b-2d5c8e1f0a34', name: 'Honey', category: 'honey', tokenValue: 9, description: null, soldOut: true },
          ],
          badges: [{
            publicId: badgeRow.public_id,
            badgeType: 'Soil Health',
            grantedAt: badgeRow.granted_at,
            expiresAt: badgeRow.expires_at,
          }],
        });
      expect(fake.rpc).toHaveBeenCalledWith('get_public_farm', {
        p_public_id: FARM_ID,
      });
    });

    it('returns null for an unknown or unavailable farm', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: null, error: null });

      await expect(createFarmDiscoveryService(fake.client).getFarm(FARM_ID))
        .resolves.toBeNull();
    });

    it('rejects an invalid farm ID before calling Supabase', async () => {
      const fake = createFakeSupabaseClient();

      await expect(createFarmDiscoveryService(fake.client).getFarm('farm-id'))
        .rejects.toMatchObject({
          code: 'VALIDATION_FAILED',
          fieldErrors: { farmId: expect.any(String) },
        });
      expect(fake.rpc).not.toHaveBeenCalled();
    });
  });

  describe('getFarmVisitDetails', () => {
    const visitRow = {
      farm_name: 'Apple Acres',
      contact_person: 'Ada Apple',
      contact_phone: '(607) 555-0100',
      contact_email: 'ada@apple.test',
      address_street: '12 Orchard Road',
      address_city: 'Ithaca',
      address_state: 'New York',
      address_zip: '14850',
      latitude: 42.443961,
      longitude: -76.501881,
    };

    it('maps the farm\'s address, contact details, and point', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: [visitRow], error: null });

      await expect(createFarmDiscoveryService(fake.client).getFarmVisitDetails(FARM_ID.toUpperCase()))
        .resolves.toEqual({
          name: 'Apple Acres',
          contactPerson: 'Ada Apple',
          contactPhone: '(607) 555-0100',
          contactEmail: 'ada@apple.test',
          address: { street: '12 Orchard Road', city: 'Ithaca', state: 'New York', zip: '14850' },
          point: { latitude: 42.443961, longitude: -76.501881 },
        });
      expect(fake.rpc).toHaveBeenCalledWith('farm_visit_details', { p_farm_public_id: FARM_ID });
    });

    it('reads blank fields as null, and gives no point without a usable one', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: [{ ...visitRow, contact_phone: '', contact_email: '   ', contact_person: null, latitude: null, longitude: null }],
        error: null,
      });

      await expect(createFarmDiscoveryService(fake.client).getFarmVisitDetails(FARM_ID))
        .resolves.toMatchObject({ contactPerson: null, contactPhone: null, contactEmail: null, point: null });
    });

    it('returns null when the member has nothing open at the farm', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: [], error: null });

      await expect(createFarmDiscoveryService(fake.client).getFarmVisitDetails(FARM_ID))
        .resolves.toBeNull();
    });

    it('rejects an invalid farm ID before calling Supabase, and maps failures', async () => {
      const fake = createFakeSupabaseClient();
      await expect(createFarmDiscoveryService(fake.client).getFarmVisitDetails('farm-id'))
        .rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
      expect(fake.rpc).not.toHaveBeenCalled();

      fake.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'permission denied' } });
      await expect(createFarmDiscoveryService(fake.client).getFarmVisitDetails(FARM_ID))
        .rejects.toMatchObject({ code: 'FORBIDDEN' });
    });
  });
});
