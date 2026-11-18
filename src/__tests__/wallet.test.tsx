import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react-native';

import FarmWalletScreen from '@/app/(app)/(community)/farm-wallet';
import WalletScreen from '@/app/(app)/(community)/wallet';
import { FarmWalletView } from '@/components/farm-wallet-view';
import { RedeemSheet } from '@/components/redeem-sheet';
import {
  getSampleWallet,
  redeemSample,
  resetSampleWallet,
  SAMPLE_CLOVER_CREEK,
  SAMPLE_SUNBEAM,
  SAMPLE_WILLOW_BEND,
  sampleFarmWallets,
} from '@/constants/wallet-samples';
import { useFarmWallet, useWallet } from '@/hooks/use-wallet';
import { balanceAfter, rewardState, tokenRowLabel, walletCardLabel } from '@/utils/wallet';

// The community Wallet screens (Figma community-wallet*), over labeled sample
// data held in memory. Tokens are per farm. Nothing calls Supabase.

const mockRouter = { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), replace: jest.fn(), setParams: jest.fn(), canGoBack: () => true };
let mockParams: Record<string, string | undefined> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ profile: { name: 'Jordan Lee' } }) }));

// Redeemed rows take today's date; the tests never read the real clock.
jest.mock('@/utils/volunteer', () => ({ ...jest.requireActual('@/utils/volunteer'), localToday: () => '2026-11-17' }));

let mockShowSample = true;
jest.mock('@/constants/role-home', () => ({
  get SHOW_SAMPLE_HOME_DATA() {
    return mockShowSample;
  },
  EVIDENCE_WAITING_DAYS: 5,
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockShowSample = true;
  resetSampleWallet();
});

const CLOVER_LABEL = 'Clover Creek Farm, Asheville, North Carolina, 11 tokens, last earned October 12';

function balances() {
  return Object.fromEntries(getSampleWallet().map((entry) => [entry.wallet.farmId, entry.wallet.balance]));
}

describe('Wallet tab', () => {
  it('shows one card per farm with its own balance and no total', async () => {
    await render(<WalletScreen />);

    expect(screen.getByRole('header', { name: 'Wallet' })).toBeOnTheScreen();
    expect(screen.getByText('Sample data · not connected to Green Leaf records yet')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: CLOVER_LABEL })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Sunbeam Acres, Athens, Georgia, 2 tokens, last earned October 12' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Willow Bend Farm, Durham, North Carolina, 6 tokens, last earned October 12' })).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: /tokens, last earned/ })).toHaveLength(3);
    // 11 + 2 + 6: no card, label, or line adds the farms together.
    expect(screen.queryByText('19')).toBeNull();
    expect(screen.queryAllByText(/total/i, { includeHiddenElements: true })).toHaveLength(0);
  });

  it('opens a farm’s wallet from its card', async () => {
    await render(<WalletScreen />);
    await fireEvent.press(screen.getByRole('button', { name: CLOVER_LABEL }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/farm-wallet', params: { id: SAMPLE_CLOVER_CREEK } });
  });

  it('selects Wallet and opens Home, Farms, and Volunteer', async () => {
    await render(<WalletScreen />);
    expect(screen.getByRole('tab', { name: 'Wallet' })).toBeSelected();
    for (const [name, path] of [
      ['Home', '/home'],
      ['Farms', '/farms'],
      ['Volunteer', '/volunteer'],
    ] as const) {
      await fireEvent.press(screen.getByRole('tab', { name }));
      expect(mockRouter.navigate).toHaveBeenCalledWith(path);
    }
  });

  it('shows the empty state, whose button opens the Volunteer tab', async () => {
    mockParams = { preview: 'empty' };
    await render(<WalletScreen />);
    expect(screen.getByRole('header', { name: 'Your first tokens start here' })).toBeOnTheScreen();
    expect(screen.queryAllByRole('button', { name: /tokens, last earned/ })).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Find volunteer opportunities' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/volunteer');
  });

  it('shows loading, and the error card whose Retry refetches', async () => {
    mockParams = { preview: 'loading' };
    await render(<WalletScreen />);
    expect(screen.getByLabelText('Loading your wallet')).toBeOnTheScreen();

    mockParams = { preview: 'error' };
    await render(<WalletScreen />);
    expect(screen.getByText('Couldn’t load your wallet')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(mockRouter.setParams).toHaveBeenCalledWith({ preview: undefined });

    const { result } = await renderHook(() => useWallet());
    const first = result.current.state;
    await act(async () => result.current.refetch());
    expect(result.current.state).not.toBe(first);
    expect(result.current.state).toEqual(first);
  });

  it('shows "not connected" and no sample in production builds', async () => {
    mockShowSample = false;
    await render(<WalletScreen />);
    expect(screen.getByText('Your wallet will appear here once it’s connected.')).toBeOnTheScreen();
    expect(screen.queryByText(/Sample data/)).toBeNull();
    expect(screen.queryAllByRole('button', { name: /tokens, last earned/ })).toHaveLength(0);
  });
});

