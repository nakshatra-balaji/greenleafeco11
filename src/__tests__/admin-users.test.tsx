import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';

import AdminUsersScreen from '@/app/(app)/(admin)/users';
import { adminHomeNav } from '@/components/admin-home-nav';
import { ReviewerHomeView } from '@/components/reviewer-home-view';
import { useMyReviewerAccessOff } from '@/hooks/use-reviewer-access';
import type { AdminUser } from '@/services/admin-service';
import { userActionNotice, userActions } from '@/utils/admin-users';

// Admin and volunteering plan entries 8.2 and 8.5: the Users tab, its •••
// menu's actions, and the reviewer home's line when reviewing is turned off.

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), dismissTo: jest.fn(), canGoBack: () => true };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({}),
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));

const mockListUsers = jest.fn();
const mockSetReviewerAccess = jest.fn();
jest.mock('@/services/admin-service', () => ({
  ...jest.requireActual('@/services/admin-service'),
  listUsers: (...args: unknown[]) => mockListUsers(...args),
  setReviewerAccess: (...args: unknown[]) => mockSetReviewerAccess(...args),
}));
const mockGetMyReviewerAccess = jest.fn();
jest.mock('@/services/profile-service', () => ({ getMyReviewerAccess: () => mockGetMyReviewerAccess() }));
const mockRevokeInvitation = jest.fn();
const mockSendInvitation = jest.fn();
jest.mock('@/services/invitation-service', () => ({
  revokeInvitation: (...args: unknown[]) => mockRevokeInvitation(...args),
  sendInvitation: (...args: unknown[]) => mockSendInvitation(...args),
}));

function user(extra: Partial<AdminUser> = {}): AdminUser {
  return {
    id: 'profile-1', profileId: 'profile-1', invitationId: null, name: 'Maria Santos', personName: 'Maria Santos', farmName: null, farmId: null,
    email: 'maria@example.com', role: 'community_member', status: 'active', since: '2026-11-01T12:00:00Z', ...extra,
  };
}

const farm = user({ id: 'p-farm', profileId: 'p-farm', name: 'Sun Valley Farm', personName: 'Maria Santos', farmName: 'Sun Valley Farm', farmId: 'farm-1', role: 'farm' });
const reviewer = user({ id: 'p-rev', profileId: 'p-rev', name: 'Sarah Kim', personName: 'Sarah Kim', email: 'sarah@example.com', role: 'reviewer' });
const pending = user({ id: 'p-pend', profileId: 'p-pend', invitationId: 'inv-pend', name: 'David Nguyen', personName: 'David Nguyen', email: 'david@example.com', role: 'reviewer', status: 'invited' });
const expired = user({ id: 'inv-exp', profileId: null, invitationId: 'inv-exp', name: 'Emily Watson', personName: 'Emily Watson', email: 'emily@example.com', role: 'admin', status: 'invitation_expired' });
const disabled = user({ id: 'p-off', profileId: 'p-off', name: 'Alex Rivera', personName: 'Alex Rivera', email: 'alex@example.com', role: 'reviewer', status: 'disabled' });

function page(users: AdminUser[], total = users.length, nextAfter: string | null = null) {
  return { users, total, nextAfter };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockListUsers.mockResolvedValue(page([farm, reviewer, pending, expired, disabled], 5));
  mockRevokeInvitation.mockResolvedValue(undefined);
  mockSendInvitation.mockResolvedValue({ delivery: 'email' });
  mockSetReviewerAccess.mockResolvedValue({ disabledAt: '2026-11-17T21:00:00Z', releasedReviews: 2 });
});

async function open() {
  await render(<AdminUsersScreen />);
  await screen.findByText('Sun Valley Farm');
}

