import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import CommunityProfileScreen from '@/app/(app)/(community)/community-profile';
import { updateMyName } from '@/services/profile-service';

// The member's Profile, opened from the home's profile icon: the name they can
// change, the email, Sign out, and Delete account.

const mockProfile = { id: 'member', name: 'Ana', role: 'community_member' as const };
const mockSetProfile = jest.fn();
const mockSignOut = jest.fn();
const mockDismissTo = jest.fn();
const mockPush = jest.fn();
const mockNavigate = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ dismissTo: mockDismissTo, push: mockPush, navigate: mockNavigate }),
}));

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({
    profile: mockProfile,
    session: { user: { email: 'ana@example.com' } },
    setProfile: mockSetProfile,
    signOut: mockSignOut,
  }),
}));

jest.mock('@/services/profile-service', () => ({ updateMyName: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
  mockSignOut.mockResolvedValue(undefined);
});

it('shows the name and email, and saves a new name on the page', async () => {
  const updated = { ...mockProfile, name: 'Ana Rivera' };
  jest.mocked(updateMyName).mockResolvedValue(updated);
  await render(<CommunityProfileScreen />);
  expect(screen.getByRole('header', { name: 'Profile' })).toBeOnTheScreen();
  expect(screen.getByDisplayValue('Ana')).toBeOnTheScreen();
  expect(screen.getByText('ana@example.com')).toBeOnTheScreen();
  // Save appears once the name changes.
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();

  await fireEvent.changeText(screen.getByLabelText('Name'), 'Ana Rivera');
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

  expect(updateMyName).toHaveBeenCalledWith('Ana Rivera');
  await waitFor(() => expect(mockSetProfile).toHaveBeenCalledWith(updated));
  expect(await screen.findByText('Your name is saved.')).toBeOnTheScreen();
  expect(mockDismissTo).not.toHaveBeenCalled();
});

it('prevents blank saves, and Back returns home', async () => {
  await render(<CommunityProfileScreen />);
  await fireEvent.changeText(screen.getByLabelText('Name'), '   ');
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Back to home' }));

  expect(updateMyName).not.toHaveBeenCalled();
  expect(mockDismissTo).toHaveBeenCalledWith('/home');
});

it('keeps the draft available after a failed save', async () => {
  jest.mocked(updateMyName).mockRejectedValue({
    code: 'NETWORK_ERROR',
    message: 'Could not save your profile.',
    retryable: true,
  });
  await render(<CommunityProfileScreen />);
  await fireEvent.changeText(screen.getByLabelText('Name'), 'Ana Rivera');
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

  expect(await screen.findByText('Could not save your profile.')).toBeOnTheScreen();
  expect(screen.getByDisplayValue('Ana Rivera')).toBeOnTheScreen();
  expect(screen.queryByText('Your name is saved.')).toBeNull();
});

it('signs out, and after a failed sign-out lets the member try again', async () => {
  mockSignOut.mockRejectedValueOnce(new Error('private backend detail'));
  await render(<CommunityProfileScreen />);

  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  expect(await screen.findByText('Unable to sign out. Please try again.')).toBeOnTheScreen();
  expect(screen.queryByText(/private backend detail/)).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(2));
});

it('opens Delete account', async () => {
  await render(<CommunityProfileScreen />);
  await fireEvent.press(screen.getByRole('link', { name: 'Delete account' }));
  expect(mockPush).toHaveBeenCalledWith('/delete-account');
});

it('selects no tab, and the bottom bar still opens each one', async () => {
  await render(<CommunityProfileScreen />);
  for (const name of ['Home', 'Farms', 'Volunteer', 'Wallet']) {
    expect(screen.getByRole('tab', { name })).not.toBeSelected();
  }
  await fireEvent.press(screen.getByRole('tab', { name: 'Wallet' }));
  expect(mockNavigate).toHaveBeenCalledWith('/wallet');
});
