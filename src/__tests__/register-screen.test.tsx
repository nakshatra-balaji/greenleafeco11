import { Text } from 'react-native';
import { userEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import RegisterScreen from '@/app/(public)/register';
import { CONSENT_VERSION } from '@/constants/consent';
import { signUp } from '@/services/auth-service';

jest.mock('@/services/auth-service', () => ({
  signUp: jest.fn(),
}));

// After sign-up the routing rules, not this screen, open Welcome: the screen
// marks the account as just signed up so they do.
const mockAuth = { markJustSignedUp: jest.fn(), finishWelcome: jest.fn() };

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => mockAuth,
}));

const mockSignUp = jest.mocked(signUp);

const stub = (label: string) => {
  const Stub = () => <Text>{label}</Text>;
  return Stub;
};

// With RNTL 14, render is async: renderRouter returns its promise with the router
// helpers attached, so await it before querying `screen`.
async function renderRegister(initialUrl: string) {
  const router = renderRouter(
    {
      register: RegisterScreen,
      index: stub('Landing stub'),
      disclosures: stub('Disclosures stub'),
      login: stub('Login stub'),
    },
    { initialUrl },
  );
  await router;
  // Wrapped: returning the thenable itself would unwrap it and drop the helpers.
  return { router };
}

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Full Name'), '  Alex Rivera ');
  await user.type(screen.getByLabelText('Email Address'), 'alex@example.com');
  await user.type(screen.getByLabelText('Password'), 'password123');
  await user.type(screen.getByLabelText('Confirm Password'), 'password123');
}

beforeEach(() => {
  mockSignUp.mockReset();
  mockAuth.markJustSignedUp.mockReset();
  mockAuth.finishWelcome.mockReset();
});

describe('RegisterScreen (community member)', () => {

  it('opens with no errors and a disabled submit button', async () => {
    await renderRegister('/register?role=community_member');

    expect(await screen.findByRole('header', { name: 'Register' })).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
    expect(screen.queryByText(/must be at least|valid email|don't match/)).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'CREATE ACCOUNT' })).toBeDisabled();
  });

  it('shows the designed messages once fields are left invalid', async () => {
    await renderRegister('/register?role=community_member');
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Full Name'), 'J');
    await user.type(screen.getByLabelText('Email Address'), 'member@');
    await user.type(screen.getByLabelText('Password'), 'short');
    await user.type(screen.getByLabelText('Confirm Password'), 'shorter');

    expect(screen.getByText('Name must be at least 2 characters')).toBeOnTheScreen();
    expect(screen.getByText('Please enter a valid email address')).toBeOnTheScreen();
    expect(screen.getByText('Password must be at least 8 characters')).toBeOnTheScreen();
    expect(screen.getByText("Passwords don't match")).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'CREATE ACCOUNT' })).toBeDisabled();
  });

  it('keeps the button disabled until consent is given', async () => {
    await renderRegister('/register?role=community_member');
    const user = userEvent.setup();
    await screen.findByLabelText('Full Name');

    await fillValidForm(user);
    expect(screen.getByRole('button', { name: 'CREATE ACCOUNT' })).toBeDisabled();

    await user.press(screen.getByRole('checkbox'));
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(screen.getByRole('button', { name: 'CREATE ACCOUNT' })).toBeEnabled();
  });

  it('signs up with the consent version, marked as just signed up', async () => {
    mockSignUp.mockResolvedValue({ user: {} as never, session: null });
    await renderRegister('/register?role=community_member');
    const user = userEvent.setup();
    await screen.findByLabelText('Full Name');

    await fillValidForm(user);
    await user.press(screen.getByRole('checkbox'));
    await user.press(screen.getByRole('button', { name: 'CREATE ACCOUNT' }));

    expect(mockSignUp).toHaveBeenCalledTimes(1);
    expect(mockSignUp).toHaveBeenCalledWith({
      email: 'alex@example.com',
      password: 'password123',
      name: 'Alex Rivera',
      role: 'community_member',
      consentVersion: CONSENT_VERSION,
    });
    expect(mockAuth.markJustSignedUp).toHaveBeenCalledTimes(1);
    expect(mockAuth.finishWelcome).not.toHaveBeenCalled();
  });

  it('shows the service error and stays on the form when sign-up fails', async () => {
    mockSignUp.mockRejectedValue({
      code: 'CONFLICT',
      message: 'An account or record with these details already exists.',
      retryable: false,
    });
    const { router } = await renderRegister('/register?role=community_member');
    const user = userEvent.setup();
    await screen.findByLabelText('Full Name');

    await fillValidForm(user);
    await user.press(screen.getByRole('checkbox'));
    await user.press(screen.getByRole('button', { name: 'CREATE ACCOUNT' }));

    expect(
      await screen.findByText('An account or record with these details already exists.'),
    ).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/register');
    // A failed sign-up mustn't leave the next sign-in showing Welcome.
    expect(mockAuth.finishWelcome).toHaveBeenCalledTimes(1);
  });

  it("shows the community member's consent wording", async () => {
    await renderRegister('/register?role=community_member');

    expect(
      await screen.findByText(/I have read the Wundergrow Community Member Consent Disclosures/),
    ).toBeOnTheScreen();
  });

  it("opens the role's disclosures from the consent link", async () => {
    const { router } = await renderRegister('/register?role=community_member');
    const user = userEvent.setup();

    await user.press(
      await screen.findByRole('link', { name: /Community Member Consent Disclosures/ }),
    );

    expect(await screen.findByText('Disclosures stub')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/disclosures');
    expect(router.getSearchParams()).toEqual({ role: 'community_member' });
  });

  it.each(['/register', '/register?role=reviewer', '/register?role=admin'])(
    'sends %s back to the landing page',
    async (url) => {
      const { router } = await renderRegister(url);

      expect(await screen.findByText('Landing stub')).toBeOnTheScreen();
      expect(router.getPathname()).toBe('/');
      expect(mockSignUp).not.toHaveBeenCalled();
    },
  );
});

describe('RegisterScreen (farm)', () => {
  it('opens with no errors and a disabled CREATE FARM ACCOUNT button', async () => {
    await renderRegister('/register?role=farm');

    expect(await screen.findByLabelText('Full Name')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'CREATE FARM ACCOUNT' })).toBeDisabled();
  });

  it('signs up as a farm with the consent version, marked as just signed up', async () => {
    mockSignUp.mockResolvedValue({ user: {} as never, session: null });
    await renderRegister('/register?role=farm');
    const user = userEvent.setup();
    await screen.findByLabelText('Full Name');

    await fillValidForm(user);
    await user.press(screen.getByRole('checkbox'));
    await user.press(screen.getByRole('button', { name: 'CREATE FARM ACCOUNT' }));

    expect(mockSignUp).toHaveBeenCalledWith({
      email: 'alex@example.com',
      password: 'password123',
      name: 'Alex Rivera',
      role: 'farm',
      consentVersion: CONSENT_VERSION,
    });
    expect(mockAuth.markJustSignedUp).toHaveBeenCalledTimes(1);
  });

  it("shows the farmer's consent wording", async () => {
    await renderRegister('/register?role=farm');

    expect(
      await screen.findByText(/I have read the Wundergrow Farmer Consent Disclosures/),
    ).toBeOnTheScreen();
  });
});
