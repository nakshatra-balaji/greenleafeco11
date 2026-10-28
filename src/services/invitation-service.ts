import { supabase } from '@/lib/supabase';
import type { AppError } from '@/services/errors';
import { mapError } from '@/services/errors';

export type InvitationRole = 'reviewer' | 'admin';

export interface SendInvitationInput {
  email: string;
  name: string;
  role: InvitationRole;
}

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

function isAppError(value: unknown): value is AppError {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const error = value as Partial<AppError>;
  return (
    typeof error.code === 'string' &&
    typeof error.message === 'string' &&
    typeof error.retryable === 'boolean'
  );
}

async function mapFunctionError(error: unknown): Promise<AppError> {
  if (typeof error === 'object' && error !== null && 'context' in error) {
    const context = error.context;

    if (
      typeof context === 'object' &&
      context !== null &&
      'json' in context &&
      typeof context.json === 'function'
    ) {
      try {
        const body = await context.json();
        const candidate =
          typeof body === 'object' && body !== null && 'error' in body ? body.error : body;

        if (isAppError(candidate)) {
          return candidate;
        }
      } catch {
        // Fall through to the shared safe error mapping.
      }
    }
  }

  return {
    code: 'UNAVAILABLE',
    message: 'Invitations are temporarily unavailable. Please try again.',
    retryable: true,
  };
}

export function createInvitationService(client: InvitationServiceClient) {
  async function sendInvitation(input: SendInvitationInput): Promise<string> {
    let result;

    try {
      result = await client.functions.invoke('invite-user', { body: input });
    } catch (error) {
      throw mapError(error);
    }

    if (result.error) {
      throw await mapFunctionError(result.error);
    }

    if (
      typeof result.data !== 'object' ||
      result.data === null ||
      !('invite_link' in result.data) ||
      typeof result.data.invite_link !== 'string'
    ) {
      throw mapError(new Error('The invitation function returned no link.'));
    }

    return result.data.invite_link;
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
    readInvitationLink,
    openInvitation,
    finishInvitation,
    invitationPending,
  };
}

const defaultInvitationService = createInvitationService(supabase);

export const {
  sendInvitation,
  readInvitationLink,
  openInvitation,
  finishInvitation,
  invitationPending,
} =
  defaultInvitationService;
