import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';

import FarmDetailScreen from '@/app/(app)/(community)/farm-detail';
import FarmsScreen from '@/app/(app)/(community)/farms';
import { FarmBadgeRow } from '@/components/farm-badge-row';
import { FarmDetailView, farmProductLabel } from '@/components/farm-detail-view';
import { sampleDiscoveryFarms } from '@/constants/farm-discovery-samples';
import { sampleFarmDetail } from '@/constants/farm-detail-samples';
import { type FarmDetail, useFarmDetail } from '@/hooks/use-farm-detail';
import type { HomeData } from '@/hooks/use-role-home-data';

// Farm detail for community members (Figma community-farm-detail): the
// presentation over labeled sample data, and the real farm from the farm
// discovery, badge, and volunteer services, which are mocked.

const mockRouter = { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), replace: jest.fn(), setParams: jest.fn(), canGoBack: () => true };
let mockParams: Record<string, string | undefined> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ profile: { name: 'Jordan Lee' } }) }));
// The Farms screen loads real farms; these tests open it on its labeled
// sample farms (`?preview=sample`), so the list is empty.
const mockGetFarm = jest.fn();
const mockFindOpportunities = jest.fn();
const mockListBadgeTypes = jest.fn();
jest.mock('@/services/farm-discovery-service', () => ({
  listFarms: () => Promise.resolve({ farms: [], nextAfter: null }),
  getFarm: (...args: unknown[]) => mockGetFarm(...args),
}));
jest.mock('@/services/badge-service', () => ({ listBadgeTypes: () => mockListBadgeTypes() }));
jest.mock('@/services/volunteer-service', () => ({ findOpportunities: (...args: unknown[]) => mockFindOpportunities(...args) }));

const FARM_ID = '3c8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a37';
const realFarm = {
  publicId: FARM_ID,
  name: 'Fern Valley Farm',
  description: 'Vegetables and pasture.',
  location: { city: 'Salinas', state: 'California' },
  products: [
    { publicId: 'aaaaaaaa-3c1d-4e6f-9a7b-2d5c8e1f0a37', name: 'Heirloom Tomatoes', category: 'vegetables', tokenValue: 5, description: 'Mixed heirlooms.', soldOut: false },
    { publicId: 'bbbbbbbb-3c1d-4e6f-9a7b-2d5c8e1f0a37', name: 'Maple Syrup', category: 'other', tokenValue: 1, description: null, soldOut: true },
  ],
  badges: [
    { publicId: '11111111-3c1d-4e6f-9a7b-2d5c8e1f0a37', badgeType: 'Soil Health', grantedAt: '2026-09-01T12:00:00Z', expiresAt: '2027-09-01T12:00:00Z' },
    { publicId: '22222222-3c1d-4e6f-9a7b-2d5c8e1f0a37', badgeType: 'Retired Type', grantedAt: '2026-10-01T12:00:00Z', expiresAt: '2027-10-01T12:00:00Z' },
  ],
};
function found(id: string, title: string, startAt: string, capacity: number, spotsLeft: number) {
  return {
    id, title, description: null, startAt, endAt: startAt, tokenAmount: 10, capacity, spotsLeft, full: spotsLeft === 0,
    completionRequirements: null, safetyInfo: null, accessibilityFeatures: [], accessibilityInfo: null, termsVersion: 1, mySignupId: null,
    farm: { publicId: FARM_ID, name: 'Fern Valley Farm', city: 'Salinas', state: 'California', timeZone: 'America/Los_Angeles' },
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockListBadgeTypes.mockResolvedValue([{ id: 'type-1', name: 'Soil Health', description: null, icon: 'soil', position: 1, durationMonths: 12 }]);
  mockGetFarm.mockResolvedValue(realFarm);
  mockFindOpportunities.mockResolvedValue({
    // 9 PM in Salinas on Nov 20 is already Nov 21 in UTC; the page shows the farm's date.
    opportunities: [found('opp-1', 'Harvest squash', '2026-11-21T05:00:00Z', 4, 1), found('opp-2', 'Fence repair', '2026-11-28T17:00:00Z', 2, 0)],
    nextAfter: null,
  });
});

const clover = sampleFarmDetail('sample-farm-clover-creek')!;

function ready(data: FarmDetail = clover): HomeData<FarmDetail> {
  return { status: 'ready', data, sample: true };
}

