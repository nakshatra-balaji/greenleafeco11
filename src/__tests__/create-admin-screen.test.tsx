import { Text } from 'react-native';
import { userEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import CreateAdminScreen from '@/app/(public)/create-admin';
import { adminExists, signUp } from '@/services/auth-service';

jest.mock('@/services/auth-service', () => ({
  adminExists: jest.fn(),
  signUp: jest.fn(),
}));

const mockAdminExists = jest.mocked(adminExists);
const mockSignUp = jest.mocked(signUp);

// The routing rules, not this screen, move on once an admin exists; the screen
// refreshes the signed-in state so they do.
const mockReload = jest.fn();

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ reload: mockReload }),
}));

// With RNTL 14, render is async: renderRouter returns its promise with the router
// helpers attached, so await it before querying `screen`.
async function renderCreateAdmin() {
  const router = renderRouter(
    { 'create-admin': CreateAdminScreen, index: () => <Text>Landing stub</Text> },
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
    mockReload.mockReset();
  });

  it('refreshes the signed-in state once an admin exists, so routing leaves', async () => {
    mockAdminExists.mockResolvedValue(true);
    await renderCreateAdmin();

    await waitFor(() => expect(mockReload).toHaveBeenCalledTimes(1));
    expect(screen.queryByLabelText('Full Name')).not.toBeOnTheScreen();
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

  it('creates the first administrator without a consent', async () => {
    mockAdminExists.mockResolvedValue(false);
    mockSignUp.mockResolvedValue({ user: {} as never, session: null });
    await renderCreateAdmin();
    const user = userEvent.setup();

    await fillValidForm(user);
    await user.press(screen.getByRole('button', { name: 'CREATE ADMIN ACCOUNT' }));

    expect(mockSignUp).toHaveBeenCalledWith({
      email: 'maria@example.com',
      password: 'password123',
      name: 'Maria Santos',
      role: 'admin',
    });
    expect(mockReload).not.toHaveBeenCalled();
  });

  it('explains when someone else became the administrator first', async () => {
    mockAdminExists.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    mockSignUp.mockRejectedValue({ code: 'UNKNOWN', message: 'x', retryable: false });
    await renderCreateAdmin();
    const user = userEvent.setup();

    await fillValidForm(user);
    await user.press(screen.getByRole('button', { name: 'CREATE ADMIN ACCOUNT' }));

    expect(await screen.findByText('An administrator already exists.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'CREATE ADMIN ACCOUNT' })).toBeDisabled();

    await user.press(screen.getByRole('link', { name: 'Back' }));
    expect(mockReload).toHaveBeenCalledTimes(1);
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
