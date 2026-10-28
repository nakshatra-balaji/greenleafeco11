import { Text } from 'react-native';
import { userEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import RoleSelectionScreen from '@/app/role-selection';
import { adminExists } from '@/services/auth-service';

jest.mock('@/services/auth-service', () => ({
  adminExists: jest.fn(),
}));

const mockAdminExists = jest.mocked(adminExists);
const LoginStub = () => <Text>Login stub</Text>;
const RegisterStub = () => <Text>Register stub</Text>;
const CreateAdminStub = () => <Text>Create admin stub</Text>;

// With RNTL 14, render is async: renderRouter returns its promise with the router
// helpers attached, so await it before querying `screen`.
async function renderRoleSelection() {
  const router = renderRouter(
    { 'role-selection': RoleSelectionScreen, login: LoginStub, register: RegisterStub, 'create-admin': CreateAdminStub },
    { initialUrl: '/role-selection' },
  );
  await router;
  // Wrapped: returning the thenable itself would unwrap it and drop the helpers.
  return { router };
}

describe('RoleSelectionScreen', () => {
  beforeEach(() => {
    mockAdminExists.mockReset();
  });

  it('shows the role cards and hides the administrator card once an admin exists', async () => {
    mockAdminExists.mockResolvedValue(true);
    await renderRoleSelection();

    expect(await screen.findByRole('button', { name: "I'm a Farm" })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: "I'm a Community Member" })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: "I'm an Administrator" })).not.toBeOnTheScreen();
    expect(mockAdminExists).toHaveBeenCalledTimes(1);
  });

  it('shows the administrator card only while no admin exists', async () => {
    mockAdminExists.mockResolvedValue(false);
    await renderRoleSelection();

    expect(await screen.findByRole('button', { name: "I'm an Administrator" })).toBeOnTheScreen();
  });

  it('opens first-run setup from the administrator card', async () => {
    mockAdminExists.mockResolvedValue(false);
    const { router } = await renderRoleSelection();
    const user = userEvent.setup();

    await user.press(await screen.findByRole('button', { name: "I'm an Administrator" }));

    expect(await screen.findByText('Create admin stub')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/create-admin');
  });

  it('keeps the administrator card hidden when the admin check fails', async () => {
    mockAdminExists.mockRejectedValue({ code: 'UNAVAILABLE', message: 'x', retryable: true });
    await renderRoleSelection();

    expect(await screen.findByRole('button', { name: "I'm a Farm" })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: "I'm an Administrator" })).not.toBeOnTheScreen();
  });

  it('shows the reviewer card as disabled', async () => {
    mockAdminExists.mockResolvedValue(true);
    await renderRoleSelection();

    expect(await screen.findByRole('button', { name: "I'm a Reviewer" })).toBeDisabled();
  });

  it('opens login from the footer link', async () => {
    mockAdminExists.mockResolvedValue(true);
    const { router } = await renderRoleSelection();
    const user = userEvent.setup();

    await user.press(await screen.findByRole('link', { name: 'Log in' }));

    expect(await screen.findByText('Login stub')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/login');
  });

  it.each([
    ["I'm a Farm", 'farm'],
    ["I'm a Community Member", 'community_member'],
  ])('opens registration from the %s card', async (label, role) => {
    mockAdminExists.mockResolvedValue(true);
    const { router } = await renderRoleSelection();
    const user = userEvent.setup();

    await user.press(await screen.findByRole('button', { name: label }));

    expect(await screen.findByText('Register stub')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/register');
    expect(router.getSearchParams()).toEqual({ role });
  });
});
