export type InvitationRole = 'reviewer' | 'admin';

// How the invitation reaches the invitee: Supabase emails it, or the sending
// administrator gets the link to pass on. Supabase keeps one live link per
// invitee, so an invitation can't be both: a new link cancels the last one.
export type InvitationDelivery = 'email' | 'link';

export interface InvitationRecord {
  id: string;
  email: string;
  role: InvitationRole;
  name: string;
  invited_by: string | null;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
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
  // Has Supabase create the invitation link and email it. Throws Supabase's
  // error, which may be its email rate limit.
  sendInvitationEmail(input: {
    email: string;
    invitationId: string;
  }): Promise<void>;
  // Has Supabase create the invitation link without emailing it.
  generateInviteLink(input: {
    email: string;
    invitationId: string;
  }): Promise<string>;
  rollbackInvitation(
    invitationId: string,
    previousInvitation: InvitationRecord | null
  ): Promise<void>;
  // Marks a pending invitation revoked and deletes the invitee's profile, in
  // one transaction (revoke_invitation). Returns the invitee's login to
  // delete, or null. Throws the database's error.
  revokeInvitation(input: { invitationId: string; revokedBy: string }): Promise<string | null>;
  // Deletes a login through Supabase's admin API, so its link stops working.
  deleteLogin(userId: string): Promise<void>;
}

export interface InviteUserResult {
  status: number;
  body: Record<string, unknown>;
}

type ApiErrorCode =
  | 'AUTH_REQUIRED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION_FAILED'
  | 'CONFLICT'
  | 'INVALID_STATE_TRANSITION'
  | 'RATE_LIMITED'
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

// Supabase's email rate limit: 30 emails an hour by default with an email
// provider, and 2 with its built-in server (docs/dependencies.md).
function isEmailRateLimit(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const value = error as { status?: unknown; code?: unknown };
  return value.status === 429 || value.code === 'over_email_send_rate_limit';
}

// Supabase won't invite an address whose account is already confirmed, which
// includes an invitee who opened their link but never set a password.
function isConfirmedAccount(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const value = error as { status?: unknown; code?: unknown };
  return value.status === 422 || value.code === 'email_exists' || value.code === 'user_already_exists';
}

