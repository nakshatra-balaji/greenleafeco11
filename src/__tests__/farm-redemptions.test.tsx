import { fireEvent, render, screen } from '@testing-library/react-native';

import { FarmRedemptions } from '@/components/farm-redemptions';
import { listFarmRedemptions, markRedemptionHandedOver, type FarmRedemption } from '@/services/token-service';

// The farm's Redemptions on its dashboard (api.md §6.23): members redeem at
// once, and the farm marks each one handed over at pickup. The token service
// is mocked.

jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/services/token-service', () => ({
  listFarmRedemptions: jest.fn(),
  markRedemptionHandedOver: jest.fn(),
}));

const mockList = jest.mocked(listFarmRedemptions);
const mockMark = jest.mocked(markRedemptionHandedOver);

function redemption(id: string, extra: Partial<FarmRedemption> = {}): FarmRedemption {
  return {
    exchangeId: id,
    memberName: 'Morgan Member',
    productName: 'Herb Bundle',
    quantity: 1,
    createdAt: '2026-12-08T15:30:00Z',
    handedOverAt: null,
    ...extra,
  };
}

beforeEach(() => {
  mockList.mockReset();
  mockMark.mockReset();
});

it('lists what is waiting for pickup, with the member and the quantity, and never a balance', async () => {
  mockList.mockResolvedValue({ redemptions: [redemption('ex-1'), redemption('ex-2', { productName: 'Eggs', quantity: 2, memberName: 'Vic Volunteer' })], nextBefore: null });
  await render(<FarmRedemptions />);

  expect(screen.getByRole('header', { name: 'Redemptions' })).toBeOnTheScreen();
  expect(await screen.findByText('Herb Bundle')).toBeOnTheScreen();
  expect(screen.getByText('Eggs × 2')).toBeOnTheScreen();
  expect(screen.getAllByText(/^Morgan Member · Redeemed /)).toHaveLength(1);
  expect(screen.getByRole('tab', { name: 'Waiting for pickup' })).toBeSelected();
  expect(mockList).toHaveBeenCalledWith({ waiting: true, before: undefined });
  expect(screen.queryAllByText(/balance/i)).toHaveLength(0);
});

it('marks one handed over, which takes it off the waiting list', async () => {
  mockList.mockResolvedValue({ redemptions: [redemption('ex-1'), redemption('ex-2', { productName: 'Eggs' })], nextBefore: null });
  mockMark.mockResolvedValue('2026-12-08T16:00:00Z');
  await render(<FarmRedemptions />);

  await fireEvent.press(await screen.findByRole('button', { name: 'Mark Herb Bundle for Morgan Member handed over' }));
  expect(mockMark).toHaveBeenCalledWith('ex-1');
  expect(await screen.findByText('Eggs')).toBeOnTheScreen();
  expect(screen.queryByText('Herb Bundle')).toBeNull();
});

it('keeps a redemption it couldn’t mark, and says why', async () => {
  mockList.mockResolvedValue({ redemptions: [redemption('ex-1')], nextBefore: null });
  mockMark.mockRejectedValue({ code: 'FORBIDDEN', message: 'You do not have permission to do that.', retryable: false });
  await render(<FarmRedemptions />);

  await fireEvent.press(await screen.findByRole('button', { name: /^Mark Herb Bundle/ }));
  expect(await screen.findByRole('alert')).toHaveTextContent('You do not have permission to do that.');
  expect(screen.getByText('Herb Bundle')).toBeOnTheScreen();
});

it('shows the handed-over list, with when, and no Handed over button', async () => {
  mockList
    .mockResolvedValueOnce({ redemptions: [], nextBefore: null })
    .mockResolvedValueOnce({ redemptions: [redemption('ex-9', { handedOverAt: '2026-12-08T16:00:00Z' })], nextBefore: null });
  await render(<FarmRedemptions />);
  expect(await screen.findByText('Nothing waiting for pickup')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('tab', { name: 'Handed over' }));
  expect(await screen.findByText(/^Handed over Dec 8/)).toBeOnTheScreen();
  expect(mockList).toHaveBeenLastCalledWith({ waiting: false, before: undefined });
  expect(screen.queryByRole('button', { name: /^Mark / })).toBeNull();
});

it('loads the next page with Show more', async () => {
  mockList
    .mockResolvedValueOnce({ redemptions: [redemption('ex-1')], nextBefore: 'page-2' })
    .mockResolvedValueOnce({ redemptions: [redemption('ex-2', { productName: 'Eggs' })], nextBefore: null });
  await render(<FarmRedemptions />);

  await fireEvent.press(await screen.findByRole('button', { name: 'Show more' }));
  expect(mockList).toHaveBeenLastCalledWith({ waiting: true, before: 'page-2' });
  expect(await screen.findByText('Eggs')).toBeOnTheScreen();
  expect(screen.getByText('Herb Bundle')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
});

it('shows a loading failure and tries again', async () => {
  mockList
    .mockRejectedValueOnce({ code: 'UNAVAILABLE', message: 'Unable to connect.', retryable: true })
    .mockResolvedValueOnce({ redemptions: [redemption('ex-1')], nextBefore: null });
  await render(<FarmRedemptions />);

  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent('Unable to connect.');
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Herb Bundle')).toBeOnTheScreen();
  expect(screen.getAllByRole('tab')).toHaveLength(2);
});
