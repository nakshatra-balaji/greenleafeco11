export function createFakeSupabaseClient() {
  const query = {
    select: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    eq: jest.fn(),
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

  const client = {
    auth,
    rpc,
    functions,
    from: jest.fn(() => query),
  };

  return {
    client,
    auth,
    query,
    rpc,
    functions,
    subscription,
  };
}

export type FakeSupabaseClient = ReturnType<
  typeof createFakeSupabaseClient
>;
