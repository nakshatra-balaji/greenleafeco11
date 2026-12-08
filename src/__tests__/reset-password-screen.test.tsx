import { Text } from 'react-native';
import { userEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import ResetPasswordScreen from '@/app/(public)/reset-password';
import type { AuthContextValue } from '@/hooks/use-auth';
import { finishPasswordReset, openPasswordReset } from '@/services/auth-service';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/hooks/use-theme', () => ({ useTheme: () => jest.requireActual('@/constants/theme').Colors.light }));
jest.mock('@/services/auth-service', () => ({
  openPasswordReset: jest.fn(),
  finishPasswordReset: jest.fn(),
}));

const mockAuth: Pick<
  AuthContextValue,
  'status' | 'session' | 'profile' | 'passwordResetPending' | 'clearPasswordReset'
> = {
  status: 'signedOut',
  session: null,
  profile: null,
  passwordResetPending: false,
  clearPasswordReset: jest.fn(),
};

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => mockAuth,
}));

const mockOpen = jest.mocked(openPasswordReset);
const mockFinish = jest.mocked(finishPasswordReset);

const LINK = '/reset-password?token_hash=hash-123&type=recovery';

function signedInFromLink() {
  Object.assign(mockAuth, {
    status: 'signedIn',
    session: { access_token: 'access', user: { email: 'maria@farm.com' } },
    profile: { id: 'member-id', name: 'Maria', role: 'community_member' },
    passwordResetPending: true,
  });
}

async function renderReset(initialUrl = LINK) {
  const router = renderRouter(
    {
      'reset-password': ResetPasswordScreen,
      'forgot-password': () => <Text>Forgot stub</Text>,
    },
    { initialUrl },
  );
  await router;
  return { router };
}

beforeEach(() => {
  Object.assign(mockAuth, {
    status: 'signedOut',
    session: null,
    profile: null,
    passwordResetPending: false,
  });
  jest.mocked(mockAuth.clearPasswordReset).mockReset();
  mockOpen.mockReset();
  mockFinish.mockReset();
});

describe('ResetPasswordScreen (opening the link)', () => {
  it("signs the person in with the link's one-time code", async () => {
    mockOpen.mockReturnValue(new Promise(() => {}));
    await renderReset();

    expect(await screen.findByText('Loading…')).toBeOnTheScreen();
    expect(mockOpen).toHaveBeenCalledTimes(1);
    expect(mockOpen).toHaveBeenCalledWith('hash-123');
  });

  it.each([
    ['no code', '/reset-password'],
    ['a link of another kind', '/reset-password?token_hash=hash-123&type=signup'],
  ])('shows the invalid-link state for %s', async (_label, url) => {
    const { router } = await renderReset(url);

    expect(await screen.findByText('This reset link is invalid or has expired.')).toBeOnTheScreen();
    expect(mockOpen).not.toHaveBeenCalled();

    await userEvent.setup().press(screen.getByRole('button', { name: 'Send a new link' }));
    expect(await screen.findByText('Forgot stub')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/forgot-password');
  });

  it('shows the invalid-link state when the code is refused', async () => {
    mockOpen.mockRejectedValue({ code: 'UNKNOWN', message: 'x', retryable: false });
    await renderReset();

    expect(await screen.findByText('This reset link is invalid or has expired.')).toBeOnTheScreen();
  });
});

describe('ResetPasswordScreen (choosing a password)', () => {
  it("shows the account's locked email and doesn't use the code again", async () => {
    signedInFromLink();
    await renderReset();

    expect(await screen.findByLabelText('Email Address')).toHaveProp('value', 'maria@farm.com');
    expect(screen.getByLabelText('Email Address')).toHaveProp('editable', false);
    expect(screen.getByRole('button', { name: 'Save password' })).toBeDisabled();
    expect(mockOpen).not.toHaveBeenCalled();
  });

  it('keeps Save off until the passwords are long enough and match', async () => {
    signedInFromLink();
    await renderReset();
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('New Password'), 'short');
    await user.type(screen.getByLabelText('Confirm Password'), 'short');
    expect(screen.getByRole('button', { name: 'Save password' })).toBeDisabled();

    await user.clear(screen.getByLabelText('New Password'));
    await user.type(screen.getByLabelText('New Password'), 'password123');
    await user.clear(screen.getByLabelText('Confirm Password'));
    await user.type(screen.getByLabelText('Confirm Password'), 'password124');
    expect(screen.getByRole('button', { name: 'Save password' })).toBeDisabled();
  });

  it('saves the password and lets the routing rules open home', async () => {
    signedInFromLink();
    mockFinish.mockResolvedValue(undefined);
    await renderReset();
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('New Password'), 'password123');
    await user.type(screen.getByLabelText('Confirm Password'), 'password123');
    await user.press(screen.getByRole('button', { name: 'Save password' }));

    expect(mockFinish).toHaveBeenCalledWith('password123');
    await waitFor(() => expect(mockAuth.clearPasswordReset).toHaveBeenCalledTimes(1));
  });

  it('shows the error and stays when the password is refused', async () => {
    signedInFromLink();
    mockFinish.mockRejectedValue({
      code: 'VALIDATION_FAILED',
      message: 'Choose a password different from your current one.',
      retryable: false,
    });
    await renderReset();
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('New Password'), 'password123');
    await user.type(screen.getByLabelText('Confirm Password'), 'password123');
    await user.press(screen.getByRole('button', { name: 'Save password' }));

    expect(
      await screen.findByText('Choose a password different from your current one.')
    ).toBeOnTheScreen();
    expect(mockAuth.clearPasswordReset).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Save password' })).toBeEnabled();
  });
});
