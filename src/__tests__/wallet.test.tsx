import { fireEvent, render, renderHook, screen, within } from '@testing-library/react-native';
import { Linking } from 'react-native';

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
import { historyTitle, useFarmWallet } from '@/hooks/use-wallet';
import { balanceAfter, pickupLabel, rewardState, tokenRowLabel, walletCardLabel, walletLocation } from '@/utils/wallet';

// The community Wallet screens (Figma community-wallet*; plan entry 6.3): the
// member's real balances, history, and a farm's products from the token
// service, which is mocked, redeeming them (api.md §6.8), and the frames'
// labeled samples, kept as previews. Tokens are per farm.

const mockRouter = { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), replace: jest.fn(), setParams: jest.fn(), canGoBack: () => true };
let mockParams: Record<string, string | undefined> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ profile: { name: 'Jordan Lee' } }) }));

const mockBalances = jest.fn();
const mockHistory = jest.fn();
const mockProducts = jest.fn();
const mockRedeem = jest.fn();
jest.mock('@/services/token-service', () => ({
  listMyBalances: () => mockBalances(),
  listMyHistory: (...args: unknown[]) => mockHistory(...args),
  listWalletProducts: (...args: unknown[]) => mockProducts(...args),
  redeemProduct: (...args: unknown[]) => mockRedeem(...args),
}));
const mockVisit = jest.fn();
jest.mock('@/services/farm-discovery-service', () => ({
  getFarmVisitDetails: (...args: unknown[]) => mockVisit(...args),
}));

const FERN = '3c8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a37';
const OAK = '7d1e2f30-3c1d-4e6f-9a7b-2d5c8e1f0a37';
function entry(id: string, farm: string, kind: string, amount: number, createdAt: string, extra: Record<string, unknown> = {}) {
  return { id, kind, amount, createdAt, farm: { publicId: farm, name: farm === FERN ? 'Fern Valley Farm' : 'Oak Hollow' }, opportunityTitle: null, productName: null, quantity: null, handedOverAt: null, ...extra };
}
function product(publicId: string, name: string, tokenValue: number, extra: Record<string, unknown> = {}) {
  return { publicId, name, description: null, category: 'other', tokenValue, soldOut: false, ...extra };
}
// The farm's address and contact details, while a redemption waits for pickup (api.md §6.25).
const VISIT = {
  name: 'Fern Valley Farm',
  contactPerson: 'Fern Grower',
  contactPhone: '(828) 555-0142',
  contactEmail: 'fern@valley.test',
  address: { street: '9 Valley Road', city: 'Asheville', state: 'North Carolina', zip: '28801' },
  point: null,
};
// Labels of activity rows, which may end with a pickup status.
const ROW_LABEL = /, (earned|redeemed) \d+ tokens?(, .*)?$/;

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
  mockVisit.mockResolvedValue(VISIT);
  mockBalances.mockResolvedValue([
    { farm: { publicId: FERN, name: 'Fern Valley Farm', city: 'Asheville', state: 'NC' }, balance: 7 },
    { farm: { publicId: OAK, name: 'Oak Hollow', city: null, state: null }, balance: 0 },
  ]);
  // Newest first, as the service returns them. Noon UTC keeps the day the same in any zone.
  mockProducts.mockResolvedValue([
    product('prod-eggs', 'Dozen eggs', 3, { description: 'Brown eggs.' }),
    product('prod-honey', 'Honey', 9),
    product('prod-jam', 'Jam', 2, { soldOut: true }),
  ]);
  mockHistory.mockResolvedValue({
    entries: [
      entry('h5', FERN, 'exchange', -3, '2026-11-12T12:00:00Z', { productName: 'Dozen eggs', quantity: 1 }),
      entry('h4', FERN, 'exchange', -3, '2026-11-10T12:00:00Z', { productName: 'Dozen eggs', quantity: 1, handedOverAt: '2026-11-11T12:00:00Z' }),
      entry('h3', FERN, 'credit', 5, '2026-11-08T12:00:00Z', { opportunityTitle: 'Harvest squash' }),
      entry('h2', OAK, 'correction', -1, '2026-11-05T12:00:00Z'),
      entry('h1', FERN, 'credit', 5, '2026-11-01T12:00:00Z', { opportunityTitle: 'Fence repair' }),
    ],
    nextBefore: null,
  });
});

const CLOVER_LABEL = 'Clover Creek Farm, Asheville, North Carolina, 11 tokens, last earned October 12';

