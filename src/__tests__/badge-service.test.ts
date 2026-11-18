import { createBadgeService } from '@/services/badge-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({
  supabase: {},
}));

const typeRow = {
  id: 'type-water',
  name: 'Water Care',
  description: 'Describe how you conserve water.',
  icon: 'water',
  position: 4,
  duration_months: 12,
};

const BADGE_ID = '0b8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a34';

describe('badgeService', () => {
  describe('listBadgeTypes', () => {
    it('lists active badge types in order', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.order.mockResolvedValueOnce({ data: [typeRow], error: null });

      await expect(createBadgeService(fake.client).listBadgeTypes()).resolves.toEqual([
        {
          id: 'type-water',
          name: 'Water Care',
          description: 'Describe how you conserve water.',
          icon: 'water',
          position: 4,
          durationMonths: 12,
        },
      ]);
      expect(fake.from).toHaveBeenCalledWith('badge_types');
      expect(fake.query.select).toHaveBeenCalledWith(
        'id, name, description, icon, position, duration_months'
      );
      expect(fake.query.eq).toHaveBeenCalledWith('active', true);
      expect(fake.query.order).toHaveBeenCalledWith('position');
    });

    it('returns an empty list when none are visible', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.order.mockResolvedValueOnce({ data: null, error: null });

      await expect(createBadgeService(fake.client).listBadgeTypes()).resolves.toEqual([]);
    });

    it('maps failures', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.order.mockRejectedValueOnce(new TypeError('Failed to fetch'));

      await expect(createBadgeService(fake.client).listBadgeTypes()).rejects.toMatchObject({
        code: 'UNAVAILABLE',
        retryable: true,
      });
    });
  });

  describe('getMyBadgeProgress', () => {
    it("maps each badge type's criteria, counts, and badge", async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValueOnce({
        data: [
          {
            ...typeRow,
            badge: null,
            criteria: [
              { id: 'c-approved', name: 'Drip irrigation', approved_submission_id: 'sub-1', open_submission: null },
              { id: 'c-draft', name: 'Mulching', approved_submission_id: null, open_submission: { id: 'sub-2', status: 'draft' } },
              { id: 'c-waiting', name: 'Rain capture', approved_submission_id: null, open_submission: { id: 'sub-3', status: 'submitted' } },
              { id: 'c-info', name: 'Soil moisture', approved_submission_id: null, open_submission: { id: 'sub-4', status: 'needs_clarification' } },
              { id: 'c-none', name: 'Water audit', approved_submission_id: null, open_submission: null },
            ],
          },
        ],
        error: null,
      });

      const [progress] = await createBadgeService(fake.client).getMyBadgeProgress();

      expect(fake.rpc).toHaveBeenCalledWith('my_badge_progress');
      expect(progress.badgeType).toEqual({
        id: 'type-water',
        name: 'Water Care',
        description: 'Describe how you conserve water.',
        icon: 'water',
        position: 4,
        durationMonths: 12,
      });
      expect(progress.criteria).toEqual([
        { id: 'c-approved', name: 'Drip irrigation', status: 'approved', approved: true, submissionId: 'sub-1' },
        { id: 'c-draft', name: 'Mulching', status: 'draft', approved: false, submissionId: 'sub-2' },
        { id: 'c-waiting', name: 'Rain capture', status: 'submitted', approved: false, submissionId: 'sub-3' },
        { id: 'c-info', name: 'Soil moisture', status: 'needs_clarification', approved: false, submissionId: 'sub-4' },
        { id: 'c-none', name: 'Water audit', status: 'not_started', approved: false, submissionId: null },
      ]);
      expect(progress).toMatchObject({ approvedCount: 1, totalCount: 5, badge: null, earned: false });
    });

    it('shows an open submission over an earlier approval, and still counts the approval', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValueOnce({
        data: [
          {
            ...typeRow,
            badge: null,
            criteria: [
              { id: 'c-1', name: 'Drip irrigation', approved_submission_id: 'sub-old', open_submission: { id: 'sub-new', status: 'draft' } },
            ],
          },
        ],
        error: null,
      });

      const [progress] = await createBadgeService(fake.client).getMyBadgeProgress();

      expect(progress.criteria[0]).toEqual({
        id: 'c-1', name: 'Drip irrigation', status: 'draft', approved: true, submissionId: 'sub-new',
      });
      expect(progress.approvedCount).toBe(1);
    });

    it.each([
      ['valid', true],
      ['expired', false],
    ] as const)('maps a %s badge', async (status, earned) => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValueOnce({
        data: [
          {
            ...typeRow,
            badge: { public_id: BADGE_ID, status, granted_at: '2026-01-05T10:00:00Z', expires_at: '2027-01-05T10:00:00Z' },
            criteria: [],
          },
        ],
        error: null,
      });

      const [progress] = await createBadgeService(fake.client).getMyBadgeProgress();

      expect(progress.badge).toEqual({
        publicId: BADGE_ID, status, grantedAt: '2026-01-05T10:00:00Z', expiresAt: '2027-01-05T10:00:00Z',
      });
      expect(progress.earned).toBe(earned);
      expect(progress).toMatchObject({ approvedCount: 0, totalCount: 0 });
    });

    it('returns an empty list for other roles', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValueOnce({ data: [], error: null });

      await expect(createBadgeService(fake.client).getMyBadgeProgress()).resolves.toEqual([]);
    });

    it('maps failures', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValueOnce({
        data: null,
        error: { code: '42501', message: 'permission denied for function my_badge_progress' },
      });

      await expect(createBadgeService(fake.client).getMyBadgeProgress()).rejects.toMatchObject({
        code: 'FORBIDDEN',
      });
    });
  });

  describe('getBadgeApprovals', () => {
    const PUBLIC_ID = '7a8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a39';

    it('gives each criterion with its approving reviewer and when', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: [{ criteria_id: 'c1', criterion_name: 'Soil testing', criteria_version: 2, approved_at: '2026-11-10T12:00:00Z', reviewer_name: 'Rita Reviewer' }],
        error: null,
      });
      await expect(createBadgeService(fake.client).getBadgeApprovals(` ${PUBLIC_ID.toUpperCase()} `)).resolves.toEqual([
        { criterionId: 'c1', criterionName: 'Soil testing', criteriaVersion: 2, approvedAt: '2026-11-10T12:00:00Z', reviewerName: 'Rita Reviewer' },
      ]);
      expect(fake.rpc).toHaveBeenCalledWith('badge_approvals', { p_public_id: PUBLIC_ID });
    });

    it('refuses anyone but the badge\'s farm and administrators, and a bad ID before calling', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Badge not found' } });
      const service = createBadgeService(fake.client);
      await expect(service.getBadgeApprovals(PUBLIC_ID)).rejects.toMatchObject({
        code: 'FORBIDDEN', message: "This badge's approvals couldn't be found.",
      });
      await expect(service.getBadgeApprovals('badge-1')).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
      expect(fake.rpc).toHaveBeenCalledTimes(1);
    });
  });

  describe('verifyBadge', () => {
    const verificationRow = {
      public_id: BADGE_ID,
      status: 'valid',
      badge_type: 'Water Care',
      granted_at: '2026-01-05T10:00:00Z',
      expires_at: '2027-01-05T10:00:00Z',
      revoked_at: null,
      farm: { farm_name: 'Fern Valley Farm', public_location: { city: 'Ithaca', state: 'New York' } },
      criteria: [{ name: 'Drip irrigation', version: 2 }],
    };

    it('returns the public details of a badge', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValueOnce({ data: verificationRow, error: null });

      await expect(
        createBadgeService(fake.client).verifyBadge(`  ${BADGE_ID.toUpperCase()}  `)
      ).resolves.toEqual({
        publicId: BADGE_ID,
        status: 'valid',
        badgeType: 'Water Care',
        grantedAt: '2026-01-05T10:00:00Z',
        expiresAt: '2027-01-05T10:00:00Z',
        revokedAt: null,
        farm: { name: 'Fern Valley Farm', city: 'Ithaca', state: 'New York' },
        criteria: [{ name: 'Drip irrigation', version: 2 }],
      });
      expect(fake.rpc).toHaveBeenCalledWith('get_public_badge', { p_public_id: BADGE_ID });
    });

    it.each(['expired', 'revoked'] as const)('passes on a %s badge', async (status) => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValueOnce({
        data: { ...verificationRow, status, revoked_at: status === 'revoked' ? '2026-06-01T09:00:00Z' : null },
        error: null,
      });

      await expect(createBadgeService(fake.client).verifyBadge(BADGE_ID)).resolves.toMatchObject({
        status,
        revokedAt: status === 'revoked' ? '2026-06-01T09:00:00Z' : null,
      });
    });

    it('returns null when no badge has that ID', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValueOnce({ data: null, error: null });

      await expect(createBadgeService(fake.client).verifyBadge(BADGE_ID)).resolves.toBeNull();
    });

    it.each([
      ['', 'Enter a badge ID.'],
      ['   ', 'Enter a badge ID.'],
      ['GL-SOIL-024', "That doesn't look like a badge ID. Check it and try again."],
      [`${BADGE_ID}x`, "That doesn't look like a badge ID. Check it and try again."],
    ])('rejects %p without asking the server', async (input, message) => {
      const fake = createFakeSupabaseClient();

      await expect(createBadgeService(fake.client).verifyBadge(input)).rejects.toEqual({
        code: 'VALIDATION_FAILED',
        message,
        fieldErrors: { badgeId: message },
        retryable: false,
      });
      expect(fake.rpc).not.toHaveBeenCalled();
    });

    it('maps failures', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockRejectedValueOnce(new TypeError('Failed to fetch'));

      await expect(createBadgeService(fake.client).verifyBadge(BADGE_ID)).rejects.toMatchObject({
        code: 'UNAVAILABLE',
        retryable: true,
      });
    });
  });
});

