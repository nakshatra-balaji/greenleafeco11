import { act, fireEvent, render, screen } from '@testing-library/react-native';

import CreateAdminScreen from '@/app/create-admin';
import EntryScreen from '@/app/index';
import { useAdminSetup } from '@/hooks/use-admin-setup';
import { adminExists, signUp } from '@/services/auth-service';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
  Redirect: ({ href }: { href: string }) => {
    const { Text } = jest.requireActual('react-native');
    return <Text>Redirect: {href}</Text>;
  },
}));
jest.mock('@/hooks/use-admin-setup', () => ({ useAdminSetup: jest.fn() }));
jest.mock('@/services/auth-service', () => ({ adminExists: jest.fn(), signUp: jest.fn() }));
jest.mock('@/components/home-screen', () => () => null);

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useAdminSetup).mockReturnValue({ status: 'available', retry: jest.fn() });
  jest.mocked(adminExists).mockReset().mockResolvedValue(false);
  jest.mocked(signUp).mockReset().mockResolvedValue({ user: {} as never, session: {} as never });
});

async function fill() {
  for (const [label, value] of [
    ['Name', ' Ana '], ['Email', ' ana@example.com '],
    ['Password', 'Password123!'], ['Confirm password', 'Password123!'],
  ]) await fireEvent.changeText(screen.getByLabelText(label), value);
}

it('routes first-run visitors to setup', async () => {
  await render(<EntryScreen />);
  expect(screen.getByText('Redirect: ./create-admin')).toBeOnTheScreen();
});

it('shows locked role and prevents invalid submissions', async () => {
  await render(<CreateAdminScreen />);
  expect(screen.getByLabelText('Role: Administrator, locked')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'CREATE ADMIN ACCOUNT' })).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('Name'), 'A');
  await fireEvent(screen.getByLabelText('Name'), 'blur');
  expect(screen.getByText('Name must be at least 2 characters')).toBeOnTheScreen();
  await fill();
  await fireEvent.changeText(screen.getByLabelText('Confirm password'), 'different');
  await fireEvent(screen.getByLabelText('Confirm password'), 'blur');
  expect(screen.getByText("Passwords don't match")).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'CREATE ADMIN ACCOUNT' })).toBeDisabled();
  expect(signUp).not.toHaveBeenCalled();
});

it('creates the first admin without consent and goes to Home', async () => {
  await render(<CreateAdminScreen />);
  await fill();
  expect(screen.getByLabelText('Password')).toHaveProp('secureTextEntry', true);
  await fireEvent.press(screen.getByLabelText('Show passwords'));
  expect(screen.getByLabelText('Password')).toHaveProp('secureTextEntry', false);
  await fireEvent.press(screen.getByRole('button', { name: 'CREATE ADMIN ACCOUNT' }));
  expect(signUp).toHaveBeenCalledWith({ name: 'Ana', email: 'ana@example.com', password: 'Password123!', role: 'admin' });
  expect(mockReplace).toHaveBeenCalledWith('/home');
});

it.each(['closed', 'signed-in'] as const)('redirects when setup is %s', async (status) => {
  jest.mocked(useAdminSetup).mockReturnValue({ status, retry: jest.fn() });
  await render(<CreateAdminScreen />);
  expect(screen.getByText(`Redirect: ${status === 'closed' ? '/' : '/home'}`)).toBeOnTheScreen();
  expect(screen.queryByLabelText('Password')).toBeNull();
});

it('fails closed and supports retry when availability cannot be checked', async () => {
  const retry = jest.fn();
  jest.mocked(useAdminSetup).mockReturnValue({ status: 'error', retry });
  await render(<CreateAdminScreen />);
  expect(screen.queryByLabelText('Password')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(retry).toHaveBeenCalledTimes(1);
});

it('detects an admin created before submit and returns to the entry screen', async () => {
  jest.mocked(adminExists).mockResolvedValue(true);
  await render(<CreateAdminScreen />);
  await fill();
  await fireEvent.press(screen.getByRole('button', { name: 'CREATE ADMIN ACCOUNT' }));
  expect(screen.getByRole('alert')).toHaveTextContent('An administrator account has already been created. First-run setup is closed.');
  expect(signUp).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
  expect(mockReplace).toHaveBeenCalledWith('/');
});

it('handles losing the signup race after the availability check', async () => {
  jest.mocked(adminExists).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  jest.mocked(signUp).mockRejectedValue(new Error('private detail'));
  await render(<CreateAdminScreen />);
  await fill();
  await fireEvent.press(screen.getByRole('button', { name: 'CREATE ADMIN ACCOUNT' }));
  expect(screen.getByRole('alert')).toHaveTextContent('An administrator account has already been created. First-run setup is closed.');
  expect(screen.queryByLabelText('Password')).toBeNull();
});

it('shows a safe retryable signup error', async () => {
  jest.mocked(signUp).mockRejectedValue(new Error('private detail'));
  await render(<CreateAdminScreen />);
  await fill();
  await fireEvent.press(screen.getByRole('button', { name: 'CREATE ADMIN ACCOUNT' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Unable to create your account. Please check your details and try again.');
  expect(screen.getByRole('button', { name: 'CREATE ADMIN ACCOUNT' })).toBeEnabled();
});

it('prevents duplicate requests while signup is pending', async () => {
  let finish!: (value: Awaited<ReturnType<typeof signUp>>) => void;
  jest.mocked(signUp).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  await render(<CreateAdminScreen />);
  await fill();
  await fireEvent.press(screen.getByRole('button', { name: 'CREATE ADMIN ACCOUNT' }));
  expect(screen.getByRole('button', { name: 'Creating account…' })).toBeDisabled();
  expect(signUp).toHaveBeenCalledTimes(1);
  await act(async () => { finish({ user: {} as never, session: {} as never }); });
});
