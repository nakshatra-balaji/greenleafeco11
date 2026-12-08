import type { AuthChangeEvent, Session, Subscription, User } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError, mapFunctionError } from '@/services/errors';

export type SelfRegistrationRole = 'community_member' | 'farm';

export type SignUpInput =
  | {
      email: string;
      password: string;
      name: string;
      role: SelfRegistrationRole;
      consentVersion: string;
    }
  | {
      email: string;
      password: string;
      name: string;
      role: 'admin';
    };

export interface SignInInput {
  email: string;
  password: string;
}

export interface AuthenticatedAccount {
  user: User;
  session: Session | null;
}

export type AuthChangeCallback = (event: AuthChangeEvent, session: Session | null) => void;

type AuthServiceClient = {
  auth: Pick<
    typeof supabase.auth,
    | 'signUp'
    | 'signInWithPassword'
    | 'signOut'
    | 'getSession'
    | 'onAuthStateChange'
    | 'resetPasswordForEmail'
    | 'verifyOtp'
    | 'updateUser'
  >;
  functions: Pick<typeof supabase.functions, 'invoke'>;
  rpc: typeof supabase.rpc;
};

const DELETE_UNAVAILABLE = "Your account couldn't be deleted right now. Please try again.";

export function createAuthService(client: AuthServiceClient) {
  async function callSupabase<T>(operation: () => PromiseLike<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      throw mapError(error);
    }
  }

  async function signUp(input: SignUpInput): Promise<AuthenticatedAccount> {
    const metadata =
      input.role === 'admin'
        ? { name: input.name, role: input.role }
        : {
            name: input.name,
            role: input.role,
            consent_version: input.consentVersion,
          };

    const { data, error } = await callSupabase(() =>
      client.auth.signUp({
        email: input.email,
        password: input.password,
        options: { data: metadata },
      })
    );

    if (error) {
      throw mapError(error);
    }

    if (!data.user) {
      throw mapError(new Error('Sign-up completed without a user.'));
    }

    return {
      user: data.user,
      session: data.session,
    };
  }

  async function signIn(input: SignInInput): Promise<AuthenticatedAccount> {
    const { data, error } = await callSupabase(() =>
      client.auth.signInWithPassword({
        email: input.email,
        password: input.password,
      })
    );

    if (error) {
      throw mapError(error);
    }

    if (!data.user) {
      throw mapError(new Error('Sign-in completed without a user.'));
    }

    return {
      user: data.user,
      session: data.session,
    };
  }

  async function signOut(): Promise<void> {
    const { error } = await callSupabase(() => client.auth.signOut());

    if (error) {
      throw mapError(error);
    }
  }

  async function getSession(): Promise<Session | null> {
    const { data, error } = await callSupabase(() => client.auth.getSession());

    if (error) {
      throw mapError(error);
    }

    return data.session;
  }

  function onAuthChange(callback: AuthChangeCallback): Subscription {
    return client.auth.onAuthStateChange(callback).data.subscription;
  }

  // Emails a password reset link (api.md §3.1). Supabase answers the same way
  // whether or not the address has an account, so the result reveals nothing.
  // The link's address comes from the project's reset email template.
  async function requestPasswordReset(email: string): Promise<void> {
    const { error } = await callSupabase(() => client.auth.resetPasswordForEmail(email.trim()));

    if (error) {
      throw mapError(error);
    }
  }

  // Signs the person in with the one-time code from their reset link. Supabase
  // then reports a password recovery, and the routing rules keep them on the
  // reset screen until they choose a new password.
  async function openPasswordReset(tokenHash: string): Promise<void> {
    const { error } = await callSupabase(() =>
      client.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' })
    );

    if (error) {
      throw mapError(error);
    }
  }

  // Saves the new password, then signs the account out everywhere else, so a
  // session on a lost or shared device stops working.
  async function finishPasswordReset(password: string): Promise<void> {
    const { error } = await callSupabase(() => client.auth.updateUser({ password }));

    if (error) {
      throw mapError(error);
    }

    try {
      await client.auth.signOut({ scope: 'others' });
    } catch {
      // The password has changed either way; other sessions still expire.
    }
  }

  // Deletes the signed-in account (api.md §3.2): the delete-account Edge
  // Function checks the password, deletes everything the account owns, then
  // its login. This device's session is then cleared. Refused, with the
  // reason, for the last administrator or a reviewer or administrator whose
  // decisions must be kept (INVALID_STATE_TRANSITION).
  async function deleteAccount(password: string): Promise<void> {
    if (!password) {
      throw {
        code: 'VALIDATION_FAILED',
        message: 'Enter your password to delete your account.',
        fieldErrors: { password: 'Enter your password.' },
        retryable: false,
      } satisfies AppError;
    }

    let result;

    try {
      result = await client.functions.invoke('delete-account', { body: { password } });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      throw await mapFunctionError(result.error, DELETE_UNAVAILABLE);
    }

    const data = (typeof result.data === 'object' && result.data !== null ? result.data : {}) as {
      status?: unknown;
    };

    if (data.status !== 'deleted') {
      throw mapError(new Error('The delete-account function returned an unexpected response.'));
    }

    // The login is gone, so only this device's copy of the session is left.
    try {
      await client.auth.signOut({ scope: 'local' });
    } catch {
      // A leftover session has no profile, so the app signs it out on its
      // next start.
    }
  }

  async function adminExists(): Promise<boolean> {
    const { data, error } = await callSupabase(() => client.rpc('admin_exists'));

    if (error) {
      throw mapError(error);
    }

    if (typeof data !== 'boolean') {
      throw mapError(new Error('admin_exists returned a non-boolean value.'));
    }

    return data;
  }

  return {
    signUp,
    signIn,
    signOut,
    getSession,
    onAuthChange,
    requestPasswordReset,
    openPasswordReset,
    finishPasswordReset,
    deleteAccount,
    adminExists,
  };
}

const defaultAuthService = createAuthService(supabase);

export const {
  signUp,
  signIn,
  signOut,
  getSession,
  onAuthChange,
  requestPasswordReset,
  openPasswordReset,
  finishPasswordReset,
  deleteAccount,
  adminExists,
} = defaultAuthService;
