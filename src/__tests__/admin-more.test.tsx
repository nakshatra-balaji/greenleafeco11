import { Text } from 'react-native';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import HomeScreen from '@/app/(app)/home';
import AdminMoreScreen from '@/app/(app)/(admin)/admin-more';

// The administrator's More tab holds Sign out, which moved off the admin home.
const mockAuth = {
  profile: { id: 'admin', name: 'James Ortiz', role: 'admin' },
  farm: null,
  signOut: jest.fn(),
};
jest.mock('@/hooks/use-auth', () => ({ useAuth: () => mockAuth }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

beforeEach(() => { mockAuth.signOut.mockReset().mockResolvedValue(undefined); });

async function openMore() {
  const router = renderRouter(
    {
      home: HomeScreen,
      'admin-more': AdminMoreScreen,
      users: () => <Text>Users stub</Text>,
    },
    { initialUrl: '/home' },
  );
  await router;
  expect(await screen.findByRole('header', { name: 'Dashboard' })).toBeOnTheScreen();
  expect(screen.queryByRole('link', { name: 'Sign out' })).toBeNull();
  await fireEvent.press(screen.getByRole('tab', { name: 'More' }));
  return { router };
}

it('opens More from the admin home and moves to another tab', async () => {
  const { router } = await openMore();
  expect(router.getPathname()).toBe('/admin-more');
  expect(screen.getByRole('tab', { name: 'More' })).toBeSelected();
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeEnabled();

  await fireEvent.press(screen.getByRole('tab', { name: 'Users' }));
  expect(await screen.findByText('Users stub')).toBeOnTheScreen();
});

it('returns to the admin home from More', async () => {
  const { router } = await openMore();
  await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
  await waitFor(() => expect(router.getPathname()).toBe('/home'));
  expect(screen.getByRole('button', { name: 'Invite user' })).toBeOnTheScreen();
});

it('signs out from More and disables the button while pending', async () => {
  mockAuth.signOut.mockImplementation(() => new Promise(() => {}));
  await openMore();
  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  expect(screen.getByRole('button', { name: 'Signing out…' })).toBeDisabled();
  expect(mockAuth.signOut).toHaveBeenCalledTimes(1);
});

it('shows a safe error and allows retrying sign out', async () => {
  mockAuth.signOut.mockRejectedValueOnce(new Error('private backend detail'));
  await openMore();
  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  expect(await screen.findByText('Unable to sign out. Please try again.')).toBeOnTheScreen();
  expect(screen.queryByText('private backend detail')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  await waitFor(() => expect(mockAuth.signOut).toHaveBeenCalledTimes(2));
});

it('opens Delete account from More', async () => {
  const router = renderRouter(
    { home: HomeScreen, 'admin-more': AdminMoreScreen, 'delete-account': () => <Text>Delete account stub</Text> },
    { initialUrl: '/home' },
  );
  await router;
  await fireEvent.press(await screen.findByRole('tab', { name: 'More' }));
  await fireEvent.press(screen.getByRole('link', { name: 'Delete account' }));
  expect(await screen.findByText('Delete account stub')).toBeOnTheScreen();
});
