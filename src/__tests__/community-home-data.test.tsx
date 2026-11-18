import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';

import { acrossFarms, CommunityHomeView, signupSubtitle } from '@/components/community-home-view';
import { HOME_SIGNUP_COUNT, useCommunityHomeData } from '@/hooks/use-role-home-data';

// The community home's tokens and My volunteering (plan entries 5.3 and 6.3),
// from the token and volunteer services, which are mocked.

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));

const mockBalances = jest.fn();
const mockHistory = jest.fn();
const mockSignups = jest.fn();
jest.mock('@/services/token-service', () => ({
  listMyBalances: () => mockBalances(),
  listMyHistory: (...args: unknown[]) => mockHistory(...args),
}));
jest.mock('@/services/volunteer-service', () => ({ listMySignups: (...args: unknown[]) => mockSignups(...args) }));

function signup(id: string, standing: string, extra: Record<string, unknown> = {}) {
  return {
    id, standing, reasonIncomplete: null, tokensEarned: null,
    opportunity: { id: `opp-${id}`, title: `Work ${id}`, startAt: '2030-12-07T14:00:00Z', cancelledReason: null },
    ...extra,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockBalances.mockResolvedValue([
    { farm: { publicId: 'a', name: 'Fern Valley Farm', city: null, state: null }, balance: 7 },
    { farm: { publicId: 'b', name: 'Oak Hollow', city: null, state: null }, balance: 4 },
  ]);
  mockHistory.mockResolvedValue({
    entries: [
      { id: 'h3', kind: 'exchange', amount: -3, createdAt: '2030-12-03T12:00:00Z', farm: { publicId: 'a', name: 'Fern Valley Farm' }, opportunityTitle: null, productName: 'Dozen eggs', quantity: 1 },
      { id: 'h2', kind: 'credit', amount: 5, createdAt: '2030-12-02T12:00:00Z', farm: { publicId: 'a', name: 'Fern Valley Farm' }, opportunityTitle: 'Harvest squash', productName: null, quantity: null },
      { id: 'h1', kind: 'credit', amount: 4, createdAt: '2030-12-01T12:00:00Z', farm: { publicId: 'b', name: 'Oak Hollow' }, opportunityTitle: 'Mulch', productName: null, quantity: null },
    ],
    nextBefore: null,
  });
  mockSignups.mockResolvedValue({
    signups: [
      signup('1', 'upcoming'),
      signup('2', 'not_completed', { reasonIncomplete: 'Left early.' }),
      signup('3', 'cancelled_by_farm', { opportunity: { ...signup('3', 'x').opportunity, cancelledReason: 'Storm.' } }),
      signup('4', 'completed', { tokensEarned: 5 }),
      signup('5', 'awaiting_confirmation'),
      signup('6', 'upcoming'),
    ],
    nextBefore: null,
  });
});

const signOut = { signingOut: false, error: null, onSignOut: jest.fn() };

it("totals the member's balances across farms, with the two latest rows and their signups", async () => {
  const { result } = await renderHook(() => useCommunityHomeData());
  await act(async () => {});
  expect(result.current.state).toMatchObject({
    status: 'ready',
    sample: false,
    data: {
      tokenBalance: 11,
      farmCount: 2,
      recentLedger: [
        { id: 'h3', label: 'Dozen eggs', amount: -3 },
        { id: 'h2', label: 'Harvest squash', amount: 5 },
      ],
    },
  });
  const data = result.current.state.status === 'ready' ? result.current.state.data : null;
  expect(data?.signups).toHaveLength(HOME_SIGNUP_COUNT);
  expect(data?.signups[1]).toMatchObject({ status: 'not_completed', reason: 'Left early.' });
  expect(data?.signups[2]).toMatchObject({ status: 'cancelled_by_farm', reason: 'Storm.' });
  expect(data?.signups[3]).toMatchObject({ status: 'completed', tokensEarned: 5 });
});

it('shows the error, and Try again loads again', async () => {
  mockBalances.mockRejectedValueOnce({ code: 'UNAVAILABLE', message: 'Network down.', retryable: true });
  const { result } = await renderHook(() => useCommunityHomeData());
  await act(async () => {});
  expect(result.current.state).toEqual({ status: 'error', message: 'Network down.' });
  await act(async () => result.current.refetch());
  expect(result.current.state.status).toBe('ready');

  const onRetry = jest.fn();
  await render(<CommunityHomeView name="Alex" state={{ status: 'error', message: 'Network down.' }} onRetry={onRetry} onVerifyBadge={jest.fn()} signOut={signOut} />);
  await fireEvent.press(screen.getByRole('link', { name: 'Try again' }));
  expect(onRetry).toHaveBeenCalled();
});

it('says how many farms the total is across, and opens the Wallet', async () => {
  const onOpenWallet = jest.fn();
  await render(
    <CommunityHomeView
      name="Alex"
      state={{ status: 'ready', sample: false, data: { tokenBalance: 11, farmCount: 2, recentLedger: [], signups: [] } }}
      onVerifyBadge={jest.fn()}
      onOpenWallet={onOpenWallet}
      signOut={signOut}
    />,
  );
  expect(screen.getByText('11 tokens')).toBeOnTheScreen();
  expect(screen.getByText('across 2 farms')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('link', { name: 'Open your wallet' }));
  expect(onOpenWallet).toHaveBeenCalled();
  expect(acrossFarms(1)).toBe('across 1 farm');
});

it('puts each standing in words', () => {
  const date = '2030-12-07T14:00:00Z';
  expect(signupSubtitle({ status: 'upcoming', date })).toMatch(/– upcoming$/);
  expect(signupSubtitle({ status: 'awaiting_confirmation', date })).toBe('Awaiting farm confirmation');
  expect(signupSubtitle({ status: 'completed', date, tokensEarned: 5 })).toMatch(/– completed, \+5 tokens$/);
  expect(signupSubtitle({ status: 'not_completed', date, reason: 'Left early.' })).toBe('Not completed: Left early.');
  expect(signupSubtitle({ status: 'cancelled_by_farm', date, reason: null })).toBe('Cancelled by the farm');
});
