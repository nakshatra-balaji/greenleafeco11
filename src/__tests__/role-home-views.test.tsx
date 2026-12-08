import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { AdminHomeView } from '@/components/admin-home-view';
import { CommunityHomeView } from '@/components/community-home-view';
import { ReviewerHomeView } from '@/components/reviewer-home-view';
import { sampleAdminHome, sampleCommunityHome, sampleReviewerHome } from '@/constants/role-home-samples';
import type { HomeData } from '@/hooks/use-role-home-data';

// The presentational homes render only the state they're given, so each
// state is checked here without any data source.

function ready<T>(data: T, sample = false): HomeData<T> {
  return { status: 'ready', data, sample };
}

describe('community home', () => {
  it('opens Profile from the header icon, where Sign out and Delete account now are', async () => {
    const onOpenProfile = jest.fn();
    await render(<CommunityHomeView name="Alex" state={ready(sampleCommunityHome())} onOpenProfile={onOpenProfile} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Profile' }));
    expect(onOpenProfile).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('link', { name: 'Sign out' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Verify a badge' })).toBeNull();
  });

  it('shows the total and each signup as a date card with its farm and standing', async () => {
    const onOpenSignup = jest.fn();
    await render(<CommunityHomeView name="Maria" state={ready(sampleCommunityHome())} onOpenSignup={onOpenSignup} />);

    expect(screen.getByRole('header', { name: 'Hi, Maria 👋' })).toBeOnTheScreen();
    expect(screen.getByLabelText('40 tokens in wallet')).toBeOnTheScreen();
    expect(screen.getByText('Oct')).toBeOnTheScreen();
    expect(screen.getByText('12')).toBeOnTheScreen();
    expect(screen.getByText('Awaiting confirmation')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Garden workday, Sunbeam Acres, Monday, October 12, Upcoming' }));
    expect(onOpenSignup).toHaveBeenCalledWith('sample-signup-1');
    // Without somewhere to go, See all Opportunities isn't offered.
    expect(screen.queryByRole('link', { name: 'See all Opportunities' })).toBeNull();
  });

  it('opens the Volunteer tab from See all Opportunities', async () => {
    const onOpenVolunteer = jest.fn();
    await render(<CommunityHomeView name="Alex" state={ready(sampleCommunityHome())} onOpenVolunteer={onOpenVolunteer} />);
    await fireEvent.press(screen.getByRole('link', { name: 'See all Opportunities' }));
    expect(onOpenVolunteer).toHaveBeenCalledTimes(1);
  });

  it('opens the notification center and announces the unread count', async () => {
    const onPress = jest.fn();
    await render(<CommunityHomeView name="Alex" state={ready(sampleCommunityHome())} notifications={{ unreadCount: 3, onPress }} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Notifications, 3 unread' }));
    expect(screen.getByText('3')).toBeOnTheScreen();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('labels sample data', async () => {
    await render(<CommunityHomeView name="Alex" state={ready(sampleCommunityHome(), true)} />);
    expect(screen.getByText('Sample data · not connected to Green Leaf records yet')).toBeOnTheScreen();
  });

  it('shows an empty list, with a way to find opportunities', async () => {
    const onOpenVolunteer = jest.fn();
    await render(<CommunityHomeView name="Alex" state={ready({ tokenBalance: 0, signups: [] })} onOpenVolunteer={onOpenVolunteer} />);
    expect(screen.getByLabelText('0 tokens in wallet')).toBeOnTheScreen();
    expect(screen.getByText("You haven't signed up for any opportunities yet.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Find opportunities' }));
    expect(onOpenVolunteer).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ status: 'loading' } as const, 'Loading…'],
    [{ status: 'error', message: 'Unable to load your tokens.' } as const, 'Unable to load your tokens.'],
    [{ status: 'unavailable' } as const, "Your tokens and volunteering will appear here once they're connected."],
  ])('shows the %o state', async (state, text) => {
    await render(<CommunityHomeView name="Alex" state={state} />);
    expect(screen.getByText(text)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/tokens in wallet$/)).toBeNull();
  });
});

describe('reviewer home', () => {
  it('shows the stats and the oldest pending submission next', async () => {
    await render(<ReviewerHomeView name="Sarah" state={ready(sampleReviewerHome())} />);

    expect(screen.getByLabelText('6 pending')).toBeOnTheScreen();
    expect(screen.getByLabelText('1 awaiting farm')).toBeOnTheScreen();
    expect(screen.getByLabelText('8 reviewed this week')).toBeOnTheScreen();
    // "Next in queue" and the first queue card are both Sun Valley Farm.
    expect(screen.getAllByText('Sun Valley Farm')).toHaveLength(2);
    expect(screen.getByText('Cover Cropping · Submitted Oct 8')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Start review' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'View criteria rubrics' })).toBeDisabled();
  });

  it('starts the next review when that screen exists', async () => {
    const onStartReview = jest.fn();
    await render(<ReviewerHomeView name="Sarah" state={ready(sampleReviewerHome())} onStartReview={onStartReview} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Start review' }));
    expect(onStartReview).toHaveBeenCalledWith('sample-submission-1');
  });

  it('switches between the queue and the reviewer’s own history', async () => {
    await render(<ReviewerHomeView name="Sarah" state={ready(sampleReviewerHome())} />);
    expect(screen.getByText('Cedar Grove Farm')).toBeOnTheScreen();

    await fireEvent.press(within(screen.getByLabelText('Review lists')).getByRole('tab', { name: 'History' }));

    expect(within(screen.getByLabelText('Review lists')).getByRole('tab', { name: 'History' })).toBeSelected();
    expect(screen.queryByText('Cedar Grove Farm')).toBeNull();
    expect(screen.getByText(/Clarification requested/)).toBeOnTheScreen();
  });

  it('opens history from the Home toggle and returns to the queue', async () => {
    await render(<ReviewerHomeView name="Sarah" state={ready(sampleReviewerHome())} />);
    const navigation = within(screen.getByLabelText('Main navigation'));
    expect(navigation.queryByRole('tab', { name: 'History' })).toBeNull();
    await fireEvent.press(within(screen.getByLabelText('Review lists')).getByRole('tab', { name: 'History' }));
    expect(screen.queryByText('Cedar Grove Farm')).toBeNull();
    expect(screen.getByText(/Clarification requested/)).toBeOnTheScreen();
    await fireEvent.press(navigation.getByRole('tab', { name: 'Home' }));
    expect(screen.getByText('Cedar Grove Farm')).toBeOnTheScreen();
  });

  it('shows an empty queue and history', async () => {
    await render(
      <ReviewerHomeView
        name="Sarah"
        state={ready({ stats: { pending: 0, awaitingFarm: 0, reviewedThisWeek: 0 }, queue: [], history: [] })}
      />,
    );
    expect(screen.getByText('All caught up')).toBeOnTheScreen();
    expect(screen.getByText('0 waiting')).toBeOnTheScreen();
    expect(screen.queryByText('Next in queue')).toBeNull();
    await fireEvent.press(within(screen.getByLabelText('Review lists')).getByRole('tab', { name: 'History' }));
    expect(screen.getByText("You haven't reviewed any submissions yet.")).toBeOnTheScreen();
  });

  it('shows the not-connected state', async () => {
    await render(<ReviewerHomeView name="Sarah" state={{ status: 'unavailable' }} />);
    expect(screen.getByText('Your review queue will appear here once evidence review is connected.')).toBeOnTheScreen();
  });
});

describe('admin home', () => {
  it('shows aggregate metrics, attention items, and recent activity, with no pilot feedback', async () => {
    const onOpenAuditLog = jest.fn();
    const onOpenInvites = jest.fn();
    await render(
      <AdminHomeView
        name="James"
        state={ready({ metrics: { farms: 24, pendingEvidence: 12, badgesIssued: 68, tokensCredited: null }, pendingInvites: 1, waitingEvidence: 3 }, false)}
        recentActivity={ready([{ id: 'event-1', summary: 'Badge issued · Soil Health', occurredAt: '2026-11-17T10:42:00Z' }])}
        onInviteUser={jest.fn()}
        onOpenAuditLog={onOpenAuditLog}
        onOpenInvites={onOpenInvites}
      />,
    );

    expect(screen.getByLabelText('24 Farms')).toBeOnTheScreen();
    expect(screen.getByLabelText('68 Badges issued')).toBeOnTheScreen();
    // Not connected yet: a dash, never a made-up figure.
    expect(screen.getByLabelText('Tokens credited, not connected yet')).toBeOnTheScreen();
    expect(screen.getByText('—')).toBeOnTheScreen();
    expect(screen.queryByText(/Sample data/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: '1 invite not accepted' }));
    expect(onOpenInvites).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '3 evidence submissions waiting 5+ days' })).toBeDisabled();
    expect(screen.getByText(/Badge issued · Soil Health/)).toBeOnTheScreen();
    expect(screen.queryByText(/Pilot feedback/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Manage criteria' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('link', { name: 'See audit log' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Audit log' }));
    expect(onOpenAuditLog).toHaveBeenCalledTimes(2);
  });

  it('shows recent activity loading and failing on its own', async () => {
    const view = await render(
      <AdminHomeView name="James" state={ready(sampleAdminHome())} recentActivity={{ status: 'loading' }} onInviteUser={jest.fn()} />,
    );
    expect(screen.getByText('Loading recent activity…')).toBeOnTheScreen();
    await view.rerender(
      <AdminHomeView
        name="James"
        state={ready(sampleAdminHome())}
        recentActivity={{ status: 'error', message: 'Check your connection.' }}
        onInviteUser={jest.fn()}
      />,
    );
    expect(screen.getByText("Recent activity couldn't be loaded. Check your connection.")).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'See audit log' })).toBeDisabled();
  });

  it('shows empty attention and activity', async () => {
    await render(
      <AdminHomeView
        name="James"
        state={ready({
          metrics: { farms: 0, pendingEvidence: 0, badgesIssued: 0, tokensCredited: null },
          pendingInvites: 0,
          waitingEvidence: 0,
        })}
        recentActivity={ready([])}
        onInviteUser={jest.fn()}
      />,
    );
    expect(screen.getByText('Nothing needs attention.')).toBeOnTheScreen();
    expect(screen.getByText('No activity in the last 30 days.')).toBeOnTheScreen();
  });

  it('keeps Invite user available while metrics are not connected', async () => {
    const onInviteUser = jest.fn();
    await render(
      <AdminHomeView name="James" state={{ status: 'unavailable' }} recentActivity={{ status: 'loading' }} onInviteUser={onInviteUser} />,
    );

    expect(screen.getByText('Program metrics will appear here once reporting is connected.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Invite user' }));
    expect(onInviteUser).toHaveBeenCalled();
  });
});