// Admin and volunteering plan entry 2.3: administrators managing badge types.
describe('badgeService for administrators', () => {
  const TYPE_ID = 'b4d9e000-0000-0000-0000-000000000007';
  const adminRow = { ...typeRow, id: TYPE_ID, name: 'Agroforestry', icon: 'leaf', position: 7, duration_months: 24, active: false };
  const input = { name: '  Agroforestry  ', description: ' Trees with crops. ', icon: 'leaf' as const, durationMonths: 24 };

  it('lists every badge type, on or off, in order', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.order.mockResolvedValueOnce({ data: [{ ...typeRow, active: true }, adminRow], error: null });

    const types = await createBadgeService(fake.client).listAllBadgeTypes();

    expect(fake.query.select).toHaveBeenCalledWith('id, name, description, icon, position, duration_months, active');
    expect(fake.query.eq).not.toHaveBeenCalled();
    expect(types.map((type) => `${type.name}:${type.active}`)).toEqual(['Water Care:true', 'Agroforestry:false']);
  });

  it('adds a badge type, then reads it back', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValue({ data: TYPE_ID, error: null });
    fake.query.single.mockResolvedValue({ data: adminRow, error: null });

    await expect(createBadgeService(fake.client).saveBadgeType(input)).resolves.toMatchObject({
      id: TYPE_ID, name: 'Agroforestry', icon: 'leaf', durationMonths: 24, position: 7, active: false,
    });
    expect(fake.rpc).toHaveBeenCalledWith('save_badge_type', {
      p_badge_type_id: null, p_name: 'Agroforestry', p_description: ' Trees with crops. ', p_icon: 'leaf', p_duration_months: 24,
    });
    expect(fake.query.eq).toHaveBeenCalledWith('id', TYPE_ID);
  });

  it('edits one by its ID', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValue({ data: TYPE_ID, error: null });
    fake.query.single.mockResolvedValue({ data: adminRow, error: null });
    await createBadgeService(fake.client).saveBadgeType({ ...input, durationMonths: 6 }, TYPE_ID);
    expect(fake.rpc).toHaveBeenCalledWith('save_badge_type', expect.objectContaining({ p_badge_type_id: TYPE_ID, p_duration_months: 6 }));
  });

  it('names a missing name, an unknown icon, or a bad duration before calling Supabase', async () => {
    const fake = createFakeSupabaseClient();
    await expect(createBadgeService(fake.client).saveBadgeType({ name: ' ', description: '', icon: 'tree' as never, durationMonths: 0 }))
      .rejects.toMatchObject({ code: 'VALIDATION_FAILED', fieldErrors: { name: expect.any(String), icon: expect.any(String), durationMonths: expect.any(String) } });
    await expect(createBadgeService(fake.client).saveBadgeType({ ...input, durationMonths: 1.5 }))
      .rejects.toMatchObject({ fieldErrors: { durationMonths: expect.any(String) } });
    expect(fake.rpc).not.toHaveBeenCalled();
  });

  it('says when another badge type has the name', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValue({ data: null, error: { code: '23505', message: 'duplicate key' } });
    await expect(createBadgeService(fake.client).saveBadgeType({ ...input, name: 'Soil Health' })).rejects.toMatchObject({
      code: 'CONFLICT', message: 'Another badge type already has this name.', fieldErrors: { name: expect.any(String) },
    });
  });

  it('turns a badge type on or off', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValue({ data: TYPE_ID, error: null });
    fake.query.single.mockResolvedValue({ data: { ...adminRow, active: true }, error: null });
    await expect(createBadgeService(fake.client).setBadgeTypeActive(TYPE_ID, true)).resolves.toMatchObject({ active: true });
    expect(fake.rpc).toHaveBeenCalledWith('set_badge_type_active', { p_badge_type_id: TYPE_ID, p_active: true });
  });

  it('refuses anyone but an administrator', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Administrator account required' } });
    await expect(createBadgeService(fake.client).setBadgeTypeActive(TYPE_ID, false)).rejects.toMatchObject({
      code: 'FORBIDDEN', message: expect.stringMatching(/can't manage badge types/),
    });
  });
});
