import type { Session } from '@supabase/supabase-js';
import { renderRouter, waitFor } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import type { AuthContextValue } from '@/hooks/use-auth';
import type { Farm } from '@/services/farm-service';

// These render the whole app router, and the first test also pays for loading
// every screen, which can pass Jest's 5-second default on a cold run (as in CI).
jest.setTimeout(30000);

const mockUseAuth = jest.fn<AuthContextValue, []>();

// The screens import services, which load the Supabase client; these tests
// only check which screen shows, so they never use it.
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

jest.mock('@/hooks/use-auth', () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => children,
  useAuth: () => mockUseAuth(),
}));

const session = { access_token: 'access-token' } as Session;
const farm = { id: 'farm-id', setup_at: '2026-10-30T20:00:00Z' } as Farm;

function authState(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    status: 'signedOut',
    session: null,
    profile: null,
    farm: null,
    administratorExists: true,
    invitationIsPending: false,
    justSignedUp: false,
    error: null,
    reload: jest.fn(),
    setFarm: jest.fn(),
    signOut: jest.fn(),
    markJustSignedUp: jest.fn(),
    finishWelcome: jest.fn(),
    ...overrides,
  };
}

async function expectRoute(
  state: AuthContextValue,
  initialUrl: string,
  expectedUrl: string | null,
  heading: string
) {
  mockUseAuth.mockReturnValue(state);
  const router = renderRouter('./src/app', { initialUrl });
  const view = await router;

  if (expectedUrl) {
    await waitFor(() => expect(router.getPathname()).toBe(expectedUrl));
  }
  expect(await view.findByRole('header', { name: heading })).toBeOnTheScreen();
}

