import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';

import { ReviewQueueCard, ReviewQueueCardLoading } from '@/components/review-queue-card';
import { ReviewerHomeView } from '@/components/reviewer-home-view';
import { sampleReviewerHome } from '@/constants/role-home-samples';
import { type HomeData, type ReviewerHomeData, type ReviewQueueItem, useReviewerHomeData } from '@/hooks/use-role-home-data';
import type { ReviewQueueItem as QueueEntry } from '@/services/review-service';
import { getStats, listMyHistory, listQueue } from '@/services/review-service';
import { applyQueueFilters, nextInQueue, queueCountLabel, queueCriterionOptions } from '@/utils/review-queue';

// The reviewer queue (plan step 4.5): the views over sample props, and the
// hook over a mocked review service.
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/services/review-service', () => ({ listQueue: jest.fn(), getStats: jest.fn(), listMyHistory: jest.fn() }));
// The hook loads when its screen comes into view; here, when it mounts.
jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));

const signOut = { signingOut: false, error: null, onSignOut: jest.fn() };

const base: ReviewQueueItem = {
  id: 'submission-1',
  farmName: 'Sun Valley Farm',
  farmCity: 'Fresno',
  farmState: 'CA',
  criterionId: 'criterion-cover',
  criterionName: 'Cover Cropping',
  submittedAt: '2026-10-08T16:00:00Z',
  resubmitted: false,
  heldBy: null,
};

function item(overrides: Partial<ReviewQueueItem>): ReviewQueueItem {
  return { ...base, ...overrides };
}

function ready(data: ReviewerHomeData, sample = false): HomeData<ReviewerHomeData> {
  return { status: 'ready', data, sample };
}

function cardNames() {
  return screen.getAllByRole('button', { name: /, submitted / }).map((card) => card.props.accessibilityLabel.split(',')[0]);
}

describe('queue card', () => {
  it('shows an awaiting-review submission with its farm, place, criterion, date, and chip', async () => {
    const onOpen = jest.fn();
    await render(<ReviewQueueCard item={base} onOpen={onOpen} />);

    expect(screen.getByText('Sun Valley Farm')).toBeOnTheScreen();
    expect(screen.getByText('Fresno, CA')).toBeOnTheScreen();
    expect(screen.getByText('· Submitted Oct 8')).toBeOnTheScreen();
    expect(screen.getByLabelText('Status: Awaiting review')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: /Sun Valley Farm, Fresno, CA\. Cover Cropping, submitted Oct 8\. Awaiting review/ }));
    expect(onOpen).toHaveBeenCalledWith('submission-1');
  });

  it('labels a resubmission with its own chip', async () => {
    await render(<ReviewQueueCard item={item({ resubmitted: true })} onOpen={jest.fn()} />);
    expect(screen.getByLabelText('Status: Resubmitted')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Status: Awaiting review')).toBeNull();
  });

  it("can't open a submission another reviewer holds", async () => {
    const onOpen = jest.fn();
    await render(<ReviewQueueCard item={item({ heldBy: { self: false, name: 'Marcus T.' } })} onOpen={onOpen} />);

    const card = screen.getByRole('button', { name: /In review by Marcus T\./ });
    expect(card).toBeDisabled();
    expect(screen.getByText('In review by Marcus T.')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Status:/)).toBeNull();

    await fireEvent.press(card);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('lets the reviewer continue a review they hold', async () => {
    const onOpen = jest.fn();
    await render(<ReviewQueueCard item={item({ heldBy: { self: true, name: 'Sarah Kim' } })} onOpen={onOpen} />);

    expect(screen.getByText('In review by you')).toBeOnTheScreen();
    expect(screen.getByText('Continue')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: /In review by you\. Continue/ }));
    expect(onOpen).toHaveBeenCalledWith('submission-1');
  });

  it('is disabled until the review screen exists', async () => {
    await render(<ReviewQueueCard item={base} />);
    expect(screen.getByRole('button', { name: /Sun Valley Farm/ })).toBeDisabled();
  });

  it('has a loading placeholder', async () => {
    await render(<ReviewQueueCardLoading />);
    expect(screen.getByLabelText('Loading review queue')).toBeOnTheScreen();
    expect(screen.getByText('Loading…')).toBeOnTheScreen();
  });
});

