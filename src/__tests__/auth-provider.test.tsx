import type { Session, Subscription, User } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import {
  AuthProvider,
  type AuthServices,
  LOAD_TIMEOUT_MS,
  useAuth,
} from '@/hooks/use-auth';
import type { Farm } from '@/services/farm-service';
import type { AuthChangeCallback } from '@/services/auth-service';

jest.mock('@/lib/supabase', () => ({
  supabase: {},
}));

const user = { id: 'user-id' } as User;
const session = { access_token: 'access-token', user } as Session;
const profile = { id: user.id, name: 'Ana', role: 'farm' as const };
const farm = { id: 'farm-id', profile_id: user.id } as Farm;

function AuthProbe() {
  const auth = useAuth();

  return (
    <>
      <Text testID="status">{auth.status}</Text>
      <Text testID="token">{auth.session?.access_token ?? 'none'}</Text>
      <Text testID="profile">{auth.profile?.name ?? 'none'}</Text>
      <Text testID="farm">{auth.farm?.id ?? 'none'}</Text>
      <Text testID="admin-exists">{String(auth.administratorExists)}</Text>
      <Text testID="error">{auth.error?.code ?? 'none'}</Text>
      <Text testID="farm-name">{auth.farm?.farm_name ?? 'none'}</Text>
      <Text testID="password-reset">{String(auth.passwordResetPending)}</Text>
      <Text testID="account-deleted">{String(auth.accountDeleted)}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Delete account"
        onPress={() => auth.deleteAccount('my password').catch(() => {})}>
        <Text>Delete account</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Password saved"
        onPress={() => auth.clearPasswordReset()}>
        <Text>Password saved</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Rename farm"
        onPress={() => auth.farm && auth.setFarm({ ...auth.farm, farm_name: 'Renamed Farm' })}>
        <Text>Rename farm</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        onPress={() => void auth.signOut()}>
        <Text>Sign out</Text>
      </Pressable>
    </>
  );
}

function createServices(): jest.Mocked<AuthServices> {
  const subscription = {
    id: 'auth-subscription',
    callback: jest.fn(),
    unsubscribe: jest.fn(),
  } as unknown as Subscription;

  return {
    getSession: jest.fn().mockResolvedValue(null),
    onAuthChange: jest.fn((_callback: AuthChangeCallback) => subscription),
    adminExists: jest.fn().mockResolvedValue(true),
    getCurrentProfile: jest.fn().mockResolvedValue(profile),
    getMyFarm: jest.fn().mockResolvedValue(farm),
    invitationPending: jest.fn().mockResolvedValue(false),
    signOut: jest.fn().mockResolvedValue(undefined),
    deleteAccount: jest.fn().mockResolvedValue(undefined),
  };
}

