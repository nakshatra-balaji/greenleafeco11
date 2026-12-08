import type { Session, User } from '@supabase/supabase-js';

import { createAuthService } from '@/services/auth-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({
  supabase: {},
}));

const user = { id: 'user-id' } as User;
const session = { access_token: 'access-token', user } as Session;

describe('authService', () => {
  it('signs in with email and password and returns the account', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.signInWithPassword.mockResolvedValue({
      data: { user, session },
      error: null,
    });
    const service = createAuthService(fake.client);

    await expect(
      service.signIn({ email: 'person@example.com', password: 'password123' })
    ).resolves.toEqual({ user, session });
    expect(fake.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'person@example.com',
      password: 'password123',
    });
  });

  it('maps incorrect credentials during sign-in', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.signInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: {
        code: 'invalid_credentials',
        message: 'Invalid login credentials',
      },
    });
    const service = createAuthService(fake.client);

    await expect(
      service.signIn({ email: 'person@example.com', password: 'wrong-password' })
    ).rejects.toEqual({
      code: 'VALIDATION_FAILED',
      message: 'Incorrect email or password. Please try again.',
      retryable: false,
    });
  });

  it('maps network failures during sign-in', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.signInWithPassword.mockRejectedValue(new TypeError('Network request failed'));
    const service = createAuthService(fake.client);

    await expect(
      service.signIn({ email: 'person@example.com', password: 'password123' })
    ).rejects.toEqual({
      code: 'UNAVAILABLE',
      message: 'Unable to connect. Check your connection and try again.',
      retryable: true,
    });
  });

  it('signs up a community member with consent metadata', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.signUp.mockResolvedValue({
      data: { user, session },
      error: null,
    });
    const service = createAuthService(fake.client);

    await expect(
      service.signUp({
        email: 'person@example.com',
        password: 'password123',
        name: 'Pat Example',
        role: 'community_member',
        consentVersion: 'consent-disclosures-v1',
      })
    ).resolves.toEqual({ user, session });
    expect(fake.auth.signUp).toHaveBeenCalledWith({
      email: 'person@example.com',
      password: 'password123',
      options: {
        data: {
          name: 'Pat Example',
          role: 'community_member',
          consent_version: 'consent-disclosures-v1',
        },
      },
    });
  });

  it('signs up the first administrator without consent metadata', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.signUp.mockResolvedValue({
      data: { user, session },
      error: null,
    });
    const service = createAuthService(fake.client);

    await service.signUp({
      email: 'admin@example.com',
      password: 'password123',
      name: 'Admin Example',
      role: 'admin',
    });

    expect(fake.auth.signUp).toHaveBeenCalledWith({
      email: 'admin@example.com',
      password: 'password123',
      options: {
        data: {
          name: 'Admin Example',
          role: 'admin',
        },
      },
    });
  });

  it('maps a duplicate email during sign-up', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: {
        code: 'email_exists',
        message: 'A user with this email already exists',
      },
    });
    const service = createAuthService(fake.client);

    await expect(
      service.signUp({
        email: 'person@example.com',
        password: 'password123',
        name: 'Pat Example',
        role: 'farm',
        consentVersion: 'consent-disclosures-v1',
      })
    ).rejects.toMatchObject({
      code: 'CONFLICT',
      retryable: false,
    });
  });

  it('signs out', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.signOut.mockResolvedValue({ error: null });
    const service = createAuthService(fake.client);

    await expect(service.signOut()).resolves.toBeUndefined();
    expect(fake.auth.signOut).toHaveBeenCalledTimes(1);
  });

  it('maps sign-out failures', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.signOut.mockResolvedValue({
      error: { code: 'session_not_found', message: 'Auth session missing' },
    });
    const service = createAuthService(fake.client);

    await expect(service.signOut()).rejects.toMatchObject({
      code: 'AUTH_REQUIRED',
      retryable: false,
    });
  });

  it('returns the current session', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.getSession.mockResolvedValue({
      data: { session },
      error: null,
    });
    const service = createAuthService(fake.client);

    await expect(service.getSession()).resolves.toBe(session);
    expect(fake.auth.getSession).toHaveBeenCalledTimes(1);
  });

  it('returns null when there is no current session', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.getSession.mockResolvedValue({
      data: { session: null },
      error: null,
    });
    const service = createAuthService(fake.client);

    await expect(service.getSession()).resolves.toBeNull();
  });

  it('maps failures while reading the current session', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.getSession.mockRejectedValue(new TypeError('Network request failed'));
    const service = createAuthService(fake.client);

    await expect(service.getSession()).rejects.toEqual({
      code: 'UNAVAILABLE',
      message: 'Unable to connect. Check your connection and try again.',
      retryable: true,
    });
  });

  it('maps an expired current session to authentication required', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.getSession.mockResolvedValue({
      data: { session: null },
      error: { code: 'session_expired', message: 'Session expired' },
    });
    const service = createAuthService(fake.client);

    await expect(service.getSession()).rejects.toEqual({
      code: 'AUTH_REQUIRED',
      message: 'Please sign in to continue.',
      retryable: false,
    });
  });

  it('checks whether an administrator exists', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValue({ data: true, error: null });
    const service = createAuthService(fake.client);

    await expect(service.adminExists()).resolves.toBe(true);
    expect(fake.rpc).toHaveBeenCalledWith('admin_exists');
  });

  it('maps failures from the administrator check', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValue({
      data: null,
      error: { code: '42501', message: 'permission denied' },
    });
    const service = createAuthService(fake.client);

    await expect(service.adminExists()).rejects.toMatchObject({
      code: 'FORBIDDEN',
      retryable: false,
    });
  });

  it('subscribes to authentication changes', () => {
    const fake = createFakeSupabaseClient();
    const service = createAuthService(fake.client);
    const callback = jest.fn();

    const result = service.onAuthChange(callback);

    expect(fake.auth.onAuthStateChange).toHaveBeenCalledWith(callback);
    expect(result).toBe(fake.subscription);
  });
});

