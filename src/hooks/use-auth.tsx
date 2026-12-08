import type { Session, Subscription } from '@supabase/supabase-js';
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';

import {
  adminExists as checkAdminExists,
  deleteAccount as deleteOwnAccount,
  getSession,
  onAuthChange,
  type AuthChangeCallback,
  signOut as endSession,
} from '@/services/auth-service';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';
import { getMyFarm, type Farm } from '@/services/farm-service';
import { invitationPending } from '@/services/invitation-service';
import {
  getCurrentProfile,
  type CurrentProfile,
} from '@/services/profile-service';

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

// Supabase requests have no time limit, so an unreachable server (for example,
// a stale address in .env.local) would otherwise keep the app loading forever.
export const LOAD_TIMEOUT_MS = 15000;

const timeoutError: AppError = {
  code: 'UNAVAILABLE',
  message: 'Unable to connect. Check your connection and try again.',
  retryable: true,
};

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(timeoutError), LOAD_TIMEOUT_MS);
  });

  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export interface AuthServices {
  getSession(): Promise<Session | null>;
  onAuthChange(callback: AuthChangeCallback): Subscription;
  adminExists(): Promise<boolean>;
  getCurrentProfile(): Promise<CurrentProfile>;
  getMyFarm(): Promise<Farm | null>;
  invitationPending(): Promise<boolean>;
  signOut(): Promise<void>;
  deleteAccount(password: string): Promise<void>;
}

export interface AuthContextValue {
  status: AuthStatus;
  session: Session | null;
  profile: CurrentProfile | null;
  farm: Farm | null;
  administratorExists: boolean | null;
  invitationIsPending: boolean;
  /**
   * Signed in from a password reset link and yet to choose a new password. Set
   * when Supabase reports the recovery; kept in memory only, so reopening the
   * app afterwards simply leaves the person signed in.
   */
  passwordResetPending: boolean;
  /** Signed out because the account was just deleted, so Landing can say so. Cleared by the next sign-in. */
  accountDeleted: boolean;
  justSignedUp: boolean;
  error: AppError | null;
  reload(): Promise<void>;
  setProfile(profile: CurrentProfile): void;
  /** Replaces the farm after a save, without reloading (and so leaving) the screen. */
  setFarm(farm: Farm): void;
  signOut(): Promise<void>;
  markJustSignedUp(): void;
  finishWelcome(): void;
  /** After the new password is saved: the routing rules then open the person's home. */
  clearPasswordReset(): void;
  /**
   * Deletes the signed-in account after the server checks the password, then
   * shows the person signed out, on Landing. Throws the service's error, with
   * nothing changed here.
   */
  deleteAccount(password: string): Promise<void>;
}

const defaultServices: AuthServices = {
  getSession,
  onAuthChange,
  adminExists: checkAdminExists,
  getCurrentProfile,
  getMyFarm,
  invitationPending,
  signOut: endSession,
  deleteAccount: deleteOwnAccount,
};

const initialValue: AuthContextValue = {
  status: 'loading',
  session: null,
  profile: null,
  farm: null,
  administratorExists: null,
  invitationIsPending: false,
  passwordResetPending: false,
  accountDeleted: false,
  justSignedUp: false,
  error: null,
  reload: async () => {},
  setProfile: () => {},
  setFarm: () => {},
  signOut: async () => {},
  markJustSignedUp: () => {},
  finishWelcome: () => {},
  clearPasswordReset: () => {},
  deleteAccount: async () => {},
};

const AuthContext = createContext<AuthContextValue | null>(null);

function isAppError(error: unknown): error is AppError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    'message' in error &&
    'retryable' in error
  );
}

interface AuthProviderProps extends PropsWithChildren {
  services?: AuthServices;
}