function renderView(state: HomeData<FarmDetail> = ready(), extra: Partial<Parameters<typeof FarmDetailView>[0]> = {}) {
  return render(<FarmDetailView state={state} onBack={jest.fn()} onRetry={jest.fn()} onHome={jest.fn()} {...extra} />);
}

describe('farm detail page', () => {
  it('shows the farm, its summary, badges, and up to two opportunities', async () => {
    await renderView();

    expect(screen.getByText('Sample data · not connected to Wundergrow records yet')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Clover Creek Farm' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Asheville, North Carolina')).toBeOnTheScreen();
    expect(screen.getByText('Volunteers needed')).toBeOnTheScreen();

    expect(screen.getByText('Badges earned')).toBeOnTheScreen();
    expect(screen.getByLabelText('Soil health, badge GL-SOIL-024, issued Oct 12, 2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('Cover cropping, badge GL-COVR-018, issued Sep 24, 2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('No-till, badge GL-NOTL-031, issued Aug 18, 2026')).toBeOnTheScreen();

    expect(screen.getByText('Volunteer opportunities')).toBeOnTheScreen();
    expect(screen.getByText('Help plant winter greens')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Help plant winter greens, Saturday, November 21, 2026, 3 of 5 spots filled' })).toBeOnTheScreen();
    expect(screen.getAllByText('3 of 5 spots filled')).toHaveLength(2);
    // Three opportunities exist; the page shows two.
    expect(screen.queryByText('Seed saving workshop')).toBeNull();
  });

  it('never shows contact details or a street address', async () => {
    await renderView();
    expect(screen.queryAllByText(/@|phone|street|address|\(\d{3}\)|\b\d{5}\b/i, { includeHiddenElements: true })).toHaveLength(0);
    for (const farm of sampleDiscoveryFarms()) {
      const detail = sampleFarmDetail(farm.id)!;
      expect(Object.keys(detail).sort()).toEqual(['badges', 'city', 'id', 'name', 'opportunities', 'products', 'state']);
      // Never how many are left.
      for (const product of detail.products) expect(Object.keys(product).sort()).toEqual(['description', 'id', 'name', 'soldOut', 'tokenValue']);
    }
  });

  it('lists the products, by name, with Sold out and no count', async () => {
    await renderView();
    expect(screen.getByText('Products')).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/ tokens?(, sold out)?$/).map((card) => card.props.accessibilityLabel)).toEqual([
      'Dozen eggs, A dozen farm-fresh eggs., 4 tokens',
      'Herb bundle, Freshly gathered kitchen herbs., 2 tokens, sold out',
      'Jar of local honey, A jar of honey from this farm., 14 tokens',
      'Seasonal produce box, Fresh vegetables in season., 5 tokens',
    ]);
    expect(screen.getByText('2 tokens · Sold out')).toBeOnTheScreen();
    expect(screen.getByText('Earn this farm’s tokens by volunteering, then redeem them from your Wallet.')).toBeOnTheScreen();
    expect(farmProductLabel({ id: 'p', name: 'Jam', description: null, tokenValue: 1, soldOut: false })).toBe('Jam, 1 token');
  });

  it('says when a farm has no products', async () => {
    await renderView(ready(sampleFarmDetail('sample-farm-sunbeam-acres')!));
    expect(screen.getByText('No products listed yet.')).toBeOnTheScreen();
    expect(screen.queryByText(/redeem them from your Wallet/)).toBeNull();
  });

  it('follows the data: one badge, and no opportunities', async () => {
    const sunbeam = sampleFarmDetail('sample-farm-sunbeam-acres')!;
    await renderView(ready(sunbeam), { onSeeAllOpportunities: jest.fn() });
    expect(screen.getAllByLabelText(/, badge /)).toHaveLength(1);
    expect(screen.queryByText('Volunteers needed')).toBeNull();
    expect(screen.getByText('No open opportunities right now.')).toBeOnTheScreen();
    expect(screen.queryByRole('link', { name: 'See all volunteer opportunities' })).toBeNull();
  });

  it('keeps an opportunity card disabled and hides "See all" without handlers, and runs them when given', async () => {
    await renderView();
    const card = screen.getByRole('button', { name: /^Help plant winter greens, Saturday, November 21, 2026/ });
    expect(card).toBeDisabled();
    expect(screen.queryByRole('link', { name: 'See all volunteer opportunities' })).toBeNull();

    const onSeeAllOpportunities = jest.fn();
    const onOpenOpportunity = jest.fn();
    await renderView(ready(), { onSeeAllOpportunities, onOpenOpportunity });
    await fireEvent.press(screen.getByRole('link', { name: 'See all volunteer opportunities' }));
    expect(onSeeAllOpportunities).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: /^Help plant winter greens/ }));
    expect(onOpenOpportunity).toHaveBeenCalledWith('sample-opportunity-winter-greens');
  });

  it('shows loading and the error state, and Retry refetches', async () => {
    const onRetry = jest.fn();
    const { rerender } = await renderView({ status: 'loading' });
    expect(screen.getByLabelText('Loading farm…')).toBeOnTheScreen();

    await rerender(<FarmDetailView state={{ status: 'error', message: 'x' }} onBack={jest.fn()} onRetry={onRetry} onHome={jest.fn()} />);
    expect(screen.getByRole('alert')).toHaveTextContent(/Couldn’t load this farm/);
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('shows the not-connected state', async () => {
    await renderView({ status: 'unavailable' });
    expect(screen.getByText('Farm details will appear here once farm listings are connected.')).toBeOnTheScreen();
  });

  it('goes back, and keeps Farms selected in the bottom bar', async () => {
    const onBack = jest.fn();
    await renderView(ready(), { onBack });
    await fireEvent.press(screen.getByRole('button', { name: 'Back to farms' }));
    expect(onBack).toHaveBeenCalled();
    expect(screen.getByRole('tab', { name: 'Farms' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Volunteer' })).toBeDisabled();

    const onVolunteer = jest.fn();
    await renderView(ready(), { onVolunteer });
    await fireEvent.press(screen.getByRole('tab', { name: 'Volunteer' }));
    expect(onVolunteer).toHaveBeenCalled();
  });
});

describe('badge card', () => {
  it('verifies a badge from its own button', async () => {
    const onVerify = jest.fn();
    await render(<FarmBadgeRow badge={clover.badges[0]} onVerify={onVerify} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Verify badge GL-SOIL-024' }));
    expect(onVerify).toHaveBeenCalledWith('GL-SOIL-024');
  });

  it('keeps Verify disabled without a handler', async () => {
    await render(<FarmBadgeRow badge={clover.badges[0]} />);
    expect(screen.getByRole('button', { name: 'Verify badge GL-SOIL-024' })).toBeDisabled();
  });
});

describe('farm detail route', () => {
  it('opens the farm from its discovery card', async () => {
    mockParams = { preview: 'sample' };
    await render(<FarmsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: /^Meadow Roots/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/farm-detail', params: { id: 'sample-farm-meadow-roots' } });
  });

  it('shows the farm in the route, and every sample farm has a page', async () => {
    mockParams = { id: 'sample-farm-meadow-roots' };
    await render(<FarmDetailScreen />);
    expect(screen.getByText('Meadow Roots')).toBeOnTheScreen();
    expect(screen.getByText('Plant a pollinator hedgerow')).toBeOnTheScreen();
    for (const farm of sampleDiscoveryFarms()) expect(sampleFarmDetail(farm.id)?.name).toBe(farm.name);
  });

  it('shows the error state for an unknown farm', async () => {
    mockParams = { id: 'nope' };
    await render(<FarmDetailScreen />);
    expect(screen.getByText('Couldn’t load this farm')).toBeOnTheScreen();
  });

  it('shows a real farm with its valid badges and open opportunities', async () => {
    mockParams = { id: FARM_ID };
    await render(<FarmDetailScreen />);

    expect(await screen.findByText('Fern Valley Farm')).toBeOnTheScreen();
    expect(screen.queryByText(/Sample data/)).toBeNull();
    expect(mockGetFarm).toHaveBeenCalledWith(FARM_ID);
    expect(mockFindOpportunities).toHaveBeenCalledWith({ farmPublicId: FARM_ID });
    expect(screen.getByText('Volunteers needed')).toBeOnTheScreen();
    // Newest first; a badge whose type has no seal still shows.
    expect(screen.getAllByLabelText(/, badge /).map((badge) => badge.props.accessibilityLabel.split(',')[0])).toEqual(['Retired Type', 'Soil Health']);
    expect(screen.getByText('Harvest squash')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Harvest squash, Friday, November 20, 2026, 3 of 4 spots filled' })).toBeOnTheScreen();
    expect(screen.getByText('3 of 4 spots filled')).toBeOnTheScreen();
    expect(screen.getByText('2 of 2 spots filled')).toBeOnTheScreen();
    expect(screen.getByLabelText('Heirloom Tomatoes, Mixed heirlooms., 5 tokens')).toBeOnTheScreen();
    expect(screen.getByLabelText('Maple Syrup, 1 token, sold out')).toBeOnTheScreen();
  });

  it('opens Verify a badge already looked up for a real badge', async () => {
    mockParams = { id: FARM_ID };
    await render(<FarmDetailScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Verify badge 11111111-3c1d-4e6f-9a7b-2d5c8e1f0a37' }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/verify-badge', params: { id: '11111111-3c1d-4e6f-9a7b-2d5c8e1f0a37' } });
  });

  it("opens a real opportunity among this farm's, and See all narrowed to this farm", async () => {
    mockParams = { id: FARM_ID };
    await render(<FarmDetailScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: /^Harvest squash/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/opportunity', params: { id: 'opp-1', farm: FARM_ID } });
    await fireEvent.press(screen.getByRole('link', { name: 'See all volunteer opportunities' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith({ pathname: '/volunteer', params: { farm: FARM_ID, farmName: 'Fern Valley Farm' } });
  });

  it('shows no "Volunteers needed" when every open opportunity is full', async () => {
    mockFindOpportunities.mockResolvedValue({ opportunities: [found('opp-2', 'Fence repair', '2026-11-28T17:00:00Z', 2, 0)], nextAfter: null });
    mockParams = { id: FARM_ID };
    await render(<FarmDetailScreen />);
    expect(await screen.findByText('Fence repair')).toBeOnTheScreen();
    expect(screen.queryByText('Volunteers needed')).toBeNull();
  });

  it("shows the error state for a farm that isn't listed", async () => {
    mockGetFarm.mockResolvedValue(null);
    mockParams = { id: FARM_ID };
    await render(<FarmDetailScreen />);
    expect(await screen.findByText('Couldn’t load this farm')).toBeOnTheScreen();
  });

  it("shows the error state when the farm can't load, and Retry loads it", async () => {
    mockGetFarm.mockRejectedValueOnce(new Error('Network request failed'));
    mockParams = { id: FARM_ID };
    await render(<FarmDetailScreen />);
    expect(await screen.findByText('Couldn’t load this farm')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Fern Valley Farm')).toBeOnTheScreen();
  });

  it('opens Verify a badge, the Volunteer tab from "See all" and the bottom bar, and the Wallet', async () => {
    mockParams = { id: 'sample-farm-clover-creek' };
    await render(<FarmDetailScreen />);

    // A sample farm's rows aren't real opportunities, so they stay off.
    await fireEvent.press(screen.getByRole('button', { name: /^Help plant winter greens/ }));
    expect(mockRouter.push).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('link', { name: 'See all volunteer opportunities' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith({ pathname: '/volunteer', params: { preview: 'sample' } });
    mockRouter.navigate.mockClear();
    await fireEvent.press(screen.getByRole('tab', { name: 'Volunteer' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/volunteer');
    await fireEvent.press(screen.getByRole('tab', { name: 'Wallet' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/wallet');

    await fireEvent.press(screen.getByRole('button', { name: 'Verify badge GL-SOIL-024' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/verify-badge');
  });

  it('returns to discovery with Back', async () => {
    mockParams = { id: 'sample-farm-clover-creek' };
    await render(<FarmDetailScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back to farms' }));
    expect(mockRouter.back).toHaveBeenCalled();
  });
});

describe('useFarmDetail', () => {
  it('returns labeled sample data, an error for an unknown farm, and reloads on refetch', async () => {
    const { result } = await renderHook(() => useFarmDetail('sample-farm-clover-creek'));
    expect(result.current.state).toMatchObject({ status: 'ready', sample: true, data: { name: 'Clover Creek Farm' } });
    const first = result.current.state;
    await act(() => result.current.refetch());
    expect(result.current.state).not.toBe(first);
    expect(result.current.state).toEqual(first);

    const unknown = await renderHook(() => useFarmDetail('nope'));
    expect(unknown.result.current.state.status).toBe('error');
  });
});
