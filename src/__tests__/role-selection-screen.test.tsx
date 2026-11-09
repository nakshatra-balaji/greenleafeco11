import { Text } from 'react-native';
import { userEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import RoleSelectionScreen from '@/app/(public)/index';
import type { AuthContextValue } from '@/hooks/use-auth';

// Role selection must never offer administrator registration.
const mockAuth: Pick<AuthContextValue, 'administratorExists'> = { administratorExists: true };

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => mockAuth,
}));

function adminExists(value: boolean | null) {
  mockAuth.administratorExists = value;
}
const LoginStub = () => <Text>Login stub</Text>;
const RegisterStub = () => <Text>Register stub</Text>;
const CreateAdminStub = () => <Text>Create admin stub</Text>;

// With RNTL 14, render is async: renderRouter returns its promise with the router
// helpers attached, so await it before querying `screen`.
async function renderRoleSelection() {
  const router = renderRouter(
    { index: RoleSelectionScreen, login: LoginStub, register: RegisterStub, 'create-admin': CreateAdminStub },
    { initialUrl: '/' },
  );
  await router;
  // Wrapped: returning the thenable itself would unwrap it and drop the helpers.
  return { router };
}

describe('RoleSelectionScreen', () => {
  it('shows the role cards and hides the administrator card once an admin exists', async () => {
    adminExists(true);
    await renderRoleSelection();

    expect(await screen.findByRole('button', { name: "I'm a Farmer" })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: "I'm a Community Member" })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: "I'm an Administrator" })).not.toBeOnTheScreen();
  });

  it.each([false, null])('hides the administrator card when the admin check is %s', async (value) => {
    adminExists(value);
    await renderRoleSelection();

    expect(await screen.findByRole('button', { name: "I'm a Farmer" })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: "I'm an Administrator" })).not.toBeOnTheScreen();
  });

  it('does not offer reviewer registration', async () => {
    adminExists(true);
    await renderRoleSelection();

    expect(screen.queryByRole('button', { name: "I'm a Reviewer" })).not.toBeOnTheScreen();
  });

  it('opens login from the footer link', async () => {
    adminExists(true);
    const { router } = await renderRoleSelection();
    const user = userEvent.setup();

    await user.press(await screen.findByRole('link', { name: 'Log in' }));

    expect(await screen.findByText('Login stub')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/login');
  });

  it.each([
    ["I'm a Farmer", 'farm'],
    ["I'm a Community Member", 'community_member'],
  ])('opens registration from the %s card', async (label, role) => {
    adminExists(true);
    const { router } = await renderRoleSelection();
    const user = userEvent.setup();

    await user.press(await screen.findByRole('button', { name: label }));

    expect(await screen.findByText('Register stub')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/register');
    expect(router.getSearchParams()).toEqual({ role });
  });
});