describe('farm wallet', () => {
  it('shows each reward state: Available, Not enough tokens, and Sold out with no button', async () => {
    mockParams = { id: SAMPLE_CLOVER_CREEK };
    await render(<FarmWalletScreen />);

    expect(screen.getByRole('header', { name: 'Clover Creek Farm' })).toBeOnTheScreen();
    expect(screen.getByLabelText(CLOVER_LABEL)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Redeem Seasonal produce box, 5 tokens' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Redeem Dozen eggs, 4 tokens' })).toBeEnabled();

    // 11 tokens against a cost of 14: disabled, and it says why.
    expect(screen.getByRole('button', { name: 'Redeem Jar of local honey, need 3 more tokens' })).toBeDisabled();
    expect(screen.getByText('Need 3 more', { includeHiddenElements: true })).toBeOnTheScreen();

    expect(screen.getByLabelText('Herb bundle is sold out')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Herb bundle/ })).toBeNull();
    expect(screen.getByLabelText('Costs 2 tokens')).toBeOnTheScreen();
  });

  it('announces earned and redeemed rows in words, newest first', async () => {
    mockParams = { id: SAMPLE_CLOVER_CREEK };
    await render(<FarmWalletScreen />);
    const rows = screen.getAllByLabelText(/, (earned|redeemed) \d+ tokens?$/);
    expect(rows.map((row) => row.props.accessibilityLabel)).toEqual([
      'Harvest help, October 12, earned 2 tokens',
      'Seasonal produce box, October 10, redeemed 5 tokens',
      'Garden help, October 8, earned 4 tokens',
      'Dozen eggs, October 6, redeemed 4 tokens',
      'Planting help, October 4, earned 6 tokens',
    ]);
    expect(within(rows[0]).getByText('+2')).toBeOnTheScreen();
    expect(within(rows[1]).getByText('−5')).toBeOnTheScreen();
  });

  it('redeems through the sheet: lowers only this farm’s balance, adds a redeemed row, and shows success', async () => {
    mockParams = { id: SAMPLE_CLOVER_CREEK };
    await render(<FarmWalletScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Redeem Seasonal produce box, 5 tokens' }));

    const sheet = within(screen.getByTestId('redeem-sheet'));
    expect(sheet.getByRole('header', { name: 'Seasonal produce box' })).toBeOnTheScreen();
    expect(sheet.getByText('Your balance: 11 tokens')).toBeOnTheScreen();
    expect(sheet.getByText('Cost: 5 tokens')).toBeOnTheScreen();
    expect(sheet.getByText('Balance after: 6 tokens')).toBeOnTheScreen();
    await fireEvent.press(sheet.getByRole('button', { name: 'Confirm redeem' }));

    const success = within(screen.getByTestId('redeem-sheet'));
    expect(success.getByRole('header', { name: 'Redeemed' })).toBeOnTheScreen();
    expect(success.getByText('Seasonal produce box')).toBeOnTheScreen();
    expect(success.getByText('More details about your item will follow.')).toBeOnTheScreen();
    expect(success.getByText('Current balance: 6 tokens')).toBeOnTheScreen();

    expect(balances()).toEqual({ [SAMPLE_CLOVER_CREEK]: 6, [SAMPLE_SUNBEAM]: 2, [SAMPLE_WILLOW_BEND]: 6 });
    const clover = getSampleWallet().find((entry) => entry.wallet.farmId === SAMPLE_CLOVER_CREEK)!;
    expect(clover.activity[0]).toMatchObject({ type: 'redeemed', title: 'Seasonal produce box', date: '2026-11-17', amount: 5 });
    expect(getSampleWallet().find((entry) => entry.wallet.farmId === SAMPLE_WILLOW_BEND)!.activity).toEqual(
      sampleFarmWallets()[2].activity,
    );

    await fireEvent.press(success.getByRole('button', { name: 'Done' }));
    expect(screen.queryByTestId('redeem-sheet')).toBeNull();
    expect(screen.getByLabelText('Seasonal produce box, November 17, redeemed 5 tokens')).toBeOnTheScreen();
    expect(screen.getByLabelText('Clover Creek Farm, Asheville, North Carolina, 6 tokens, last earned October 12')).toBeOnTheScreen();
    // With 6 left, the 5-token box is still available and the honey needs 8 more.
    expect(screen.getByRole('button', { name: 'Redeem Jar of local honey, need 8 more tokens' })).toBeDisabled();
  });

  it('closes the sheet with Cancel without redeeming', async () => {
    mockParams = { id: SAMPLE_CLOVER_CREEK };
    await render(<FarmWalletScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Redeem Dozen eggs, 4 tokens' }));
    await fireEvent.press(within(screen.getByTestId('redeem-sheet')).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByTestId('redeem-sheet')).toBeNull();
    expect(balances()[SAMPLE_CLOVER_CREEK]).toBe(11);
  });

  it('never lets the balance go below zero', async () => {
    const honey = sampleFarmWallets()[0].items.find((item) => item.name === 'Jar of local honey')!;
    const herbs = sampleFarmWallets()[0].items.find((item) => item.name === 'Herb bundle')!;
    expect(rewardState(11, honey)).toEqual({ kind: 'short', need: 3 });
    expect(balanceAfter(11, honey.cost)).toBe(-3);
    expect(redeemSample(SAMPLE_CLOVER_CREEK, honey.id, '2026-11-17')).toBe(false);
    expect(redeemSample(SAMPLE_CLOVER_CREEK, herbs.id, '2026-11-17')).toBe(false);
    expect(balances()[SAMPLE_CLOVER_CREEK]).toBe(11);

    // Even if the sheet were opened for it, Confirm stays disabled.
    const onConfirm = jest.fn(() => true);
    await render(<RedeemSheet item={honey} balance={11} onConfirm={onConfirm} onClose={jest.fn()} trigger={{ current: null }} />);
    expect(screen.getByText('Balance after: not enough tokens')).toBeOnTheScreen();
    const confirm = screen.getByRole('button', { name: 'Confirm redeem, need 3 more tokens' });
    expect(confirm).toBeDisabled();
    await fireEvent.press(confirm);
    expect(onConfirm).not.toHaveBeenCalled();

    // Spending down to exactly zero is allowed.
    expect(redeemSample(SAMPLE_WILLOW_BEND, 'sample-item-flowers', '2026-11-17')).toBe(true);
    expect(redeemSample(SAMPLE_WILLOW_BEND, 'sample-item-flowers', '2026-11-17')).toBe(true);
    expect(redeemSample(SAMPLE_WILLOW_BEND, 'sample-item-flowers', '2026-11-17')).toBe(false);
    expect(balances()[SAMPLE_WILLOW_BEND]).toBe(0);
  });

  it('shows the no-rewards state', async () => {
    mockParams = { id: SAMPLE_SUNBEAM };
    await render(<FarmWalletScreen />);
    expect(screen.getByText('Nothing to redeem just yet. Check back for more from this farm.')).toBeOnTheScreen();
    expect(screen.queryAllByRole('button', { name: /^Redeem/ })).toHaveLength(0);
    expect(screen.getByLabelText('Compost help, October 12, earned 2 tokens')).toBeOnTheScreen();
  });

  it('shows the error card for an unknown farm', async () => {
    mockParams = { id: 'sample-farm-unknown' };
    await render(<FarmWalletScreen />);
    expect(screen.getByText('That wallet could not be found.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeOnTheScreen();
  });

  it('shows loading and the error card with the farm’s name, and Retry refetches', async () => {
    mockParams = { id: SAMPLE_CLOVER_CREEK, preview: 'loading' };
    await render(<FarmWalletScreen />);
    expect(screen.getByLabelText('Loading this wallet')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Clover Creek Farm' })).toBeOnTheScreen();

    mockParams = { id: SAMPLE_CLOVER_CREEK, preview: 'error' };
    await render(<FarmWalletScreen />);
    expect(screen.getByText('Couldn’t load this wallet')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(mockRouter.setParams).toHaveBeenCalledWith({ preview: undefined });

    const { result } = await renderHook(() => useFarmWallet(SAMPLE_CLOVER_CREEK));
    const first = result.current.state;
    await act(async () => result.current.refetch());
    expect(result.current.state).not.toBe(first);
    expect(result.current.state).toEqual(first);
  });

  it('goes back, keeps Wallet selected, and returns to the Wallet tab', async () => {
    mockParams = { id: SAMPLE_CLOVER_CREEK };
    await render(<FarmWalletScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back to wallet' }));
    expect(mockRouter.back).toHaveBeenCalled();
    expect(screen.getByRole('tab', { name: 'Wallet' })).toBeSelected();
    await fireEvent.press(screen.getByRole('tab', { name: 'Wallet' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/wallet');
  });

  it('keeps Redeem disabled in production builds', async () => {
    mockShowSample = false;
    mockParams = { id: SAMPLE_CLOVER_CREEK };
    await render(<FarmWalletScreen />);
    expect(screen.getByText('This wallet will appear here once it’s connected.')).toBeOnTheScreen();
    expect(screen.queryAllByRole('button', { name: /^Redeem/ })).toHaveLength(0);
    const { result } = await renderHook(() => useFarmWallet(SAMPLE_CLOVER_CREEK));
    expect(result.current.redeem).toBeUndefined();

    // With data but no redeem (a production build once data is connected), every button is disabled.
    const [clover] = sampleFarmWallets();
    await render(
      <FarmWalletView
        name="Jordan Lee"
        state={{ status: 'ready', sample: true, data: clover }}
        onBack={jest.fn()}
        onRetry={jest.fn()}
        onHome={jest.fn()}
        onFarms={jest.fn()}
        onVolunteer={jest.fn()}
      />,
    );
    const buttons = screen.getAllByRole('button', { name: /^Redeem/ });
    expect(buttons).toHaveLength(3);
    buttons.forEach((button) => expect(button).toBeDisabled());
    expect(screen.getByRole('button', { name: 'Redeem Seasonal produce box, not connected yet' })).toBeDisabled();
  });
});

describe('public data only', () => {
  it('shows no contact details or street address, and the types hold none', async () => {
    const pattern = /@|phone|street|address|\(\d{3}\)|\b\d{5}\b/i;
    await render(<WalletScreen />);
    expect(screen.queryAllByText(pattern, { includeHiddenElements: true })).toHaveLength(0);
    mockParams = { id: SAMPLE_CLOVER_CREEK };
    await render(<FarmWalletScreen />);
    expect(screen.queryAllByText(pattern, { includeHiddenElements: true })).toHaveLength(0);

    for (const entry of sampleFarmWallets()) {
      expect(Object.keys(entry.wallet).sort()).toEqual(['balance', 'city', 'farmId', 'lastEarned', 'name', 'state']);
      for (const record of [entry.wallet, ...entry.items, ...entry.activity]) {
        expect(Object.keys(record).some((key) => /contact|email|phone|address|street|pickup|cash|dollar|price|expir/i.test(key))).toBe(false);
      }
    }
  });
});

describe('labels', () => {
  it('reads a card and a row as one sentence', () => {
    const [clover] = sampleFarmWallets();
    expect(walletCardLabel(clover.wallet)).toBe(CLOVER_LABEL);
    expect(walletCardLabel({ ...clover.wallet, balance: 1, lastEarned: null })).toBe('Clover Creek Farm, Asheville, North Carolina, 1 token');
    expect(tokenRowLabel({ id: 'a', type: 'redeemed', title: 'Dozen eggs', date: '2026-10-06', amount: 1 })).toBe('Dozen eggs, October 6, redeemed 1 token');
  });
});