describe('AuthProvider', () => {
  it('loads signed-out state and whether an administrator exists', async () => {
    const services = createServices();
    services.adminExists.mockResolvedValue(false);

    await render(
      <AuthProvider services={services}>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedOut'));
    expect(screen.getByTestId('admin-exists')).toHaveTextContent('false');
    expect(services.getCurrentProfile).not.toHaveBeenCalled();
  });

  it('loads the profile, farm, and invitation state for a signed-in farm', async () => {
    const services = createServices();
    services.getSession.mockResolvedValue(session);

    await render(
      <AuthProvider services={services}>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedIn'));
    expect(screen.getByTestId('profile')).toHaveTextContent('Ana');
    expect(screen.getByTestId('farm')).toHaveTextContent('farm-id');
    expect(services.invitationPending).toHaveBeenCalledTimes(1);
  });

  it('reloads the signed-in state when the authentication session changes', async () => {
    const services = createServices();

    await render(
      <AuthProvider services={services}>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedOut'));

    services.getSession.mockResolvedValue(session);
    const authChangeCallback = services.onAuthChange.mock.calls[0][0];
    await act(async () => {
      authChangeCallback('SIGNED_IN', session);
    });

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedIn'));
    expect(screen.getByTestId('profile')).toHaveTextContent('Ana');
    expect(screen.getByTestId('farm')).toHaveTextContent('farm-id');
  });

  it.each(['SIGNED_IN', 'TOKEN_REFRESHED'] as const)(
    'preserves the signed-in screen during a same-user %s event',
    async (event) => {
      const services = createServices();
      services.getSession.mockResolvedValue(session);

      await render(<AuthProvider services={services}><AuthProbe /></AuthProvider>);
      await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedIn'));

      // A reload would enter loading and unmount the protected dashboard.
      services.getSession.mockReturnValue(new Promise(() => {}));
      await act(async () => {
        services.onAuthChange.mock.calls[0][0](event, {
          ...session,
          access_token: 'refreshed-token',
        });
      });

      expect(screen.getByTestId('status')).toHaveTextContent('signedIn');
      expect(screen.getByTestId('token')).toHaveTextContent('refreshed-token');
      expect(services.getSession).toHaveBeenCalledTimes(1);
      expect(services.getCurrentProfile).toHaveBeenCalledTimes(1);
    }
  );

  it('holds a password recovery until the new password is saved', async () => {
    const services = createServices();

    await render(<AuthProvider services={services}><AuthProbe /></AuthProvider>);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedOut'));
    expect(screen.getByTestId('password-reset')).toHaveTextContent('false');

    // Opening a reset link signs the person in and reports a recovery.
    services.getSession.mockResolvedValue(session);
    await act(async () => {
      services.onAuthChange.mock.calls[0][0]('PASSWORD_RECOVERY', session);
    });

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedIn'));
    expect(screen.getByTestId('password-reset')).toHaveTextContent('true');

    // Saving the password reports a user update, which reloads; the hold stays.
    await act(async () => {
      services.onAuthChange.mock.calls[0][0]('USER_UPDATED', session);
    });
    await waitFor(() => expect(services.getSession).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedIn'));
    expect(screen.getByTestId('password-reset')).toHaveTextContent('true');

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Password saved' }));
    });
    expect(screen.getByTestId('password-reset')).toHaveTextContent('false');
    expect(screen.getByTestId('status')).toHaveTextContent('signedIn');
  });

  it('drops a password recovery on signing out', async () => {
    const services = createServices();
    await render(<AuthProvider services={services}><AuthProbe /></AuthProvider>);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedOut'));

    services.getSession.mockResolvedValue(session);
    await act(async () => {
      services.onAuthChange.mock.calls[0][0]('PASSWORD_RECOVERY', session);
    });
    await waitFor(() => expect(screen.getByTestId('password-reset')).toHaveTextContent('true'));

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
    });
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedOut'));
    expect(screen.getByTestId('password-reset')).toHaveTextContent('false');
  });

  it('leaves a pending invitee to set their password on the accept screen', async () => {
    const services = createServices();
    services.invitationPending.mockResolvedValue(true);
    await render(<AuthProvider services={services}><AuthProbe /></AuthProvider>);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedOut'));

    services.getSession.mockResolvedValue(session);
    await act(async () => {
      services.onAuthChange.mock.calls[0][0]('PASSWORD_RECOVERY', session);
    });

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedIn'));
    expect(screen.getByTestId('password-reset')).toHaveTextContent('false');
  });

  it('replaces the farm after a save without reloading', async () => {
    const services = createServices();
    services.getSession.mockResolvedValue(session);

    await render(
      <AuthProvider services={services}>
        <AuthProbe />
      </AuthProvider>
    );
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedIn'));

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Rename farm' }));
    });

    expect(screen.getByTestId('farm-name')).toHaveTextContent('Renamed Farm');
    expect(screen.getByTestId('status')).toHaveTextContent('signedIn');
    expect(services.getMyFarm).toHaveBeenCalledTimes(1);
  });

  it('clears private state after signing out', async () => {
    const services = createServices();
    services.getSession.mockResolvedValue(session);

    await render(
      <AuthProvider services={services}>
        <AuthProbe />
      </AuthProvider>
    );
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedIn'));

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
    });

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedOut'));
    expect(services.signOut).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('profile')).toHaveTextContent('none');
    expect(screen.getByTestId('farm')).toHaveTextContent('none');
  });

  it('shows the person signed out once their account is deleted, and says so until the next sign-in', async () => {
    const services = createServices();
    services.getSession.mockResolvedValue(session);
    // Clearing the session reports a sign-out, which starts a reload.
    services.deleteAccount.mockImplementation(async () => {
      services.getSession.mockResolvedValue(null);
      services.onAuthChange.mock.calls[0][0]('SIGNED_OUT', null);
    });
    await render(<AuthProvider services={services}><AuthProbe /></AuthProvider>);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedIn'));
    expect(screen.getByTestId('account-deleted')).toHaveTextContent('false');

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Delete account' }));
    });

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedOut'));
    expect(services.deleteAccount).toHaveBeenCalledWith('my password');
    expect(screen.getByTestId('account-deleted')).toHaveTextContent('true');
    expect(screen.getByTestId('profile')).toHaveTextContent('none');
    expect(screen.getByTestId('farm')).toHaveTextContent('none');

    // Signing in again, as anyone, clears it.
    services.getSession.mockResolvedValue(session);
    await act(async () => {
      services.onAuthChange.mock.calls[0][0]('SIGNED_IN', session);
    });
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedIn'));
    expect(screen.getByTestId('account-deleted')).toHaveTextContent('false');
  });

  it('keeps the person signed in when deleting their account fails', async () => {
    const services = createServices();
    services.getSession.mockResolvedValue(session);
    services.deleteAccount.mockRejectedValue({ code: 'VALIDATION_FAILED', message: "That password isn't right.", retryable: false });
    await render(<AuthProvider services={services}><AuthProbe /></AuthProvider>);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedIn'));

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Delete account' }));
    });

    expect(screen.getByTestId('status')).toHaveTextContent('signedIn');
    expect(screen.getByTestId('account-deleted')).toHaveTextContent('false');
    expect(screen.getByTestId('profile')).toHaveTextContent('Ana');
  });

  it('doesn’t say an account was deleted after an ordinary sign-out', async () => {
    const services = createServices();
    services.getSession.mockResolvedValue(session);
    await render(<AuthProvider services={services}><AuthProbe /></AuthProvider>);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedIn'));

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
    });

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedOut'));
    expect(screen.getByTestId('account-deleted')).toHaveTextContent('false');
  });

  it('signs out a saved session whose profile no longer exists', async () => {
    const services = createServices();
    services.getSession.mockResolvedValue(session);
    services.adminExists.mockResolvedValue(false);
    services.getCurrentProfile.mockRejectedValue({
      code: 'NOT_FOUND',
      message: 'Your profile could not be found.',
      retryable: false,
    });

    await render(
      <AuthProvider services={services}>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signedOut'));
    expect(services.signOut).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('error')).toHaveTextContent('none');
    expect(screen.getByTestId('admin-exists')).toHaveTextContent('false');
  });

  it('keeps other profile errors on the loading screen to retry', async () => {
    const services = createServices();
    services.getSession.mockResolvedValue(session);
    services.getCurrentProfile.mockRejectedValue({
      code: 'UNAVAILABLE',
      message: 'Unable to connect. Check your connection and try again.',
      retryable: true,
    });

    await render(
      <AuthProvider services={services}>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('error')).toHaveTextContent('UNAVAILABLE'));
    expect(screen.getByTestId('status')).toHaveTextContent('loading');
    expect(services.signOut).not.toHaveBeenCalled();
  });

  it('stops waiting and reports the server as unavailable when loading takes too long', async () => {
    jest.useFakeTimers();
    try {
      const services = createServices();
      services.getSession.mockReturnValue(new Promise(() => {}));

      await render(
        <AuthProvider services={services}>
          <AuthProbe />
        </AuthProvider>
      );
      expect(screen.getByTestId('error')).toHaveTextContent('none');

      await act(async () => {
        jest.advanceTimersByTime(LOAD_TIMEOUT_MS);
      });

      expect(screen.getByTestId('status')).toHaveTextContent('loading');
      expect(screen.getByTestId('error')).toHaveTextContent('UNAVAILABLE');
    } finally {
      jest.useRealTimers();
    }
  });
});


it('ignores a previous account profile request that finishes after switching accounts', async () => {
  const services = createServices();
  services.getSession.mockResolvedValue(session);
  let finishOld!: (value: typeof profile) => void;
  services.getCurrentProfile.mockReturnValueOnce(new Promise(resolve => { finishOld = resolve; }));
  await render(<AuthProvider services={services}><AuthProbe /></AuthProvider>);
  await waitFor(() => expect(services.getCurrentProfile).toHaveBeenCalledTimes(1));
  const nextSession = { ...session, user: { ...user, id: 'next-user' } };
  services.getSession.mockResolvedValue(nextSession);
  services.getCurrentProfile.mockResolvedValue({ ...profile, id: 'next-user', name: 'Maya' });
  services.getMyFarm.mockResolvedValue({ ...farm, profile_id: 'next-user', id: 'next-farm' });
  await act(async () => { services.onAuthChange.mock.calls[0][0]('SIGNED_IN', nextSession); });
  await waitFor(() => expect(screen.getByTestId('profile')).toHaveTextContent('Maya'));
  await act(async () => { finishOld(profile); });
  expect(screen.getByTestId('profile')).toHaveTextContent('Maya');
  expect(screen.getByTestId('farm')).toHaveTextContent('next-farm');
});
