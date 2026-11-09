import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';

import ReviewDecisionScreen from '@/app/(app)/(reviewer)/review-decision';
import ReviewSubmissionScreen from '@/app/(app)/(reviewer)/review-submission';
import { ReviewDecisionView } from '@/components/review-decision-view';
import { ReviewQueueCard } from '@/components/review-queue-card';
import { ReviewSubmissionView } from '@/components/review-submission-view';
import { ReviewerHomeView } from '@/components/reviewer-home-view';
import { sampleReviewerHome } from '@/constants/role-home-samples';
import { sampleReviewSubmission } from '@/constants/review-samples';
import { type ReviewSubmissionDetail, type ReviewSubmissionState, useReviewSubmission } from '@/hooks/use-review-submission';
import { canConfirmDecision } from '@/utils/review-decision';

// GLE-141: Review Submission (plan 4.6) and the decision screens (4.7).
// Presentation over sample data; nothing calls Supabase or records a decision.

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

const signOut = { signingOut: false, error: null, onSignOut: jest.fn() };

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

  it('keeps Start review and Release review disabled until the service is connected', async () => {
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
  it('approves with empty notes', async () => {
    const onConfirm = jest.fn();
    await render(<ReviewDecisionView mode="approve" state={ready()} onCancel={jest.fn()} onConfirm={onConfirm} />);
    expect(screen.getByText('(Optional)')).toBeOnTheScreen();
    expect(screen.getByLabelText('Farm: Sun Valley Farm')).toBeOnTheScreen();
    expect(screen.queryByText(/audit trail/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Confirm approval' }));
    expect(onConfirm).toHaveBeenCalledWith('');
  });

  it.each([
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
    expect(canConfirmDecision('approve', '')).toBe(true);
    expect(canConfirmDecision('reject', ' \n ')).toBe(false);
    expect(canConfirmDecision('clarify', 'More photos')).toBe(true);
  });
});

describe('review routes', () => {
  it('opens Review Submission from the route id and a decision from it', async () => {
    mockParams = { id: 'sample-submission-3' };
    await render(<ReviewSubmissionScreen />);
    expect(screen.getByText('Meadow Ridge Farm')).toBeOnTheScreen();
    expect(screen.getByLabelText('Status: Resubmitted')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Reject' }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/review-decision', params: { id: 'sample-submission-3', mode: 'reject' } });
  });

  it('shows not found for an unknown id', async () => {
    mockParams = { id: 'nope' };
    await render(<ReviewSubmissionScreen />);
    expect(screen.getByText(/isn't in the review queue/)).toBeOnTheScreen();
  });

  it('returns to the queue with a sample result on confirm, and back to the review on cancel', async () => {
    mockParams = { id: 'sample-submission-1', mode: 'approve' };
    await render(<ReviewDecisionScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(mockRouter.back).toHaveBeenCalled();
    expect(mockRouter.dismissTo).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Confirm approval' }));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith({ pathname: '/home', params: { reviewResult: 'approve', reviewFarm: 'Sun Valley Farm' } });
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

  it('opens Next in queue with Start review, and shows the sample result', async () => {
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
        signOut={signOut}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Start review' }));
    expect(onStartReview).toHaveBeenCalledWith('sample-submission-1');

    expect(screen.getByText('Rejection previewed')).toBeOnTheScreen();
    expect(screen.getByText('Sample only. Nothing was recorded for Sun Valley Farm.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismissResult).toHaveBeenCalled();
  });
});

describe('useReviewSubmission', () => {
  it('returns labeled sample data for a queue id, and reloads on refetch', async () => {
    const { result } = await renderHook(() => useReviewSubmission('sample-submission-1'));
    expect(result.current.state).toMatchObject({ status: 'ready', sample: true, data: { farm: { name: 'Sun Valley Farm' } } });
    const first = result.current.state;
    await act(() => result.current.refetch());
    expect(result.current.state).not.toBe(first);
    expect(result.current.state).toEqual(first);
  });

  it('has a sample for every submission in the queue', () => {
    for (const item of sampleReviewerHome().queue) expect(sampleReviewSubmission(item.id)).not.toBeNull();
  });
});
