export type InvitationRole = 'reviewer' | 'admin';

export interface InvitationRecord {
  id: string;
  email: string;
  role: InvitationRole;
  name: string;
  invited_by: string | null;
  expires_at: string;
  accepted_at: string | null;
}

export interface InviteUserDependencies {
  getCaller(authorization: string): Promise<{ id: string } | null>;
  getCallerRole(callerId: string): Promise<string | null>;
  getInvitation(email: string): Promise<InvitationRecord | null>;
  prepareInvitation(input: {
    email: string;
    role: InvitationRole;
    name: string;
    invitedBy: string;
  }): Promise<InvitationRecord>;
  generateInviteLink(input: {
    email: string;
    invitationId: string;
  }): Promise<string>;
  rollbackInvitation(
    invitationId: string,
    previousInvitation: InvitationRecord | null
  ): Promise<void>;
}

export interface InviteUserResult {
  status: number;
  body: Record<string, unknown>;
}

type ApiErrorCode =
  | 'AUTH_REQUIRED'
  | 'FORBIDDEN'
  | 'VALIDATION_FAILED'
  | 'CONFLICT'
  | 'UNAVAILABLE';

function failure(
  status: number,
  code: ApiErrorCode,
  message: string,
  retryable = false
): InviteUserResult {
  return {
    status,
    body: { error: { code, message, retryable } },
  };
}

function errorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return undefined;
  }

  return typeof error.code === 'string' ? error.code : undefined;
}

function mapPreparationError(error: unknown): InviteUserResult {
  switch (errorCode(error)) {
    case '42501':
      return failure(403, 'FORBIDDEN', 'You do not have permission to send invitations.');
    case '22023':
      return failure(400, 'VALIDATION_FAILED', 'Please check the invitation details.');
    case '23505':
      return failure(
        409,
        'CONFLICT',
        'This email already has an account or pending invitation.'
      );
    default:
      return failure(
        503,
        'UNAVAILABLE',
        'Invitations are temporarily unavailable. Please try again.',
        true
      );
  }
}

function parseInput(input: unknown):
  | { email: string; role: InvitationRole; name: string }
  | null {
  if (typeof input !== 'object' || input === null) {
    return null;
  }

  const value = input as Record<string, unknown>;
  const email = typeof value.email === 'string' ? value.email.trim().toLowerCase() : '';
  const name = typeof value.name === 'string' ? value.name.trim() : '';
  const role = value.role;

  if (
    !/^[^@\s]+@[^@\s]+$/.test(email) ||
    !name ||
    (role !== 'reviewer' && role !== 'admin')
  ) {
    return null;
  }

  return { email, name, role };
}

export async function inviteUser(
  input: unknown,
  authorization: string | null,
  dependencies: InviteUserDependencies
): Promise<InviteUserResult> {
  if (!authorization) {
    return failure(401, 'AUTH_REQUIRED', 'Please sign in to continue.');
  }

  let caller;

  try {
    caller = await dependencies.getCaller(authorization);
  } catch {
    return failure(401, 'AUTH_REQUIRED', 'Please sign in to continue.');
  }

  if (!caller) {
    return failure(401, 'AUTH_REQUIRED', 'Please sign in to continue.');
  }

  try {
    const role = await dependencies.getCallerRole(caller.id);

    if (role !== 'admin') {
      return failure(403, 'FORBIDDEN', 'You do not have permission to send invitations.');
    }
  } catch {
    return failure(
      503,
      'UNAVAILABLE',
      'Invitations are temporarily unavailable. Please try again.',
      true
    );
  }

  const invitation = parseInput(input);

  if (!invitation) {
    return failure(400, 'VALIDATION_FAILED', 'Please check the invitation details.');
  }

  let previousInvitation: InvitationRecord | null;
  let preparedInvitation: InvitationRecord;

  try {
    previousInvitation = await dependencies.getInvitation(invitation.email);
    preparedInvitation = await dependencies.prepareInvitation({
      ...invitation,
      invitedBy: caller.id,
    });
  } catch (error) {
    return mapPreparationError(error);
  }

  try {
    const inviteLink = await dependencies.generateInviteLink({
      email: invitation.email,
      invitationId: preparedInvitation.id,
    });

    return { status: 200, body: { invite_link: inviteLink } };
  } catch {
    try {
      await dependencies.rollbackInvitation(preparedInvitation.id, previousInvitation);
    } catch {
      // The response remains generic and never exposes server internals.
    }

    return failure(
      503,
      'UNAVAILABLE',
      'Invitations are temporarily unavailable. Please try again.',
      true
    );
  }
}
