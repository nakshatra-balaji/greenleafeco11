import { Text } from 'react-native';
import { userEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import ForgotPasswordScreen from '@/app/(public)/forgot-password';
import { requestPasswordReset } from '@/services/auth-service';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/hooks/use-theme', () => ({ useTheme: () => jest.requireActual('@/constants/theme').Colors.light }));
jest.mock('@/services/auth-service', () => ({ requestPasswordReset: jest.fn() }));

const mockRequest = jest.mocked(requestPasswordReset);

async function renderForgot() {
  const router = renderRouter(
    { 'forgot-password': ForgotPasswordScreen, login: () => <Text>Login stub</Text> },
    { initialUrl: '/forgot-password' },
  );
  await router;
  return { router };
}

beforeEach(() => mockRequest.mockReset());

it('asks for a valid email before sending', async () => {
  await renderForgot();
  const user = userEvent.setup();

  expect(await screen.findByRole('header', { name: 'Reset your password' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Send reset link' })).toBeDisabled();

  await user.type(screen.getByLabelText('Email Address'), 'not-an-email');
  await user.press(screen.getByRole('header', { name: 'Reset your password' }));
  expect(screen.getByRole('button', { name: 'Send reset link' })).toBeDisabled();
  expect(mockRequest).not.toHaveBeenCalled();
});

it('sends the link and confirms without saying whether the account exists', async () => {
  mockRequest.mockResolvedValue(undefined);
  const { router } = await renderForgot();
  const user = userEvent.setup();

  await user.type(await screen.findByLabelText('Email Address'), ' maria@farm.com ');
  await user.press(screen.getByRole('button', { name: 'Send reset link' }));

  expect(mockRequest).toHaveBeenCalledWith('maria@farm.com');
  expect(await screen.findByRole('header', { name: 'Check your email' })).toBeOnTheScreen();
  expect(screen.getByText(/If there's an account for maria@farm\.com/)).toBeOnTheScreen();

  await user.press(screen.getByRole('button', { name: 'Back to log in' }));
  expect(await screen.findByText('Login stub')).toBeOnTheScreen();
  expect(router.getPathname()).toBe('/login');
});

it('shows a failure and lets the person try again', async () => {
  mockRequest.mockRejectedValueOnce({
    code: 'RATE_LIMITED',
    message: 'Too many attempts. Please wait and try again.',
    retryable: true,
  });
  await renderForgot();
  const user = userEvent.setup();

  await user.type(await screen.findByLabelText('Email Address'), 'maria@farm.com');
  await user.press(screen.getByRole('button', { name: 'Send reset link' }));

  expect(await screen.findByText('Too many attempts. Please wait and try again.')).toBeOnTheScreen();
  expect(screen.queryByRole('header', { name: 'Check your email' })).toBeNull();

  mockRequest.mockResolvedValueOnce(undefined);
  await user.press(screen.getByRole('button', { name: 'Send reset link' }));
  expect(await screen.findByRole('header', { name: 'Check your email' })).toBeOnTheScreen();
});
