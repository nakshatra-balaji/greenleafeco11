import { createInvitationService } from '@/services/invitation-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({
  supabase: {},
}));

describe('invitationService', () => {
  it('sends an invitation and returns its link', async () => {
    const fake = createFakeSupabaseClient();
    fake.functions.invoke.mockResolvedValue({
      data: { invite_link: 'https://example.com/invite' },
      error: null,
    });
    const service = createInvitationService(fake.client);

    await expect(
      service.sendInvitation({
        email: 'person@example.com',
        name: 'Pat Example',
        role: 'reviewer',
      })
    ).resolves.toBe('https://example.com/invite');
    expect(fake.functions.invoke).toHaveBeenCalledWith('invite-user', {
      body: {
        email: 'person@example.com',
        name: 'Pat Example',
        role: 'reviewer',
      },
    });
  });

  it('preserves a safe error returned by the invitation function', async () => {
    const fake = createFakeSupabaseClient();
    fake.functions.invoke.mockResolvedValue({
      data: null,
      error: {
        context: {
          json: jest.fn().mockResolvedValue({
            error: {
              code: 'CONFLICT',
              message: 'This email already has an account or pending invitation.',
              retryable: false,
            },
          }),
        },
      },
    });
    const service = createInvitationService(fake.client);

    await expect(
      service.sendInvitation({
        email: 'person@example.com',
        name: 'Pat Example',
        role: 'reviewer',
      })
    ).rejects.toMatchObject({ code: 'CONFLICT', retryable: false });
  });

  it('maps an unstructured function failure to unavailable', async () => {
    const fake = createFakeSupabaseClient();
    fake.functions.invoke.mockResolvedValue({
      data: null,
      error: { name: 'FunctionsFetchError', message: 'Function request failed' },
    });
    const service = createInvitationService(fake.client);

    await expect(
      service.sendInvitation({
        email: 'person@example.com',
        name: 'Pat Example',
        role: 'reviewer',
      })
    ).rejects.toEqual({
      code: 'UNAVAILABLE',
      message: 'Invitations are temporarily unavailable. Please try again.',
      retryable: true,
    });
  });

  it('reads invitation credentials from a valid redirect URL', () => {
    const fake = createFakeSupabaseClient();
    const service = createInvitationService(fake.client);

    expect(
      service.readInvitationLink(
        'http://localhost:8081/accept-invite#access_token=access&refresh_token=refresh&type=invite'
      )
    ).toEqual({ accessToken: 'access', refreshToken: 'refresh' });
  });

  it.each([
    'http://localhost:8081/accept-invite#error=access_denied&error_code=otp_expired',
    'http://localhost:8081/accept-invite#type=invite',
    'not a URL',
  ])('rejects an invalid invitation redirect', (redirectUrl) => {
    const fake = createFakeSupabaseClient();
    const service = createInvitationService(fake.client);

    expect(() => service.readInvitationLink(redirectUrl)).toThrow(
      expect.objectContaining({ code: 'VALIDATION_FAILED' })
    );
  });

  it('accepts an invitation in the required order', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.setSession.mockResolvedValue({ data: {}, error: null });
    fake.auth.updateUser.mockResolvedValue({ data: {}, error: null });
    fake.rpc.mockResolvedValue({ data: null, error: null });
    const service = createInvitationService(fake.client);

    await expect(
      service.acceptInvitation({
        accessToken: 'access',
        refreshToken: 'refresh',
        password: 'password123',
      })
    ).resolves.toBeUndefined();
    expect(fake.auth.setSession).toHaveBeenCalledWith({
      access_token: 'access',
      refresh_token: 'refresh',
    });
    expect(fake.auth.updateUser).toHaveBeenCalledWith({ password: 'password123' });
    expect(fake.rpc).toHaveBeenCalledWith('complete_invitation');
    expect(fake.auth.setSession.mock.invocationCallOrder[0]).toBeLessThan(
      fake.auth.updateUser.mock.invocationCallOrder[0]
    );
    expect(fake.auth.updateUser.mock.invocationCallOrder[0]).toBeLessThan(
      fake.rpc.mock.invocationCallOrder[0]
    );
  });

  it('does not complete an invitation when setting the password fails', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.setSession.mockResolvedValue({ data: {}, error: null });
    fake.auth.updateUser.mockResolvedValue({
      data: { user: null },
      error: { code: 'weak_password', message: 'Password is too weak' },
    });
    const service = createInvitationService(fake.client);

    await expect(
      service.acceptInvitation({
        accessToken: 'access',
        refreshToken: 'refresh',
        password: 'short',
      })
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    expect(fake.rpc).not.toHaveBeenCalled();
  });

  it('reports whether the current invitation is pending', async () => {
    const fake = createFakeSupabaseClient();
    fake.rpc.mockResolvedValue({ data: true, error: null });
    const service = createInvitationService(fake.client);

    await expect(service.invitationPending()).resolves.toBe(true);
    expect(fake.rpc).toHaveBeenCalledWith('invitation_pending');
  });
});
