import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import ReviewDecisionScreen from '@/app/(app)/(reviewer)/review-decision';
import ReviewSubmissionScreen from '@/app/(app)/(reviewer)/review-submission';
import { ReviewDecisionView } from '@/components/review-decision-view';
import { ReviewQueueCard } from '@/components/review-queue-card';
import { ReviewSubmissionView } from '@/components/review-submission-view';
import { ReviewerHomeView } from '@/components/reviewer-home-view';
import { sampleReviewerHome } from '@/constants/role-home-samples';
import { sampleReviewSubmission } from '@/constants/review-samples';
import { type ReviewSubmissionDetail, type ReviewSubmissionState, useReviewSubmission } from '@/hooks/use-review-submission';
import { listEvidenceFiles } from '@/services/evidence-file-service';
import type { ReviewSubmissionDetail as ServiceDetail } from '@/services/review-service';
import { getSubmissionForReview, recordDecision, releaseReview, startReview } from '@/services/review-service';
import { canConfirmDecision } from '@/utils/review-decision';

// Review Submission (plan 4.6) and the decision screens (4.7): the views over
// sample props, and the routes over a mocked review service.
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/services/review-service', () => ({
  getSubmissionForReview: jest.fn(),
  startReview: jest.fn(),
  releaseReview: jest.fn(),
  recordDecision: jest.fn(),
}));
jest.mock('@/services/evidence-file-service', () => ({
  listEvidenceFiles: jest.fn(),
  needsFreshLink: (file: { url: string | null; urlExpiresAt: string }) => !file.url || Date.parse(file.urlExpiresAt) - Date.now() < 15_000,
}));

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), dismissTo: jest.fn(), setParams: jest.fn(), canGoBack: () => true };
let mockParams: Record<string, string | undefined> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
});


const detail: ReviewSubmissionDetail = {
  id: 'submission-1',
  farm: { name: 'Sun Valley Farm', city: 'Fresno', state: 'CA' },
  criterion: {
    id: 'criterion-1',
    name: 'Cover Cropping',
    rubric: 'Sample rubric text.',
    fields: [
      { id: 'statement', label: 'Practice statement', fieldType: 'text', required: true, position: 3, helpText: null },
      { id: 'photo', label: 'Soil photo', fieldType: 'image', required: true, position: 1, helpText: null },
      { id: 'record', label: 'Field record', fieldType: 'file', required: false, position: 2, helpText: null },
      { id: 'date', label: 'Planting date', fieldType: 'date', required: true, position: 4, helpText: null },
    ],
  },
  submittedAt: '2026-10-08T16:00:00Z',
  resubmitted: false,
  heldBy: null,
  answers: [
    { fieldId: 'photo', textValue: null, dateValue: null, description: 'North field in May.', files: [{ id: 'f1', name: 'soil.jpg' }] },
    { fieldId: 'record', textValue: null, dateValue: null, description: null, files: [{ id: 'f2', name: 'record.pdf' }] },
    { fieldId: 'date', textValue: null, dateValue: '2026-03-15', description: null, files: [] },
    { fieldId: 'statement', textValue: 'We planted crimson clover and winter rye across 12 acres of our south fields.', dateValue: null, description: null, files: [] },
  ],
  decisions: [],
};

function ready(data: ReviewSubmissionDetail = detail): ReviewSubmissionState {
  return { status: 'ready', data, sample: true };
}

