import { Text } from 'react-native';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import HomeScreen from '@/app/(app)/home';
import type { CurrentProfile } from '@/services/profile-service';

// Home reads the profile from the signed-in state, and signs out through it so
// the routing rules return to Landing.
const mockAuth: { profile: CurrentProfile | null; signOut: jest.Mock } = {
  profile: null,
  signOut: jest.fn(),
};

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => mockAuth,
}));

async function renderHome() {
  const router = renderRouter(
    { home: HomeScreen, invite: () => <Text>Invite stub</Text> },
    { initialUrl: '/home' },
  );
  await router;
  // Wrapped: returning the thenable itself would unwrap it and drop the helpers.
  return { router };
}

beforeEach(() => {
  mockAuth.profile = null;
  mockAuth.signOut.mockReset();
  mockAuth.signOut.mockResolvedValue(undefined);
});

it('shows the Green Leaf placeholder content', async () => {
  await renderHome();

  expect(await screen.findByRole('header', { name: 'Green Leaf' })).toBeOnTheScreen();
  expect(screen.getByText('Regenerative farming pilot program')).toBeOnTheScreen();
  expect(screen.getByText('The app is under construction.')).toBeOnTheScreen();
});

it.each(['community_member', 'farm', 'reviewer', 'admin'] as const)(
  'shows the %s profile and limits the invitation control to admins',
  async (role) => {
    mockAuth.profile = { id: 'account', name: 'Ana', role };
    await renderHome();

    expect(await screen.findByText(`Signed in as Ana (${role})`)).toBeOnTheScreen();
    if (role === 'farm') {
      expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
      await fireEvent.press(screen.getByRole('tab', { name: 'Farm settings' }));
    }
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeOnTheScreen();
    if (role === 'admin') {
      expect(screen.getByRole('button', { name: 'Invite user' })).toBeEnabled();
    } else {
      expect(screen.queryByRole('button', { name: 'Invite user' })).toBeNull();
    }
  },
);

it('opens the invite screen from Invite user', async () => {
  mockAuth.profile = { id: 'account', name: 'Ana', role: 'admin' };
  const { router } = await renderHome();

  await fireEvent.press(await screen.findByRole('button', { name: 'Invite user' }));

  expect(await screen.findByText('Invite stub')).toBeOnTheScreen();
  expect(router.getPathname()).toBe('/invite');
});

it('signs out through the signed-in state', async () => {
  mockAuth.profile = { id: 'account', name: 'Ana', role: 'farm' };
  await renderHome();

  await fireEvent.press(await screen.findByRole('tab', { name: 'Farm settings' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));

  await waitFor(() => expect(mockAuth.signOut).toHaveBeenCalledTimes(1));
});

it('keeps the profile and allows retrying a failed sign-out', async () => {
  mockAuth.profile = { id: 'account', name: 'Ana', role: 'farm' };
  mockAuth.signOut.mockRejectedValueOnce(new Error('private backend detail'));
  await renderHome();

  await fireEvent.press(await screen.findByRole('tab', { name: 'Farm settings' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to sign out. Please try again.');
  expect(screen.getByText('Signed in as Ana (farm)')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  await waitFor(() => expect(mockAuth.signOut).toHaveBeenCalledTimes(2));
});
