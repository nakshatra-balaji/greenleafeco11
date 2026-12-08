import { Text } from 'react-native';
import { fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import HomeScreen from '@/app/(app)/home';
import ReviewerProfileScreen from '@/app/(app)/(reviewer)/reviewer-profile';

const mockAuth = {
  profile: { id: 'reviewer', name: 'Sarah Kim', role: 'reviewer' },
  session: { user: { email: 'sarah.kim@example.com' } },
  signOut: jest.fn(),
};
jest.mock('@/hooks/use-auth', () => ({ useAuth: () => mockAuth }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

beforeEach(() => { mockAuth.signOut.mockReset().mockResolvedValue(undefined); });

async function openProfile() {
  await renderRouter({ home: HomeScreen, 'reviewer-profile': ReviewerProfileScreen }, { initialUrl: '/home' });
  expect(screen.queryByRole('link', { name: 'Sign out' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Open reviewer profile' }));
}

it('opens the live account details from Home and navigates back to History and Queue', async () => {
  await openProfile();
  expect(screen.getByText('Your account')).toBeOnTheScreen();
  expect(screen.getByText('Sarah Kim')).toBeOnTheScreen();
  expect(screen.getByText('sarah.kim@example.com')).toBeOnTheScreen();
  expect(screen.getByText('Authorized Reviewer')).toBeOnTheScreen();
  expect(screen.queryByRole('tab', { name: 'Profile' })).toBeNull();
  expect(screen.getByRole('tab', { name: 'Criteria' })).toBeEnabled();
  expect(screen.queryByRole('tab', { name: 'History' })).toBeNull();
  await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
  await fireEvent.press(within(screen.getByLabelText('Review lists')).getByRole('tab', { name: 'History' }));
  expect(within(screen.getByLabelText('Review lists')).getByRole('tab', { name: 'History' })).toBeSelected();
  await fireEvent.press(screen.getByRole('button', { name: 'Open reviewer profile' }));
  await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
  expect(within(screen.getByLabelText('Review lists')).getByRole('tab', { name: 'Queue' })).toBeSelected();
});

it('disables sign out while the request is pending', async () => {
  mockAuth.signOut.mockImplementation(() => new Promise(() => {}));
  await openProfile();
  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  expect(screen.getByRole('button', { name: 'Signing out…' })).toBeDisabled();
  expect(mockAuth.signOut).toHaveBeenCalledTimes(1);
});

it('shows a safe error and allows retrying sign out', async () => {
  mockAuth.signOut.mockRejectedValueOnce(new Error('private backend detail'));
  await openProfile();
  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  expect(await screen.findByText('Unable to sign out. Please try again.')).toBeOnTheScreen();
  expect(screen.queryByText('private backend detail')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  await waitFor(() => expect(mockAuth.signOut).toHaveBeenCalledTimes(2));
});

it('opens Delete account from the profile', async () => {
  await renderRouter(
    { home: HomeScreen, 'reviewer-profile': ReviewerProfileScreen, 'delete-account': () => <Text>Delete account stub</Text> },
    { initialUrl: '/home' },
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Open reviewer profile' }));
  await fireEvent.press(screen.getByRole('link', { name: 'Delete account' }));
  expect(await screen.findByText('Delete account stub')).toBeOnTheScreen();
});