describe('queue filtering and sorting', () => {
  const queue = [
    item({ id: 'b', criterionId: 'till', criterionName: 'No-Till Practices', submittedAt: '2026-10-09T16:00:00Z' }),
    item({ id: 'a', submittedAt: '2026-10-08T16:00:00Z' }),
    item({ id: 'c', submittedAt: '2026-10-10T16:00:00Z', heldBy: { self: false, name: 'Marcus T.' } }),
  ];

  it('sorts by submitted date, oldest first by default, without changing the input', () => {
    expect(applyQueueFilters(queue, { criterionId: null, sort: 'oldest' }).map((entry) => entry.id)).toEqual(['a', 'b', 'c']);
    expect(applyQueueFilters(queue, { criterionId: null, sort: 'newest' }).map((entry) => entry.id)).toEqual(['c', 'b', 'a']);
    expect(queue.map((entry) => entry.id)).toEqual(['b', 'a', 'c']);
  });

  it('filters by criterion and lists each criterion once', () => {
    expect(applyQueueFilters(queue, { criterionId: 'till', sort: 'oldest' }).map((entry) => entry.id)).toEqual(['b']);
    expect(queueCriterionOptions(queue)).toEqual([
      { id: 'criterion-cover', name: 'Cover Cropping' },
      { id: 'till', name: 'No-Till Practices' },
    ]);
  });

  it('never offers another reviewer’s held submission as next', () => {
    expect(nextInQueue([queue[2]])).toBeUndefined();
    expect(nextInQueue(queue)?.id).toBe('a');
  });

  it('words the count line', () => {
    expect(queueCountLabel(6, 6, false)).toBe('6 in queue');
    expect(queueCountLabel(0, 0, false)).toBe('0 waiting');
    expect(queueCountLabel(6, 1, true)).toBe('1 match');
    expect(queueCountLabel(6, 0, true)).toBe('0 matches');
  });
});

