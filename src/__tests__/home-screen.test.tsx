import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { Session } from '@supabase/supabase-js';

import HomeScreen from '@/app/index';
import { onAuthChange, signOut, type AuthChangeCallback } from '@/services/auth-service';
import { getCurrentProfile } from '@/services/profile-service';

jest.mock('@/services/auth-service', () => ({
  onAuthChange: jest.fn(),
  signOut: jest.fn(),
}));
jest.mock('@/services/profile-service', () => ({ getCurrentProfile: jest.fn() }));

const session = { user: { id: 'account' } } as Session;
let authChanged: AuthChangeCallback;
const unsubscribe = jest.fn();

async function emit(value: Session | null) {
  await act(async () => { authChanged(value ? 'SIGNED_IN' : 'SIGNED_OUT', value); });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(getCurrentProfile).mockReset();
  jest.mocked(signOut).mockReset();
  jest.mocked(onAuthChange).mockImplementation((callback) => {
    authChanged = callback;
    return { unsubscribe, id: 'test', callback };
  });
  jest.mocked(signOut).mockResolvedValue(undefined);
});

it('shows placeholder content and waits for the initial session', async () => {
  await render(<HomeScreen />);
  expect(screen.getByRole('header', { name: 'Green Leaf' })).toBeOnTheScreen();
  expect(screen.getByText('Loading…')).toBeOnTheScreen();
  await emit(null);
  expect(screen.getByText('Please sign in to continue.')).toBeOnTheScreen();
  expect(getCurrentProfile).not.toHaveBeenCalled();
});

it.each(['community_member', 'farm', 'reviewer', 'admin'] as const)(
  'shows the %s profile and limits the invitation control to admins', async (role) => {
    jest.mocked(getCurrentProfile).mockResolvedValue({ id: 'account', name: 'Ana', role });
    await render(<HomeScreen />);
    await emit(session);
    expect(await screen.findByText(`Signed in as Ana (${role})`)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeOnTheScreen();
    if (role === 'admin') {
      expect(screen.getByRole('button', { name: 'Invite user' })).toBeDisabled();
    } else {
      expect(screen.queryByRole('button', { name: 'Invite user' })).toBeNull();
    }
  }
);

it('clears private profile content after signing out', async () => {
  jest.mocked(getCurrentProfile).mockResolvedValue({ id: 'account', name: 'Ana', role: 'admin' });
  await render(<HomeScreen />);
  await emit(session);
  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
  expect(screen.queryByText(/Signed in as/)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Invite user' })).toBeNull();
});

it('keeps the profile and allows retrying a failed sign-out', async () => {
  jest.mocked(getCurrentProfile).mockResolvedValue({ id: 'account', name: 'Ana', role: 'farm' });
  jest.mocked(signOut).mockRejectedValueOnce(new Error('private backend detail'));
  await render(<HomeScreen />);
  await emit(session);
  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to sign out. Please try again.');
  expect(screen.getByText('Signed in as Ana (farm)')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  expect(screen.queryByText(/Signed in as/)).toBeNull();
});

it('offers retry when a profile cannot load', async () => {
  jest.mocked(getCurrentProfile).mockRejectedValueOnce(new Error('private detail'));
  await render(<HomeScreen />);
  await emit(session);
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load your profile. Please try again.');
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  jest.mocked(getCurrentProfile).mockResolvedValue({ id: 'account', name: 'Ana', role: 'farm' });
  await emit(session);
  expect(await screen.findByText('Signed in as Ana (farm)')).toBeOnTheScreen();
});

it('ignores a pending profile response after sign-out and unsubscribes on unmount', async () => {
  let resolve!: (value: Awaited<ReturnType<typeof getCurrentProfile>>) => void;
  jest.mocked(getCurrentProfile).mockReturnValue(new Promise((done) => { resolve = done; }));
  const view = await render(<HomeScreen />);
  await emit(session);
  await emit(null);
  await act(async () => { resolve({ id: 'account', name: 'Ana', role: 'admin' }); });
  expect(screen.queryByText(/Signed in as/)).toBeNull();
  await view.unmount();
  expect(unsubscribe).toHaveBeenCalledTimes(1);
});