describe('authentication routing rules', () => {
  it('keeps the web-style loading state on the loading route', async () => {
    await expectRoute(authState({ status: 'loading' }), '/home', '/loading', 'Loading…');
  });

  it('opens first-admin setup on first run, when no admin exists', async () => {
    await expectRoute(
      authState({ administratorExists: false }),
      '/',
      '/create-admin',
      'Create Admin Account'
    );
  });

  it('allows first-admin setup when no admin exists', async () => {
    await expectRoute(
      authState({ administratorExists: false }),
      '/create-admin',
      '/create-admin',
      'Create Admin Account'
    );
  });

  it('returns to role selection if an admin already exists', async () => {
    await expectRoute(authState(), '/create-admin', '/', 'Green Leaf');
  });

  it('routes ordinary signed-out users to the landing page', async () => {
    await expectRoute(authState(), '/home', '/', 'Green Leaf');
  });

  it.each([
    ['/register?role=farm', 'Register'],
    ['/login', 'Login'],
    ['/accept-invite', 'Accept Your Invitation'],
    ['/disclosures', 'Consent Disclosures'],
  ])('allows signed-out users to reach %s', async (path, heading) => {
    await expectRoute(authState(), path, path.split('?')[0], heading);
  });

  it('keeps an invitee with a pending invitation on the accept screen', async () => {
    await expectRoute(
      authState({
        status: 'signedIn',
        session,
        profile: { id: 'reviewer-id', name: 'Reviewer', role: 'reviewer' },
        invitationIsPending: true,
      }),
      '/home',
      null,
      'Accept Your Invitation'
    );
  });

  it('routes a newly registered farm to its welcome screen', async () => {
    await expectRoute(
      authState({
        status: 'signedIn',
        session,
        profile: { id: 'farm-id', name: 'Farm', role: 'farm' },
        justSignedUp: true,
      }),
      '/home',
      null,
      'Welcome to Green Leaf!'
    );
  });

  it('lets a newly registered farm continue to the contact step', async () => {
    await expectRoute(
      authState({
        status: 'signedIn',
        session,
        profile: { id: 'farm-id', name: 'Farm', role: 'farm' },
        justSignedUp: true,
      }),
      '/contact',
      '/contact',
      'Farm Contact'
    );
  });

  it('routes a newly registered community member to their welcome screen', async () => {
    await expectRoute(
      authState({
        status: 'signedIn',
        session,
        profile: { id: 'member-id', name: 'Member', role: 'community_member' },
        justSignedUp: true,
      }),
      '/home',
      '/community-welcome',
      'Welcome to Green Leaf!'
    );
  });

  it.each([
    ['community member', { id: 'member-id', name: 'Member', role: 'community_member' as const }],
    ['farm with setup finished', { id: 'farm-id', name: 'Farm', role: 'farm' as const }],
    ['reviewer', { id: 'reviewer-id', name: 'Reviewer', role: 'reviewer' as const }],
    ['administrator', { id: 'admin-id', name: 'Admin', role: 'admin' as const }],
  ])('opens Home, not role selection, when a %s launches the app', async (_label, profile) => {
    mockUseAuth.mockReturnValue(authState({ status: 'signedIn', session, profile, farm }));
    const view = await renderRouter('./src/app', { initialUrl: '/' });

    // The farm dashboard shows the account line; the other homes greet by name.
    expect(
      await view.findByText(profile.role === 'farm' ? `Signed in as ${profile.name} (farm)` : profile.name)
    ).toBeOnTheScreen();
    expect(view.queryByRole('button', { name: "I'm a Farm" })).not.toBeOnTheScreen();
  });

  it.each([
    ['signed out', authState()],
    ['signed in as a farm', authState({
      status: 'signedIn', session, profile: { id: 'farm-id', name: 'Farm', role: 'farm' }, farm,
    })],
    ['signed in as a community member', authState({
      status: 'signedIn', session, profile: { id: 'member-id', name: 'Member', role: 'community_member' },
    })],
  ])('opens Verify badge when %s', async (_label, state) => {
    await expectRoute(state, '/verify-badge', '/verify-badge', 'Verify a badge');
  });

  it.each(['/login', '/register?role=farm'])('keeps signed-in users off %s', async (path) => {
    mockUseAuth.mockReturnValue(authState({
      status: 'signedIn', session, profile: { id: 'member-id', name: 'Member', role: 'community_member' },
    }));
    const view = await renderRouter('./src/app', { initialUrl: path });

    expect(await view.findByText('Member')).toBeOnTheScreen();
  });

  it('resumes setup, not role selection, when a farm in setup launches the app', async () => {
    await expectRoute(
      authState({
        status: 'signedIn',
        session,
        profile: { id: 'farm-id', name: 'Farm', role: 'farm' },
        farm: { ...farm, setup_at: null },
      }),
      '/',
      '/location',
      'Farm Location'
    );
  });

  it('routes a farm without a farm record to the contact step', async () => {
    await expectRoute(
      authState({
        status: 'signedIn',
        session,
        profile: { id: 'farm-id', name: 'Farm', role: 'farm' },
      }),
      '/home',
      null,
      'Farm Contact'
    );
  });

  it('resumes an incomplete farm at Location instead of allowing Home', async () => {
    await expectRoute(authState({
      status: 'signedIn', session,
      profile: { id: 'farm-id', name: 'Farm', role: 'farm' },
      farm: { ...farm, setup_at: null },
    }), '/home', '/location', 'Farm Location');
  });

  it.each(['/location', '/profile'])('blocks signed-out access to setup %s', async (path) => {
    await expectRoute(authState(), path, '/', 'Green Leaf');
  });

  it('routes a configured farm to home', async () => {
    await expectRoute(
      authState({
        status: 'signedIn',
        session,
        profile: { id: 'farm-id', name: 'Farm', role: 'farm' },
        farm,
      }),
      '/',
      null,
      'Green Leaf'
    );
  });

  it('allows administrators to reach invitation screens', async () => {
    await expectRoute(
      authState({
        status: 'signedIn',
        session,
        profile: { id: 'admin-id', name: 'Admin', role: 'admin' },
      }),
      '/invite',
      '/invite',
      'Invite User'
    );
  });

  it('blocks non-administrators from invitation screens', async () => {
    await expectRoute(
      authState({
        status: 'signedIn',
        session,
        profile: { id: 'member-id', name: 'Member', role: 'community_member' },
      }),
      '/invite',
      '/home',
      'Green Leaf'
    );
  });
});
