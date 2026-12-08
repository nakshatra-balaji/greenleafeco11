import { Text } from 'react-native';
import { userEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import DeleteAccountScreen from '@/app/(app)/delete-account';
import type { AuthContextValue } from '@/hooks/use-auth';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/hooks/use-theme', () => ({ useTheme: () => jest.requireActual('@/constants/theme').Colors.light }));

const mockAuth: Pick<AuthContextValue, 'profile' | 'deleteAccount'> = {
  profile: null,
  deleteAccount: jest.fn(),
};

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => mockAuth,
}));

const mockDelete = jest.mocked(mockAuth.deleteAccount);

function as(role: 'community_member' | 'farm' | 'reviewer' | 'admin') {
  mockAuth.profile = { id: 'user-id', name: 'Sam', role };
}

async function renderScreen() {
  await renderRouter(
    {
      home: () => <Text>Home stub</Text>,
      'delete-account': DeleteAccountScreen,
    },
    { initialUrl: '/delete-account' },
  );
}

beforeEach(() => {
  as('community_member');
  mockDelete.mockReset();
});

describe('DeleteAccountScreen', () => {
  it.each([
    ['community_member', 'your tokens at every farm are deleted'],
    ['farm', 'Volunteers signed up for an opportunity that hasn’t ended are told it’s cancelled'],
    ['reviewer', 'An administrator can turn off your access instead'],
    ['admin', 'The last administrator can’t delete their account either'],
  ] as const)('says what deleting means for a %s account', async (role, text) => {
    as(role);
    await renderScreen();

    expect(screen.getByRole('header', { name: 'Delete your account' })).toBeTruthy();
    expect(screen.getByText(new RegExp(text))).toBeTruthy();
    expect(screen.getByText(/This can’t be undone/)).toBeTruthy();
  });

  it('needs the password before it can delete', async () => {
    await renderScreen();

    const button = screen.getByRole('button', { name: 'Delete my account' });
    expect(button).toBeDisabled();
    await userEvent.press(button);
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('deletes the account with the password', async () => {
    mockDelete.mockResolvedValue(undefined);
    await renderScreen();

    await userEvent.type(screen.getByLabelText('Password'), 'my password');
    await userEvent.press(screen.getByRole('button', { name: 'Delete my account' }));

    await waitFor(() => expect(mockDelete).toHaveBeenCalledWith('my password'));
  });

  it('shows a wrong password on the field and lets the person try again', async () => {
    mockDelete.mockRejectedValueOnce({
      code: 'VALIDATION_FAILED',
      message: "That password isn't right.",
      retryable: false,
      fieldErrors: { password: "That password isn't right." },
    });
    await renderScreen();

    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await userEvent.press(screen.getByRole('button', { name: 'Delete my account' }));

    expect(await screen.findByText("That password isn't right.")).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('button', { name: 'Delete my account' })).toBeEnabled();
  });

  it('shows why an account has to stay', async () => {
    as('reviewer');
    mockDelete.mockRejectedValueOnce({
      code: 'INVALID_STATE_TRANSITION',
      message:
        "Your review decisions are kept for accountability, so your account can't be deleted. Ask an administrator to turn off your access instead.",
      retryable: false,
    });
    await renderScreen();

    await userEvent.type(screen.getByLabelText('Password'), 'my password');
    await userEvent.press(screen.getByRole('button', { name: 'Delete my account' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Your review decisions are kept for accountability/);
  });

  it('goes back without deleting anything', async () => {
    await renderScreen();

    await userEvent.press(screen.getByRole('link', { name: 'Back' }));

    expect(await screen.findByText('Home stub')).toBeTruthy();
    expect(mockDelete).not.toHaveBeenCalled();
  });
});
