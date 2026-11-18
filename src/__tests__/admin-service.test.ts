import { ADMIN_FARMS_PAGE_SIZE, ADMIN_USERS_PAGE_SIZE, createAdminService, FARMS_AWAITING_PAGE_SIZE, type UserRole, type UserStatus } from '@/services/admin-service';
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

  describe('listFarms', () => {
    const adminRow = (index: number) => ({
      id: `${String(index).padStart(8, '0')}-3c1d-4e6f-9a7b-2d5c8e1f0a34`,
      public_id: `${String(index).padStart(8, '0')}-4c1d-4e6f-9a7b-2d5c8e1f0a34`,
      farm_name: `Farm ${String(index).padStart(2, '0')}`,
      description: index === 1 ? 'A working farm.' : null,
      setup_at: index === 1 ? '2026-11-02T10:00:00Z' : null,
      listed_status: index === 1,
      approval_status: index === 1,
      approved_at: index === 1 ? '2026-11-03T10:00:00Z' : null,
      contact_person: 'Farmer One',
      contact_phone: null,
      contact_email: 'farm@example.com',
      address_street: '1 Main Street',
      address_city: 'Albany',
      address_state: 'New York',
      address_zip: '12207',
      time_zone: 'America/New_York',
      signed_up_at: '2026-11-01T10:00:00Z',
    });

    it('maps all farm details and asks for one extra row', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: [adminRow(1), adminRow(2)], error: null });

      await expect(createAdminService(fake.client).listFarms()).resolves.toEqual({
        farms: [
          {
            id: adminRow(1).id,
            publicId: adminRow(1).public_id,
            name: 'Farm 01',
            description: 'A working farm.',
            setupAt: '2026-11-02T10:00:00Z',
            listed: true,
            approved: true,
            approvedAt: '2026-11-03T10:00:00Z',
            contactPerson: 'Farmer One',
            contactPhone: null,
            contactEmail: 'farm@example.com',
            address: { street: '1 Main Street', city: 'Albany', state: 'New York', zip: '12207' },
            timeZone: 'America/New_York',
            signedUpAt: '2026-11-01T10:00:00Z',
          },
          expect.objectContaining({ name: 'Farm 02', approved: false, listed: false, setupAt: null }),
        ],
        nextAfter: null,
      });
      expect(fake.rpc).toHaveBeenCalledWith('admin_farms', {
        p_limit: ADMIN_FARMS_PAGE_SIZE + 1,
        p_after_name: undefined,
        p_after_id: undefined,
      });
    });

    it('makes and consumes a stable name-and-ID cursor', async () => {
      const first = createFakeSupabaseClient();
      first.rpc.mockResolvedValue({
        data: Array.from({ length: ADMIN_FARMS_PAGE_SIZE + 1 }, (_, index) => adminRow(index + 1)),
        error: null,
      });
      const page = await createAdminService(first.client).listFarms();
      expect(page.farms).toHaveLength(ADMIN_FARMS_PAGE_SIZE);
      expect(page.nextAfter).toEqual(expect.any(String));

      const second = createFakeSupabaseClient();
      second.rpc.mockResolvedValue({ data: [], error: null });
      await createAdminService(second.client).listFarms({ after: page.nextAfter! });
      expect(second.rpc).toHaveBeenCalledWith('admin_farms', {
        p_limit: ADMIN_FARMS_PAGE_SIZE + 1,
        p_after_name: adminRow(ADMIN_FARMS_PAGE_SIZE).farm_name,
        p_after_id: adminRow(ADMIN_FARMS_PAGE_SIZE).id,
      });
    });

    it('rejects a bad cursor and maps access and network errors', async () => {
      const invalid = createFakeSupabaseClient();
      await expect(createAdminService(invalid.client).listFarms({ after: 'wrong' })).rejects.toMatchObject({
        code: 'VALIDATION_FAILED', fieldErrors: { after: expect.any(String) },
      });
      expect(invalid.rpc).not.toHaveBeenCalled();

      const refused = createFakeSupabaseClient();
      refused.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Administrator account required' } });
      await expect(createAdminService(refused.client).listFarms()).rejects.toMatchObject({ code: 'FORBIDDEN' });

      const offline = createFakeSupabaseClient();
      offline.rpc.mockRejectedValue(new TypeError('Failed to fetch'));
      await expect(createAdminService(offline.client).listFarms()).rejects.toMatchObject({ code: 'UNAVAILABLE' });
    });
  });

  describe('listFarmBadges', () => {
    it('maps valid, expired, and revoked badges newest first', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.order.mockResolvedValue({
        data: [
          { public_id: FARM_ID, status: 'valid', granted_at: '2099-01-01', expires_at: '2099-12-01', revoked_at: null, badge_types: { name: 'Soil Health' } },
          { public_id: FARM_ID, status: 'valid', granted_at: '2020-01-01', expires_at: '2021-01-01', revoked_at: null, badge_types: [{ name: 'Water Care' }] },
          { public_id: FARM_ID, status: 'revoked', granted_at: '2099-01-01', expires_at: '2099-12-01', revoked_at: '2099-02-01', revoked_reason: 'Copied evidence.', badge_types: { name: 'Community' } },
        ],
        error: null,
      });

      await expect(createAdminService(fake.client).listFarmBadges(FARM_ID)).resolves.toEqual([
        expect.objectContaining({ badgeType: 'Soil Health', status: 'valid', revokedReason: null }),
        expect.objectContaining({ badgeType: 'Water Care', status: 'expired', revokedReason: null }),
        expect.objectContaining({ badgeType: 'Community', status: 'revoked', revokedReason: 'Copied evidence.' }),
      ]);
      expect(fake.query.select).toHaveBeenCalledWith(expect.stringContaining('revoked_reason'));
      expect(fake.from).toHaveBeenCalledWith('badges');
      expect(fake.query.eq).toHaveBeenCalledWith('farm_id', FARM_ID);
      expect(fake.query.order).toHaveBeenCalledWith('granted_at', { ascending: false });
    });

    it('validates the farm ID before querying, as the badge actions do', async () => {
      const fake = createFakeSupabaseClient();
      await expect(createAdminService(fake.client).listFarmBadges('farm-one')).rejects.toMatchObject({
        code: 'VALIDATION_FAILED', fieldErrors: { farmId: expect.any(String) },
      });
      expect(fake.from).not.toHaveBeenCalled();
    });
  });

  describe('revokeBadge and expireBadge', () => {
    const PUBLIC_ID = '7a8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a39';
    const BADGE_ID = '8b8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a40';

    it.each([
      ['revokeBadge', 'revoke_badge'],
      ['expireBadge', 'expire_badge'],
    ] as const)('%s finds the badge by its public ID and sends the trimmed reason', async (method, fn) => {
      const fake = createFakeSupabaseClient();
      fake.query.maybeSingle.mockResolvedValue({ data: { id: BADGE_ID }, error: null });
      fake.rpc.mockResolvedValue({ data: {}, error: null });

      await createAdminService(fake.client)[method](PUBLIC_ID.toUpperCase(), '  Program rules changed.  ');

      expect(fake.from).toHaveBeenCalledWith('badges');
      expect(fake.query.eq).toHaveBeenCalledWith('public_id', PUBLIC_ID);
      expect(fake.rpc).toHaveBeenCalledWith(fn, { p_badge_id: BADGE_ID, p_reason: 'Program rules changed.' });
    });

    it('needs a reason and a badge ID before calling Supabase', async () => {
      const fake = createFakeSupabaseClient();
      const service = createAdminService(fake.client);
      await expect(service.expireBadge(PUBLIC_ID, '   ')).rejects.toMatchObject({ fieldErrors: { reason: 'Give a reason.' } });
      await expect(service.revokeBadge('badge-1', 'Misleading')).rejects.toMatchObject({ fieldErrors: { badgeId: expect.any(String) } });
      expect(fake.from).not.toHaveBeenCalled();
      expect(fake.rpc).not.toHaveBeenCalled();
    });

    it('reports a badge it can\'t find, and says which rule stops a change', async () => {
      const missing = createFakeSupabaseClient();
      missing.query.maybeSingle.mockResolvedValue({ data: null, error: null });
      await expect(createAdminService(missing.client).revokeBadge(PUBLIC_ID, 'Misleading')).rejects.toMatchObject({
        code: 'FORBIDDEN', message: "This badge couldn't be found.",
      });
      expect(missing.rpc).not.toHaveBeenCalled();

      const expired = createFakeSupabaseClient();
      expired.query.maybeSingle.mockResolvedValue({ data: { id: BADGE_ID }, error: null });
      expired.rpc.mockResolvedValue({ data: null, error: { code: '55000', message: 'This badge has already expired' } });
      await expect(createAdminService(expired.client).expireBadge(PUBLIC_ID, 'Ended')).rejects.toMatchObject({
        code: 'INVALID_STATE_TRANSITION', message: 'This badge has already expired.',
      });

      const notAdmin = createFakeSupabaseClient();
      notAdmin.query.maybeSingle.mockResolvedValue({ data: { id: BADGE_ID }, error: null });
      notAdmin.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Administrator account required' } });
      await expect(createAdminService(notAdmin.client).expireBadge(PUBLIC_ID, 'Ended')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    });
  });

  describe('listBadgeStatusHistory', () => {
    const PUBLIC_ID = '7a8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a39';

    it('maps each change with its administrator, newest first as the server gives them', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: [
          { id: 'h2', from_status: 'expired', to_status: 'revoked', reason: 'Misleading', effective_at: '2026-11-17T21:00:00Z', changed_by_name: 'Ada Admin' },
          { id: 'h1', from_status: 'valid', to_status: 'revoked', reason: 'Old', effective_at: '2026-11-01T21:00:00Z', changed_by_name: null },
        ],
        error: null,
      });
      await expect(createAdminService(fake.client).listBadgeStatusHistory(PUBLIC_ID)).resolves.toEqual([
        { id: 'h2', from: 'expired', to: 'revoked', reason: 'Misleading', effectiveAt: '2026-11-17T21:00:00Z', changedBy: 'Ada Admin' },
        { id: 'h1', from: 'valid', to: 'revoked', reason: 'Old', effectiveAt: '2026-11-01T21:00:00Z', changedBy: null },
      ]);
      expect(fake.rpc).toHaveBeenCalledWith('badge_status_history', { p_public_id: PUBLIC_ID });
    });

    it('reports a badge it can\'t find', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Badge not found' } });
      await expect(createAdminService(fake.client).listBadgeStatusHistory(PUBLIC_ID)).rejects.toMatchObject({
        code: 'FORBIDDEN', message: "This badge couldn't be found.",
      });
    });
  });

  describe('listUsers', () => {
    function user(index: number, extra: Record<string, unknown> = {}) {
      return {
        id: `${String(index).padStart(8, '0')}-3c1d-4e6f-9a7b-2d5c8e1f0a34`,
        profile_id: `${String(index).padStart(8, '0')}-3c1d-4e6f-9a7b-2d5c8e1f0a34`,
        invitation_id: null,
        name: `User ${String(index).padStart(2, '0')}`,
        person_name: `User ${String(index).padStart(2, '0')}`,
        farm_name: null,
        farm_id: null,
        email: `user${index}@example.com`,
        role: 'community_member',
        status: 'active',
        since: '2026-11-01T12:00:00+00:00',
        total_count: 23,
        ...extra,
      };
    }

    it('maps each user, with a farm account named after its farm, and the total', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: [
          user(1, { name: 'Fern Valley Farm', person_name: 'Maria Lopez', farm_name: 'Fern Valley Farm', farm_id: FARM_ID, role: 'farm' }),
          user(2, { profile_id: null, invitation_id: 'inv-2', role: 'reviewer', status: 'invited' }),
        ],
        error: null,
      });

      const page = await createAdminService(fake.client).listUsers();

      expect(fake.rpc).toHaveBeenCalledWith('admin_users', {
        p_search: undefined, p_role: undefined, p_status: undefined, p_limit: ADMIN_USERS_PAGE_SIZE + 1, p_after_name: undefined, p_after_id: undefined,
      });
      expect(page.total).toBe(23);
      expect(page.nextAfter).toBeNull();
      expect(page.users[0]).toEqual({
        id: user(1).id, profileId: user(1).id, invitationId: null, name: 'Fern Valley Farm', personName: 'Maria Lopez',
        farmName: 'Fern Valley Farm', farmId: FARM_ID, email: 'user1@example.com', role: 'farm', status: 'active', since: '2026-11-01T12:00:00+00:00',
      });
      expect(page.users[1]).toMatchObject({ profileId: null, invitationId: 'inv-2', status: 'invited', farmId: null });
    });

    it('passes the trimmed search and the filters', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: [], error: null });
      await expect(createAdminService(fake.client).listUsers({ search: '  fern ', role: 'farm', status: 'active' })).resolves.toEqual({
        users: [], total: 0, nextAfter: null,
      });
      expect(fake.rpc).toHaveBeenCalledWith('admin_users', expect.objectContaining({ p_search: 'fern', p_role: 'farm', p_status: 'active' }));
    });

    it('returns a full page with a cursor that resumes after its last user', async () => {
      const first = createFakeSupabaseClient();
      first.rpc.mockResolvedValue({ data: Array.from({ length: ADMIN_USERS_PAGE_SIZE + 1 }, (_, i) => user(i + 1)), error: null });
      const page = await createAdminService(first.client).listUsers({ search: 'user' });
      expect(page.users).toHaveLength(ADMIN_USERS_PAGE_SIZE);

      const second = createFakeSupabaseClient();
      second.rpc.mockResolvedValue({ data: [], error: null });
      await createAdminService(second.client).listUsers({ search: 'user', after: page.nextAfter! });
      const last = user(ADMIN_USERS_PAGE_SIZE);
      expect(second.rpc).toHaveBeenCalledWith('admin_users', expect.objectContaining({
        p_search: 'user', p_after_name: last.name, p_after_id: last.id,
      }));
    });

    it('refuses a long search, an unknown role or status, and a bad cursor before calling Supabase', async () => {
      const fake = createFakeSupabaseClient();
      const service = createAdminService(fake.client);
      await expect(service.listUsers({ search: 'x'.repeat(101) })).rejects.toMatchObject({ fieldErrors: { search: expect.any(String) } });
      await expect(service.listUsers({ role: 'owner' as UserRole })).rejects.toMatchObject({ fieldErrors: { role: expect.any(String) } });
      await expect(service.listUsers({ status: 'deleted' as UserStatus })).rejects.toMatchObject({ fieldErrors: { status: expect.any(String) } });
      await expect(service.listUsers({ after: 'nope' })).rejects.toMatchObject({ fieldErrors: { after: expect.any(String) } });
      expect(fake.rpc).not.toHaveBeenCalled();
    });

    it('passes on a refusal for anyone but an administrator', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Administrator account required' } });
      await expect(createAdminService(fake.client).listUsers()).rejects.toMatchObject({ code: 'FORBIDDEN' });
    });
  });

  describe('setReviewerAccess', () => {
    const PROFILE_ID = '9c8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a41';

    it('turns a reviewer off, with the reviews it released', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: [{ disabled_at: '2026-11-17T21:00:00Z', released_reviews: 2 }], error: null });
      await expect(createAdminService(fake.client).setReviewerAccess(` ${PROFILE_ID.toUpperCase()} `, false)).resolves.toEqual({
        disabledAt: '2026-11-17T21:00:00Z', releasedReviews: 2,
      });
      expect(fake.rpc).toHaveBeenCalledWith('set_reviewer_access', { p_profile_id: PROFILE_ID, p_enabled: false });
    });

    it('turns a reviewer back on', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: [{ disabled_at: null, released_reviews: 0 }], error: null });
      await expect(createAdminService(fake.client).setReviewerAccess(PROFILE_ID, true)).resolves.toEqual({ disabledAt: null, releasedReviews: 0 });
      expect(fake.rpc).toHaveBeenCalledWith('set_reviewer_access', { p_profile_id: PROFILE_ID, p_enabled: true });
    });

    it.each([
      ['P0002', 'Account not found', 'NOT_FOUND', "This account couldn't be found."],
      ['22023', 'Only a reviewer', 'VALIDATION_FAILED', "Only a reviewer's access can be turned off or on."],
      ['55000', "This reviewer hasn't accepted their invitation yet; revoke it instead", 'INVALID_STATE_TRANSITION',
        "This reviewer hasn't accepted their invitation yet; revoke it instead."],
      ['42501', 'Administrator account required', 'FORBIDDEN', expect.any(String)],
    ])('maps the database\u2019s %s', async (dbCode, dbMessage, code, message) => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: null, error: { code: dbCode, message: dbMessage } });
      await expect(createAdminService(fake.client).setReviewerAccess(PROFILE_ID, false)).rejects.toMatchObject({ code, message });
    });

    it('refuses a bad account ID before calling Supabase', async () => {
      const fake = createFakeSupabaseClient();
      await expect(createAdminService(fake.client).setReviewerAccess('reviewer-1', false)).rejects.toMatchObject({
        fieldErrors: { profileId: expect.any(String) },
      });
      expect(fake.rpc).not.toHaveBeenCalled();
    });
  });
});

