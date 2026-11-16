import { createAdminService, FARMS_AWAITING_PAGE_SIZE } from '@/services/admin-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

// Admin and volunteering plan entry 1.1: the farm approval service over
// farms_awaiting_approval() and approve_farm() (api.md §6.12).

const FARM_ID = '0f8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a34';

function waitingRow(index: number, extra: Record<string, unknown> = {}) {
  const id = `${String(index).padStart(8, '0')}-3c1d-4e6f-9a7b-2d5c8e1f0a34`;
  return {
    id,
    farm_name: `Farm ${index}`,
    contact_person: 'Parker Pending',
    contact_phone: '(928) 555-0100',
    contact_email: 'parker@example.com',
    address_street: '12 Ridge Road',
    address_city: 'Flagstaff',
    address_state: 'Arizona',
    address_zip: '86001',
    description: 'A juniper-ringed market garden.',
    signed_up_at: '2026-11-01T09:00:00.123456+00:00',
    // Microseconds, as the database sends them.
    setup_at: `2026-11-02T10:00:${String(index % 60).padStart(2, '0')}.654321+00:00`,
    ...extra,
  };
}

function rows(count: number) {
  return Array.from({ length: count }, (_, index) => waitingRow(index + 1));
}

describe('adminService', () => {
  describe('listFarmsAwaitingApproval', () => {
    it('maps the waiting farms, asking for one more than a page', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: [waitingRow(1), waitingRow(2, { contact_phone: null, contact_email: null, description: null })],
        error: null,
      });

      const page = await createAdminService(fake.client).listFarmsAwaitingApproval();

      expect(fake.rpc).toHaveBeenCalledWith('farms_awaiting_approval', {
        p_limit: FARMS_AWAITING_PAGE_SIZE + 1,
        p_after_setup_at: undefined,
        p_after_id: undefined,
      });
      expect(page.nextAfter).toBeNull();
      expect(page.farms).toEqual([
        {
          id: waitingRow(1).id,
          name: 'Farm 1',
          contactPerson: 'Parker Pending',
          contactPhone: '(928) 555-0100',
          contactEmail: 'parker@example.com',
          address: { street: '12 Ridge Road', city: 'Flagstaff', state: 'Arizona', zip: '86001' },
          description: 'A juniper-ringed market garden.',
          signedUpAt: '2026-11-01T09:00:00.123456+00:00',
          setupAt: '2026-11-02T10:00:01.654321+00:00',
        },
        expect.objectContaining({ name: 'Farm 2', contactPhone: null, contactEmail: null, description: null }),
      ]);
    });

    it('returns a full page with a cursor that resumes exactly after its last farm', async () => {
      const first = createFakeSupabaseClient();
      first.rpc.mockResolvedValue({ data: rows(FARMS_AWAITING_PAGE_SIZE + 1), error: null });
      const page = await createAdminService(first.client).listFarmsAwaitingApproval();

      expect(page.farms).toHaveLength(FARMS_AWAITING_PAGE_SIZE);
      expect(page.nextAfter).toEqual(expect.any(String));

      const second = createFakeSupabaseClient();
      second.rpc.mockResolvedValue({ data: [], error: null });
      const next = await createAdminService(second.client).listFarmsAwaitingApproval({ after: page.nextAfter! });

      const last = waitingRow(FARMS_AWAITING_PAGE_SIZE);
      // The database's own timestamp text, microseconds and all.
      expect(second.rpc).toHaveBeenCalledWith('farms_awaiting_approval', {
        p_limit: FARMS_AWAITING_PAGE_SIZE + 1,
        p_after_setup_at: last.setup_at,
        p_after_id: last.id,
      });
      expect(next).toEqual({ farms: [], nextAfter: null });
    });

    it('treats exactly one page as the last page', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: rows(FARMS_AWAITING_PAGE_SIZE), error: null });
      const page = await createAdminService(fake.client).listFarmsAwaitingApproval();
      expect(page.farms).toHaveLength(FARMS_AWAITING_PAGE_SIZE);
      expect(page.nextAfter).toBeNull();
    });

    it('rejects a cursor it didn\'t make before calling Supabase', async () => {
      const fake = createFakeSupabaseClient();
      const service = createAdminService(fake.client);

      for (const after of ['not-a-cursor', encodeURIComponent(JSON.stringify({ setup_at: 'yesterday', id: FARM_ID })),
        encodeURIComponent(JSON.stringify({ setup_at: '2026-11-02T10:00:00Z', id: 'farm-1' }))]) {
        await expect(service.listFarmsAwaitingApproval({ after })).rejects.toMatchObject({
          code: 'VALIDATION_FAILED',
          fieldErrors: { after: expect.any(String) },
        });
      }
      expect(fake.rpc).not.toHaveBeenCalled();
    });

    it('passes on a refusal for anyone who isn\'t an administrator, and connection failures', async () => {
      const refused = createFakeSupabaseClient();
      refused.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Administrator account required' } });
      await expect(createAdminService(refused.client).listFarmsAwaitingApproval()).rejects.toMatchObject({
        code: 'FORBIDDEN',
        retryable: false,
      });

      const offline = createFakeSupabaseClient();
      offline.rpc.mockRejectedValue(new TypeError('Network request failed'));
      await expect(createAdminService(offline.client).listFarmsAwaitingApproval()).rejects.toMatchObject({
        code: 'UNAVAILABLE',
        retryable: true,
      });
    });
  });

  describe('approveFarm', () => {
    it('approves a farm by its ID and returns when it was approved', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: { id: FARM_ID, farm_name: 'Juniper Ridge Farm', approved_at: '2026-11-16T18:00:00.5+00:00', contact_email: 'x@example.com' },
        error: null,
      });

      const farm = await createAdminService(fake.client).approveFarm(`  ${FARM_ID.toUpperCase()}  `);

      expect(fake.rpc).toHaveBeenCalledWith('approve_farm', { p_farm_id: FARM_ID });
      expect(farm).toEqual({ id: FARM_ID, name: 'Juniper Ridge Farm', approvedAt: '2026-11-16T18:00:00.5+00:00' });
    });

    it('returns a farm approved by SQL before approval times were recorded', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: { id: FARM_ID, farm_name: 'Old Farm', approved_at: null }, error: null });
      await expect(createAdminService(fake.client).approveFarm(FARM_ID)).resolves.toMatchObject({ approvedAt: null });
    });

    it('rejects an invalid farm ID before calling Supabase', async () => {
      const fake = createFakeSupabaseClient();
      await expect(createAdminService(fake.client).approveFarm('farm-1')).rejects.toMatchObject({
        code: 'VALIDATION_FAILED',
        fieldErrors: { farmId: expect.any(String) },
      });
      expect(fake.rpc).not.toHaveBeenCalled();
    });

    it('says why a farm can\'t be approved', async () => {
      const unfinished = createFakeSupabaseClient();
      unfinished.rpc.mockResolvedValue({ data: null, error: { code: '55000', message: 'This farm has not finished setup' } });
      await expect(createAdminService(unfinished.client).approveFarm(FARM_ID)).rejects.toMatchObject({
        code: 'INVALID_STATE_TRANSITION',
        message: expect.stringMatching(/hasn't finished setup/),
        retryable: false,
      });

      const missing = createFakeSupabaseClient();
      missing.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Farm not found' } });
      await expect(createAdminService(missing.client).approveFarm(FARM_ID)).rejects.toMatchObject({
        code: 'FORBIDDEN',
        message: expect.stringMatching(/may have been removed/),
      });

      const offline = createFakeSupabaseClient();
      offline.rpc.mockRejectedValue(new TypeError('Network request failed'));
      await expect(createAdminService(offline.client).approveFarm(FARM_ID)).rejects.toMatchObject({
        code: 'UNAVAILABLE',
        retryable: true,
      });
    });
  });
});
