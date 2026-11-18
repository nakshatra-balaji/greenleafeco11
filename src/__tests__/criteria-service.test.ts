import { createCriteriaService } from '@/services/criteria-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({
  supabase: {},
}));

const criterionRow = {
  id: 'criterion-id',
  name: 'Cover Cropping',
  description: 'Show how the farm protects bare soil.',
  rubric: 'Evidence identifies the cover crop and when it was planted.',
  version: 2,
  badge_type_id: 'badge-type-id',
  evidence_fields: [
    {
      id: 'text-field',
      label: 'Describe your cover crop',
      field_type: 'text' as const,
      required: true,
      position: 2,
      help_text: null,
    },
    {
      id: 'photo-field',
      label: 'Add a photo',
      field_type: 'image' as const,
      required: false,
      position: 1,
      help_text: 'Upload up to five JPEG photos.',
    },
  ],
};

describe('criteriaService', () => {
  it('lists active criteria with domain fields in display order', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.order
      .mockReturnValueOnce(fake.query)
      .mockResolvedValueOnce({ data: [criterionRow], error: null });
    const service = createCriteriaService(fake.client);

    await expect(service.listActiveCriteria()).resolves.toEqual([
      {
        id: 'criterion-id',
        name: 'Cover Cropping',
        description: 'Show how the farm protects bare soil.',
        rubric: 'Evidence identifies the cover crop and when it was planted.',
        version: 2,
        badgeTypeId: 'badge-type-id',
        fields: [
          {
            id: 'photo-field',
            label: 'Add a photo',
            fieldType: 'image',
            required: false,
            position: 1,
            helpText: 'Upload up to five JPEG photos.',
          },
          {
            id: 'text-field',
            label: 'Describe your cover crop',
            fieldType: 'text',
            required: true,
            position: 2,
            helpText: null,
          },
        ],
      },
    ]);
    expect(fake.from).toHaveBeenCalledWith('criteria');
    expect(fake.query.select).toHaveBeenCalledWith(
      'id, name, description, rubric, version, badge_type_id, evidence_fields(id, label, field_type, required, position, help_text)'
    );
    expect(fake.query.eq).toHaveBeenCalledWith('active', true);
    expect(fake.query.eq).toHaveBeenCalledTimes(1);
    expect(fake.query.order).toHaveBeenNthCalledWith(1, 'name');
    expect(fake.query.order).toHaveBeenNthCalledWith(2, 'position', {
      referencedTable: 'evidence_fields',
    });
  });

  it("lists only one badge type's criteria when asked", async () => {
    const fake = createFakeSupabaseClient();
    fake.query.order
      .mockReturnValueOnce(fake.query)
      .mockResolvedValueOnce({ data: [criterionRow], error: null });

    const criteria = await createCriteriaService(fake.client).listActiveCriteria({ badgeTypeId: 'badge-type-id' });

    expect(criteria.map((criterion) => criterion.id)).toEqual(['criterion-id']);
    expect(fake.query.eq).toHaveBeenCalledWith('active', true);
    expect(fake.query.eq).toHaveBeenCalledWith('badge_type_id', 'badge-type-id');
  });

  it('returns an empty list when no active criteria are visible', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.order
      .mockReturnValueOnce(fake.query)
      .mockResolvedValueOnce({ data: null, error: null });

    await expect(createCriteriaService(fake.client).listActiveCriteria()).resolves.toEqual([]);
  });

  it('maps database query failures', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.order
      .mockReturnValueOnce(fake.query)
      .mockResolvedValueOnce({
        data: null,
        error: { code: '42501', message: 'permission denied for table criteria' },
      });

    await expect(createCriteriaService(fake.client).listActiveCriteria()).rejects.toMatchObject({
      code: 'FORBIDDEN',
      retryable: false,
    });
  });

  it('maps network failures', async () => {
    const fake = createFakeSupabaseClient();
    fake.query.order
      .mockReturnValueOnce(fake.query)
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(createCriteriaService(fake.client).listActiveCriteria()).rejects.toMatchObject({
      code: 'UNAVAILABLE',
      retryable: true,
    });
  });
});

