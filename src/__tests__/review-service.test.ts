import { createReviewService } from '@/services/review-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({
  supabase: {},
}));

const submissionRow = {
  id: 'submission-id',
  farm_id: 'farm-id',
  criteria_id: 'criterion-id',
  status: 'submitted' as const,
  criteria_version: 2,
  summary: 'Winter cover crop evidence.',
  submitted_at: '2026-11-01T10:00:00Z',
  created_at: '2026-10-20T10:00:00Z',
  updated_at: '2026-11-01T10:00:00Z',
};

const activeDecisionRow = {
  id: 'active-review-id',
  evidence_submission_id: 'submission-id',
  reviewer_id: 'reviewer-id',
  decision: 'in_progress' as const,
  reason: null,
  submitted_at: null,
  created_at: '2026-11-02T10:00:00Z',
  updated_at: '2026-11-02T10:00:00Z',
};

const clarificationDecisionRow = {
  id: 'clarification-id',
  evidence_submission_id: 'submission-id',
  reviewer_id: 'other-reviewer-id',
  decision: 'requires_clarification' as const,
  reason: 'Please add a clearer photo.',
  submitted_at: '2026-10-28T10:00:00Z',
  created_at: '2026-10-27T10:00:00Z',
  updated_at: '2026-10-28T10:00:00Z',
};

const farmDetailsRow = {
  evidence_submission_id: 'submission-id',
  farm_name: 'Green Valley Farm',
  address_city: 'Ames',
  address_state: 'Iowa',
};

// Answers submission_farm_details with the farm and review_holders with the
// given holders.
function answerRpc(fake: ReturnType<typeof createFakeSupabaseClient>, holders: { reviewer_id: string; reviewer_name: string }[] = []) {
  fake.rpc.mockImplementation((name: string) => Promise.resolve(
    name === 'review_holders'
      ? { data: holders.map((holder) => ({ evidence_submission_id: 'submission-id', ...holder })), error: null }
      : { data: [farmDetailsRow], error: null }
  ));
}

function signedInFake() {
  const fake = createFakeSupabaseClient();
  fake.auth.getUser.mockResolvedValue({
    data: { user: { id: 'reviewer-id' } },
    error: null,
  });
  return fake;
}

