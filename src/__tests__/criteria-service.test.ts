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