function balances() {
  return Object.fromEntries(getSampleWallet().map((entry) => [entry.wallet.farmId, entry.wallet.balance]));
}

describe('real wallet', () => {
  it('shows a card per farm from the token service, with when tokens were last earned', async () => {
    await render(<WalletScreen />);
    expect(await screen.findByRole('button', { name: 'Fern Valley Farm, Asheville, North Carolina, 7 tokens, last earned November 8' })).toBeOnTheScreen();
    // No place given, and nothing earned there.
    expect(screen.getByRole('button', { name: 'Oak Hollow, 0 tokens' })).toBeOnTheScreen();
    expect(screen.queryByText(/Sample data/)).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: /^Fern Valley Farm/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/farm-wallet', params: { id: FERN } });
  });

  it('reads every page of history', async () => {
    mockHistory
      .mockResolvedValueOnce({ entries: [entry('h9', OAK, 'credit', 2, '2026-11-12T12:00:00Z', { opportunityTitle: 'Mulch' })], nextBefore: 'page-2' })
      .mockResolvedValueOnce({ entries: [entry('h1', FERN, 'credit', 5, '2026-11-01T12:00:00Z', { opportunityTitle: 'Fence repair' })], nextBefore: null });
    await render(<WalletScreen />);
    expect(await screen.findByRole('button', { name: /^Fern Valley Farm, .*last earned November 1$/ })).toBeOnTheScreen();
    expect(mockHistory).toHaveBeenLastCalledWith({ before: 'page-2' });
  });

  it('shows the empty state for a member with no tokens, and the error card whose Retry loads again', async () => {
    mockBalances.mockResolvedValueOnce([]);
    await render(<WalletScreen />);
    expect(await screen.findByRole('header', { name: 'Your first tokens start here' })).toBeOnTheScreen();

    mockBalances.mockRejectedValueOnce({ code: 'UNAVAILABLE', message: 'Network down.', retryable: true });
    await render(<WalletScreen />);
    expect(await screen.findByText('Couldn’t load your wallet')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('button', { name: /^Fern Valley Farm/ })).toBeOnTheScreen();
  });

  it("shows one farm's balance, its products, and activity with each redemption's pickup", async () => {
    mockParams = { id: FERN };
    await render(<FarmWalletScreen />);
    expect(await screen.findByLabelText('Fern Valley Farm, Asheville, North Carolina, 7 tokens, last earned November 8')).toBeOnTheScreen();
    expect(mockProducts).toHaveBeenCalledWith(FERN);
    const rows = screen.getAllByLabelText(ROW_LABEL);
    expect(rows.map((row) => row.props.accessibilityLabel)).toEqual([
      'Dozen eggs, November 12, redeemed 3 tokens, waiting for pickup',
      'Dozen eggs, November 10, redeemed 3 tokens, collected',
      'Harvest squash, November 8, earned 5 tokens',
      'Fence repair, November 1, earned 5 tokens',
    ]);
    expect(within(rows[0]).getByText('Nov 12 · Waiting for pickup')).toBeOnTheScreen();
    expect(within(rows[1]).getByText('Nov 10 · Collected')).toBeOnTheScreen();

    // Products by name, with a description only when there is one.
    expect(screen.getByText('Brown eggs.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Redeem Dozen eggs, 3 tokens' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Redeem Honey, need 2 more tokens' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Jam is sold out' })).toBeDisabled();
    expect(screen.queryByText(/Sample data/)).toBeNull();
  });

  it('redeems a product: spends once with one request ID, shows the new balance, and refreshes quietly', async () => {
    mockParams = { id: FERN };
    mockRedeem.mockResolvedValue({ exchangeId: 'x-1', amount: -3, balance: 4, createdAt: '2026-11-17T12:00:00Z' });
    await render(<FarmWalletScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Redeem Dozen eggs, 3 tokens' }));

    const sheet = within(screen.getByTestId('redeem-sheet'));
    expect(sheet.getByText('Cost: 3 tokens')).toBeOnTheScreen();
    expect(sheet.getByText('Balance after: 4 tokens')).toBeOnTheScreen();
    mockBalances.mockResolvedValue([{ farm: { publicId: FERN, name: 'Fern Valley Farm', city: 'Asheville', state: 'NC' }, balance: 4 }]);
    await fireEvent.press(sheet.getByRole('button', { name: 'Redeem for 3 tokens' }));

    expect(mockRedeem).toHaveBeenCalledTimes(1);
    const [request] = mockRedeem.mock.calls[0];
    expect(request).toEqual({ productPublicId: 'prod-eggs', tokenValue: 3, requestId: expect.stringMatching(/^[0-9a-f-]{36}$/) });
    const success = within(screen.getByTestId('redeem-sheet'));
    expect(await success.findByRole('header', { name: 'Redeemed' })).toBeOnTheScreen();
    expect(success.getByText('Dozen eggs')).toBeOnTheScreen();
    expect(success.getByText('Current balance: 4 tokens')).toBeOnTheScreen();
    // The quiet refresh: the wallet loads again without a loading state.
    expect(mockBalances).toHaveBeenCalledTimes(2);
    expect(screen.queryByLabelText('Loading this wallet…')).toBeNull();

    await fireEvent.press(success.getByRole('button', { name: 'Done' }));
    expect(screen.queryByTestId('redeem-sheet')).toBeNull();
    expect(screen.getByLabelText(/^Fern Valley Farm, Asheville, North Carolina, 4 tokens/)).toBeOnTheScreen();
  });

  it('says why a redemption failed, shows the new price, and retries with the same request ID', async () => {
    mockParams = { id: FERN };
    mockRedeem
      .mockRejectedValueOnce({ code: 'CONFLICT', message: 'The price has changed to 4 tokens. Check it and try again.', retryable: false })
      .mockResolvedValueOnce({ exchangeId: 'x-2', amount: -4, balance: 3, createdAt: '2026-11-17T12:00:00Z' });
    await render(<FarmWalletScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Redeem Dozen eggs, 3 tokens' }));
    mockProducts.mockResolvedValue([product('prod-eggs', 'Dozen eggs', 4)]);
    await fireEvent.press(within(screen.getByTestId('redeem-sheet')).getByRole('button', { name: 'Redeem for 3 tokens' }));

    const sheet = within(screen.getByTestId('redeem-sheet'));
    expect(await sheet.findByRole('alert')).toHaveTextContent('The price has changed to 4 tokens. Check it and try again.');
    // The open sheet follows the refreshed product.
    expect(await sheet.findByText('Cost: 4 tokens')).toBeOnTheScreen();
    await fireEvent.press(sheet.getByRole('button', { name: 'Redeem for 4 tokens' }));

    expect(await sheet.findByRole('header', { name: 'Redeemed' })).toBeOnTheScreen();
    const [first, second] = mockRedeem.mock.calls.map(([request]) => request);
    expect(second).toMatchObject({ tokenValue: 4, requestId: first.requestId });
  });

  it('uses a new request ID each time the sheet opens', async () => {
    mockParams = { id: FERN };
    mockRedeem.mockRejectedValue({ code: 'CAPACITY_REACHED', message: 'This product is sold out.', retryable: false });
    await render(<FarmWalletScreen />);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await fireEvent.press(await screen.findByRole('button', { name: 'Redeem Dozen eggs, 3 tokens' }));
      const sheet = within(screen.getByTestId('redeem-sheet'));
      await fireEvent.press(sheet.getByRole('button', { name: 'Redeem for 3 tokens' }));
      expect(await sheet.findByRole('alert')).toHaveTextContent('This product is sold out.');
      await fireEvent.press(sheet.getByRole('button', { name: 'Cancel' }));
    }
    const [first, second] = mockRedeem.mock.calls.map(([request]) => request.requestId);
    expect(first).not.toEqual(second);
  });

  it('shows where to pick up while a redemption is waiting, and opens directions', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    mockParams = { id: FERN };
    await render(<FarmWalletScreen />);
    expect(await screen.findByRole('header', { name: 'Where to pick up' })).toBeOnTheScreen();
    expect(mockVisit).toHaveBeenCalledWith(FERN);
    expect(screen.getByLabelText('Address: 9 Valley Road, Asheville, North Carolina 28801')).toBeOnTheScreen();
    expect(screen.getByText('Contact: Fern Grower')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('link', { name: 'Get directions' }));
    expect(openURL).toHaveBeenCalledWith(expect.stringContaining('9%20Valley%20Road'));
    openURL.mockRestore();
  });

  it('asks only once something is waiting, so a first redemption shows it after the quiet refresh', async () => {
    const collected = [
      entry('h4', FERN, 'exchange', -3, '2026-11-10T12:00:00Z', { productName: 'Dozen eggs', quantity: 1, handedOverAt: '2026-11-11T12:00:00Z' }),
      entry('h3', FERN, 'credit', 5, '2026-11-08T12:00:00Z', { opportunityTitle: 'Harvest squash' }),
    ];
    mockHistory.mockResolvedValue({ entries: collected, nextBefore: null });
    mockRedeem.mockResolvedValue({ exchangeId: 'x-1', amount: -3, balance: 4, createdAt: '2026-11-17T12:00:00Z' });
    mockParams = { id: FERN };
    await render(<FarmWalletScreen />);
    expect(await screen.findByRole('button', { name: 'Redeem Dozen eggs, 3 tokens' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Where to pick up' })).toBeNull();
    expect(mockVisit).not.toHaveBeenCalled();

    mockHistory.mockResolvedValue({
      entries: [entry('h6', FERN, 'exchange', -3, '2026-11-17T12:00:00Z', { productName: 'Dozen eggs', quantity: 1 }), ...collected],
      nextBefore: null,
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Redeem Dozen eggs, 3 tokens' }));
    await fireEvent.press(within(screen.getByTestId('redeem-sheet')).getByRole('button', { name: 'Redeem for 3 tokens' }));
    await fireEvent.press(await within(screen.getByTestId('redeem-sheet')).findByRole('button', { name: 'Done' }));
    expect(await screen.findByRole('header', { name: 'Where to pick up' })).toBeOnTheScreen();
    expect(mockVisit).toHaveBeenCalledWith(FERN);
  });

  it("shows the error card for a farm the member has no tokens at", async () => {
    mockParams = { id: '00000000-3c1d-4e6f-9a7b-2d5c8e1f0a37' };
    await render(<FarmWalletScreen />);
    expect(await screen.findByText('That wallet could not be found.')).toBeOnTheScreen();
  });

  it('names each kind of history row', () => {
    expect(historyTitle(entry('a', FERN, 'credit', 5, '2026-11-01T12:00:00Z', { opportunityTitle: 'Harvest squash' }) as never)).toBe('Harvest squash');
    expect(historyTitle(entry('b', FERN, 'exchange', -6, '2026-11-01T12:00:00Z', { productName: 'Dozen eggs', quantity: 2 }) as never)).toBe('Dozen eggs × 2');
    expect(historyTitle(entry('c', FERN, 'correction', 1, '2026-11-01T12:00:00Z') as never)).toBe('Adjustment by Wundergrow');
    expect(walletLocation({ city: '', state: 'NC' })).toBe('NC');
  });
});

describe('Wallet tab', () => {
  beforeEach(() => {
    mockParams = { preview: 'sample' };
  });

  it('shows one card per farm with its own balance and no total', async () => {
    await render(<WalletScreen />);

    expect(screen.getByRole('header', { name: 'Wallet' })).toBeOnTheScreen();
    expect(screen.getByText('Sample data · not connected to Wundergrow records yet')).toBeOnTheScreen();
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
    expect(await screen.findByRole('header', { name: 'Your first tokens start here' })).toBeOnTheScreen();
    expect(screen.queryAllByRole('button', { name: /tokens, last earned/ })).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Find volunteer opportunities' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/volunteer');
  });

  it('shows loading, and the error card whose Retry refetches', async () => {
    mockParams = { preview: 'loading' };
    await render(<WalletScreen />);
    expect(screen.getByLabelText('Loading your wallet…')).toBeOnTheScreen();

    mockParams = { preview: 'error' };
    await render(<WalletScreen />);
    expect(screen.getByText('Couldn’t load your wallet')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(mockRouter.setParams).toHaveBeenCalledWith({ preview: undefined });
  });

  it('shows "not connected" and no sample in production builds', async () => {
    mockShowSample = false;
    mockParams = { preview: 'sample' };
    await render(<WalletScreen />);
    expect(screen.getByText('Your wallet will appear here once it’s connected.')).toBeOnTheScreen();
    expect(screen.queryByText(/Sample data/)).toBeNull();
    expect(screen.queryAllByRole('button', { name: /tokens, last earned/ })).toHaveLength(0);
  });
});

describe('farm wallet', () => {
  it('shows each reward state: Available, Not enough tokens, and Sold out, each saying why it is off', async () => {
    mockParams = { id: SAMPLE_CLOVER_CREEK };
    await render(<FarmWalletScreen />);

    expect(screen.getByRole('header', { name: 'Clover Creek Farm' })).toBeOnTheScreen();
    expect(screen.getByLabelText(CLOVER_LABEL)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Redeem Seasonal produce box, 5 tokens' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Redeem Dozen eggs, 4 tokens' })).toBeEnabled();

    // 11 tokens against a cost of 14: disabled, and it says why.
    expect(screen.getByRole('button', { name: 'Redeem Jar of local honey, need 3 more tokens' })).toBeDisabled();
    expect(screen.getByText('Need 3 more tokens', { includeHiddenElements: true })).toBeOnTheScreen();

    // Sold out: the button stays, off, with the reason under it (Figma "Redeem Card").
    expect(screen.getByRole('button', { name: 'Herb bundle is sold out' })).toBeDisabled();
    expect(screen.getByText('Sold out', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getAllByText('Redeem for 5 tokens')).toHaveLength(1);
  });

  it('announces earned and redeemed rows in words, newest first', async () => {
    mockParams = { id: SAMPLE_CLOVER_CREEK };
    await render(<FarmWalletScreen />);
    const rows = screen.getAllByLabelText(ROW_LABEL);
    expect(rows.map((row) => row.props.accessibilityLabel)).toEqual([
      'Harvest help, October 12, earned 2 tokens',
      'Seasonal produce box, October 10, redeemed 5 tokens',
      'Garden help, October 8, earned 4 tokens',
      'Dozen eggs, October 6, redeemed 4 tokens',
      'Planting help, October 4, earned 6 tokens',
    ]);
    expect(within(rows[0]).getByText('+2 tokens')).toBeOnTheScreen();
    expect(within(rows[1]).getByText('−5 tokens')).toBeOnTheScreen();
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
    await fireEvent.press(sheet.getByRole('button', { name: 'Redeem for 5 tokens' }));

    const success = within(screen.getByTestId('redeem-sheet'));
    expect(await success.findByRole('header', { name: 'Redeemed' })).toBeOnTheScreen();
    expect(success.getByText('Seasonal produce box')).toBeOnTheScreen();
    expect(success.getByText('The farm will hand it over when you pick it up. Where to find them is on this farm’s wallet.')).toBeOnTheScreen();
    expect(success.getByText('Current balance: 6 tokens')).toBeOnTheScreen();
    expect(mockRedeem).not.toHaveBeenCalled();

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
    const onConfirm = jest.fn(async () => ({ ok: true as const }));
    await render(<RedeemSheet item={honey} balance={11} onConfirm={onConfirm} onClose={jest.fn()} trigger={{ current: null }} />);
    expect(screen.getByText('Balance after: not enough tokens')).toBeOnTheScreen();
    const confirm = screen.getByRole('button', { name: 'Redeem for 14 tokens, need 3 more tokens' });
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
    expect(screen.getByLabelText('Loading this wallet…')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Clover Creek Farm' })).toBeOnTheScreen();

    mockParams = { id: SAMPLE_CLOVER_CREEK, preview: 'error' };
    await render(<FarmWalletScreen />);
    expect(screen.getByText('Couldn’t load this wallet')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(mockRouter.setParams).toHaveBeenCalledWith({ preview: undefined });
    // Samples are in memory: nothing is fetched.
    expect(mockBalances).not.toHaveBeenCalled();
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

  it('keeps the samples out of production builds, and Redeem off without a way to redeem', async () => {
    mockShowSample = false;
    mockParams = { id: SAMPLE_CLOVER_CREEK };
    await render(<FarmWalletScreen />);
    expect(screen.getByText('This wallet will appear here once it’s connected.')).toBeOnTheScreen();
    expect(screen.queryAllByRole('button', { name: /^Redeem/ })).toHaveLength(0);
    const { result } = await renderHook(() => useFarmWallet(SAMPLE_CLOVER_CREEK));
    expect(result.current.state).toEqual({ status: 'unavailable' });

    // With data but no onRedeem, every button is disabled.
    const [clover] = sampleFarmWallets();
    await render(
      <FarmWalletView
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
    mockParams = { preview: 'sample' };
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
    expect(tokenRowLabel({ id: 'a', type: 'redeemed', title: 'Dozen eggs', date: '2026-10-06', amount: 1, pickup: 'waiting' })).toBe(
      'Dozen eggs, October 6, redeemed 1 token, waiting for pickup',
    );
    expect(pickupLabel({ id: 'a', type: 'redeemed', title: 'Eggs', date: '2026-10-06', amount: 1, pickup: 'collected' })).toBe('Collected');
    expect(pickupLabel({ id: 'a', type: 'earned', title: 'Harvest', date: '2026-10-06', amount: 1 })).toBeNull();
  });
});
