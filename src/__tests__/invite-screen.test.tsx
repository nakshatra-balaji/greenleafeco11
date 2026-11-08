import { Text } from 'react-native';
import { userEvent } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { renderRouter, screen } from 'expo-router/testing-library';

import InviteUserScreen from '@/app/(app)/(admin)/invite';
import { sendInvitation } from '@/services/invitation-service';

jest.mock('@/services/invitation-service', () => ({
  sendInvitation: jest.fn(),
}));

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn().mockResolvedValue(true),
}));

const mockSend = jest.mocked(sendInvitation);
const INVITE_LINK = 'http://127.0.0.1:54321/auth/v1/verify?token=secret&type=invite';

// With RNTL 14, render is async: renderRouter returns its promise with the router
// helpers attached, so await it before querying `screen`.
async function renderInvite() {
  const router = renderRouter(
    { invite: InviteUserScreen, home: () => <Text>Home stub</Text> },
    { initialUrl: '/invite' },
  );
  await router;
  // Wrapped: returning the thenable itself would unwrap it and drop the helpers.
  return { router };
}

async function fillForm(user: ReturnType<typeof userEvent.setup>, role: 'Reviewer' | 'Admin') {
  await user.type(await screen.findByLabelText('Email Address'), ' Pat@Example.com ');
  await user.type(screen.getByLabelText('Full Name'), ' Pat Example ');
  await user.press(screen.getByRole('button', { name: /^Role:/ }));
  await user.press(screen.getByRole('menuitem', { name: role }));
}

beforeEach(() => {
  mockSend.mockReset();
  jest.mocked(Clipboard.setStringAsync).mockClear();
});

describe('InviteUserScreen', () => {
  it('opens with both send buttons disabled until email, name, and role are valid', async () => {
    await renderInvite();
    const user = userEvent.setup();

    expect(await screen.findByRole('header', { name: 'Invite User' })).toBeOnTheScreen();
    expect(screen.getByText('Only Reviewer and Admin roles can be invited')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'SEND INVITE' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'CREATE INVITE LINK' })).toBeDisabled();

    await user.type(screen.getByLabelText('Email Address'), 'pat@example.com');
    await user.type(screen.getByLabelText('Full Name'), 'Pat');
    expect(screen.getByRole('button', { name: 'SEND INVITE' })).toBeDisabled();

    await user.press(screen.getByRole('button', { name: /^Role:/ }));
    await user.press(screen.getByRole('menuitem', { name: 'Reviewer' }));
    expect(screen.getByRole('button', { name: 'SEND INVITE' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'CREATE INVITE LINK' })).toBeEnabled();
  });

  it('emails the invitation and confirms who it was sent to', async () => {
    mockSend.mockResolvedValue({ delivery: 'email' });
    await renderInvite();
    const user = userEvent.setup();

    await fillForm(user, 'Admin');
    await user.press(screen.getByRole('button', { name: 'SEND INVITE' }));

    expect(mockSend).toHaveBeenCalledWith({
      email: 'Pat@Example.com',
      name: 'Pat Example',
      role: 'admin',
      delivery: 'email',
    });
    expect(await screen.findByRole('header', { name: 'Invite Sent!' })).toBeOnTheScreen();
    expect(screen.getByText('An invitation has been sent to Pat@Example.com')).toBeOnTheScreen();
    expect(screen.getByText('They will appear as Invited until they accept.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Copy link' })).toBeNull();
    expect(screen.queryByText(INVITE_LINK)).toBeNull();
  });

  it('creates an invite link instead, and copies it', async () => {
    mockSend.mockResolvedValue({ delivery: 'link', inviteLink: INVITE_LINK });
    await renderInvite();
    const user = userEvent.setup();

    await fillForm(user, 'Reviewer');
    await user.press(screen.getByRole('button', { name: 'CREATE INVITE LINK' }));

    expect(mockSend).toHaveBeenCalledWith({
      email: 'Pat@Example.com',
      name: 'Pat Example',
      role: 'reviewer',
      delivery: 'link',
    });
    expect(await screen.findByRole('header', { name: 'Invite Link Ready' })).toBeOnTheScreen();
    expect(screen.getByText(INVITE_LINK)).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Copy link' }));
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(INVITE_LINK);
    expect(await screen.findByText('Copied!')).toBeOnTheScreen();
  });

  it('closes from Invite Sent! with DONE', async () => {
    mockSend.mockResolvedValue({ delivery: 'email' });
    const { router } = await renderInvite();
    const user = userEvent.setup();

    await fillForm(user, 'Reviewer');
    await user.press(screen.getByRole('button', { name: 'SEND INVITE' }));
    await user.press(await screen.findByRole('button', { name: 'DONE' }));

    expect(await screen.findByText('Home stub')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/home');
  });

  it('shows the service error and keeps the form', async () => {
    mockSend.mockRejectedValue({
      code: 'CONFLICT',
      message: 'This email already has an account or pending invitation.',
      retryable: false,
    });
    await renderInvite();
    const user = userEvent.setup();

    await fillForm(user, 'Reviewer');
    await user.press(screen.getByRole('button', { name: 'SEND INVITE' }));

    expect(
      await screen.findByText('This email already has an account or pending invitation.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'SEND INVITE' })).toBeEnabled();
  });

  it('closes back to Home', async () => {
    const { router } = await renderInvite();

    await userEvent.setup().press(await screen.findByRole('button', { name: 'Close' }));

    expect(await screen.findByText('Home stub')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/home');
  });
});