// Admin and volunteering plan entry 2.1: administrators saving criteria and
// turning them on or off.
describe('criteriaService for administrators', () => {
  const CRITERION_ID = '0f8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a34';
  const BADGE_TYPE_ID = 'b4d9e000-0000-0000-0000-000000000003';
  const adminRow = (extra: Record<string, unknown> = {}) => ({
    id: CRITERION_ID,
    badge_type_id: BADGE_TYPE_ID,
    name: 'Cover strips',
    description: null,
    rubric: null,
    active: false,
    version: 1,
    has_submissions: false,
    fields: [
      { id: 'field-2', label: 'Planting date', field_type: 'date', required: false, position: 1, help_text: null },
      { id: 'field-1', label: 'Photo', field_type: 'image', required: true, position: 0, help_text: 'One photo.' },
    ],
    created_at: '2026-11-17T10:00:00+00:00',
    updated_at: '2026-11-17T10:00:00+00:00',
    ...extra,
  });
  const input = {
    badgeTypeId: BADGE_TYPE_ID,
    name: '  Cover strips  ',
    description: ' Show the strips. ',
    rubric: '',
    fields: [
      { label: ' Photo ', fieldType: 'image' as const, required: true, helpText: 'One photo.' },
      { label: 'Planting date', fieldType: 'date' as const, required: false, helpText: '' },
    ],
  };

  it('lists every criterion with where it stands: draft, inactive, or active', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValue({
      data: [adminRow(), adminRow({ id: 'c2', has_submissions: true }), adminRow({ id: 'c3', active: true, has_submissions: true })],
      error: null,
    });

    const criteria = await createCriteriaService(fake.client).listAllCriteria();

    expect(fake.rpc).toHaveBeenCalledWith('admin_criteria', {});
    expect(criteria.map((criterion) => criterion.status)).toEqual(['draft', 'inactive', 'active']);
    expect(criteria[0]).toMatchObject({ name: 'Cover strips', badgeTypeId: BADGE_TYPE_ID, active: false, hasSubmissions: false, version: 1 });
    expect(criteria[0].fields.map((field) => field.label)).toEqual(['Photo', 'Planting date']);
  });

  it('adds a criterion with its fields in order, then reads it back', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValueOnce({ data: CRITERION_ID, error: null }).mockResolvedValueOnce({ data: [adminRow()], error: null });

    const saved = await createCriteriaService(fake.client).saveCriterion(input);

    expect(fake.rpc).toHaveBeenNthCalledWith(1, 'save_criterion', {
      p_criterion_id: null,
      p_badge_type_id: BADGE_TYPE_ID,
      p_name: 'Cover strips',
      p_description: ' Show the strips. ',
      p_rubric: '',
      p_fields: [
        { label: 'Photo', field_type: 'image', required: true, help_text: 'One photo.' },
        { label: 'Planting date', field_type: 'date', required: false, help_text: '' },
      ],
    });
    expect(fake.rpc).toHaveBeenNthCalledWith(2, 'admin_criteria', { p_criterion_id: CRITERION_ID });
    expect(saved).toMatchObject({ id: CRITERION_ID, status: 'draft' });
  });

  it('edits an existing criterion by its ID', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValueOnce({ data: CRITERION_ID, error: null }).mockResolvedValueOnce({ data: [adminRow()], error: null });
    await createCriteriaService(fake.client).saveCriterion(input, CRITERION_ID.toUpperCase());
    expect(fake.rpc).toHaveBeenNthCalledWith(1, 'save_criterion', expect.objectContaining({ p_criterion_id: CRITERION_ID }));
  });

  it('names each missing name, badge type, label, or type before calling Supabase', async () => {
    const fake = createFakeSupabaseClient();
    await expect(createCriteriaService(fake.client).saveCriterion({
      ...input,
      name: '  ',
      badgeTypeId: 'soil',
      fields: [{ label: ' ', fieldType: 'video' as never, required: true, helpText: '' }],
    })).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
      fieldErrors: { name: expect.any(String), badgeTypeId: expect.any(String), 'fields.0.label': expect.any(String), 'fields.0.fieldType': expect.any(String) },
    });
    expect(fake.rpc).not.toHaveBeenCalled();
  });

  it('says a criterion farms have started on can only be turned on or off', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValue({ data: null, error: { code: '55000', message: 'Farms have started submitting evidence' } });
    await expect(createCriteriaService(fake.client).saveCriterion(input, CRITERION_ID)).rejects.toMatchObject({
      code: 'INVALID_STATE_TRANSITION',
      message: 'Farms have started submitting evidence for this criterion, so it can only be turned on or off.',
    });
  });

  it('turns a criterion on, and shows what turning it on still needs', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValueOnce({ data: CRITERION_ID, error: null }).mockResolvedValueOnce({ data: [adminRow({ active: true })], error: null });
    await expect(createCriteriaService(fake.client).setCriterionActive(CRITERION_ID, true)).resolves.toMatchObject({ status: 'active' });
    expect(fake.rpc).toHaveBeenNthCalledWith(1, 'set_criterion_active', { p_criterion_id: CRITERION_ID, p_active: true });

    const missing = createFakeSupabaseClient();
    missing.rpc.mockResolvedValue({ data: null, error: { code: '22023', message: 'Add a rubric before turning this criterion on' } });
    await expect(createCriteriaService(missing.client).setCriterionActive(CRITERION_ID, true)).rejects.toMatchObject({
      code: 'VALIDATION_FAILED', message: 'Add a rubric before turning this criterion on.',
    });
  });

  it('refuses anyone but an administrator', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Administrator account required' } });
    await expect(createCriteriaService(fake.client).listAllCriteria()).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
