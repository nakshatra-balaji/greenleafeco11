import { deleteAccount, type DeleteAccountDependencies } from './handler';

function createDependencies(): jest.Mocked<DeleteAccountDependencies> {
  return {
    getCaller: jest.fn().mockResolvedValue({ id: 'user-id', email: 'person@example.com' }),
    checkPassword: jest.fn().mockResolvedValue(true),
    deleteAccountData: jest.fn().mockResolvedValue(undefined),
    deleteLogin: jest.fn().mockResolvedValue(undefined),
  };
}

const input = { password: 'correct horse battery' };

describe('delete-account Edge Function', () => {
  it('checks the password, deletes the account’s data, then its login', async () => {
    const dependencies = createDependencies();
    const order: string[] = [];
    dependencies.checkPassword.mockImplementation(async () => { order.push('password'); return true; });
    dependencies.deleteAccountData.mockImplementation(async () => { order.push('data'); });
    dependencies.deleteLogin.mockImplementation(async () => { order.push('login'); });

    await expect(deleteAccount(input, 'Bearer token', dependencies)).resolves.toEqual({
      status: 200,
      body: { status: 'deleted' },
    });
    expect(dependencies.checkPassword).toHaveBeenCalledWith({
      userId: 'user-id',
      email: 'person@example.com',
      password: 'correct horse battery',
    });
    expect(dependencies.deleteAccountData).toHaveBeenCalledWith('user-id');
    expect(dependencies.deleteLogin).toHaveBeenCalledWith('user-id');
    expect(order).toEqual(['password', 'data', 'login']);
  });

  it.each([
    ['no authorization header', null, null],
    ['a token that names nobody', 'Bearer token', null],
  ])('asks to sign in with %s', async (_label, authorization, caller) => {
    const dependencies = createDependencies();
    dependencies.getCaller.mockResolvedValue(caller);

    const result = await deleteAccount(input, authorization, dependencies);

    expect(result.status).toBe(401);
    expect(result.body).toEqual({
      error: { code: 'AUTH_REQUIRED', message: 'Please sign in to continue.', retryable: false },
    });
    expect(dependencies.deleteAccountData).not.toHaveBeenCalled();
  });

  it('asks to sign in when the caller can’t be read', async () => {
    const dependencies = createDependencies();
    dependencies.getCaller.mockRejectedValue(new Error('network'));

    await expect(deleteAccount(input, 'Bearer token', dependencies)).resolves.toMatchObject({ status: 401 });
  });

  it.each([[{}], [{ password: '' }], [{ password: 42 }], [null]])('needs a password: %p', async (body) => {
    const dependencies = createDependencies();

    const result = await deleteAccount(body, 'Bearer token', dependencies);

    expect(result).toEqual({
      status: 400,
      body: {
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Enter your password to delete your account.',
          retryable: false,
          fieldErrors: { password: 'Enter your password.' },
        },
      },
    });
    expect(dependencies.checkPassword).not.toHaveBeenCalled();
  });

  it('refuses a wrong password and deletes nothing', async () => {
    const dependencies = createDependencies();
    dependencies.checkPassword.mockResolvedValue(false);

    const result = await deleteAccount(input, 'Bearer token', dependencies);

    expect(result).toEqual({
      status: 400,
      body: {
        error: {
          code: 'VALIDATION_FAILED',
          message: "That password isn't right.",
          retryable: false,
          fieldErrors: { password: "That password isn't right." },
        },
      },
    });
    expect(dependencies.deleteAccountData).not.toHaveBeenCalled();
    expect(dependencies.deleteLogin).not.toHaveBeenCalled();
  });

  it('reports Supabase’s sign-in rate limit', async () => {
    const dependencies = createDependencies();
    dependencies.checkPassword.mockRejectedValue({ status: 429, code: 'over_request_rate_limit' });

    const result = await deleteAccount(input, 'Bearer token', dependencies);

    expect(result.status).toBe(429);
    expect(result.body).toMatchObject({ error: { code: 'RATE_LIMITED', retryable: true } });
    expect(dependencies.deleteAccountData).not.toHaveBeenCalled();
  });

  it('is unavailable when the password can’t be checked', async () => {
    const dependencies = createDependencies();
    dependencies.checkPassword.mockRejectedValue(new Error('network'));

    const result = await deleteAccount(input, 'Bearer token', dependencies);

    expect(result.status).toBe(503);
    expect(result.body).toMatchObject({ error: { code: 'UNAVAILABLE', retryable: true } });
    expect(dependencies.deleteAccountData).not.toHaveBeenCalled();
  });

  it('shows the database’s reason when the account has to stay, and keeps the login', async () => {
    const dependencies = createDependencies();
    dependencies.deleteAccountData.mockRejectedValue({
      code: '55000',
      message: "You're the only administrator, so your account can't be deleted. Invite another administrator first",
    });

    const result = await deleteAccount(input, 'Bearer token', dependencies);

    expect(result).toEqual({
      status: 409,
      body: {
        error: {
          code: 'INVALID_STATE_TRANSITION',
          message: "You're the only administrator, so your account can't be deleted. Invite another administrator first.",
          retryable: false,
        },
      },
    });
    expect(dependencies.deleteLogin).not.toHaveBeenCalled();
  });

  it('finishes an earlier try: with the data already gone, it deletes the login', async () => {
    const dependencies = createDependencies();
    dependencies.deleteAccountData.mockRejectedValue({ code: 'P0002', message: 'Account not found' });

    await expect(deleteAccount(input, 'Bearer token', dependencies)).resolves.toEqual({
      status: 200,
      body: { status: 'deleted' },
    });
    expect(dependencies.deleteLogin).toHaveBeenCalledWith('user-id');
  });

  it('is unavailable when the database fails, and keeps the login', async () => {
    const dependencies = createDependencies();
    dependencies.deleteAccountData.mockRejectedValue({ code: '08006', message: 'connection failure' });

    const result = await deleteAccount(input, 'Bearer token', dependencies);

    expect(result.status).toBe(503);
    expect(result.body).toMatchObject({
      error: { code: 'UNAVAILABLE', message: "Your account couldn't be deleted right now. Please try again.", retryable: true },
    });
    expect(dependencies.deleteLogin).not.toHaveBeenCalled();
  });

  it('says to try again when only the login is left', async () => {
    const dependencies = createDependencies();
    dependencies.deleteLogin.mockRejectedValue({ status: 500, message: 'Database error deleting user' });

    const result = await deleteAccount(input, 'Bearer token', dependencies);

    expect(result.status).toBe(503);
    expect(result.body).toMatchObject({
      error: {
        code: 'UNAVAILABLE',
        message: "Your account's information was deleted, but its sign-in couldn't be removed yet. Please try again to finish.",
        retryable: true,
      },
    });
  });

  it('counts a login that’s already gone as done', async () => {
    const dependencies = createDependencies();
    dependencies.deleteLogin.mockRejectedValue({ status: 404, code: 'user_not_found' });

    await expect(deleteAccount(input, 'Bearer token', dependencies)).resolves.toEqual({
      status: 200,
      body: { status: 'deleted' },
    });
  });

  it('never puts the password in a response', async () => {
    const dependencies = createDependencies();
    dependencies.checkPassword.mockResolvedValue(false);

    const result = await deleteAccount(input, 'Bearer token', dependencies);

    expect(JSON.stringify(result)).not.toContain('correct horse battery');
  });
});
