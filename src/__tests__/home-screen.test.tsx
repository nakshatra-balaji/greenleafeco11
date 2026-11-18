import { Text } from 'react-native';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import HomeScreen from '@/app/(app)/home';
import type { CurrentProfile } from '@/services/profile-service';

// Home picks each role's home from the signed-in profile, and signs out
// through the signed-in state so the routing rules return to Landing.
const mockAuth: { profile: CurrentProfile | null; farm: null; signOut: jest.Mock } = {
  profile: null,
  farm: null,
  signOut: jest.fn(),
};

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => mockAuth,
}));

// The farm dashboard loads the farm's products.
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/services/product-service', () => ({
  ...jest.requireActual('@/services/product-service'),
  listMyProducts: jest.fn(() => Promise.resolve([])),
}));

async function renderHome() {
  const router = renderRouter(
    {
      home: HomeScreen,
      invite: () => <Text>Invite stub</Text>,
      'verify-badge': () => <Text>Verify stub</Text>,
      '(community)/community-profile': () => <Text>Community profile stub</Text>,
    },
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

it.each([
  // Every community destination is built; the Wallet item is checked as one that was disabled before.
  ['community_member', 'Wallet', true],
  // Every administrator destination is built; More holds the account details and Sign out.
  ['admin', 'More', true],
] as const)('shows the %s home with its name and navigation', async (role, tab, built) => {
  mockAuth.profile = { id: 'account', name: 'Ana', role };
  await renderHome();

  expect(await screen.findByRole('header', { name: 'Green Leaf' })).toBeOnTheScreen();
  expect(screen.getByText('Welcome back,')).toBeOnTheScreen();
  expect(screen.getByText('Ana')).toBeOnTheScreen();
  expect(screen.getByRole('tab', { name: 'Home' })).toBeSelected();
  // A destination that isn't built yet is disabled.
  if (built) expect(screen.getByRole('tab', { name: tab })).toBeEnabled();
  else expect(screen.getByRole('tab', { name: tab })).toBeDisabled();
});

it('opens the profile editor from Community Home', async () => {
  mockAuth.profile = { id: 'account', name: 'Ana', role: 'community_member' };
  await renderHome();

  await fireEvent.press(screen.getByRole('button', { name: 'Edit profile' }));
  expect(await screen.findByText('Community profile stub')).toBeOnTheScreen();
});

it.each(['community_member', 'reviewer'] as const)('hides Invite user from the %s home', async (role) => {
  mockAuth.profile = { id: 'account', name: 'Ana', role };
  await renderHome();

  expect(await screen.findByText('Ana')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Invite user' })).toBeNull();
});

it('keeps Sign out off the admin home', async () => {
  mockAuth.profile = { id: 'account', name: 'Ana', role: 'admin' };
  await renderHome();

  expect(await screen.findByText('Ana')).toBeOnTheScreen();
  expect(screen.queryByRole('link', { name: 'Sign out' })).toBeNull();
});

it('opens the invite screen from the admin home', async () => {
  mockAuth.profile = { id: 'account', name: 'Ana', role: 'admin' };
  const { router } = await renderHome();
  await fireEvent.press(await screen.findByRole('button', { name: 'Invite user' }));

  expect(await screen.findByText('Invite stub')).toBeOnTheScreen();
  expect(router.getPathname()).toBe('/invite');
});

it('opens badge verification from the community home', async () => {
  mockAuth.profile = { id: 'account', name: 'Ana', role: 'community_member' };
  const { router } = await renderHome();

  await fireEvent.press(await screen.findByRole('button', { name: 'Verify a badge' }));

  expect(await screen.findByText('Verify stub')).toBeOnTheScreen();
  expect(router.getPathname()).toBe('/verify-badge');
});

it('signs out from the community home', async () => {
  mockAuth.profile = { id: 'account', name: 'Ana', role: 'community_member' };
  await renderHome();

  await fireEvent.press(await screen.findByRole('link', { name: 'Sign out' }));

  await waitFor(() => expect(mockAuth.signOut).toHaveBeenCalledTimes(1));
});

it('keeps the home and allows retrying a failed sign-out', async () => {
  mockAuth.profile = { id: 'account', name: 'Ana', role: 'community_member' };
  mockAuth.signOut.mockRejectedValueOnce(new Error('private backend detail'));
  await renderHome();

  await fireEvent.press(await screen.findByRole('link', { name: 'Sign out' }));
  expect(await screen.findByText('Unable to sign out. Please try again.')).toBeOnTheScreen();
  expect(screen.getByText('Ana')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('link', { name: 'Sign out' }));
  await waitFor(() => expect(mockAuth.signOut).toHaveBeenCalledTimes(2));
});

it('shows the farm dashboard to farms', async () => {
  mockAuth.profile = { id: 'account', name: 'Ana', role: 'farm' };
  await renderHome();

  expect(await screen.findByRole('tab', { name: 'Farm settings' })).toBeOnTheScreen();
});