describe('reviewService', () => {
  describe('listQueue', () => {
    it('lists oldest submissions with farm, resubmission, and review-lock details', async () => {
      const fake = signedInFake();
      fake.query.order.mockResolvedValue({
        data: [
          {
            id: 'submission-id',
            criteria_id: 'criterion-id',
            submitted_at: '2026-11-01T10:00:00Z',
            criterion: { name: 'Cover Cropping' },
            decisions: [clarificationDecisionRow, activeDecisionRow],
          },
        ],
        error: null,
      });
      answerRpc(fake, [{ reviewer_id: 'reviewer-id', reviewer_name: 'Riley Reviewer' }]);

      await expect(createReviewService(fake.client).listQueue()).resolves.toEqual([
        {
          id: 'submission-id',
          criterionId: 'criterion-id',
          criterionName: 'Cover Cropping',
          farm: { name: 'Green Valley Farm', city: 'Ames', state: 'Iowa' },
          submittedAt: '2026-11-01T10:00:00Z',
          resubmitted: true,
          activeReview: {
            id: 'active-review-id',
            reviewerId: 'reviewer-id',
            reviewerName: 'Riley Reviewer',
            heldByCurrentReviewer: true,
            startedAt: '2026-11-02T10:00:00Z',
          },
        },
      ]);
      expect(fake.query.eq).toHaveBeenCalledWith('status', 'submitted');
      expect(fake.query.order).toHaveBeenCalledWith('submitted_at', { ascending: true });
      expect(fake.rpc).toHaveBeenCalledWith('submission_farm_details', {
        p_submission_ids: ['submission-id'],
      });
      expect(fake.rpc).toHaveBeenCalledWith('review_holders', {
        p_submission_ids: ['submission-id'],
      });
    });

    it('asks for no holder names when nobody is reviewing', async () => {
      const fake = signedInFake();
      fake.query.order.mockResolvedValue({
        data: [
          {
            id: 'submission-id',
            criteria_id: 'criterion-id',
            submitted_at: '2026-11-01T10:00:00Z',
            criterion: { name: 'Cover Cropping' },
            decisions: [clarificationDecisionRow],
          },
        ],
        error: null,
      });
      answerRpc(fake);

      const [item] = await createReviewService(fake.client).listQueue();

      expect(item.activeReview).toBeNull();
      expect(fake.rpc).not.toHaveBeenCalledWith('review_holders', expect.anything());
    });

    it("names the reviewer holding a review through review_holders, without reading their profile", async () => {
      const fake = signedInFake();
      fake.query.order.mockResolvedValue({
        data: [
          {
            id: 'submission-id',
            criteria_id: 'criterion-id',
            submitted_at: '2026-11-01T10:00:00Z',
            criterion: { name: 'Cover Cropping' },
            decisions: [{ ...activeDecisionRow, reviewer_id: 'other-reviewer-id' }],
          },
        ],
        error: null,
      });
      answerRpc(fake, [{ reviewer_id: 'other-reviewer-id', reviewer_name: 'Sam Second' }]);

      const [item] = await createReviewService(fake.client).listQueue();

      expect(item.activeReview).toMatchObject({
        reviewerId: 'other-reviewer-id',
        reviewerName: 'Sam Second',
        heldByCurrentReviewer: false,
      });
      expect(fake.from).not.toHaveBeenCalledWith('profiles');
      expect(item.resubmitted).toBe(false);
    });

    it('maps queue authorization failures', async () => {
      const fake = signedInFake();
      fake.query.order.mockResolvedValue({
        data: null,
        error: { code: '42501', message: 'permission denied' },
      });

      await expect(
        createReviewService(fake.client).listQueue()
      ).rejects.toMatchObject({ code: 'FORBIDDEN' });
      expect(fake.rpc).not.toHaveBeenCalled();
    });
  });

  describe('getStats', () => {
    it('counts submitted, awaiting-farm, and the current reviewer\'s last seven days', async () => {
      const fake = signedInFake();
      fake.query.in.mockResolvedValue({
        data: [
          { status: 'submitted' },
          { status: 'submitted' },
          { status: 'needs_clarification' },
        ],
        error: null,
      });
      fake.query.gte.mockResolvedValue({
        data: [{ submitted_at: '2026-11-07T12:00:00Z' }],
        error: null,
      });

      await expect(
        createReviewService(fake.client, {
          now: () => new Date('2026-11-08T12:00:00Z'),
        }).getStats()
      ).resolves.toEqual({ pending: 2, awaitingFarm: 1, reviewedThisWeek: 1 });
      expect(fake.query.in).toHaveBeenCalledWith('status', [
        'submitted',
        'needs_clarification',
      ]);
      expect(fake.query.eq).toHaveBeenCalledWith('reviewer_id', 'reviewer-id');
      expect(fake.query.neq).toHaveBeenCalledWith('decision', 'in_progress');
      expect(fake.query.gte).toHaveBeenCalledWith(
        'submitted_at',
        '2026-11-01T12:00:00.000Z'
      );
    });
  });

  describe('getSubmissionForReview', () => {
    it('returns the private review detail with ordered fields and decision history', async () => {
      const fake = signedInFake();
      fake.query.maybeSingle.mockResolvedValue({
        data: {
          ...submissionRow,
          criterion: {
            id: 'criterion-id',
            name: 'Cover Cropping',
            description: 'Show the cover crop.',
            rubric: 'Approve clear evidence.',
            version: 2,
            badge_type_id: 'badge-type-id',
            evidence_fields: [
              {
                id: 'text-field', label: 'Practice', field_type: 'text', required: true,
                position: 2, help_text: null,
              },
              {
                id: 'photo-field', label: 'Photo', field_type: 'image', required: true,
                position: 1, help_text: 'Show the field.',
              },
            ],
          },
          answers: [
            {
              evidence_field_id: 'text-field', text_value: 'Rye and vetch',
              date_value: null, description: null, path: null,
            },
          ],
          decisions: [activeDecisionRow, clarificationDecisionRow],
        },
        error: null,
      });
      answerRpc(fake, [{ reviewer_id: 'reviewer-id', reviewer_name: 'Riley Reviewer' }]);

      const result = await createReviewService(fake.client).getSubmissionForReview(
        'submission-id'
      );

      expect(result.farm).toEqual({ name: 'Green Valley Farm', city: 'Ames', state: 'Iowa' });
      expect(result.criterion.badgeTypeId).toBe('badge-type-id');
      expect(result.criterion.fields.map((field) => field.id)).toEqual([
        'photo-field',
        'text-field',
      ]);
      expect(result.answers).toEqual([
        {
          fieldId: 'text-field', textValue: 'Rye and vetch', dateValue: null,
          description: null, path: null,
        },
      ]);
      expect(result.decisions.map((decision) => decision.id)).toEqual([
        'clarification-id',
        'active-review-id',
      ]);
      expect(result.activeReview?.heldByCurrentReviewer).toBe(true);
      expect(result.activeReview?.reviewerName).toBe('Riley Reviewer');
    });

    it('reports a draft or inaccessible submission as not found', async () => {
      const fake = signedInFake();
      fake.query.maybeSingle.mockResolvedValue({ data: null, error: null });

      await expect(
        createReviewService(fake.client).getSubmissionForReview('draft-id')
      ).rejects.toMatchObject({ code: 'NOT_FOUND' });
      expect(fake.rpc).not.toHaveBeenCalled();
    });
  });

  describe('review transitions', () => {
    it('starts a review through the protected function', async () => {
      const fake = signedInFake();
      fake.rpc.mockResolvedValue({ data: activeDecisionRow, error: null });

      await expect(
        createReviewService(fake.client).startReview('submission-id')
      ).resolves.toMatchObject({
        id: 'active-review-id',
        submissionId: 'submission-id',
        outcome: 'in_progress',
      });
      expect(fake.rpc).toHaveBeenCalledWith('start_review', {
        p_submission_id: 'submission-id',
      });
    });

    it('maps a review already held by someone else to conflict', async () => {
      const fake = signedInFake();
      fake.rpc.mockResolvedValue({
        data: null,
        error: { code: '23505', message: 'another reviewer holds it' },
      });

      await expect(
        createReviewService(fake.client).startReview('submission-id')
      ).rejects.toMatchObject({ code: 'CONFLICT' });
    });

    it('releases a review through the protected function', async () => {
      const fake = signedInFake();
      fake.rpc.mockResolvedValue({ data: null, error: null });

      await expect(
        createReviewService(fake.client).releaseReview('submission-id')
      ).resolves.toBeUndefined();
      expect(fake.rpc).toHaveBeenCalledWith('release_review', {
        p_submission_id: 'submission-id',
      });
    });

    it('requires a reason before rejecting without calling the backend', async () => {
      const fake = signedInFake();

      await expect(
        createReviewService(fake.client).recordDecision('submission-id', {
          outcome: 'rejected',
          reason: '   ',
        })
      ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
      expect(fake.rpc).not.toHaveBeenCalled();
    });

    it('trims and records a clarification request', async () => {
      const fake = signedInFake();
      fake.rpc.mockResolvedValue({
        data: {
          ...activeDecisionRow,
          decision: 'requires_clarification',
          reason: 'Please add a clearer photo.',
          submitted_at: '2026-11-08T12:00:00Z',
        },
        error: null,
      });

      await expect(
        createReviewService(fake.client).recordDecision('submission-id', {
          outcome: 'requires_clarification',
          reason: '  Please add a clearer photo.  ',
        })
      ).resolves.toMatchObject({
        outcome: 'requires_clarification',
        reason: 'Please add a clearer photo.',
      });
      expect(fake.rpc).toHaveBeenCalledWith('record_review_decision', {
        p_submission_id: 'submission-id',
        p_decision: 'requires_clarification',
        p_reason: 'Please add a clearer photo.',
      });
    });

    it('maps a decision without an active review to an invalid state', async () => {
      const fake = signedInFake();
      fake.rpc.mockResolvedValue({
        data: null,
        error: { code: '55000', message: 'start a review first' },
      });

      await expect(
        createReviewService(fake.client).recordDecision('submission-id', {
          outcome: 'approved',
          reason: 'Meets the rubric.',
        })
      ).rejects.toMatchObject({ code: 'INVALID_STATE_TRANSITION' });
    });

    it('needs a rationale for an approval too, before calling Supabase (iteration plan 2B)', async () => {
      const fake = signedInFake();
      const service = createReviewService(fake.client);
      for (const reason of [undefined, null, '   ']) {
        await expect(service.recordDecision('submission-id', { outcome: 'approved', reason })).rejects.toMatchObject({
          code: 'VALIDATION_FAILED',
        });
      }
      expect(fake.rpc).not.toHaveBeenCalled();
    });

    it("sends an approval's trimmed rationale", async () => {
      const fake = signedInFake();
      fake.rpc.mockResolvedValue({ data: null, error: { code: '55000', message: 'start a review first' } });
      await createReviewService(fake.client).recordDecision('submission-id', { outcome: 'approved', reason: '  Meets the rubric.  ' }).catch(() => undefined);
      expect(fake.rpc).toHaveBeenCalledWith('record_review_decision', {
        p_submission_id: 'submission-id', p_decision: 'approved', p_reason: 'Meets the rubric.',
      });
    });
  });

  describe('listMyHistory', () => {
    it('lists only the current reviewer\'s finished decisions newest first', async () => {
      const fake = signedInFake();
      fake.query.order.mockResolvedValue({
        data: [
          {
            ...clarificationDecisionRow,
            reviewer_id: 'reviewer-id',
            submission: {
              id: 'submission-id',
              criteria_id: 'criterion-id',
              criterion: { name: 'Cover Cropping' },
            },
          },
        ],
        error: null,
      });
      fake.rpc.mockResolvedValue({ data: [farmDetailsRow], error: null });

      await expect(
        createReviewService(fake.client).listMyHistory()
      ).resolves.toEqual([
        {
          id: 'clarification-id',
          submissionId: 'submission-id',
          criterionId: 'criterion-id',
          criterionName: 'Cover Cropping',
          farm: { name: 'Green Valley Farm', city: 'Ames', state: 'Iowa' },
          outcome: 'requires_clarification',
          reason: 'Please add a clearer photo.',
          decidedAt: '2026-10-28T10:00:00Z',
        },
      ]);
      expect(fake.query.eq).toHaveBeenCalledWith('reviewer_id', 'reviewer-id');
      expect(fake.query.neq).toHaveBeenCalledWith('decision', 'in_progress');
      expect(fake.query.order).toHaveBeenCalledWith('submitted_at', { ascending: false });
    });
  });

  it('requires a signed-in user before reading reviewer data', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.getUser.mockResolvedValue({ data: { user: null }, error: null });

    await expect(
      createReviewService(fake.client).listQueue()
    ).rejects.toMatchObject({ code: 'AUTH_REQUIRED' });
    expect(fake.from).not.toHaveBeenCalled();
  });

  it('maps transport failures safely', async () => {
    const fake = signedInFake();
    fake.rpc.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(
      createReviewService(fake.client).startReview('submission-id')
    ).rejects.toMatchObject({ code: 'UNAVAILABLE', retryable: true });
  });
});
