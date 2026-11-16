import { createEvidenceService } from '@/services/evidence-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({
  supabase: {},
}));

const submissionRow = {
  id: 'submission-id',
  farm_id: 'farm-id',
  criteria_id: 'criterion-id',
  status: 'draft' as const,
  criteria_version: null,
  summary: null,
  submitted_at: null,
  created_at: '2026-11-08T10:00:00Z',
  updated_at: '2026-11-08T10:00:00Z',
};

const submission = {
  id: 'submission-id',
  farmId: 'farm-id',
  criterionId: 'criterion-id',
  status: 'draft',
  criteriaVersion: null,
  summary: null,
  submittedAt: null,
  createdAt: '2026-11-08T10:00:00Z',
  updatedAt: '2026-11-08T10:00:00Z',
};

const answerRow = {
  evidence_field_id: 'field-id',
  text_value: 'Crimson clover',
  date_value: null,
  description: 'Planted after harvest',
  path: null,
};

describe('evidenceService', () => {
  describe('startSubmission', () => {
    it("starts a draft for the signed-in user's farm", async () => {
      const fake = createFakeSupabaseClient();
      fake.query.maybeSingle.mockResolvedValue({ data: { id: 'farm-id' }, error: null });
      fake.query.single.mockResolvedValue({ data: submissionRow, error: null });
      const service = createEvidenceService(fake.client);

      await expect(service.startSubmission('criterion-id')).resolves.toEqual(submission);
      expect(fake.from).toHaveBeenNthCalledWith(1, 'farms');
      expect(fake.from).toHaveBeenNthCalledWith(2, 'evidence_submissions');
      expect(fake.query.insert).toHaveBeenCalledWith({
        farm_id: 'farm-id',
        criteria_id: 'criterion-id',
      });
    });

    it('reports a missing farm without attempting to create a draft', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.maybeSingle.mockResolvedValue({ data: null, error: null });

      await expect(
        createEvidenceService(fake.client).startSubmission('criterion-id')
      ).rejects.toMatchObject({ code: 'NOT_FOUND' });
      expect(fake.query.insert).not.toHaveBeenCalled();
    });

    it('maps an existing open submission to a conflict', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.maybeSingle.mockResolvedValue({ data: { id: 'farm-id' }, error: null });
      fake.query.single.mockResolvedValue({
        data: null,
        error: { code: '23505', message: 'duplicate open submission' },
      });

      await expect(
        createEvidenceService(fake.client).startSubmission('criterion-id')
      ).rejects.toMatchObject({ code: 'CONFLICT' });
    });
  });

  describe('getSubmission', () => {
    it('returns criterion details, ordered fields, answers, and the latest decision', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.maybeSingle.mockResolvedValue({
        data: {
          ...submissionRow,
          status: 'needs_clarification',
          criteria_version: 2,
          submitted_at: '2026-11-08T11:00:00Z',
          criterion: {
            id: 'criterion-id',
            name: 'Cover Cropping',
            description: 'Show the cover crop.',
            rubric: 'Approve clear evidence.',
            version: 2,
            badge_type_id: 'badge-type-id',
            evidence_fields: [
              {
                id: 'field-2', label: 'Species', field_type: 'text', required: true,
                position: 2, help_text: null,
              },
              {
                id: 'field-1', label: 'Photo', field_type: 'image', required: true,
                position: 1, help_text: 'Up to five photos.',
              },
            ],
          },
          answers: [answerRow],
        },
        error: null,
      });
      fake.rpc.mockResolvedValue({
        data: [
          {
            id: 'decision-1', decision: 'requires_clarification',
            reason: 'Please add a clearer photo.', submitted_at: '2026-11-08T12:00:00Z',
          },
        ],
        error: null,
      });

      const result = await createEvidenceService(fake.client).getSubmission('submission-id');

      expect(result.criterion.fields.map((field) => field.id)).toEqual(['field-1', 'field-2']);
      expect(result.criterion.badgeTypeId).toBe('badge-type-id');
      expect(result.answers).toEqual([
        {
          fieldId: 'field-id', textValue: 'Crimson clover', dateValue: null,
          description: 'Planted after harvest', path: null,
        },
      ]);
      expect(result.latestDecision).toEqual({
        id: 'decision-1', outcome: 'requires_clarification',
        reason: 'Please add a clearer photo.', submittedAt: '2026-11-08T12:00:00Z',
      });
      expect(fake.query.eq).toHaveBeenCalledWith('id', 'submission-id');
      expect(fake.rpc).toHaveBeenCalledWith('farm_review_decisions', {
        p_submission_id: 'submission-id',
      });
    });

    it('reports a submission hidden by access rules as not found', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.maybeSingle.mockResolvedValue({ data: null, error: null });

      await expect(
        createEvidenceService(fake.client).getSubmission('other-submission')
      ).rejects.toMatchObject({ code: 'NOT_FOUND' });
      expect(fake.rpc).not.toHaveBeenCalled();
    });
  });

  describe('listMySubmissions', () => {
    it('lists newest submissions with criterion names and latest finished decisions', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.order.mockResolvedValue({
        data: [
          { ...submissionRow, criterion: { name: 'Cover Cropping' } },
          {
            ...submissionRow, id: 'older-id', criteria_id: 'older-criterion',
            criterion: { name: 'Soil Testing' },
          },
        ],
        error: null,
      });
      fake.rpc
        .mockResolvedValueOnce({ data: [], error: null })
        .mockResolvedValueOnce({
          data: [
            {
              id: 'old-decision', decision: 'rejected', reason: 'Not enough detail.',
              submitted_at: '2026-11-01T12:00:00Z',
            },
          ],
          error: null,
        });

      const result = await createEvidenceService(fake.client).listMySubmissions();

      expect(result[0]).toMatchObject({
        id: 'submission-id', criterionName: 'Cover Cropping', latestDecision: null,
      });
      expect(result[1]).toMatchObject({
        id: 'older-id', criterionName: 'Soil Testing',
        latestDecision: { id: 'old-decision', outcome: 'rejected' },
      });
      expect(fake.query.order).toHaveBeenCalledWith('created_at', { ascending: false });
    });

    it('maps list query failures', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.order.mockResolvedValue({
        data: null,
        error: { code: '42501', message: 'permission denied' },
      });

      await expect(
        createEvidenceService(fake.client).listMySubmissions()
      ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    });
  });

  describe('saveAnswer', () => {
    it('updates trimmed text and a caption without changing protected columns', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.maybeSingle
        .mockResolvedValueOnce({ data: { status: 'draft' }, error: null })
        .mockResolvedValueOnce({ data: { evidence_field_id: 'field-id' }, error: null })
        .mockResolvedValueOnce({ data: answerRow, error: null });
      const service = createEvidenceService(fake.client);

      await expect(
        service.saveAnswer('submission-id', 'field-id', {
          textValue: '  Crimson clover  ',
          description: '  Planted after harvest  ',
        })
      ).resolves.toEqual({
        fieldId: 'field-id', textValue: 'Crimson clover', dateValue: null,
        description: 'Planted after harvest', path: null,
      });
      expect(fake.query.update).toHaveBeenCalledWith({
        text_value: 'Crimson clover',
        description: 'Planted after harvest',
      });
      expect(fake.query.update.mock.calls[0][0]).not.toHaveProperty('path');
    });

    it('inserts a date without setting another answer value or file path', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.maybeSingle
        .mockResolvedValueOnce({ data: { status: 'draft' }, error: null })
        .mockResolvedValueOnce({ data: null, error: null });
      fake.query.single.mockResolvedValue({
        data: { ...answerRow, text_value: null, date_value: '2026-11-08' },
        error: null,
      });

      await createEvidenceService(fake.client).saveAnswer('submission-id', 'field-id', {
        dateValue: ' 2026-11-08 ',
      });

      expect(fake.query.insert).toHaveBeenCalledWith({
        evidence_submission_id: 'submission-id',
        evidence_field_id: 'field-id',
        date_value: '2026-11-08',
      });
      expect(fake.query.insert.mock.calls[0][0]).not.toHaveProperty('text_value');
      expect(fake.query.insert.mock.calls[0][0]).not.toHaveProperty('path');
    });

    it('rejects conflicting value types without querying Supabase', async () => {
      const fake = createFakeSupabaseClient();

      await expect(
        createEvidenceService(fake.client).saveAnswer('submission-id', 'field-id', {
          textValue: 'Answer', dateValue: '2026-11-08',
        })
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
      expect(fake.from).not.toHaveBeenCalled();
    });

    it('maps a closed submission to an invalid state transition', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.maybeSingle.mockResolvedValue({
        data: { status: 'submitted' }, error: null,
      });

      await expect(
        createEvidenceService(fake.client).saveAnswer('submission-id', 'field-id', {
          textValue: 'Too late',
        })
      ).rejects.toMatchObject({ code: 'INVALID_STATE_TRANSITION', retryable: false });
      expect(fake.query.update).not.toHaveBeenCalled();
    });
  });

  describe('saveSummary', () => {
    it('trims and saves the public-safe summary', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.maybeSingle
        .mockResolvedValueOnce({ data: { status: 'draft' }, error: null })
        .mockResolvedValueOnce({
          data: { ...submissionRow, summary: 'Healthy winter cover crop.' },
          error: null,
        });

      await expect(
        createEvidenceService(fake.client).saveSummary(
          'submission-id', '  Healthy winter cover crop.  '
        )
      ).resolves.toMatchObject({ summary: 'Healthy winter cover crop.' });
      expect(fake.query.update).toHaveBeenCalledWith({
        summary: 'Healthy winter cover crop.',
      });
      expect(fake.query.eq).toHaveBeenCalledWith('id', 'submission-id');
    });
  });

  describe('submit', () => {
    it('submits through the protected database function', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: {
          ...submissionRow, status: 'submitted', criteria_version: 2,
          submitted_at: '2026-11-08T13:00:00Z',
        },
        error: null,
      });

      await expect(
        createEvidenceService(fake.client).submit('submission-id')
      ).resolves.toMatchObject({ status: 'submitted', criteriaVersion: 2 });
      expect(fake.rpc).toHaveBeenCalledWith('submit_evidence', {
        p_submission_id: 'submission-id',
      });
    });

    it('maps missing required fields by evidence-field id', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: null,
        error: {
          code: '23514',
          message: 'Answer every required field before submitting',
          details: 'photo-field, text-field',
        },
      });

      await expect(
        createEvidenceService(fake.client).submit('submission-id')
      ).rejects.toEqual({
        code: 'VALIDATION_FAILED',
        message: 'Complete every required evidence field before submitting.',
        fieldErrors: {
          'photo-field': 'This evidence is required.',
          'text-field': 'This evidence is required.',
        },
        retryable: false,
      });
    });

    it('maps transport failures safely', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockRejectedValue(new TypeError('Failed to fetch'));

      await expect(
        createEvidenceService(fake.client).submit('submission-id')
      ).rejects.toMatchObject({ code: 'UNAVAILABLE', retryable: true });
    });
  });
});
