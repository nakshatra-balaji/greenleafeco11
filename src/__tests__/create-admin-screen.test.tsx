import { Text } from 'react-native';
import { userEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import CreateAdminScreen from '@/app/create-admin';
import HomeScreen from '@/app/home';
import { adminExists, signUp } from '@/services/auth-service';

jest.mock('@/services/auth-service', () => ({
  adminExists: jest.fn(),
  signUp: jest.fn(),
}));

const mockAdminExists = jest.mocked(adminExists);
const mockSignUp = jest.mocked(signUp);
const RoleSelectionStub = () => <Text>Role selection stub</Text>;

// With RNTL 14, render is async: renderRouter returns its promise with the router
// helpers attached, so await it before querying `screen`.
async function renderCreateAdmin() {
  const router = renderRouter(
    { 'create-admin': CreateAdminScreen, 'role-selection': RoleSelectionStub, home: HomeScreen },
    { initialUrl: '/create-admin' },
  );
  await router;
  // Wrapped: returning the thenable itself would unwrap it and drop the helpers.
  return { router };
}

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('Full Name'), 'Maria Santos');
  await user.type(screen.getByLabelText('Email Address'), 'maria@example.com');
  await user.type(screen.getByLabelText('Password'), 'password123');
  await user.type(screen.getByLabelText('Confirm Password'), 'password123');
}

describe('CreateAdminScreen', () => {
  beforeEach(() => {
    mockAdminExists.mockReset();
    mockSignUp.mockReset();
  });

  it('sends people back to role selection once an admin exists', async () => {
    mockAdminExists.mockResolvedValue(true);
    const { router } = await renderCreateAdmin();

    expect(await screen.findByText('Role selection stub')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/role-selection');
  });

  it('opens with the locked role, no errors, and a disabled button', async () => {
    mockAdminExists.mockResolvedValue(false);
    await renderCreateAdmin();

    expect(await screen.findByLabelText('Full Name')).toBeOnTheScreen();
    expect(screen.getByText('Role: Administrator')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
    expect(screen.queryByRole('checkbox')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'CREATE ADMIN ACCOUNT' })).toBeDisabled();
  });

  it('creates the first administrator without a consent and opens Home', async () => {
    mockAdminExists.mockResolvedValue(false);
    mockSignUp.mockResolvedValue({ user: {} as never, session: null });
    const { router } = await renderCreateAdmin();
    const user = userEvent.setup();

    await fillValidForm(user);
    await user.press(screen.getByRole('button', { name: 'CREATE ADMIN ACCOUNT' }));

    expect(mockSignUp).toHaveBeenCalledWith({
      email: 'maria@example.com',
      password: 'password123',
      name: 'Maria Santos',
      role: 'admin',
    });
    expect(await screen.findByText('Signed in as Maria Santos (admin)')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/home');
  });

  it('explains when someone else became the administrator first', async () => {
    mockAdminExists.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    mockSignUp.mockRejectedValue({ code: 'UNKNOWN', message: 'x', retryable: false });
    const { router } = await renderCreateAdmin();
    const user = userEvent.setup();

    await fillValidForm(user);
    await user.press(screen.getByRole('button', { name: 'CREATE ADMIN ACCOUNT' }));

    expect(await screen.findByText('An administrator already exists.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'CREATE ADMIN ACCOUNT' })).toBeDisabled();

    await user.press(screen.getByRole('link', { name: 'Back' }));
    expect(await screen.findByText('Role selection stub')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/role-selection');
  });

  it('shows the service error for other sign-up failures', async () => {
    mockAdminExists.mockResolvedValue(false);
    mockSignUp.mockRejectedValue({
      code: 'UNAVAILABLE',
      message: 'Unable to connect. Check your connection and try again.',
      retryable: true,
    });
    await renderCreateAdmin();
    const user = userEvent.setup();

    await fillValidForm(user);
    await user.press(screen.getByRole('button', { name: 'CREATE ADMIN ACCOUNT' }));

    expect(
      await screen.findByText('Unable to connect. Check your connection and try again.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'CREATE ADMIN ACCOUNT' })).toBeEnabled();
  });
});
