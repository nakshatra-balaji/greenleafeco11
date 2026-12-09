export type AppErrorCode =
    | 'AUTH_REQUIRED'
    | 'FORBIDDEN'
    | 'NOT_FOUND'
    | 'VALIDATION_FAILED'
    | 'CONFLICT'
    | 'CAPACITY_REACHED'
    | 'INVALID_STATE_TRANSITION'
    | 'FILE_REJECTED'
    | 'RATE_LIMITED'
    | 'UNAVAILABLE'
    | 'UNKNOWN';

export interface AppError {
    code: AppErrorCode;
    message: string;
    fieldErrors?: Record<string, string>;
    retryable: boolean;
}

export function isAppError(error: unknown): error is AppError {
    if (typeof error !== 'object' || error === null) {
        return false;
    }

    const value = error as Record<string, unknown>;

    return (
        typeof value.code === 'string' &&
        typeof value.message === 'string' &&
        typeof value.retryable === 'boolean'
    );
}

type ErrorDetails = {
    code?: string;
    details?: string;
    message?: string;
    name?: string;
    status?: number;
};

function getErrorDetails(error: unknown): ErrorDetails {
    if (typeof error !== 'object' || error === null) {
        return {};
    }

    const value = error as Record<string, unknown>;

    return {
        code: typeof value.code === 'string' ? value.code : undefined,
        details: typeof value.details === 'string' ? value.details : undefined,
        message: typeof value.message === 'string' ? value.message : undefined,
        name: typeof value.name === 'string' ? value.name : undefined,
        status: typeof value.status === 'number' ? value.status : undefined,
    };
}

function isNetworkError(details: ErrorDetails): boolean {
    const message = details.message?.toLowerCase() ?? '';

    return (
        details.name === 'TypeError' ||
        details.code === 'ECONNREFUSED' ||
        details.code === 'ECONNRESET' ||
        details.code === 'ETIMEDOUT' ||
        message.includes('network request failed') ||
        message.includes('failed to fetch') ||
        message.includes('fetch failed')
    );
}

export function mapError(error: unknown): AppError {
    const details = getErrorDetails(error);

    switch (details.code) {
        case 'invalid_credentials':
            return {
                code: 'VALIDATION_FAILED',
                message: 'Incorrect email or password. Please try again.',
                retryable: false,
            };

        case 'email_exists':
        case 'user_already_exists':
        case 'conflict':
        case '23505':
            return {
                code: 'CONFLICT',
                message: 'An account or record with these details already exists.',
                retryable: false,
            };

        case 'validation_failed':
        case 'weak_password':
        case 'email_address_invalid':
        case '22023':
        // Database check constraint failed, a value isn't one of an enum's values,
        // or a date is badly written or impossible, such as 2026-02-30.
        case '23514':
        case '22P02':
        case '22007':
        case '22008':
            return {
                code: 'VALIDATION_FAILED',
                message: 'Please check the information you entered.',
                retryable: false,
            };

        // A password reset to the account's current password.
        case 'same_password':
            return {
                code: 'VALIDATION_FAILED',
                message: 'Choose a password different from your current one.',
                retryable: false,
            };

        case 'session_not_found':
        case 'session_expired':
        case 'refresh_token_not_found':
        case 'refresh_token_already_used':
        case 'bad_jwt':
        case 'no_authorization':
            return {
                code: 'AUTH_REQUIRED',
                message: 'Please sign in to continue.',
                retryable: false,
            };

        case 'not_admin':
        case '42501':
            return {
                code: 'FORBIDDEN',
                message: 'You do not have permission to perform this action.',
                retryable: false,
            };

        case 'user_not_found':
        case 'PGRST116':
            return {
                code: 'NOT_FOUND',
                message: 'The requested record could not be found.',
                retryable: false,
            };

        // A full volunteer opportunity (join_volunteer_opportunity).
        case 'GL001':
            return {
                code: 'CAPACITY_REACHED',
                message: 'This opportunity is full.',
                retryable: false,
            };

        // The terms changed since the version a member accepted
        // (join_volunteer_opportunity).
        case 'GL002':
            return {
                code: 'CONFLICT',
                message: 'The terms have changed. Review them and try again.',
                retryable: false,
            };

        // A product that's sold out, or has fewer left than asked for
        // (exchange_tokens_for_product). How many are left isn't said.
        case 'GL003':
            return {
                code: 'CAPACITY_REACHED',
                message: 'This product is sold out.',
                retryable: false,
            };

        // Too few tokens at the farm. The database's message says how many
        // more are needed, from the member's own balance.
        case 'GL004':
            return {
                code: 'INVALID_STATE_TRANSITION',
                message: details.message?.startsWith('You need ')
                    ? `${details.message}.`
                    : 'You don’t have enough tokens for this.',
                retryable: false,
            };

        // The farm changed the price after the member saw it; nothing was spent.
        case 'GL005':
            return {
                code: 'CONFLICT',
                message: details.message?.startsWith('The price has changed')
                    ? `${details.message}. Check it and try again.`
                    : 'The price has changed. Check it and try again.',
                retryable: false,
            };

        case '55000':
            return {
                code: 'INVALID_STATE_TRANSITION',
                message: 'This action is not available in the current state.',
                retryable: false,
            };

        case 'over_request_rate_limit':
        case 'over_email_send_rate_limit':
        case 'over_sms_send_rate_limit':
            return {
                code: 'RATE_LIMITED',
                message: 'Too many attempts. Please wait and try again.',
                retryable: true,
            };

        case 'request_timeout':
        case 'hook_timeout':
        case 'hook_timeout_after_retry':
            return {
                code: 'UNAVAILABLE',
                message: 'The service is temporarily unavailable. Please try again.',
                retryable: true,
            };
    }

    if (details.status === 429) {
        return {
            code: 'RATE_LIMITED',
            message: 'Too many attempts. Please wait and try again.',
            retryable: true,
        };
    }

    if (isNetworkError(details) || (details.status !== undefined && details.status >= 500)) {
        return {
            code: 'UNAVAILABLE',
            message: 'Unable to connect. Check your connection and try again.',
            retryable: true,
        };
    }

    return {
        code: 'UNKNOWN',
        message: 'Something went wrong. Please try again.',
        retryable: false,
    };
}

// An Edge Function's error. The function's own response carries a safe
// application error ({ error: { code, message, retryable } }), which is kept;
// anything else, such as a network failure, is reported as unavailable with
// the given message.
export async function mapFunctionError(
    error: unknown,
    unavailableMessage: string
): Promise<AppError> {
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
                    typeof body === 'object' && body !== null && 'error' in body
                        ? body.error
                        : body;

                if (isAppError(candidate)) {
                    return candidate;
                }
            } catch {
                // Fall through to the safe default.
            }
        }
    }

    return { code: 'UNAVAILABLE', message: unavailableMessage, retryable: true };
}
