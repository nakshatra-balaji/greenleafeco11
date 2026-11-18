import { createInvitationService } from '@/services/invitation-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({
  supabase: {},
}));

describe('invitationService', () => {
  describe('revokeInvitation', () => {
    const INVITATION_ID = '0f8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a34';

    it('asks the invite function to revoke it', async () => {
      const fake = createFakeSupabaseClient();
      fake.functions.invoke.mockResolvedValue({ data: { status: 'revoked' }, error: null });
      await expect(createInvitationService(fake.client).revokeInvitation(` ${INVITATION_ID.toUpperCase()} `)).resolves.toBeUndefined();
      expect(fake.functions.invoke).toHaveBeenCalledWith('invite-user', { body: { action: 'revoke', invitationId: INVITATION_ID } });
    });

    it("passes on the function's reason it can't be revoked", async () => {
      const fake = createFakeSupabaseClient();
      fake.functions.invoke.mockResolvedValue({
        data: null,
        error: { context: { json: jest.fn().mockResolvedValue({ error: {
          code: 'INVALID_STATE_TRANSITION', message: "This invitation has expired, so it already grants nothing.", retryable: false,
        } }) } },
      });
      await expect(createInvitationService(fake.client).revokeInvitation(INVITATION_ID)).rejects.toEqual({
        code: 'INVALID_STATE_TRANSITION', message: 'This invitation has expired, so it already grants nothing.', retryable: false,
      });
    });

    it('refuses a bad ID before calling, and an unexpected answer after', async () => {
      const fake = createFakeSupabaseClient();
      const service = createInvitationService(fake.client);
      await expect(service.revokeInvitation('invitation-1')).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
      expect(fake.functions.invoke).not.toHaveBeenCalled();
      fake.functions.invoke.mockResolvedValue({ data: { status: 'sent' }, error: null });
      await expect(service.revokeInvitation(INVITATION_ID)).rejects.toMatchObject({ code: 'UNKNOWN' });
    });
  });

  it('has the server email an invitation', async () => {
    const fake = createFakeSupabaseClient();
    fake.functions.invoke.mockResolvedValue({
      data: { status: 'sent' },
      error: null,
    });
    const service = createInvitationService(fake.client);

    await expect(
      service.sendInvitation({
        email: 'person@example.com',
        name: 'Pat Example',
        role: 'reviewer',
        delivery: 'email',
      })
    ).resolves.toEqual({ delivery: 'email' });
    expect(fake.functions.invoke).toHaveBeenCalledWith('invite-user', {
      body: {
        email: 'person@example.com',
        name: 'Pat Example',
        role: 'reviewer',
        delivery: 'email',
      },
    });
  });

  it('creates an invitation link for the admin to pass on', async () => {
    const fake = createFakeSupabaseClient();
    fake.functions.invoke.mockResolvedValue({
      data: { status: 'link_created', invite_link: 'https://example.com/invite' },
      error: null,
    });
    const service = createInvitationService(fake.client);

    await expect(
      service.sendInvitation({
        email: 'person@example.com',
        name: 'Pat Example',
        role: 'admin',
        delivery: 'link',
      })
    ).resolves.toEqual({ delivery: 'link', inviteLink: 'https://example.com/invite' });
    expect(fake.functions.invoke).toHaveBeenCalledWith('invite-user', {
      body: expect.objectContaining({ delivery: 'link' }),
    });
  });

  it.each([
    ['a link when the email was asked for', 'email', { status: 'link_created', invite_link: 'https://example.com/invite' }],
    ['no link when a link was asked for', 'link', { status: 'sent' }],
  ] as const)('rejects a reply with %s', async (_description, delivery, data) => {
    const fake = createFakeSupabaseClient();
    fake.functions.invoke.mockResolvedValue({ data, error: null });
    const service = createInvitationService(fake.client);

    await expect(
      service.sendInvitation({ email: 'person@example.com', name: 'Pat Example', role: 'reviewer', delivery })
    ).rejects.toMatchObject({ code: 'UNKNOWN' });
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
        delivery: 'email',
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
        delivery: 'email',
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

  it("opens an invitation by signing in with the link's session", async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.setSession.mockResolvedValue({ data: {}, error: null });
    const service = createInvitationService(fake.client);

    await expect(
      service.openInvitation({ accessToken: 'access', refreshToken: 'refresh' })
    ).resolves.toBeUndefined();
    expect(fake.auth.setSession).toHaveBeenCalledWith({
      access_token: 'access',
      refresh_token: 'refresh',
    });
    expect(fake.auth.updateUser).not.toHaveBeenCalled();
  });

  it('reports a link whose session is rejected', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.setSession.mockResolvedValue({
      data: {},
      error: { code: 'session_not_found', message: 'Session not found' },
    });
    const service = createInvitationService(fake.client);

    await expect(
      service.openInvitation({ accessToken: 'access', refreshToken: 'refresh' })
    ).rejects.toMatchObject({ code: expect.any(String) });
  });

  it('finishes an invitation by setting the password, then completing it', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.updateUser.mockResolvedValue({ data: {}, error: null });
    fake.rpc.mockResolvedValue({ data: null, error: null });
    const service = createInvitationService(fake.client);

    await expect(service.finishInvitation('password123')).resolves.toBeUndefined();
    expect(fake.auth.updateUser).toHaveBeenCalledWith({ password: 'password123' });
    expect(fake.rpc).toHaveBeenCalledWith('complete_invitation');
    expect(fake.auth.updateUser.mock.invocationCallOrder[0]).toBeLessThan(
      fake.rpc.mock.invocationCallOrder[0]
    );
  });

  it('does not complete an invitation when setting the password fails', async () => {
    const fake = createFakeSupabaseClient();
    fake.auth.updateUser.mockResolvedValue({
      data: { user: null },
      error: { code: 'weak_password', message: 'Password is too weak' },
    });
    const service = createInvitationService(fake.client);

    await expect(service.finishInvitation('short')).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    });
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