// Supabase's built-in email server delivers only to the project's team
// members, so other addresses need an email provider, or a link.
function isUnauthorizedAddress(error: unknown): boolean {
  return errorCode(error) === 'email_address_not_authorized';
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

function errorMessage(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('message' in error)) {
    return undefined;
  }

  return typeof error.message === 'string' ? error.message : undefined;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A revoke request: { action: 'revoke', invitationId }.
function parseRevoke(input: unknown): { invitationId: string } | null {
  if (typeof input !== 'object' || input === null) {
    return null;
  }

  const value = input as Record<string, unknown>;
  const invitationId = typeof value.invitationId === 'string' ? value.invitationId.trim() : '';
  return UUID_PATTERN.test(invitationId) ? { invitationId: invitationId.toLowerCase() } : null;
}

function isRevoke(input: unknown): boolean {
  return typeof input === 'object' && input !== null && (input as Record<string, unknown>).action === 'revoke';
}

// Supabase's admin API answers 404 for a login that's already gone.
function isMissingLogin(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const value = error as { status?: unknown; code?: unknown };
  return value.status === 404 || value.code === 'user_not_found';
}

// Revoking a pending invitation (admin and volunteering plan entry 8.3): the
// database marks it revoked and deletes the invitee's profile together, so
// they lose the role at once, then the login goes, so the link stops
// working. Repeating it finishes a deletion that failed.
async function revokeInvitation(
  input: unknown,
  callerId: string,
  dependencies: InviteUserDependencies
): Promise<InviteUserResult> {
  const request = parseRevoke(input);

  if (!request) {
    return failure(400, 'VALIDATION_FAILED', 'Please choose an invitation to revoke.');
  }

  let loginId: string | null;

  try {
    loginId = await dependencies.revokeInvitation({
      invitationId: request.invitationId,
      revokedBy: callerId,
    });
  } catch (error) {
    switch (errorCode(error)) {
      case '42501':
        return failure(403, 'FORBIDDEN', 'You do not have permission to revoke invitations.');
      case 'P0002':
        return failure(404, 'NOT_FOUND', "This invitation couldn't be found.");
      case '55000':
        // The database says which rule applies, written to be shown:
        // accepted, expired, or the invitee has records to keep.
        return failure(
          409,
          'INVALID_STATE_TRANSITION',
          `${errorMessage(error) ?? 'This invitation can\'t be revoked'}.`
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

  if (loginId) {
    try {
      await dependencies.deleteLogin(loginId);
    } catch (error) {
      if (!isMissingLogin(error)) {
        // The invitee has already lost the role; only the link is left.
        return failure(
          503,
          'UNAVAILABLE',
          "The invitation was revoked, but its link couldn't be switched off yet. Revoke it again to finish.",
          true
        );
      }
    }
  }

  return { status: 200, body: { status: 'revoked' } };
}

function parseInput(input: unknown):
  | { email: string; role: InvitationRole; name: string; delivery: InvitationDelivery }
  | null {
  if (typeof input !== 'object' || input === null) {
    return null;
  }

  const value = input as Record<string, unknown>;
  const email = typeof value.email === 'string' ? value.email.trim().toLowerCase() : '';
  const name = typeof value.name === 'string' ? value.name.trim() : '';
  const role = value.role;
  // Emailed unless the administrator asks for a link.
  const delivery = value.delivery === undefined ? 'email' : value.delivery;

  if (
    !/^[^@\s]+@[^@\s]+$/.test(email) ||
    !name ||
    (role !== 'reviewer' && role !== 'admin') ||
    (delivery !== 'email' && delivery !== 'link')
  ) {
    return null;
  }

  return { email, name, role, delivery };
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
      return failure(
        403,
        'FORBIDDEN',
        isRevoke(input)
          ? 'You do not have permission to revoke invitations.'
          : 'You do not have permission to send invitations.'
      );
    }
  } catch {
    return failure(
      503,
      'UNAVAILABLE',
      'Invitations are temporarily unavailable. Please try again.',
      true
    );
  }

  if (isRevoke(input)) {
    return revokeInvitation(input, caller.id, dependencies);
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
      email: invitation.email,
      role: invitation.role,
      name: invitation.name,
      invitedBy: caller.id,
    });
  } catch (error) {
    return mapPreparationError(error);
  }

  const target = { email: invitation.email, invitationId: preparedInvitation.id };

  try {
    if (invitation.delivery === 'link') {
      // The link signs in whoever opens it: it goes only to the sending
      // administrator, and is never logged.
      const inviteLink = await dependencies.generateInviteLink(target);
      return { status: 200, body: { status: 'link_created', invite_link: inviteLink } };
    }

    await dependencies.sendInvitationEmail(target);
    return { status: 200, body: { status: 'sent' } };
  } catch (error) {
    // Without the email or link, the invitation would block the address for
    // 24 hours.
    try {
      await dependencies.rollbackInvitation(preparedInvitation.id, previousInvitation);
    } catch {
      // The response remains generic and never exposes server internals.
    }

    if (isConfirmedAccount(error)) {
      return failure(409, 'CONFLICT', 'This email already has an account.');
    }

    if (isUnauthorizedAddress(error)) {
      return failure(
        422,
        'VALIDATION_FAILED',
        "Invitations can't be emailed to this address yet. Create an invite link and send it to them instead."
      );
    }

    if (isEmailRateLimit(error)) {
      return failure(
        429,
        'RATE_LIMITED',
        'Too many emails have been sent recently. Please wait a while and try again.',
        true
      );
    }

    return failure(
      503,
      'UNAVAILABLE',
      'Invitations are temporarily unavailable. Please try again.',
      true
    );
  }
}