describe('the Users tab', () => {
  it('lists each user with their role and status, and the count', async () => {
    await open();
    expect(mockListUsers).toHaveBeenCalledWith({ search: '', role: undefined, status: undefined });
    expect(screen.getByText('Contact: Maria Santos')).toBeOnTheScreen();
    expect(screen.getByText('sarah@example.com')).toBeOnTheScreen();
    for (const label of ['Invited', 'Invitation expired', 'Disabled']) expect(screen.getByText(label)).toBeOnTheScreen();
    expect(screen.getAllByText('Reviewer').length).toBeGreaterThan(0);
    expect(screen.getByText('Farm')).toBeOnTheScreen();
    expect(screen.getByText('Showing 1–5 of 5 users')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Users' })).toBeSelected();
  });

  it('offers the ••• menu only where there\'s something to do', async () => {
    mockListUsers.mockResolvedValueOnce(page([farm, user(), reviewer, pending, expired, disabled]));
    await open();
    expect(screen.queryByRole('button', { name: 'Actions for Maria Santos' })).toBeNull();
    for (const name of ['Sun Valley Farm', 'Sarah Kim', 'David Nguyen', 'Emily Watson', 'Alex Rivera']) {
      expect(screen.getByRole('button', { name: `Actions for ${name}` })).toBeOnTheScreen();
    }
  });

  it('filters by role and status from the sheets', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Role: All roles' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Reviewer' }));
    await waitFor(() => expect(mockListUsers).toHaveBeenLastCalledWith({ search: '', role: 'reviewer', status: undefined }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Status: All statuses' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Revoked' }));
    await waitFor(() => expect(mockListUsers).toHaveBeenLastCalledWith({ search: '', role: 'reviewer', status: 'revoked' }));
  });

  it('searches once typing pauses', async () => {
    jest.useFakeTimers();
    try {
      await open();
      await fireEvent.changeText(screen.getByLabelText('Search users'), '  sarah ');
      expect(mockListUsers).toHaveBeenCalledTimes(1);
      await act(() => jest.advanceTimersByTime(300));
      await waitFor(() => expect(mockListUsers).toHaveBeenLastCalledWith({ search: 'sarah', role: undefined, status: undefined }));
    } finally {
      jest.useRealTimers();
    }
  });

  it('loads more, and shows the empty and error states', async () => {
    mockListUsers.mockResolvedValueOnce(page([farm], 2, 'cursor-1')).mockResolvedValueOnce(page([reviewer], 2));
    await open();
    expect(screen.getByText('Showing 1–1 of 2 users')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Load more' }));
    expect(mockListUsers).toHaveBeenLastCalledWith({ search: '', role: undefined, status: undefined, after: 'cursor-1' });
    expect(await screen.findByText('Sarah Kim')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  it('shows a failed load with Try again, and nobody found', async () => {
    mockListUsers.mockRejectedValueOnce({ code: 'FORBIDDEN', message: 'You do not have permission to perform this action.', retryable: false })
      .mockResolvedValueOnce(page([]));
    await render(<AdminUsersScreen />);
    expect(await screen.findByText('You do not have permission to perform this action.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Nobody has joined yet.')).toBeOnTheScreen();
  });

  it('opens the existing invite screen, and the other tabs', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: '+ Invite user' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/invite');
    await fireEvent.press(screen.getByRole('tab', { name: 'Audit log' }));
    expect(mockRouter.replace).toHaveBeenCalledWith('/audit');
    await fireEvent.press(screen.getByRole('tab', { name: 'Criteria' }));
    expect(mockRouter.replace).toHaveBeenCalledWith('/criteria');
  });
});

describe('the ••• actions', () => {
  it('opens a farm account\'s badges, by its farm, without calling anything', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Actions for Sun Valley Farm' }));
    await fireEvent.press(screen.getByRole('button', { name: 'View badges' }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/admin-farm-badges', params: { farm: 'farm-1', name: 'Sun Valley Farm' } });
    expect(screen.queryByRole('button', { name: 'View badges' })).toBeNull();
    expect(mockListUsers).toHaveBeenCalledTimes(1);
  });

  it('revokes a pending invitation after a confirm step that says the link stops working', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Actions for David Nguyen' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Revoke invitation' }));
    expect(mockRevokeInvitation).not.toHaveBeenCalled();
    expect(screen.getByText(/invitation link will stop working/)).toBeOnTheScreen();
    await fireEvent.press(screen.getAllByRole('button', { name: 'Revoke invitation' }).at(-1)!);
    expect(mockRevokeInvitation).toHaveBeenCalledWith('inv-pend');
    expect(await screen.findByText('David Nguyen’s invitation was revoked.'.replace('’', "'"))).toBeOnTheScreen();
    expect(mockListUsers).toHaveBeenCalledTimes(2);
  });

  it('turns a reviewer off, saying they can still sign in and their reviews go back to the queue', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Actions for Sarah Kim' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Turn off reviewing' }));
    expect(screen.getByText(/can still sign in, but can't review evidence/)).toBeOnTheScreen();
    expect(screen.getByText(/Reviews they have in progress go back to the queue/)).toBeOnTheScreen();
    await fireEvent.press(screen.getAllByRole('button', { name: 'Turn off reviewing' }).at(-1)!);
    expect(mockSetReviewerAccess).toHaveBeenCalledWith('p-rev', false);
    expect(await screen.findByText('Reviewing turned off for Sarah Kim. 2 reviews went back to the queue.')).toBeOnTheScreen();
  });

  it('turns a reviewer back on', async () => {
    mockSetReviewerAccess.mockResolvedValue({ disabledAt: null, releasedReviews: 0 });
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Actions for Alex Rivera' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Turn on reviewing' }));
    await fireEvent.press(screen.getAllByRole('button', { name: 'Turn on reviewing' }).at(-1)!);
    expect(mockSetReviewerAccess).toHaveBeenCalledWith('p-off', true);
    expect(await screen.findByText('Reviewing turned on for Alex Rivera.')).toBeOnTheScreen();
  });

  it('keeps the confirm step open with the reason when it\'s refused, and Cancel closes it', async () => {
    mockRevokeInvitation.mockRejectedValueOnce({ code: 'INVALID_STATE_TRANSITION', message: 'This invitation has been accepted, so it can’t be revoked.', retryable: false });
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Actions for David Nguyen' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Revoke invitation' }));
    await fireEvent.press(screen.getAllByRole('button', { name: 'Revoke invitation' }).at(-1)!);
    expect(await screen.findByText('This invitation has been accepted, so it can’t be revoked.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText(/invitation link will stop working/)).toBeNull();
    expect(mockListUsers).toHaveBeenCalledTimes(1);
  });

  it('re-sends an expired invitation by email, to its name and role, with no confirm step', async () => {
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Actions for Emily Watson' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Re-send invitation' }));
    expect(mockSendInvitation).toHaveBeenCalledWith({ email: 'emily@example.com', name: 'Emily Watson', role: 'admin', delivery: 'email' });
    expect(await screen.findByText('Invitation re-sent to emily@example.com.')).toBeOnTheScreen();
  });

  it('shows a failed re-send on the tab', async () => {
    mockSendInvitation.mockRejectedValueOnce({ code: 'RATE_LIMITED', message: 'Too many emails have been sent recently.', retryable: true });
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Actions for Emily Watson' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Re-send invitation' }));
    expect(await screen.findByText('Too many emails have been sent recently.')).toBeOnTheScreen();
  });
});