describe('getHomeCounts', () => {
  const farmRow = (index: number) => ({
    id: `${String(index).padStart(8, '0')}-3c1d-4e6f-9a7b-2d5c8e1f0a34`,
    public_id: `${String(index).padStart(8, '0')}-4c1d-4e6f-9a7b-2d5c8e1f0a34`,
    farm_name: `Farm ${String(index).padStart(3, '0')}`,
    description: null, setup_at: null, listed_status: false, approval_status: false, approved_at: null,
    contact_person: null, contact_phone: null, contact_email: null,
    address_street: null, address_city: null, address_state: null, address_zip: null,
    time_zone: null, signed_up_at: '2026-11-01T10:00:00Z',
  });
  const NOW = new Date('2026-11-20T12:00:00Z');

  // A client that answers the two table reads and the two functions.
  function client(submittedAt: (string | null)[], badges: number) {
    const rpc = jest.fn((name: string, args: Record<string, unknown>) => {
      if (name === 'admin_users') return Promise.resolve({ data: [{ ...inviteRow(), total_count: 2 }], error: null });
      // Two pages of farms: a full one with one extra row, then three.
      const rows = args.p_after_name ? [1, 2, 3].map((index) => farmRow(100 + index)) : Array.from({ length: ADMIN_FARMS_PAGE_SIZE + 1 }, (_, index) => farmRow(index + 1));
      return Promise.resolve({ data: rows, error: null });
    });
    const eq = jest.fn(() => Promise.resolve({ data: submittedAt.map((at) => ({ submitted_at: at })), error: null }));
    const from = jest.fn((table: string) => ({
      select: () => (table === 'badges' ? Promise.resolve({ data: Array.from({ length: badges }, (_, index) => ({ id: `b${index}` })), error: null }) : { eq }),
    }));
    return { client: { rpc, from } as never, rpc, from, eq };
  }
  function inviteRow() {
    return {
      id: 'inv-1', profile_id: null, invitation_id: 'inv-1', name: 'Riley Reviewer', person_name: 'Riley Reviewer', farm_name: null,
      email: 'riley@example.com', role: 'reviewer', status: 'invited', since: '2026-11-01T12:00:00+00:00',
    };
  }

  it('counts every farm, pending and waiting evidence, badges, and open invitations', async () => {
    const fake = client(['2026-11-19T12:00:00Z', '2026-11-15T11:00:00Z', '2026-11-01T12:00:00Z'], 4);
    await expect(createAdminService(fake.client).getHomeCounts({ waitingDays: 5, now: NOW })).resolves.toEqual({
      farms: ADMIN_FARMS_PAGE_SIZE + 3,
      pendingEvidence: 3,
      // Submitted 5 days ago or more: Nov 15 at 11:00 and Nov 1.
      waitingEvidence: 2,
      badgesIssued: 4,
      pendingInvites: 2,
    });
    expect(fake.from).toHaveBeenCalledWith('evidence_submissions');
    expect(fake.eq).toHaveBeenCalledWith('status', 'submitted');
    expect(fake.from).toHaveBeenCalledWith('badges');
    expect(fake.rpc).toHaveBeenCalledWith('admin_users', expect.objectContaining({ p_status: 'invited' }));
  });

  it('reports a failed read as an app error', async () => {
    const fake = client([], 0);
    fake.eq.mockResolvedValueOnce({ data: null, error: { code: '42501', message: 'permission denied' } } as never);
    await expect(createAdminService(fake.client).getHomeCounts({ waitingDays: 5, now: NOW })).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