describe('authService password reset', () => {
  it('emails a reset link to the trimmed address, leaving the link to the email template', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
    const service = createAuthService(fake.client);

    await expect(service.requestPasswordReset(' maria@farm.com ')).resolves.toBeUndefined();
    expect(fake.auth.resetPasswordForEmail).toHaveBeenCalledWith('maria@farm.com');
  });

  it("maps Supabase's email limit when asking for a reset link", async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.resetPasswordForEmail.mockResolvedValue({
      data: null,
      error: { code: 'over_email_send_rate_limit', status: 429, message: 'Rate limit' },
    });
    const service = createAuthService(fake.client);

    await expect(service.requestPasswordReset('maria@farm.com')).rejects.toEqual({
      code: 'RATE_LIMITED',
      message: 'Too many attempts. Please wait and try again.',
      retryable: true,
    });
  });

  it("opens the reset with the link's one-time code", async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.verifyOtp.mockResolvedValue({ data: { user, session }, error: null });
    const service = createAuthService(fake.client);

    await expect(service.openPasswordReset('hash-123')).resolves.toBeUndefined();
    expect(fake.auth.verifyOtp).toHaveBeenCalledWith({ token_hash: 'hash-123', type: 'recovery' });
  });

  it('rejects an expired or used reset link', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.verifyOtp.mockResolvedValue({
      data: { user: null, session: null },
      error: { code: 'otp_expired', status: 403, message: 'Email link is invalid or has expired' },
    });
    const service = createAuthService(fake.client);

    await expect(service.openPasswordReset('used-hash')).rejects.toMatchObject({ retryable: false });
  });

  it('saves the new password, then signs the account out everywhere else', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.updateUser.mockResolvedValue({ data: { user }, error: null });
    fake.auth.signOut.mockResolvedValue({ error: null });
    const service = createAuthService(fake.client);

    await expect(service.finishPasswordReset('new-password')).resolves.toBeUndefined();
    expect(fake.auth.updateUser).toHaveBeenCalledWith({ password: 'new-password' });
    expect(fake.auth.signOut).toHaveBeenCalledWith({ scope: 'others' });
    expect(fake.auth.updateUser.mock.invocationCallOrder[0]).toBeLessThan(
      fake.auth.signOut.mock.invocationCallOrder[0]
    );
  });

  it('keeps the other sessions when the new password is refused', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.updateUser.mockResolvedValue({
      data: { user: null },
      error: { code: 'same_password', status: 422, message: 'New password should be different' },
    });
    const service = createAuthService(fake.client);

    await expect(service.finishPasswordReset('old-password')).rejects.toEqual({
      code: 'VALIDATION_FAILED',
      message: 'Choose a password different from your current one.',
      retryable: false,
    });
    expect(fake.auth.signOut).not.toHaveBeenCalled();
  });

  it('still succeeds when signing out the other sessions fails', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.updateUser.mockResolvedValue({ data: { user }, error: null });
    fake.auth.signOut.mockRejectedValue(new TypeError('Network request failed'));
    const service = createAuthService(fake.client);

    await expect(service.finishPasswordReset('new-password')).resolves.toBeUndefined();
  });
});

