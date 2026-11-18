import {
  inviteUser,
  type InvitationRecord,
  type InviteUserDependencies,
} from './handler';

const preparedInvitation: InvitationRecord = {
  id: 'invitation-id',
  email: 'person@example.com',
  role: 'reviewer',
  name: 'Pat Example',
  invited_by: 'admin-id',
  expires_at: '2026-10-28T12:00:00Z',
  accepted_at: null,
  revoked_at: null,
};

function createDependencies(): jest.Mocked<InviteUserDependencies> {
  return {
    getCaller: jest.fn().mockResolvedValue({ id: 'admin-id' }),
    getCallerRole: jest.fn().mockResolvedValue('admin'),
    getInvitation: jest.fn().mockResolvedValue(null),
    prepareInvitation: jest.fn().mockResolvedValue(preparedInvitation),
    sendInvitationEmail: jest.fn().mockResolvedValue(undefined),
    generateInviteLink: jest.fn().mockResolvedValue('https://example.com/invite'),
    rollbackInvitation: jest.fn().mockResolvedValue(undefined),
    revokeInvitation: jest.fn().mockResolvedValue('login-id'),
    deleteLogin: jest.fn().mockResolvedValue(undefined),
  };
}

const validInput = {
  email: ' Person@Example.com ',
  role: 'reviewer',
  name: ' Pat Example ',
};

