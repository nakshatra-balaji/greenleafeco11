/**
 * Client-side checks for the account forms, with the messages from ui-spec.md
 * §3.2. These are for user experience only; the server enforces its own rules.
 */

export const MIN_NAME_LENGTH = 2;
export const MIN_PASSWORD_LENGTH = 8;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type AccountFields = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
};

export type AccountField = keyof AccountFields;

export type AccountFieldErrors = Partial<Record<AccountField, string>>;

export function validateAccountFields(fields: AccountFields): AccountFieldErrors {
  const errors: AccountFieldErrors = {};

  if (fields.name.trim().length < MIN_NAME_LENGTH) {
    errors.name = 'Name must be at least 2 characters';
  }

  if (!EMAIL_PATTERN.test(fields.email.trim())) {
    errors.email = 'Please enter a valid email address';
  }

  if (fields.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = 'Password must be at least 8 characters';
  }

  if (fields.confirmPassword.length === 0 || fields.confirmPassword !== fields.password) {
    errors.confirmPassword = "Passwords don't match";
  }

  return errors;
}
