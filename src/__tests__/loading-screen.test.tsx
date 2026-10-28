import { fireEvent, render, screen } from '@testing-library/react-native';

import LoadingScreen from '@/app/loading';
import type { AuthContextValue } from '@/hooks/use-auth';

const mockAuth: Pick<AuthContextValue, 'error' | 'reload'> = {
  error: null,
  reload: jest.fn(),
};

jest.mock('@/hooks/use-auth', () => ({
  useAuth: () => mockAuth,
}));

beforeEach(() => {
  mockAuth.error = null;
  jest.mocked(mockAuth.reload).mockReset();
});

describe('LoadingScreen', () => {
  it('shows Loading… while the signed-in state loads', async () => {
    await render(<LoadingScreen />);

    expect(screen.getByRole('header', { name: 'Loading…' })).toBeOnTheScreen();
    expect(screen.queryByText(/Unable to connect/)).not.toBeOnTheScreen();
  });

  it('shows the error and retries when loading fails', async () => {
    mockAuth.error = {
      code: 'UNAVAILABLE',
      message: 'Unable to connect. Check your connection and try again.',
      retryable: true,
    };
    await render(<LoadingScreen />);

    expect(
      screen.getByText('Unable to connect. Check your connection and try again.')
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'TRY AGAIN' }));

    expect(mockAuth.reload).toHaveBeenCalledTimes(1);
  });
});