describe('authService account deletion', () => {
  function functionError(error: Record<string, unknown>) {
    return { context: { json: jest.fn().mockResolvedValue({ error }) } };
  }

  it('asks the server to delete the account with the password, then clears this device’s session', async () => {
    const fake = createFakeSupabaseClient();
    const calls: string[] = [];
    fake.functions.invoke.mockImplementation(async () => {
      calls.push('delete');
      return { data: { status: 'deleted' }, error: null };
    });
    fake.auth.signOut.mockImplementation(async () => {
      calls.push('signOut');
      return { error: null };
    });
    const service = createAuthService(fake.client);

    await expect(service.deleteAccount('my password')).resolves.toBeUndefined();
    expect(fake.functions.invoke).toHaveBeenCalledWith('delete-account', { body: { password: 'my password' } });
    expect(fake.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(calls).toEqual(['delete', 'signOut']);
  });

  it('needs a password before asking the server', async () => {
    const fake = createFakeSupabaseClient();
    const service = createAuthService(fake.client);

    await expect(service.deleteAccount('')).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
      fieldErrors: { password: 'Enter your password.' },
    });
    expect(fake.functions.invoke).not.toHaveBeenCalled();
  });

  it('passes on a wrong password for the field, and stays signed in', async () => {
    const fake = createFakeSupabaseClient();
    fake.functions.invoke.mockResolvedValue({
      data: null,
      error: functionError({
        code: 'VALIDATION_FAILED',
        message: "That password isn't right.",
        retryable: false,
        fieldErrors: { password: "That password isn't right." },
      }),
    });
    const service = createAuthService(fake.client);

    await expect(service.deleteAccount('wrong')).rejects.toEqual({
      code: 'VALIDATION_FAILED',
      message: "That password isn't right.",
      retryable: false,
      fieldErrors: { password: "That password isn't right." },
    });
    expect(fake.auth.signOut).not.toHaveBeenCalled();
  });

  it('passes on the server’s reason when the account has to stay', async () => {
    const fake = createFakeSupabaseClient();
    fake.functions.invoke.mockResolvedValue({
      data: null,
      error: functionError({
        code: 'INVALID_STATE_TRANSITION',
        message: "You're the only administrator, so your account can't be deleted. Invite another administrator first.",
        retryable: false,
      }),
    });
    const service = createAuthService(fake.client);

    await expect(service.deleteAccount('my password')).rejects.toMatchObject({
      code: 'INVALID_STATE_TRANSITION',
      message: "You're the only administrator, so your account can't be deleted. Invite another administrator first.",
    });
    expect(fake.auth.signOut).not.toHaveBeenCalled();
  });

  it('is unavailable when the server can’t be read, or answers oddly', async () => {
    const fake = createFakeSupabaseClient();
    fake.functions.invoke.mockResolvedValueOnce({ data: null, error: new Error('Failed to send a request') });
    fake.functions.invoke.mockResolvedValueOnce({ data: { status: 'sent' }, error: null });
    const service = createAuthService(fake.client);

    await expect(service.deleteAccount('my password')).rejects.toEqual({
      code: 'UNAVAILABLE',
      message: "Your account couldn't be deleted right now. Please try again.",
      retryable: true,
    });
    await expect(service.deleteAccount('my password')).rejects.toMatchObject({ code: expect.any(String) });
    expect(fake.auth.signOut).not.toHaveBeenCalled();
  });

  it('counts the account as deleted even if clearing the session fails', async () => {
    const fake = createFakeSupabaseClient();
    fake.functions.invoke.mockResolvedValue({ data: { status: 'deleted' }, error: null });
    fake.auth.signOut.mockRejectedValue(new Error('storage unavailable'));
    const service = createAuthService(fake.client);

    await expect(service.deleteAccount('my password')).resolves.toBeUndefined();
  });
});
