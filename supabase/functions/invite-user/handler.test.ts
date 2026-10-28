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
};

function createDependencies(): jest.Mocked<InviteUserDependencies> {
  return {
    getCaller: jest.fn().mockResolvedValue({ id: 'admin-id' }),
    getCallerRole: jest.fn().mockResolvedValue('admin'),
    getInvitation: jest.fn().mockResolvedValue(null),
    prepareInvitation: jest.fn().mockResolvedValue(preparedInvitation),
    generateInviteLink: jest.fn().mockResolvedValue('https://example.com/invite'),
    rollbackInvitation: jest.fn().mockResolvedValue(undefined),
  };
}

const validInput = {
  email: ' Person@Example.com ',
  role: 'reviewer',
  name: ' Pat Example ',
};

describe('invite-user Edge Function', () => {
  it('authenticates an admin and generates an invitation link', async () => {
    const dependencies = createDependencies();

    await expect(inviteUser(validInput, 'Bearer token', dependencies)).resolves.toEqual({
      status: 200,
      body: { invite_link: 'https://example.com/invite' },
    });
    expect(dependencies.prepareInvitation).toHaveBeenCalledWith({
      email: 'person@example.com',
      role: 'reviewer',
      name: 'Pat Example',
      invitedBy: 'admin-id',
    });
    expect(dependencies.generateInviteLink).toHaveBeenCalledWith({
      email: 'person@example.com',
      invitationId: 'invitation-id',
    });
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

  it('rolls back a newly prepared invitation when link generation fails', async () => {
    const dependencies = createDependencies();
    dependencies.generateInviteLink.mockRejectedValue(new Error('Auth unavailable'));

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
    dependencies.generateInviteLink.mockRejectedValue(new Error('Auth unavailable'));

    await inviteUser(validInput, 'Bearer token', dependencies);

    expect(dependencies.rollbackInvitation).toHaveBeenCalledWith(
      'invitation-id',
      previousInvitation
    );
  });
});
