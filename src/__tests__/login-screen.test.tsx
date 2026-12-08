import { fireEvent, render, screen } from '@testing-library/react-native';

import LoginScreen from '@/app/(public)/login';
import { signIn, signOut } from '@/services/auth-service';
import { getCurrentProfile } from '@/services/profile-service';

jest.mock('@/hooks/use-theme', () => ({ useTheme: () => jest.requireActual('@/constants/theme').Colors.light }));

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ canGoBack: () => false, replace: jest.fn(), push: mockPush }) }));
jest.mock('@/services/auth-service', () => ({ signIn: jest.fn(), signOut: jest.fn() }));
jest.mock('@/services/profile-service', () => ({ getCurrentProfile: jest.fn() }));

beforeEach(() => jest.resetAllMocks());

it('toggles password visibility without changing the value', async () => {
  await render(<LoginScreen />);
  await fireEvent.changeText(screen.getByLabelText('Password'), 'secret');
  expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(true);
  await fireEvent.press(screen.getByRole('button', { name: 'Show password' }));
  expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(false);
  expect(screen.getByLabelText('Password').props.value).toBe('secret');
});

it('shows a failed login and lets the user retry successfully', async () => {
  jest.mocked(signIn).mockRejectedValueOnce({ code: 'invalid_credentials', message: 'Invalid login credentials' });
  await render(<LoginScreen />);
  await fireEvent.changeText(screen.getByLabelText('Email Address'), ' maria@farm.com ');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'secret');
  await fireEvent.press(screen.getByRole('button', { name: 'Log In' }));
  expect(await screen.findByText('Incorrect email or password. Please try again.')).toBeOnTheScreen();
  expect(screen.getByLabelText('Email Address').props['aria-invalid']).toBe(true);
  await fireEvent.press(screen.getByRole('button', { name: 'Log In' }));
  expect(signIn).toHaveBeenLastCalledWith({ email: 'maria@farm.com', password: 'secret' });
  expect(getCurrentProfile).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('alert')).toBeNull();
});

it('opens Forgot password', async () => {
  await render(<LoginScreen />);
  await fireEvent.press(screen.getByRole('link', { name: 'Forgot password?' }));
  expect(mockPush).toHaveBeenCalledWith('/forgot-password');
});

it('signs out when the authenticated account has no usable profile', async () => {
  jest.mocked(getCurrentProfile).mockRejectedValueOnce(new Error('Missing profile'));
  await render(<LoginScreen />);
  expect(screen.getByRole('button', { name: 'Log In' })).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('Email Address'), 'maria@farm.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'secret');
  await fireEvent.press(screen.getByRole('button', { name: 'Log In' }));
  expect(await screen.findByRole('alert')).toBeOnTheScreen();
  expect(signOut).toHaveBeenCalledTimes(1);
});
