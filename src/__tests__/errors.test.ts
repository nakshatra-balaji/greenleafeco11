import { mapError } from '@/services/errors';

describe('mapError', () => {
  it('maps invalid credentials to a validation error', () => {
    const result = mapError({
      code: 'invalid_credentials',
      message: 'Invalid login credentials',
      status: 400,
    });

    expect(result).toEqual({
      code: 'VALIDATION_FAILED',
      message: 'Incorrect email or password. Please try again.',
      retryable: false,
    });
  });

  it('maps PostgreSQL duplicate errors to conflict', () => {
    const result = mapError({
      code: '23505',
      message: 'duplicate key value violates unique constraint profiles_pkey',
    });

    expect(result).toEqual({
      code: 'CONFLICT',
      message: 'An account or record with these details already exists.',
      retryable: false,
    });

    // Confirm that internal database information is not exposed.
    expect(result.message).not.toContain('profiles_pkey');
    expect(result.message).not.toContain('duplicate key');
  });

  it.each([
    ['23514', 'new row for relation "products" violates check constraint "products_token_value_check"'],
    ['22P02', 'invalid input value for enum product_category: "gadgets"'],
    ['22007', 'invalid input syntax for type date: "not-a-date"'],
    ['22008', 'date/time field value out of range: "2026-02-30"'],
  ])('maps PostgreSQL %s (bad value) to a validation error without internal details', (code, message) => {
    const result = mapError({ code, message });

    expect(result).toEqual({
      code: 'VALIDATION_FAILED',
      message: 'Please check the information you entered.',
      retryable: false,
    });
    expect(result.message).not.toContain('products');
  });

  it('maps PostgreSQL permission errors to forbidden', () => {
    const result = mapError({
      code: '42501',
      message: 'permission denied for table profiles',
    });

    expect(result).toEqual({
      code: 'FORBIDDEN',
      message: 'You do not have permission to perform this action.',
      retryable: false,
    });

    expect(result.message).not.toContain('profiles');
    expect(result.message).not.toContain('permission denied');
  });

  it('maps a PostgreSQL invalid-state error to an invalid state transition', () => {
    expect(mapError({ code: '55000', message: 'internal state details' })).toEqual({
      code: 'INVALID_STATE_TRANSITION',
      message: 'This action is not available in the current state.',
      retryable: false,
    });
  });

  it('maps a full volunteer opportunity to capacity reached', () => {
    expect(mapError({ code: 'GL001', message: 'This opportunity is full' })).toEqual({
      code: 'CAPACITY_REACHED',
      message: 'This opportunity is full.',
      retryable: false,
    });
  });

  it('maps a redemption refused as sold out, short of tokens, or at a changed price', () => {
    expect(mapError({ code: 'GL003', message: 'Sold out' })).toEqual({
      code: 'CAPACITY_REACHED', message: 'This product is sold out.', retryable: false,
    });
    expect(mapError({ code: 'GL004', message: 'You need 2 more tokens' })).toEqual({
      code: 'INVALID_STATE_TRANSITION', message: 'You need 2 more tokens.', retryable: false,
    });
    expect(mapError({ code: 'GL005', message: 'The price has changed to 4 tokens' })).toEqual({
      code: 'CONFLICT', message: 'The price has changed to 4 tokens. Check it and try again.', retryable: false,
    });
    // Only the database's own wording is passed on.
    expect(mapError({ code: 'GL004', message: 'something else' }).message).toBe('You don’t have enough tokens for this.');
    expect(mapError({ code: 'GL005', message: 'something else' }).message).toBe('The price has changed. Check it and try again.');
  });

  it('maps network TypeErrors to unavailable', () => {
    const result = mapError(new TypeError('Network request failed'));

    expect(result).toEqual({
      code: 'UNAVAILABLE',
      message: 'Unable to connect. Check your connection and try again.',
      retryable: true,
    });
  });

  it('maps an unknown error to a safe generic error', () => {
    const result = mapError(
      new Error('Internal server details that should not reach the user')
    );

    expect(result).toEqual({
      code: 'UNKNOWN',
      message: 'Something went wrong. Please try again.',
      retryable: false,
    });

    expect(result.message).not.toContain('Internal server details');
  });
});
