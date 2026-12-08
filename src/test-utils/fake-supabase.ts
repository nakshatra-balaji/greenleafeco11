import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database';

export function createFakeSupabaseClient() {
  const query = {
    select: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    eq: jest.fn(),
    neq: jest.fn(),
    in: jest.fn(),
    gte: jest.fn(),
    order: jest.fn(),
    limit: jest.fn(),
    single: jest.fn(),
    maybeSingle: jest.fn(),
  };

  // Supabase query methods are chainable:
  // supabase.from('profiles').select(...).eq(...).single()
  query.select.mockReturnValue(query);
  query.insert.mockReturnValue(query);
  query.update.mockReturnValue(query);
  query.delete.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.neq.mockReturnValue(query);
  query.in.mockReturnValue(query);
  query.gte.mockReturnValue(query);
  query.order.mockReturnValue(query);
  query.limit.mockReturnValue(query);

  const subscription = {
    id: 'fake-auth-subscription',
    callback: jest.fn(),
    unsubscribe: jest.fn(),
  };

  const auth = {
    signUp: jest.fn(),
    signInWithPassword: jest.fn(),
    signOut: jest.fn(),
    getSession: jest.fn(),
    getUser: jest.fn(),
    setSession: jest.fn(),
    updateUser: jest.fn(),
    resetPasswordForEmail: jest.fn(),
    verifyOtp: jest.fn(),
    onAuthStateChange: jest.fn(() => ({
      data: {
        subscription,
      },
    })),
  };

  const rpc = jest.fn();

  const functions = {
    invoke: jest.fn(),
  };

  // One fake bucket stands in for all of them; check which bucket was asked
  // for with storage.from.
  const bucket = {
    uploadToSignedUrl: jest.fn(),
    createSignedUrls: jest.fn(),
  };

  const storage = {
    from: jest.fn(() => bucket),
  };

  const from = jest.fn(() => query);
  const client = {
    auth,
    rpc,
    functions,
    storage,
    from,
  } as unknown as SupabaseClient<Database>;

  return {
    client,
    auth,
    query,
    rpc,
    functions,
    storage,
    bucket,
    from,
    subscription,
  };
}

export type FakeSupabaseClient = ReturnType<
  typeof createFakeSupabaseClient
>;
