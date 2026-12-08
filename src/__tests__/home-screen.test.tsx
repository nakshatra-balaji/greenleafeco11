import { Text } from 'react-native';
import { fireEvent } from '@testing-library/react-native';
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

it('shows the community home with a greeting and its navigation', async () => {
  mockAuth.profile = { id: 'account', name: 'Ana Rivera', role: 'community_member' };
  await renderHome();

  expect(await screen.findByRole('header', { name: 'Hi, Ana 👋' })).toBeOnTheScreen();
  expect(screen.getByRole('tab', { name: 'Home' })).toBeSelected();
  // Every community destination is built; Wallet is checked as one that was disabled before.
  expect(screen.getByRole('tab', { name: 'Wallet' })).toBeEnabled();
});

it('shows the admin home with its title and navigation', async () => {
  mockAuth.profile = { id: 'account', name: 'Ana', role: 'admin' };
  await renderHome();

  // The wundergrow admin-home frame opens on a Dashboard title, with no app bar or greeting.
  expect(await screen.findByRole('header', { name: 'Dashboard' })).toBeOnTheScreen();
  expect(screen.queryByText('Welcome back,')).toBeNull();
  expect(screen.getByRole('tab', { name: 'Home' })).toBeSelected();
  // Every administrator destination is built; More holds the account details and Sign out.
  expect(screen.getByRole('tab', { name: 'More' })).toBeEnabled();
});

it('opens Profile from the community home', async () => {
  mockAuth.profile = { id: 'account', name: 'Ana', role: 'community_member' };
  await renderHome();

  await fireEvent.press(await screen.findByRole('button', { name: 'Profile' }));
  expect(await screen.findByText('Community profile stub')).toBeOnTheScreen();
});

it.each([
  ['community_member', 'Hi, Ana 👋'],
  ['reviewer', 'Ana'],
] as const)('hides Invite user from the %s home', async (role, name) => {
  mockAuth.profile = { id: 'account', name: 'Ana', role };
  await renderHome();

  expect(await screen.findByText(name)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Invite user' })).toBeNull();
});

it('keeps Sign out off the admin home', async () => {
  mockAuth.profile = { id: 'account', name: 'Ana', role: 'admin' };
  await renderHome();

  expect(await screen.findByRole('header', { name: 'Dashboard' })).toBeOnTheScreen();
  expect(screen.queryByRole('link', { name: 'Sign out' })).toBeNull();
});

it('opens the invite screen from the admin home', async () => {
  mockAuth.profile = { id: 'account', name: 'Ana', role: 'admin' };
  const { router } = await renderHome();
  await fireEvent.press(await screen.findByRole('button', { name: 'Invite user' }));

  expect(await screen.findByText('Invite stub')).toBeOnTheScreen();
  expect(router.getPathname()).toBe('/invite');
});

// Sign out and Delete account moved to the community Profile (community-profile.test.tsx).

it('shows the farm dashboard to farms', async () => {
  mockAuth.profile = { id: 'account', name: 'Ana', role: 'farm' };
  await renderHome();

  expect(await screen.findByRole('tab', { name: 'Farm settings' })).toBeOnTheScreen();
});
