import { Text } from 'react-native';
import { userEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import AcceptInviteScreen from '@/app/(public)/accept-invite';
import type { AuthContextValue } from '@/hooks/use-auth';
import { finishInvitation, openInvitation } from '@/services/invitation-service';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

jest.mock('@/services/invitation-service', () => ({
  ...jest.requireActual('@/services/invitation-service'),
  openInvitation: jest.fn(),
  finishInvitation: jest.fn(),
}));

// The address the app was opened with.
let mockOpenedUrl: string | null = null;

jest.mock('@/hooks/use-opened-route', () => ({
  ...jest.requireActual('@/hooks/use-opened-route'),
  getOpenedUrl: () => mockOpenedUrl,
}));

const mockAuth: Pick<
  AuthContextValue,
  'status' | 'session' | 'profile' | 'invitationIsPending' | 'reload'
> = {
  status: 'signedOut',
  session: null,
  profile: null,
  invitationIsPending: false,
  reload: jest.fn(),
};

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => mockAuth,
}));

const mockOpen = jest.mocked(openInvitation);
const mockFinish = jest.mocked(finishInvitation);

const VALID_LINK =
  'http://localhost:8081/accept-invite#access_token=access&refresh_token=refresh&type=invite';

function signedInInvitee(role: 'reviewer' | 'admin') {
  Object.assign(mockAuth, {
    status: 'signedIn',
    session: { access_token: 'access', user: { email: 'pat@example.com' } },
    profile: { id: 'invitee', name: 'Pat Reviewer', role },
    invitationIsPending: true,
  });
}

// With RNTL 14, render is async: renderRouter returns its promise with the router
// helpers attached, so await it before querying `screen`.
async function renderAccept() {
  const router = renderRouter(
    { 'accept-invite': AcceptInviteScreen, index: () => <Text>Landing stub</Text> },
    { initialUrl: '/accept-invite' },
  );
  await router;
  // Wrapped: returning the thenable itself would unwrap it and drop the helpers.
  return { router };
}

beforeEach(() => {
  mockOpenedUrl = null;
  Object.assign(mockAuth, {
    status: 'signedOut',
    session: null,
    profile: null,
    invitationIsPending: false,
  });
  jest.mocked(mockAuth.reload).mockReset();
  mockOpen.mockReset();
  mockFinish.mockReset();
});

describe('AcceptInviteScreen (opening the link)', () => {
  it('signs the invitee in with the session from a valid link', async () => {
    mockOpenedUrl = VALID_LINK;
    mockOpen.mockReturnValue(new Promise(() => {}));
    await renderAccept();

    expect(await screen.findByText('Loading…')).toBeOnTheScreen();
    expect(mockOpen).toHaveBeenCalledWith({ accessToken: 'access', refreshToken: 'refresh' });
  });

  it.each([
    ['an expired or used link', 'http://localhost:8081/accept-invite#error=access_denied&error_code=otp_expired'],
    ['no link at all', null],
  ])('shows the invalid-link state for %s', async (_label, url) => {
    mockOpenedUrl = url;
    const { router } = await renderAccept();

    expect(await screen.findByText('This invitation link is invalid or has expired.')).toBeOnTheScreen();
    expect(mockOpen).not.toHaveBeenCalled();

    await userEvent.setup().press(screen.getByRole('link', { name: 'Back' }));
    expect(await screen.findByText('Landing stub')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/');
  });

  it('shows the invalid-link state when the link\'s session is rejected', async () => {
    mockOpenedUrl = VALID_LINK;
    mockOpen.mockRejectedValue({ code: 'AUTH_REQUIRED', message: 'x', retryable: false });
    await renderAccept();

    expect(await screen.findByText('This invitation link is invalid or has expired.')).toBeOnTheScreen();
  });
});

describe('AcceptInviteScreen (setting a password)', () => {
  it("shows the invitee's locked name and email and their role", async () => {
    signedInInvitee('reviewer');
    await renderAccept();

    expect(await screen.findByRole('header', { name: 'Accept Your Invitation' })).toBeOnTheScreen();
    expect(screen.getByText('Authorized Reviewer')).toBeOnTheScreen();
    expect(screen.getByLabelText('Full Name')).toHaveProp('value', 'Pat Reviewer');
    expect(screen.getByLabelText('Full Name')).toHaveProp('editable', false);
    expect(screen.getByLabelText('Email Address')).toHaveProp('value', 'pat@example.com');
    expect(screen.getByRole('button', { name: 'ACTIVATE ACCOUNT' })).toBeDisabled();
    expect(mockOpen).not.toHaveBeenCalled();
  });

  it('shows the Administrator role for an invited admin', async () => {
    signedInInvitee('admin');
    await renderAccept();

    expect(await screen.findByText('Administrator')).toBeOnTheScreen();
  });

  it('sets the password, completes the invitation, and refreshes the signed-in state', async () => {
    signedInInvitee('reviewer');
    mockFinish.mockResolvedValue(undefined);
    await renderAccept();
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Password'), 'password123');
    await user.type(screen.getByLabelText('Confirm Password'), 'password123');
    await user.press(screen.getByRole('button', { name: 'ACTIVATE ACCOUNT' }));

    expect(mockFinish).toHaveBeenCalledWith('password123');
    await waitFor(() => expect(mockAuth.reload).toHaveBeenCalledTimes(1));
  });

  it('shows the service error and stays when activating fails', async () => {
    signedInInvitee('reviewer');
    mockFinish.mockRejectedValue({
      code: 'VALIDATION_FAILED',
      message: 'Please check the highlighted fields and try again.',
      retryable: false,
    });
    await renderAccept();
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Password'), 'password123');
    await user.type(screen.getByLabelText('Confirm Password'), 'password123');
    await user.press(screen.getByRole('button', { name: 'ACTIVATE ACCOUNT' }));

    expect(
      await screen.findByText('Please check the highlighted fields and try again.'),
    ).toBeOnTheScreen();
    expect(mockAuth.reload).not.toHaveBeenCalled();
  });
});
