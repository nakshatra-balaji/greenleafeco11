// Deleting your own account (api.md §3.2; decisions 2026-12-07). The caller
// confirms their password. The database then deletes their profile and
// everything that hangs off it in one transaction, blanking the audit log's
// copies of what it deleted (delete_account), and their login goes last,
// through Supabase's admin API, as revoking an invitation does. Repeating it
// finishes a deletion whose last step failed.

export interface DeleteAccountDependencies {
  // The signed-in caller, from their access token, or null.
  getCaller(): Promise<{ id: string; email: string | null } | null>;
  // Whether the password is the caller's, checked by signing in with it apart
  // from their session. Throws Supabase's error for anything but a wrong
  // password, which may be its rate limit.
  checkPassword(input: { userId: string; email: string; password: string }): Promise<boolean>;
  // delete_account(): deletes the profile and what hangs off it. Throws the
  // database's error.
  deleteAccountData(profileId: string): Promise<void>;
  // Deletes the login through Supabase's admin API.
  deleteLogin(userId: string): Promise<void>;
}

export interface DeleteAccountResult {
  status: number;
  body: Record<string, unknown>;
}

type ApiErrorCode =
  | 'AUTH_REQUIRED'
  | 'VALIDATION_FAILED'
  | 'INVALID_STATE_TRANSITION'
  | 'RATE_LIMITED'
  | 'UNAVAILABLE';

const UNAVAILABLE_MESSAGE = "Your account couldn't be deleted right now. Please try again.";

function failure(
  status: number,
  code: ApiErrorCode,
  message: string,
  retryable = false,
  fieldErrors?: Record<string, string>
): DeleteAccountResult {
  return {
    status,
    body: { error: { code, message, retryable, ...(fieldErrors ? { fieldErrors } : {}) } },
  };
}

function errorField(error: unknown, field: 'code' | 'message' | 'status'): unknown {
  return typeof error === 'object' && error !== null && field in error
    ? (error as Record<string, unknown>)[field]
    : undefined;
}

function isRateLimit(error: unknown): boolean {
  const code = errorField(error, 'code');
  return errorField(error, 'status') === 429 || code === 'over_request_rate_limit';
}

// Supabase's admin API answers 404 for a login that's already gone.
function isMissingLogin(error: unknown): boolean {
  return errorField(error, 'status') === 404 || errorField(error, 'code') === 'user_not_found';
}

function parsePassword(input: unknown): string | null {
  if (typeof input !== 'object' || input === null) {
    return null;
  }

  const password = (input as Record<string, unknown>).password;
  return typeof password === 'string' && password.length > 0 ? password : null;
}

export async function deleteAccount(
  input: unknown,
  authorization: string | null,
  dependencies: DeleteAccountDependencies
): Promise<DeleteAccountResult> {
  if (!authorization) {
    return failure(401, 'AUTH_REQUIRED', 'Please sign in to continue.');
  }

  let caller;

  try {
    caller = await dependencies.getCaller();
  } catch {
    return failure(401, 'AUTH_REQUIRED', 'Please sign in to continue.');
  }

  if (!caller) {
    return failure(401, 'AUTH_REQUIRED', 'Please sign in to continue.');
  }

  const password = parsePassword(input);

  if (!password) {
    return failure(400, 'VALIDATION_FAILED', 'Enter your password to delete your account.', false, {
      password: 'Enter your password.',
    });
  }

  if (!caller.email) {
    return failure(503, 'UNAVAILABLE', UNAVAILABLE_MESSAGE, true);
  }

  // The password, so a phone left signed in, or a stolen session, can't
  // delete the account. The password itself is never logged.
  try {
    const correct = await dependencies.checkPassword({
      userId: caller.id,
      email: caller.email,
      password,
    });

    if (!correct) {
      return failure(400, 'VALIDATION_FAILED', "That password isn't right.", false, {
        password: "That password isn't right.",
      });
    }
  } catch (error) {
    if (isRateLimit(error)) {
      return failure(
        429,
        'RATE_LIMITED',
        'Too many attempts. Please wait a few minutes and try again.',
        true
      );
    }

    return failure(503, 'UNAVAILABLE', UNAVAILABLE_MESSAGE, true);
  }

  try {
    await dependencies.deleteAccountData(caller.id);
  } catch (error) {
    switch (errorField(error, 'code')) {
      case 'P0002':
        // Already deleted by an earlier try whose last step failed: only the
        // login is left.
        break;
      case '55000': {
        // The database says why, written to be shown: the last
        // administrator, or decisions that must be kept.
        const message = errorField(error, 'message');
        return failure(
          409,
          'INVALID_STATE_TRANSITION',
          typeof message === 'string' && message ? `${message}.` : "Your account can't be deleted."
        );
      }
      default:
        return failure(503, 'UNAVAILABLE', UNAVAILABLE_MESSAGE, true);
    }
  }

  try {
    await dependencies.deleteLogin(caller.id);
  } catch (error) {
    if (!isMissingLogin(error)) {
      // Everything else is already gone; only signing in with it is left.
      return failure(
        503,
        'UNAVAILABLE',
        "Your account's information was deleted, but its sign-in couldn't be removed yet. Please try again to finish.",
        true
      );
    }
  }

  return { status: 200, body: { status: 'deleted' } };
}
