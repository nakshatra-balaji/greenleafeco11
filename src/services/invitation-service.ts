import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { isAppError, mapError, mapFunctionError } from '@/services/errors';

export type InvitationRole = 'reviewer' | 'admin';

// Emailed by the server, or a link for the administrator to send themselves.
// One or the other: a new link cancels the last one.
export type InvitationDelivery = 'email' | 'link';

export interface SendInvitationInput {
  email: string;
  name: string;
  role: InvitationRole;
  delivery: InvitationDelivery;
}

export type InvitationResult =
  | { delivery: 'email' }
  // The link signs in whoever opens it: show it, never log or store it.
  | { delivery: 'link'; inviteLink: string };

export interface InvitationCredentials {
  accessToken: string;
  refreshToken: string;
}

type InvitationServiceClient = {
  auth: Pick<typeof supabase.auth, 'setSession' | 'updateUser'>;
  functions: Pick<typeof supabase.functions, 'invoke'>;
  rpc: typeof supabase.rpc;
};

const invalidInvitationError: AppError = {
  code: 'VALIDATION_FAILED',
  message: 'This invitation link is invalid or has expired.',
  retryable: false,
};

export function createInvitationService(client: InvitationServiceClient) {
  // Has the server email the invitation, or create its link for the
  // administrator to pass on.
  async function sendInvitation(input: SendInvitationInput): Promise<InvitationResult> {
    let result;

    try {
      result = await client.functions.invoke('invite-user', { body: input });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      throw await mapFunctionError(
        result.error,
        'Invitations are temporarily unavailable. Please try again.'
      );
    }

    const data = (typeof result.data === 'object' && result.data !== null ? result.data : {}) as {
      status?: unknown;
      invite_link?: unknown;
    };

    if (input.delivery === 'email' && data.status === 'sent') {
      return { delivery: 'email' };
    }

    if (
      input.delivery === 'link' &&
      data.status === 'link_created' &&
      typeof data.invite_link === 'string' &&
      data.invite_link.length > 0
    ) {
      return { delivery: 'link', inviteLink: data.invite_link };
    }

    throw mapError(new Error('The invitation function returned an unexpected response.'));
  }

  /**
   * Revokes a pending invitation (plan entry 8.3, api.md §6.10). The invitee
   * loses the role at once and their link stops working; the invitation is
   * kept, as revoked, and the email can be invited again. Revoking again
   * finishes switching the link off if that didn't complete. Refused for an
   * accepted or expired invitation, or one whose invitee has records that
   * must be kept (`INVALID_STATE_TRANSITION`, with the reason). Administrators
   * only.
   */
  async function revokeInvitation(invitationId: string): Promise<void> {
    const id = invitationId.trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw { code: 'VALIDATION_FAILED', message: 'Invitation ID is not valid.', fieldErrors: { invitationId: 'Invitation ID is not valid.' }, retryable: false } satisfies AppError;
    }

    let result;
    try {
      result = await client.functions.invoke('invite-user', { body: { action: 'revoke', invitationId: id.toLowerCase() } });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      throw await mapFunctionError(result.error, 'Invitations are temporarily unavailable. Please try again.');
    }

    const data = (typeof result.data === 'object' && result.data !== null ? result.data : {}) as { status?: unknown };
    if (data.status !== 'revoked') {
      throw mapError(new Error('The invitation function returned an unexpected response.'));
    }
  }

  function readInvitationLink(redirectUrl: string): InvitationCredentials {
    try {
      const url = new URL(redirectUrl);
      const fragment = new URLSearchParams(url.hash.slice(1));
      const accessToken = fragment.get('access_token');
      const refreshToken = fragment.get('refresh_token');

      if (
        fragment.has('error') ||
        fragment.get('type') !== 'invite' ||
        !accessToken ||
        !refreshToken
      ) {
        throw invalidInvitationError;
      }

      return { accessToken, refreshToken };
    } catch (error) {
      if (isAppError(error)) {
        throw error;
      }

      throw invalidInvitationError;
    }
  }

  // Signs the invitee in with the session from their invitation link, so the
  // accept screen can show their name and email before they set a password.
  async function openInvitation(credentials: InvitationCredentials): Promise<void> {
    let sessionResult;

    try {
      sessionResult = await client.auth.setSession({
        access_token: credentials.accessToken,
        refresh_token: credentials.refreshToken,
      });
    } catch (error) {
      throw mapError(error);
    }

    if (sessionResult.error) {
      throw mapError(sessionResult.error);
    }
  }

  // Sets the signed-in invitee's password, then marks their invitation
  // accepted. The invitation is completed only once the password is set.
  async function finishInvitation(password: string): Promise<void> {
    let passwordResult;

    try {
      passwordResult = await client.auth.updateUser({ password });
    } catch (error) {
      throw mapError(error);
    }

    if (passwordResult.error) {
      throw mapError(passwordResult.error);
    }

    let completionResult;

    try {
      completionResult = await client.rpc('complete_invitation');
    } catch (error) {
      throw mapError(error);
    }

    if (completionResult.error) {
      throw mapError(completionResult.error);
    }
  }

  async function invitationPending(): Promise<boolean> {
    let result;

    try {
      result = await client.rpc('invitation_pending');
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      throw mapError(result.error);
    }

    if (typeof result.data !== 'boolean') {
      throw mapError(new Error('invitation_pending returned a non-boolean value.'));
    }

    return result.data;
  }

  return {
    sendInvitation,
    revokeInvitation,
    readInvitationLink,
    openInvitation,
    finishInvitation,
    invitationPending,
  };
}

const defaultInvitationService = createInvitationService(supabase);

export const {
  sendInvitation,
  revokeInvitation,
  readInvitationLink,
  openInvitation,
  finishInvitation,
  invitationPending,
} =
  defaultInvitationService;