describe('reviewer queue screen', () => {
  it('shows the whole queue with a count, labeled as sample data, and rubrics last', async () => {
    await render(<ReviewerHomeView name="Sarah Kim" state={ready(sampleReviewerHome(), true)} signOut={signOut} />);

    expect(screen.getByText('Sample data · not connected to Green Leaf records yet')).toBeOnTheScreen();
    expect(screen.getByText('6 in queue')).toBeOnTheScreen();
    expect(cardNames()).toEqual(['Sun Valley Farm', 'Cedar Grove Farm', 'Meadow Ridge Farm', 'Sunrise Acres', 'Blue Oak Ranch', 'Fern Valley Farm']);
    expect(screen.getByRole('button', { name: /Blue Oak Ranch/ })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'View criteria rubrics' })).toBeOnTheScreen();
  });

  it('filters by criterion from the sheet, then clears from the chip', async () => {
    await render(<ReviewerHomeView name="Sarah Kim" state={ready(sampleReviewerHome())} onOpenSubmission={jest.fn()} signOut={signOut} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Filter by criterion' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Pollinator Habitat' }));

    expect(cardNames()).toEqual(['Sunrise Acres', 'Fern Valley Farm']);
    expect(screen.getByText('2 matches')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Criterion filter: Pollinator Habitat. Clear filter' }));
    expect(cardNames()).toHaveLength(6);
  });

  it('sorts newest first from the sort sheet', async () => {
    await render(<ReviewerHomeView name="Sarah Kim" state={ready(sampleReviewerHome())} signOut={signOut} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Sort: Oldest first' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Newest first' }));

    expect(screen.getByText('Sort · Newest first')).toBeOnTheScreen();
    expect(cardNames()[0]).toBe('Fern Valley Farm');
    // "Next in queue" stays the oldest submission whatever the sort.
    expect(screen.getByText('Submitted Oct 8, 2026')).toBeOnTheScreen();
  });

  it('shows the filtered-empty state and clears filters', async () => {
    const data = sampleReviewerHome();
    // A reload removes the only Water Conservation submission while that filter is on.
    const state = ready({ ...data, queue: data.queue.filter((entry) => entry.criterionId !== 'sample-criterion-water-conservation') });
    const { rerender } = await render(<ReviewerHomeView name="Sarah Kim" state={ready(data)} signOut={signOut} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Filter by criterion' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Water Conservation' }));
    await rerender(<ReviewerHomeView name="Sarah Kim" state={state} signOut={signOut} />);

    expect(screen.getByText('No matches')).toBeOnTheScreen();
    expect(screen.getByText('0 matches')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Clear filters' }));
    expect(cardNames()).toHaveLength(5);
  });

  it('shows the empty queue without stats, and disables the filters', async () => {
    await render(
      <ReviewerHomeView
        name="Sarah Kim"
        state={ready({ stats: { pending: 0, awaitingFarm: 0, reviewedThisWeek: 0 }, queue: [], history: [] })}
        signOut={signOut}
      />,
    );
    expect(screen.getByText('All caught up')).toBeOnTheScreen();
    expect(screen.getByText('No submissions waiting. Check back soon.')).toBeOnTheScreen();
    expect(screen.queryByLabelText('0 pending')).toBeNull();
    expect(screen.getByRole('button', { name: 'Filter by criterion' })).toBeDisabled();
  });

  it('shows the error state and retries', async () => {
    const onRetry = jest.fn();
    await render(<ReviewerHomeView name="Sarah Kim" state={{ status: 'error', message: 'Unable to load.' }} onRetry={onRetry} signOut={signOut} />);

    expect(screen.getByText("Couldn't load queue")).toBeOnTheScreen();
    expect(screen.getByText('Queue unavailable')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('shows the loading state', async () => {
    await render(<ReviewerHomeView name="Sarah Kim" state={{ status: 'loading' }} signOut={signOut} />);
    expect(screen.getByLabelText('Loading review queue')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Sort: Oldest first' })).toBeDisabled();
  });
});

describe('useReviewerHomeData', () => {
  const entry: QueueEntry = {
    id: 'submission-1', criterionId: 'criterion-cover', criterionName: 'Cover Cropping',
    farm: { name: 'Sun Valley Farm', city: 'Fresno', state: 'California' },
    submittedAt: '2026-10-08T16:00:00Z', resubmitted: true,
    activeReview: { id: 'r', reviewerId: 'other', reviewerName: 'Sam Second', heldByCurrentReviewer: false, startedAt: '2026-10-09T10:00:00Z' },
  };

  beforeEach(() => {
    jest.mocked(listQueue).mockResolvedValue([entry, { ...entry, id: 'submission-2', activeReview: null, farm: { name: 'Blue Oak Ranch', city: null, state: null } }]);
    jest.mocked(getStats).mockResolvedValue({ pending: 2, awaitingFarm: 1, reviewedThisWeek: 4 });
    jest.mocked(listMyHistory).mockResolvedValue([{
      id: 'd1', submissionId: 'submission-9', criterionId: 'criterion-cover', criterionName: 'Cover Cropping',
      farm: { name: 'Cedar Grove Farm', city: 'Ames', state: 'Iowa' }, outcome: 'approved', reason: null, decidedAt: '2026-10-07T10:00:00Z',
    }]);
  });

  it('loads the queue, stats, and history with only the farm name, city, and state', async () => {
    const { result } = await renderHook(() => useReviewerHomeData());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    if (result.current.state.status !== 'ready') throw new Error('expected data');

    expect(result.current.state.sample).toBe(false);
    expect(result.current.state.data.stats).toEqual({ pending: 2, awaitingFarm: 1, reviewedThisWeek: 4 });
    for (const item of result.current.state.data.queue) {
      expect(Object.keys(item).sort()).toEqual(
        ['criterionId', 'criterionName', 'farmCity', 'farmName', 'farmState', 'heldBy', 'id', 'resubmitted', 'submittedAt'].sort(),
      );
    }
    expect(result.current.state.data.queue[0]).toMatchObject({ farmCity: 'Fresno', farmState: 'California', resubmitted: true, heldBy: { self: false, name: 'Sam Second' } });
    expect(result.current.state.data.queue[1]).toMatchObject({ farmCity: '', farmState: '', heldBy: null });
    expect(result.current.state.data.history).toEqual([
      { id: 'd1', farmName: 'Cedar Grove Farm', criterionName: 'Cover Cropping', outcome: 'approved', decidedAt: '2026-10-07T10:00:00Z' },
    ]);
  });

  it('shows a load failure and loads again on refetch', async () => {
    jest.mocked(listQueue).mockRejectedValueOnce({ code: 'UNAVAILABLE', message: 'Unable to connect.', retryable: true });
    const { result } = await renderHook(() => useReviewerHomeData());
    await waitFor(() => expect(result.current.state).toEqual({ status: 'error', message: 'Unable to connect.' }));

    await act(() => result.current.refetch());

    await waitFor(() => expect(result.current.state.status).toBe('ready'));
  });
});