describe('the action rules', () => {
  it.each<[string, AdminUser, string[]]>([
    ['an active farm', farm, ['View badges']],
    ['a farm account that hasn\'t started setup', user({ role: 'farm', farmId: null }), []],
    ['an active member', user(), []],
    ['an active admin', user({ role: 'admin' }), []],
    ['an active reviewer', reviewer, ['Turn off reviewing']],
    ['a reviewer turned off', disabled, ['Turn on reviewing']],
    ['a pending invitation', pending, ['Revoke invitation']],
    ['an expired invitation', expired, ['Re-send invitation']],
    ['a revoked invitation', user({ ...expired, status: 'revoked' }), ['Re-send invitation']],
  ])('%s', (_name, subject, labels) => {
    expect(userActions(subject).map((action) => action.label)).toEqual(labels);
  });

  it('words each notice', () => {
    expect(userActionNotice('access_off', reviewer, 1)).toBe('Reviewing turned off for Sarah Kim. 1 review went back to the queue.');
    expect(userActionNotice('access_off', reviewer)).toBe('Reviewing turned off for Sarah Kim.');
  });
});

describe('the admin bottom bar', () => {
  it('opens Users from every admin screen that builds it', () => {
    const onUsers = jest.fn();
    const nav = adminHomeNav({ selected: 'Criteria', onUsers });
    const users = nav.find((item) => item.label === 'Users')!;
    users.onPress?.();
    expect(onUsers).toHaveBeenCalled();
    expect(users.selected).toBe(false);
    expect(adminHomeNav({ selected: 'Users' }).find((item) => item.label === 'Users')?.selected).toBe(true);
  });
});

describe('the reviewer home when reviewing is turned off', () => {
  it('says so in place of the queue', async () => {
    await render(<ReviewerHomeView name="Sarah" state={{ status: 'loading' }} accessOff />);
    expect(screen.getByRole('header', { name: 'Reviewing turned off' })).toBeOnTheScreen();
    expect(screen.getByText('Reviewing access is turned off. Contact an administrator to restore it.')).toBeOnTheScreen();
    expect(screen.queryByText('Next in queue')).toBeNull();
  });

  it("checks the signed-in reviewer's own access, counting a failed check as on", async () => {
    mockGetMyReviewerAccess.mockResolvedValueOnce({ disabled: true, disabledAt: '2026-11-17T21:00:00Z' });
    const off = await renderHook(() => useMyReviewerAccessOff());
    await waitFor(() => expect(off.result.current).toBe(true));

    mockGetMyReviewerAccess.mockRejectedValueOnce(new Error('offline'));
    const failed = await renderHook(() => useMyReviewerAccessOff());
    await waitFor(() => expect(mockGetMyReviewerAccess).toHaveBeenCalledTimes(2));
    expect(failed.result.current).toBe(false);
  });
});
