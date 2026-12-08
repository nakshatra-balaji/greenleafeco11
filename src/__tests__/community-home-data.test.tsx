import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';

import { CommunityHomeView, greeting, signupStatusText } from '@/components/community-home-view';
import { HOME_SIGNUP_COUNT, useCommunityHomeData } from '@/hooks/use-role-home-data';

// The community home's tokens and My volunteering (plan entries 5.3 and 6.3),
// from the token and volunteer services, which are mocked.

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));

const mockBalances = jest.fn();
const mockSignups = jest.fn();
jest.mock('@/services/token-service', () => ({
  listMyBalances: () => mockBalances(),
}));
jest.mock('@/services/volunteer-service', () => ({ listMySignups: (...args: unknown[]) => mockSignups(...args) }));

function signup(id: string, standing: string, extra: Record<string, unknown> = {}) {
  return {
    id, standing, reasonIncomplete: null, tokensEarned: null,
    // 01:00 UTC on the 8th is still the 7th in New York.
    opportunity: { id: `opp-${id}`, title: `Work ${id}`, startAt: '2030-12-08T01:00:00Z', cancelledReason: null },
    farm: { name: 'Fern Valley Farm', city: null, state: null, timeZone: 'America/New_York' },
    ...extra,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockBalances.mockResolvedValue([
    { farm: { publicId: 'a', name: 'Fern Valley Farm', city: null, state: null }, balance: 7 },
    { farm: { publicId: 'b', name: 'Oak Hollow', city: null, state: null }, balance: 4 },
  ]);
  mockSignups.mockResolvedValue({
    signups: [
      signup('1', 'upcoming'),
      signup('2', 'not_completed', { reasonIncomplete: 'Left early.' }),
      signup('3', 'cancelled_by_farm', { opportunity: { ...signup('3', 'x').opportunity, cancelledReason: 'Storm.' } }),
      signup('4', 'completed', { tokensEarned: 5 }),
      signup('5', 'awaiting_confirmation'),
    ],
    nextBefore: null,
  });
});

it("totals the member's balances across farms, with their latest signups on the farm's calendar", async () => {
  const { result } = await renderHook(() => useCommunityHomeData());
  await act(async () => {});
  expect(result.current.state).toMatchObject({ status: 'ready', sample: false, data: { tokenBalance: 11 } });
  const data = result.current.state.status === 'ready' ? result.current.state.data : null;
  expect(data?.signups).toHaveLength(HOME_SIGNUP_COUNT);
  expect(data?.signups[0]).toMatchObject({ title: 'Work 1', farmName: 'Fern Valley Farm', day: '2030-12-07', status: 'upcoming' });
  expect(data?.signups[1]).toMatchObject({ status: 'not_completed', reason: 'Left early.' });
  expect(data?.signups[2]).toMatchObject({ status: 'cancelled_by_farm', reason: 'Storm.' });
  expect(data?.signups[3]).toMatchObject({ status: 'completed', tokensEarned: 5 });
});

it('shows the error, and Retry loads again', async () => {
  mockBalances.mockRejectedValueOnce({ code: 'UNAVAILABLE', message: 'Network down.', retryable: true });
  const { result } = await renderHook(() => useCommunityHomeData());
  await act(async () => {});
  expect(result.current.state).toEqual({ status: 'error', message: 'Network down.' });
  await act(async () => result.current.refetch());
  expect(result.current.state.status).toBe('ready');

  const onRetry = jest.fn();
  await render(<CommunityHomeView name="Alex" state={{ status: 'error', message: 'Network down.' }} onRetry={onRetry} />);
  expect(screen.getByRole('alert')).toBeOnTheScreen();
  expect(screen.getByText('Network down.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
  expect(onRetry).toHaveBeenCalled();
});

it('shows the total in the wallet, without the farm count, and opens the Wallet', async () => {
  const onOpenWallet = jest.fn();
  await render(
    <CommunityHomeView
      name="Alex"
      state={{ status: 'ready', sample: false, data: { tokenBalance: 1240, signups: [] } }}
      onOpenWallet={onOpenWallet}
    />,
  );
  expect(screen.getByLabelText('1,240 tokens in wallet')).toBeOnTheScreen();
  expect(screen.queryByText(/across/)).toBeNull();
  await fireEvent.press(screen.getByRole('tab', { name: 'Wallet' }));
  expect(onOpenWallet).toHaveBeenCalled();
});

it('puts each standing in words, with the farm’s reason', () => {
  expect(signupStatusText({ status: 'upcoming' })).toBe('Upcoming');
  expect(signupStatusText({ status: 'awaiting_confirmation' })).toBe('Awaiting confirmation');
  expect(signupStatusText({ status: 'completed', tokensEarned: 5 })).toBe('Completed, +5 tokens');
  expect(signupStatusText({ status: 'completed', tokensEarned: null })).toBe('Completed');
  expect(signupStatusText({ status: 'not_completed', reason: 'Left early.' })).toBe('Not completed: Left early.');
  expect(signupStatusText({ status: 'cancelled_by_farm', reason: null })).toBe('Cancelled by the farm');
});

it('greets the member by first name', () => {
  expect(greeting('Maria Lopez')).toBe('Hi, Maria 👋');
  expect(greeting('  ')).toBe('Hi 👋');
});