export function AuthProvider({ children, services = defaultServices }: AuthProviderProps) {
  const [value, setValue] = useState(initialValue);
  const currentAuth = useRef(value);
  const loadVersion = useRef(0);

  useEffect(() => {
    currentAuth.current = value;
  }, [value]);

  const reload = useCallback(async () => {
    const version = ++loadVersion.current;
    const isCurrent = () => version === loadVersion.current;
    setValue((current) => ({ ...current, status: 'loading', session: null, profile: null, farm: null, error: null }));

    try {
      const [session, administratorExists] = await withTimeout(
        Promise.all([services.getSession(), services.adminExists()])
      );

      if (!isCurrent()) return;

      const showSignedOut = () =>
        setValue((current) => ({
          ...current,
          status: 'signedOut',
          session: null,
          profile: null,
          farm: null,
          administratorExists,
          invitationIsPending: false,
          passwordResetPending: false,
          justSignedUp: false,
          error: null,
        }));

      if (!session) {
        showSignedOut();
        return;
      }

      let profile: CurrentProfile;
      try {
        profile = await withTimeout(services.getCurrentProfile());
      } catch (error) {
        if (!isAppError(error) || error.code !== 'NOT_FOUND') {
          throw error;
        }

        if (!isCurrent()) return;

        // The saved session belongs to an account with no profile, for
        // example one deleted by a database reset. Sign it out, so the routing
        // rules show Landing or first-run setup instead of a dead end.
        try {
          await services.signOut();
        } catch {
          // The session is unusable either way.
        }
        if (isCurrent()) showSignedOut();
        return;
      }
      if (!isCurrent()) return;
      const [farm, invitationIsPending] = await withTimeout(
        Promise.all([
          profile.role === 'farm' ? services.getMyFarm() : Promise.resolve(null),
          services.invitationPending(),
        ])
      );

      if (!isCurrent()) return;
      setValue((current) => ({
        ...current,
        status: 'signedIn',
        session,
        profile,
        farm,
        administratorExists,
        invitationIsPending,
        // A pending invitee sets their password by accepting the invitation.
        passwordResetPending: invitationIsPending ? false : current.passwordResetPending,
        accountDeleted: false,
        error: null,
      }));
    } catch (error) {
      if (!isCurrent()) return;
      setValue((current) => ({
        ...current,
        status: 'loading',
        error: isAppError(error) ? error : mapError(error),
      }));
    }
  }, [services]);

  useEffect(() => {
    // Expo's web pre-render has no browser storage. Keep the route loading until
    // hydration, when the browser can read the persisted session.
    if (Platform.OS === 'web' && typeof window === 'undefined') {
      return;
    }

    const requests = loadVersion;
    void reload();
    const subscription = services.onAuthChange((event, session) => {
      // Returning to a browser tab can emit SIGNED_IN for the existing user.
      // Preserve the mounted routes and their state for routine session updates.
      if (
        (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') &&
        session &&
        currentAuth.current.status === 'signedIn' &&
        currentAuth.current.session?.user.id === session.user.id
      ) {
        setValue((current) => ({ ...current, session }));
        return;
      }
      // Opening a password reset link signs the person in; they must choose a
      // new password before going on.
      if (event === 'PASSWORD_RECOVERY') {
        setValue((current) => ({ ...current, passwordResetPending: true }));
      }
      void reload();
    });

    return () => { requests.current++; subscription.unsubscribe(); };
  }, [reload, services]);

  const signOut = useCallback(async () => {
    await services.signOut();
    loadVersion.current++;
    setValue((current) => ({
      ...current,
      status: 'signedOut',
      session: null,
      profile: null,
      farm: null,
      invitationIsPending: false,
      passwordResetPending: false,
      justSignedUp: false,
      error: null,
    }));
  }, [services]);

  const deleteAccount = useCallback(async (password: string) => {
    await services.deleteAccount(password);
    // Clearing the session may have started a reload; this replaces it.
    loadVersion.current++;
    setValue((current) => ({
      ...current,
      status: 'signedOut',
      session: null,
      profile: null,
      farm: null,
      invitationIsPending: false,
      passwordResetPending: false,
      accountDeleted: true,
      justSignedUp: false,
      error: null,
    }));
  }, [services]);

  const contextValue = useMemo<AuthContextValue>(
    () => ({
      ...value,
      reload,
      setProfile: (profile: CurrentProfile) => setValue((current) =>
        current.profile?.id === profile.id && current.profile.role === profile.role
          ? { ...current, profile }
          : current
      ),
      setFarm: (farm: Farm) => setValue((current) => {
        if (current.profile && current.profile.id !== farm.profile_id) return current;
        return { ...current, farm, profile: current.profile && farm.contact_person
          ? { ...current.profile, name: farm.contact_person } : current.profile };
      }),
      signOut,
      markJustSignedUp: () =>
        setValue((current) => ({ ...current, justSignedUp: true })),
      finishWelcome: () =>
        setValue((current) => ({ ...current, justSignedUp: false })),
      clearPasswordReset: () =>
        setValue((current) => ({ ...current, passwordResetPending: false })),
      deleteAccount,
    }),
    [deleteAccount, reload, signOut, value]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);

  if (!value) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }

  return value;
}