describe('invite-user Edge Function', () => {
  it('authenticates an admin and emails the invitation', async () => {
    const dependencies = createDependencies();

    await expect(inviteUser(validInput, 'Bearer token', dependencies)).resolves.toEqual({
      status: 200,
      body: { status: 'sent' },
    });
    expect(dependencies.prepareInvitation).toHaveBeenCalledWith({
      email: 'person@example.com',
      role: 'reviewer',
      name: 'Pat Example',
      invitedBy: 'admin-id',
    });
    expect(dependencies.sendInvitationEmail).toHaveBeenCalledWith({
      email: 'person@example.com',
      invitationId: 'invitation-id',
    });
    expect(dependencies.generateInviteLink).not.toHaveBeenCalled();
  });

  it('emails the invitation when asked to explicitly', async () => {
    const dependencies = createDependencies();

    await expect(
      inviteUser({ ...validInput, delivery: 'email' }, 'Bearer token', dependencies)
    ).resolves.toEqual({ status: 200, body: { status: 'sent' } });
  });

  it('creates a link for the admin to pass on instead of emailing it', async () => {
    const dependencies = createDependencies();

    await expect(
      inviteUser({ ...validInput, delivery: 'link' }, 'Bearer token', dependencies)
    ).resolves.toEqual({
      status: 200,
      body: { status: 'link_created', invite_link: 'https://example.com/invite' },
    });
    expect(dependencies.generateInviteLink).toHaveBeenCalledWith({
      email: 'person@example.com',
      invitationId: 'invitation-id',
    });
    expect(dependencies.sendInvitationEmail).not.toHaveBeenCalled();
  });

  it('never returns the link when the invitation is emailed', async () => {
    const dependencies = createDependencies();

    const result = await inviteUser(validInput, 'Bearer token', dependencies);

    expect(Object.keys(result.body)).toEqual(['status']);
  });

  it('requires a signed-in caller', async () => {
    const dependencies = createDependencies();

    await expect(inviteUser(validInput, null, dependencies)).resolves.toMatchObject({
      status: 401,
      body: { error: { code: 'AUTH_REQUIRED' } },
    });
    expect(dependencies.prepareInvitation).not.toHaveBeenCalled();
  });

  it('forbids a caller whose database profile is not an admin', async () => {
    const dependencies = createDependencies();
    dependencies.getCallerRole.mockResolvedValue('community_member');

    await expect(
      inviteUser(validInput, 'Bearer token', dependencies)
    ).resolves.toMatchObject({
      status: 403,
      body: { error: { code: 'FORBIDDEN' } },
    });
  });

  it.each([
    { ...validInput, email: 'invalid' },
    { ...validInput, name: '   ' },
    { ...validInput, role: 'farm' },
    { ...validInput, delivery: 'sms' },
  ])('rejects invalid invitation input', async (input) => {
    const dependencies = createDependencies();

    await expect(inviteUser(input, 'Bearer token', dependencies)).resolves.toMatchObject({
      status: 400,
      body: { error: { code: 'VALIDATION_FAILED' } },
    });
    expect(dependencies.prepareInvitation).not.toHaveBeenCalled();
  });

  it('maps a duplicate invitation to conflict without internal details', async () => {
    const dependencies = createDependencies();
    dependencies.prepareInvitation.mockRejectedValue({
      code: '23505',
      message: 'duplicate key value violates unique constraint invitations_email_key',
    });

    const result = await inviteUser(validInput, 'Bearer token', dependencies);

    expect(result).toMatchObject({
      status: 409,
      body: { error: { code: 'CONFLICT' } },
    });
    expect(JSON.stringify(result.body)).not.toContain('invitations_email_key');
  });

  it('rolls back a newly prepared invitation when the email cannot be sent', async () => {
    const dependencies = createDependencies();
    dependencies.sendInvitationEmail.mockRejectedValue({ status: 500, message: 'Error sending invite email' });

    await expect(
      inviteUser(validInput, 'Bearer token', dependencies)
    ).resolves.toMatchObject({
      status: 503,
      body: { error: { code: 'UNAVAILABLE', retryable: true } },
    });
    expect(dependencies.rollbackInvitation).toHaveBeenCalledWith('invitation-id', null);
  });

  it('passes the previous invitation to rollback during a failed resend', async () => {
    const dependencies = createDependencies();
    const previousInvitation = {
      ...preparedInvitation,
      role: 'admin' as const,
      name: 'Previous Name',
      expires_at: '2026-10-26T12:00:00Z',
    };
    dependencies.getInvitation.mockResolvedValue(previousInvitation);
    dependencies.sendInvitationEmail.mockRejectedValue(new Error('Auth unavailable'));

    await inviteUser(validInput, 'Bearer token', dependencies);

    expect(dependencies.rollbackInvitation).toHaveBeenCalledWith(
      'invitation-id',
      previousInvitation
    );
  });

  it('refuses an address whose account Supabase already counts as confirmed, and rolls back', async () => {
    const dependencies = createDependencies();
    dependencies.sendInvitationEmail.mockRejectedValue({
      status: 422,
      code: 'email_exists',
      message: 'A user with this email address has already been registered',
    });

    const result = await inviteUser(validInput, 'Bearer token', dependencies);

    expect(result).toEqual({
      status: 409,
      body: { error: { code: 'CONFLICT', message: 'This email already has an account.', retryable: false } },
    });
    expect(JSON.stringify(result.body)).not.toContain('registered');
    expect(dependencies.rollbackInvitation).toHaveBeenCalledWith('invitation-id', null);
  });

  it('rolls back when a link cannot be created', async () => {
    const dependencies = createDependencies();
    dependencies.generateInviteLink.mockRejectedValue(new Error('Auth unavailable'));

    await expect(
      inviteUser({ ...validInput, delivery: 'link' }, 'Bearer token', dependencies)
    ).resolves.toMatchObject({ status: 503, body: { error: { code: 'UNAVAILABLE', retryable: true } } });
    expect(dependencies.rollbackInvitation).toHaveBeenCalledWith('invitation-id', null);
  });

  it('refuses a link for an address Supabase already counts as confirmed', async () => {
    const dependencies = createDependencies();
    dependencies.generateInviteLink.mockRejectedValue({ status: 422, code: 'email_exists', message: 'registered' });

    await expect(
      inviteUser({ ...validInput, delivery: 'link' }, 'Bearer token', dependencies)
    ).resolves.toMatchObject({ status: 409, body: { error: { code: 'CONFLICT' } } });
  });

  it('suggests a link when the project cannot email that address yet, and rolls back', async () => {
    const dependencies = createDependencies();
    dependencies.sendInvitationEmail.mockRejectedValue({
      status: 400,
      code: 'email_address_not_authorized',
      message: 'Email address not authorized',
    });

    const result = await inviteUser(validInput, 'Bearer token', dependencies);

    expect(result).toEqual({
      status: 422,
      body: {
        error: {
          code: 'VALIDATION_FAILED',
          message:
            "Invitations can't be emailed to this address yet. Create an invite link and send it to them instead.",
          retryable: false,
        },
      },
    });
    expect(dependencies.rollbackInvitation).toHaveBeenCalledWith('invitation-id', null);
  });

  it.each([
    ['its status', { status: 429, message: 'Too many requests' }],
    ['its code', { code: 'over_email_send_rate_limit', message: 'Email rate limit exceeded' }],
  ])('reports Supabase\'s email rate limit, recognized by %s, as retryable, and rolls back', async (_description, error) => {
    const dependencies = createDependencies();
    dependencies.sendInvitationEmail.mockRejectedValue(error);

    const result = await inviteUser(validInput, 'Bearer token', dependencies);

    expect(result).toEqual({
      status: 429,
      body: {
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many emails have been sent recently. Please wait a while and try again.',
          retryable: true,
        },
      },
    });
    expect(dependencies.rollbackInvitation).toHaveBeenCalledWith('invitation-id', null);
  });

  describe('revoking a pending invitation', () => {
    const INVITATION_ID = '0f8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a34';
    const revoke = { action: 'revoke', invitationId: ` ${INVITATION_ID.toUpperCase()} ` };

    it('revokes it, then deletes the invitee\'s login so the link stops working', async () => {
      const dependencies = createDependencies();

      await expect(inviteUser(revoke, 'Bearer token', dependencies)).resolves.toEqual({ status: 200, body: { status: 'revoked' } });
      expect(dependencies.revokeInvitation).toHaveBeenCalledWith({ invitationId: INVITATION_ID, revokedBy: 'admin-id' });
      expect(dependencies.deleteLogin).toHaveBeenCalledWith('login-id');
      expect(dependencies.revokeInvitation.mock.invocationCallOrder[0]).toBeLessThan(dependencies.deleteLogin.mock.invocationCallOrder[0]);
      expect(dependencies.prepareInvitation).not.toHaveBeenCalled();
    });

    it('has nothing to delete for an invitation with no login', async () => {
      const dependencies = createDependencies();
      dependencies.revokeInvitation.mockResolvedValue(null);
      await expect(inviteUser(revoke, 'Bearer token', dependencies)).resolves.toMatchObject({ status: 200 });
      expect(dependencies.deleteLogin).not.toHaveBeenCalled();
    });

    it('treats a login that\'s already gone as done', async () => {
      const dependencies = createDependencies();
      dependencies.deleteLogin.mockRejectedValue({ status: 404, code: 'user_not_found' });
      await expect(inviteUser(revoke, 'Bearer token', dependencies)).resolves.toEqual({ status: 200, body: { status: 'revoked' } });
    });

    it('says to try again when the login can\'t be deleted yet', async () => {
      const dependencies = createDependencies();
      dependencies.deleteLogin.mockRejectedValue({ status: 500, message: 'Database error deleting user' });
      await expect(inviteUser(revoke, 'Bearer token', dependencies)).resolves.toEqual({
        status: 503,
        body: { error: { code: 'UNAVAILABLE', message: expect.stringMatching(/Revoke it again to finish/), retryable: true } },
      });
    });

    it('refuses anyone but an administrator, and checks the request first', async () => {
      const notAdmin = createDependencies();
      notAdmin.getCallerRole.mockResolvedValue('reviewer');
      await expect(inviteUser(revoke, 'Bearer token', notAdmin)).resolves.toMatchObject({
        status: 403, body: { error: { code: 'FORBIDDEN', message: 'You do not have permission to revoke invitations.' } },
      });
      expect(notAdmin.revokeInvitation).not.toHaveBeenCalled();

      await expect(inviteUser(revoke, null, createDependencies())).resolves.toMatchObject({ status: 401 });

      const bad = createDependencies();
      await expect(inviteUser({ action: 'revoke', invitationId: 'invitation-1' }, 'Bearer token', bad)).resolves.toMatchObject({
        status: 400, body: { error: { code: 'VALIDATION_FAILED' } },
      });
      expect(bad.revokeInvitation).not.toHaveBeenCalled();
    });

    it.each([
      ['42501', 403, 'FORBIDDEN', 'You do not have permission to revoke invitations.'],
      ['P0002', 404, 'NOT_FOUND', "This invitation couldn't be found."],
      ['55000', 409, 'INVALID_STATE_TRANSITION', "This invitation has been accepted, so it can't be revoked."],
    ])('maps the database\'s %s', async (code, status, appCode, message) => {
      const dependencies = createDependencies();
      dependencies.revokeInvitation.mockRejectedValue({ code, message: "This invitation has been accepted, so it can't be revoked" });
      await expect(inviteUser(revoke, 'Bearer token', dependencies)).resolves.toEqual({
        status, body: { error: { code: appCode, message, retryable: false } },
      });
      expect(dependencies.deleteLogin).not.toHaveBeenCalled();
    });
  });
});
