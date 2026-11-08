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