describe('Review Submission', () => {
  it('shows the farm, criterion, rubric, and every answer by type', async () => {
    await render(<ReviewSubmissionView state={ready()} onBack={jest.fn()} onDecide={jest.fn()} />);

    expect(screen.getByText('Sun Valley Farm')).toBeOnTheScreen();
    expect(screen.getByText('Fresno, CA')).toBeOnTheScreen();
    expect(screen.getByLabelText('Criterion: Cover Cropping')).toBeOnTheScreen();
    expect(screen.getByText('Sample rubric text.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Status: Awaiting review')).toBeOnTheScreen();
    expect(screen.getByText('Sample data · not connected to Green Leaf records yet')).toBeOnTheScreen();
    // Photo and PDF: a file row with a disabled View, and the caption.
    expect(screen.getByRole('button', { name: 'View soil.jpg' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'View record.pdf' })).toBeDisabled();
    expect(screen.getByText('Caption: North field in May.')).toBeOnTheScreen();
    // A date as a date, and text in full.
    expect(screen.getByText('Mar 15, 2026')).toBeOnTheScreen();
    expect(screen.getByText('We planted crimson clover and winter rye across 12 acres of our south fields.')).toBeOnTheScreen();
    // Fields follow their position.
    const labels = ['Soil photo', 'Field record', 'Practice statement', 'Planting date'].map((label) => screen.getByText(label));
    expect(labels.every(Boolean)).toBe(true);
    expect(screen.getByText('No earlier decisions on this submission.')).toBeOnTheScreen();
  });

  it('shows a resubmission with its chip and earlier decisions', async () => {
    const resubmitted = {
      ...detail,
      resubmitted: true,
      decisions: [{ id: 'd1', outcome: 'requires_clarification' as const, reason: 'Please add a west field photo.', decidedAt: '2026-10-04T16:00:00Z' }],
    };
    await render(<ReviewSubmissionView state={ready(resubmitted)} onBack={jest.fn()} />);
    expect(screen.getByLabelText('Status: Resubmitted')).toBeOnTheScreen();
    expect(screen.getByText('Clarification requested')).toBeOnTheScreen();
    expect(screen.getByText('Please add a west field photo.')).toBeOnTheScreen();
  });

  it('never shows contact details or a street address', async () => {
    await render(<ReviewSubmissionView state={ready(sampleReviewSubmission('sample-submission-1')!)} onBack={jest.fn()} />);
    const text = JSON.stringify(screen.toJSON());
    expect(text).not.toMatch(/@|phone|street|address|\(\d{3}\)/i);
    expect(Object.keys(sampleReviewSubmission('sample-submission-1')!.farm).sort()).toEqual(['city', 'name', 'state']);
  });

  it('opens the right decision from each button', async () => {
    const onDecide = jest.fn();
    await render(<ReviewSubmissionView state={ready()} onBack={jest.fn()} onDecide={onDecide} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Approve' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Reject' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Request clarification' }));
    expect(onDecide.mock.calls).toEqual([['approve'], ['reject'], ['clarify']]);
  });

  it('disables Start review and Release review without their actions', async () => {
    const { rerender } = await render(<ReviewSubmissionView state={ready()} onBack={jest.fn()} onDecide={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Start review' })).toBeDisabled();
    await rerender(<ReviewSubmissionView state={ready({ ...detail, heldBy: { self: true, name: 'Sarah Kim' } })} onBack={jest.fn()} onDecide={jest.fn()} />);
    expect(screen.getByText('In review by you.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Release review' })).toBeDisabled();
  });

  it('disables decisions on a submission another reviewer holds', async () => {
    const onDecide = jest.fn();
    await render(<ReviewSubmissionView state={ready({ ...detail, heldBy: { self: false, name: 'Marcus T.' } })} onBack={jest.fn()} onDecide={onDecide} />);
    expect(screen.getByLabelText(/In review by Marcus T\./)).toBeOnTheScreen();
    for (const name of ['Approve', 'Reject', 'Request clarification']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
  });

  it('has loading, error, and not-found states', async () => {
    const onRetry = jest.fn();
    const { rerender } = await render(<ReviewSubmissionView state={{ status: 'loading' }} onBack={jest.fn()} />);
    expect(screen.getByLabelText('Loading submission')).toBeOnTheScreen();

    await rerender(<ReviewSubmissionView state={{ status: 'error', message: 'x' }} onBack={jest.fn()} onRetry={onRetry} />);
    expect(screen.getByText(/couldn't load this submission/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalled();

    await rerender(<ReviewSubmissionView state={{ status: 'not_found' }} onBack={jest.fn()} />);
    expect(screen.getByText(/isn't in the review queue/)).toBeOnTheScreen();
  });
});

describe('decision screens', () => {
  it('says the approval rationale is required and visible to the farm (iteration plan 2B)', async () => {
    await render(<ReviewDecisionView mode="approve" state={ready()} onCancel={jest.fn()} onConfirm={jest.fn()} />);
    expect(screen.getByText('(Required)')).toBeOnTheScreen();
    expect(screen.queryByText('(Optional)')).toBeNull();
    expect(screen.getByLabelText('Farm: Sun Valley Farm')).toBeOnTheScreen();
    expect(screen.getByText('Your rationale will be visible to the farm owner.')).toBeOnTheScreen();
    expect(screen.queryByText(/audit trail/)).toBeNull();
  });

  it.each([
    ['approve', 'Confirm approval', 'Write your rationale before approving.'],
    ['reject', 'Confirm rejection', 'Write a reason before confirming.'],
    ['clarify', 'Send request', 'Write your request before sending.'],
  ] as const)('%s stays disabled until the notes have non-blank text', async (mode, confirm, blankError) => {
    const onConfirm = jest.fn();
    await render(<ReviewDecisionView mode={mode} state={ready()} onCancel={jest.fn()} onConfirm={onConfirm} />);
    const notes = screen.getByLabelText('Decision notes, required');

    expect(screen.getByRole('button', { name: confirm })).toBeDisabled();
    await fireEvent.changeText(notes, '   ');
    await fireEvent(notes, 'blur');
    expect(screen.getByRole('button', { name: confirm })).toBeDisabled();
    expect(screen.getByText(blankError)).toBeOnTheScreen();

    await fireEvent.changeText(notes, '  Please add photos of all fields.  ');
    expect(screen.queryByText(blankError)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: confirm }));
    expect(onConfirm).toHaveBeenCalledWith('Please add photos of all fields.');
  });

  it('cancels and goes back without confirming', async () => {
    const onCancel = jest.fn();
    const onConfirm = jest.fn();
    await render(<ReviewDecisionView mode="reject" state={ready()} onCancel={onCancel} onConfirm={onConfirm} />);
    await fireEvent.changeText(screen.getByLabelText('Decision notes, required'), 'Not enough evidence.');
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Back to review' }));
    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('checks required notes', () => {
    expect(canConfirmDecision('approve', '')).toBe(false);
    expect(canConfirmDecision('approve', 'Meets the rubric.')).toBe(true);
    expect(canConfirmDecision('reject', ' \n ')).toBe(false);
    expect(canConfirmDecision('clarify', 'More photos')).toBe(true);
  });
});

describe('review routes', () => {
  const serviceDetail: ServiceDetail = {
    id: 'submission-3', farmId: 'farm-3', criterionId: 'criterion-1', status: 'submitted', criteriaVersion: 1, summary: null,
    submittedAt: '2026-10-08T16:00:00Z', createdAt: '2026-10-01T16:00:00Z', updatedAt: '2026-10-08T16:00:00Z',
    criterion: { id: 'criterion-1', name: 'Cover Cropping', description: null, rubric: 'Sample rubric text.', version: 1, badgeTypeId: 'type-1', fields: detail.criterion.fields },
    farm: { name: 'Meadow Ridge Farm', city: 'Ames', state: 'Iowa' },
    answers: [
      { fieldId: 'statement', textValue: 'We planted rye.', dateValue: null, description: null, path: null },
      { fieldId: 'photo', textValue: null, dateValue: null, description: 'North field', path: 'farm-3/submission-3/photo' },
    ],
    decisions: [
      { id: 'd-old', submissionId: 'submission-3', reviewerId: 'r-2', outcome: 'requires_clarification', reason: 'Add a photo.',
        submittedAt: '2026-10-04T16:00:00Z', createdAt: '2026-10-04T15:00:00Z', updatedAt: '2026-10-04T16:00:00Z' },
    ],
    activeReview: null,
  };
  const heldBy = (self: boolean, reviewerName: string | null = 'Sam Second') => ({
    ...serviceDetail,
    activeReview: { id: 'active', reviewerId: self ? 'me' : 'r-2', reviewerName, heldByCurrentReviewer: self, startedAt: '2026-10-09T10:00:00Z' },
  });
  const LINK = 'http://127.0.0.1:54321/storage/v1/object/sign/evidence/photo.jpg?token=secret';
  const photoFile = {
    fieldId: 'photo', uploadId: 'up-1', kind: 'jpeg' as const, sizeBytes: 1000, createdAt: '2026-10-07T10:00:00Z',
    url: LINK, urlExpiresAt: new Date(Date.now() + 300_000).toISOString(),
  };

  beforeEach(() => {
    jest.mocked(getSubmissionForReview).mockResolvedValue(serviceDetail);
    jest.mocked(listEvidenceFiles).mockResolvedValue([photoFile]);
  });

  it('shows the real submission from the route id, and opens a decision from it', async () => {
    mockParams = { id: 'submission-3' };
    await render(<ReviewSubmissionScreen />);

    expect(await screen.findByText('Meadow Ridge Farm')).toBeOnTheScreen();
    expect(getSubmissionForReview).toHaveBeenCalledWith('submission-3');
    expect(screen.getByText('Ames, Iowa')).toBeOnTheScreen();
    expect(screen.getByLabelText('Status: Resubmitted')).toBeOnTheScreen();
    expect(screen.getByText('Add a photo.')).toBeOnTheScreen();
    expect(screen.getByText('Caption: North field')).toBeOnTheScreen();
    expect(screen.queryByText(/Sample data/)).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Reject' }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/review-decision', params: { id: 'submission-3', mode: 'reject' } });
  });

  it('opens a file through its link', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    mockParams = { id: 'submission-3' };
    await render(<ReviewSubmissionScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'View Photo 1' }));

    expect(openURL).toHaveBeenCalledWith(LINK);
    openURL.mockRestore();
  });

  it.each([
    ['an id it can\'t find', () => jest.mocked(getSubmissionForReview).mockRejectedValue({ code: 'NOT_FOUND', message: 'x', retryable: false })],
    ['a decided submission', () => jest.mocked(getSubmissionForReview).mockResolvedValue({ ...serviceDetail, status: 'approved' })],
  ])('shows not found for %s', async (_case, arrange) => {
    arrange();
    mockParams = { id: 'submission-3' };
    await render(<ReviewSubmissionScreen />);
    expect(await screen.findByText(/isn't in the review queue/)).toBeOnTheScreen();
  });

  it('starts and releases a review', async () => {
    jest.mocked(startReview).mockResolvedValue({} as never);
    jest.mocked(releaseReview).mockResolvedValue();
    jest.mocked(getSubmissionForReview)
      .mockResolvedValueOnce(serviceDetail)
      .mockResolvedValueOnce(heldBy(true))
      .mockResolvedValue(serviceDetail);
    mockParams = { id: 'submission-3' };
    await render(<ReviewSubmissionScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Start review' }));
    expect(startReview).toHaveBeenCalledWith('submission-3');
    expect(await screen.findByText('In review by you.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Release review' }));
    expect(releaseReview).toHaveBeenCalledWith('submission-3');
    expect(await screen.findByRole('button', { name: 'Start review' })).toBeEnabled();
  });

  it('shows who holds it when another reviewer started first', async () => {
    jest.mocked(startReview).mockRejectedValue({ code: 'CONFLICT', message: 'Another reviewer is already reviewing this submission.', retryable: false });
    jest.mocked(getSubmissionForReview).mockResolvedValueOnce(serviceDetail).mockResolvedValue(heldBy(false));
    mockParams = { id: 'submission-3' };
    await render(<ReviewSubmissionScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Start review' }));

    expect(await screen.findByText('Another reviewer is already reviewing this submission.')).toBeOnTheScreen();
    expect(await screen.findByText('In review by Sam Second. Only they can record a decision.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeDisabled();
  });

  it('starts the review if needed, records the decision, and returns to the queue', async () => {
    jest.mocked(startReview).mockResolvedValue({} as never);
    jest.mocked(recordDecision).mockResolvedValue({} as never);
    mockParams = { id: 'submission-3', mode: 'approve' };
    await render(<ReviewDecisionScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Cancel' }));
    expect(mockRouter.back).toHaveBeenCalled();

    expect(screen.getByRole('button', { name: 'Confirm approval' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Decision notes, required'), ' Meets the rubric. ');
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm approval' }));
    expect(startReview).toHaveBeenCalledWith('submission-3');
    expect(recordDecision).toHaveBeenCalledWith('submission-3', { outcome: 'approved', reason: 'Meets the rubric.' });
    expect(mockRouter.dismissTo).toHaveBeenCalledWith({ pathname: '/home', params: { reviewResult: 'approve', reviewFarm: 'Meadow Ridge Farm' } });
  });

  it('records a rejection on a review the reviewer holds, with the reason', async () => {
    jest.mocked(getSubmissionForReview).mockResolvedValue(heldBy(true));
    jest.mocked(recordDecision).mockResolvedValue({} as never);
    mockParams = { id: 'submission-3', mode: 'reject' };
    await render(<ReviewDecisionScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Decision notes, required'), ' Not a cover crop. ');
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm rejection' }));

    expect(startReview).not.toHaveBeenCalled();
    expect(recordDecision).toHaveBeenCalledWith('submission-3', { outcome: 'rejected', reason: 'Not a cover crop.' });
  });

  it('shows a failed decision and stays on the screen', async () => {
    jest.mocked(getSubmissionForReview).mockResolvedValue(heldBy(true));
    jest.mocked(recordDecision).mockRejectedValue({ code: 'UNAVAILABLE', message: 'Unable to connect.', retryable: true });
    mockParams = { id: 'submission-3', mode: 'clarify' };
    await render(<ReviewDecisionScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Decision notes, required'), 'Add a photo of the west field.');
    await fireEvent.press(screen.getByRole('button', { name: 'Send request' }));

    expect(await screen.findByText('Unable to connect.')).toBeOnTheScreen();
    expect(mockRouter.dismissTo).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Send request' })).toBeEnabled();
  });
});

describe('opening from the reviewer home', () => {
  const queue = sampleReviewerHome().queue;

  it('opens awaiting, resubmitted, and held-by-me cards, but not one another reviewer holds', async () => {
    const onOpen = jest.fn();
    const { rerender } = await render(<ReviewQueueCard item={queue[0]} onOpen={onOpen} />);
    await fireEvent.press(screen.getByRole('button', { name: /Sun Valley Farm/ }));
    await rerender(<ReviewQueueCard item={queue[2]} onOpen={onOpen} />);
    await fireEvent.press(screen.getByRole('button', { name: /Meadow Ridge Farm/ }));
    await rerender(<ReviewQueueCard item={{ ...queue[1], heldBy: { self: true, name: 'Sarah Kim' } }} onOpen={onOpen} />);
    await fireEvent.press(screen.getByRole('button', { name: /Cedar Grove Farm/ }));
    await rerender(<ReviewQueueCard item={queue[4]} onOpen={onOpen} />);
    await fireEvent.press(screen.getByRole('button', { name: /Blue Oak Ranch/ }));

    expect(onOpen.mock.calls).toEqual([['sample-submission-1'], ['sample-submission-3'], ['sample-submission-2']]);
  });

  it('opens Next in queue with Start review, and shows the decision result', async () => {
    const onStartReview = jest.fn();
    const onDismissResult = jest.fn();
    await render(
      <ReviewerHomeView
        name="Sarah Kim"
        state={{ status: 'ready', data: sampleReviewerHome(), sample: true }}
        onStartReview={onStartReview}
        onOpenSubmission={jest.fn()}
        result={{ mode: 'reject', farm: 'Sun Valley Farm' }}
        onDismissResult={onDismissResult}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Start review' }));
    expect(onStartReview).toHaveBeenCalledWith('sample-submission-1');

    expect(screen.getByText('Rejection recorded')).toBeOnTheScreen();
    expect(screen.getByText('Sun Valley Farm will see it on their dashboard.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismissResult).toHaveBeenCalled();
  });
});

describe('useReviewSubmission', () => {
  it('maps the service: every field with its files named in order, finished decisions newest first, and the holder', async () => {
    jest.mocked(getSubmissionForReview).mockResolvedValue({
      id: 'submission-1', farmId: 'farm-1', criterionId: 'criterion-1', status: 'submitted', criteriaVersion: 1, summary: null,
      submittedAt: '2026-10-08T16:00:00Z', createdAt: '2026-10-01T16:00:00Z', updatedAt: '2026-10-08T16:00:00Z',
      criterion: { id: 'criterion-1', name: 'Cover Cropping', description: null, rubric: null, version: 1, badgeTypeId: 'type-1', fields: detail.criterion.fields },
      farm: { name: 'Sun Valley Farm', city: null, state: null },
      answers: [{ fieldId: 'statement', textValue: 'Rye.', dateValue: null, description: null, path: null }],
      decisions: [
        { id: 'd1', submissionId: 'submission-1', reviewerId: 'r', outcome: 'requires_clarification', reason: 'One', submittedAt: '2026-10-01T00:00:00Z', createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z' },
        { id: 'd2', submissionId: 'submission-1', reviewerId: 'r', outcome: 'requires_clarification', reason: 'Two', submittedAt: '2026-10-05T00:00:00Z', createdAt: '2026-10-05T00:00:00Z', updatedAt: '2026-10-05T00:00:00Z' },
        { id: 'd3', submissionId: 'submission-1', reviewerId: 'r', outcome: 'in_progress', reason: null, submittedAt: null, createdAt: '2026-10-09T00:00:00Z', updatedAt: '2026-10-09T00:00:00Z' },
      ],
      activeReview: { id: 'd3', reviewerId: 'r', reviewerName: null, heldByCurrentReviewer: false, startedAt: '2026-10-09T00:00:00Z' },
    });
    jest.mocked(listEvidenceFiles).mockResolvedValue([
      { fieldId: 'photo', uploadId: 'b', kind: 'jpeg', sizeBytes: 1, createdAt: '2026-10-07T00:00:00Z', url: 'u2', urlExpiresAt: '2099-01-01T00:00:00Z' },
      { fieldId: 'photo', uploadId: 'a', kind: 'jpeg', sizeBytes: 1, createdAt: '2026-10-06T00:00:00Z', url: 'u1', urlExpiresAt: '2099-01-01T00:00:00Z' },
      { fieldId: 'record', uploadId: 'c', kind: 'pdf', sizeBytes: 1, createdAt: '2026-10-06T00:00:00Z', url: 'u3', urlExpiresAt: '2099-01-01T00:00:00Z' },
    ]);
    const { result } = await renderHook(() => useReviewSubmission('submission-1'));
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    if (result.current.state.status !== 'ready') throw new Error('expected the submission');
    const data = result.current.state.data;

    expect(result.current.state.sample).toBe(false);
    expect(data.farm).toEqual({ name: 'Sun Valley Farm', city: '', state: '' });
    expect(data.answers.map((answer) => answer.fieldId)).toEqual(['statement', 'photo', 'record', 'date']);
    expect(data.answers.find((answer) => answer.fieldId === 'photo')?.files).toEqual([{ id: 'a', name: 'Photo 1' }, { id: 'b', name: 'Photo 2' }]);
    expect(data.answers.find((answer) => answer.fieldId === 'record')?.files).toEqual([{ id: 'c', name: 'PDF 1' }]);
    expect(data.decisions.map((decision) => decision.id)).toEqual(['d2', 'd1']);
    expect(data.resubmitted).toBe(true);
    expect(data.heldBy).toEqual({ self: false, name: 'another reviewer' });
    await expect(result.current.fileLink('b')).resolves.toBe('u2');
  });

  it('has a sample for every submission in the queue', () => {
    for (const item of sampleReviewerHome().queue) expect(sampleReviewSubmission(item.id)).not.toBeNull();
  });
});
