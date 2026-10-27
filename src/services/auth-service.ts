import type { AuthChangeEvent, Session, Subscription, User } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';
import { mapError } from '@/services/errors';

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
    'signUp' | 'signInWithPassword' | 'signOut' | 'getSession' | 'onAuthStateChange'
  >;
  rpc: typeof supabase.rpc;
};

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
    adminExists,
  };
}

const defaultAuthService = createAuthService(supabase);

export const { signUp, signIn, signOut, getSession, onAuthChange, adminExists } =
  defaultAuthService;
