import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';

import FarmDetailScreen from '@/app/(app)/(community)/farm-detail';
import FarmsScreen from '@/app/(app)/(community)/farms';
import { FarmBadgeRow } from '@/components/farm-badge-row';
import { FarmDetailView } from '@/components/farm-detail-view';
import { FarmVolunteerRow } from '@/components/farm-volunteer-row';
import { sampleDiscoveryFarms } from '@/constants/farm-discovery-samples';
import { sampleFarmDetail } from '@/constants/farm-detail-samples';
import { type FarmDetail, useFarmDetail } from '@/hooks/use-farm-detail';
import type { HomeData } from '@/hooks/use-role-home-data';

// Farm detail for community members (Figma community-farm-detail). Presentation
// over labeled sample data; nothing calls Supabase.

const mockRouter = { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), replace: jest.fn(), setParams: jest.fn(), canGoBack: () => true };
let mockParams: Record<string, string | undefined> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ profile: { name: 'Jordan Lee' } }) }));
// The Farms screen loads real farms; these tests open it on its labeled
// sample farms (`?preview=sample`), so the services return nothing.
jest.mock('@/services/farm-discovery-service', () => ({ listFarms: () => Promise.resolve({ farms: [], nextAfter: null }) }));
jest.mock('@/services/badge-service', () => ({ listBadgeTypes: () => Promise.resolve([]) }));

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
});

const clover = sampleFarmDetail('sample-farm-clover-creek')!;

function ready(data: FarmDetail = clover): HomeData<FarmDetail> {
  return { status: 'ready', data, sample: true };
}

function renderView(state: HomeData<FarmDetail> = ready(), extra: Partial<Parameters<typeof FarmDetailView>[0]> = {}) {
  return render(<FarmDetailView name="Jordan Lee" state={state} onBack={jest.fn()} onRetry={jest.fn()} onHome={jest.fn()} {...extra} />);
}

describe('farm detail page', () => {
  it('shows the farm, its summary, badges, and up to two opportunities', async () => {
    await renderView();

    expect(screen.getByText('Farm details')).toBeOnTheScreen();
    expect(screen.getByText('Sample data · not connected to Green Leaf records yet')).toBeOnTheScreen();
    expect(screen.getByText('Clover Creek Farm')).toBeOnTheScreen();
    expect(screen.getByLabelText('Asheville, North Carolina')).toBeOnTheScreen();
    expect(screen.getByLabelText('3 badges, volunteers needed')).toBeOnTheScreen();

    expect(screen.getByText('Badges earned')).toBeOnTheScreen();
    expect(screen.getByLabelText('Soil health, badge GL-SOIL-024, issued Oct 12, 2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('Cover cropping, badge GL-COVR-018, issued Sep 24, 2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('No-till, badge GL-NOTL-031, issued Aug 18, 2026')).toBeOnTheScreen();

    expect(screen.getByText('Volunteer opportunities')).toBeOnTheScreen();
    expect(screen.getByText('Help plant winter greens')).toBeOnTheScreen();
    expect(screen.getByText('Sat, Nov 21, 2026')).toBeOnTheScreen();
    expect(screen.getAllByText('3 of 5 spots filled')).toHaveLength(2);
    // Three opportunities exist; the page shows two.
    expect(screen.queryByText('Seed saving workshop')).toBeNull();
  });

  it('never shows contact details or a street address', async () => {
    await renderView();
    expect(screen.queryAllByText(/@|phone|street|address|\(\d{3}\)|\b\d{5}\b/i, { includeHiddenElements: true })).toHaveLength(0);
    for (const farm of sampleDiscoveryFarms()) {
      const detail = sampleFarmDetail(farm.id)!;
      expect(Object.keys(detail).sort()).toEqual(['badges', 'city', 'id', 'name', 'opportunities', 'state']);
    }
  });

  it('follows the data: one badge, and no opportunities', async () => {
    const sunbeam = sampleFarmDetail('sample-farm-sunbeam-acres')!;
    await renderView(ready(sunbeam));
    expect(screen.getByLabelText('1 badge')).toBeOnTheScreen();
    expect(screen.queryByText('Volunteers needed')).toBeNull();
    expect(screen.getByText('No open opportunities right now.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'See all volunteer opportunities' })).toBeNull();
  });

  it('keeps the volunteer row and "See all" disabled until GLE-181', async () => {
    await renderView();
    const row = screen.getByRole('button', { name: /^Help plant winter greens, Saturday, November 21, 2026/ });
    expect(row).toBeDisabled();
    expect(screen.getByRole('button', { name: 'See all volunteer opportunities' })).toBeDisabled();
  });

  it('shows loading and the error state, and Retry refetches', async () => {
    const onRetry = jest.fn();
    const { rerender } = await renderView({ status: 'loading' });
    expect(screen.getByLabelText('Loading farm')).toBeOnTheScreen();

    await rerender(<FarmDetailView name="Jordan Lee" state={{ status: 'error', message: 'x' }} onBack={jest.fn()} onRetry={onRetry} onHome={jest.fn()} />);
    expect(screen.getByText('Couldn’t load this farm')).toBeOnTheScreen();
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
  });
});

describe('badge and volunteer rows', () => {
  it('verifies a badge from its own button', async () => {
    const onVerify = jest.fn();
    await render(<FarmBadgeRow badge={clover.badges[0]} onVerify={onVerify} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Verify badge GL-SOIL-024' }));
    expect(onVerify).toHaveBeenCalledWith('GL-SOIL-024');
  });

  it('opens an opportunity once it can', async () => {
    const onOpen = jest.fn();
    await render(<FarmVolunteerRow opportunity={clover.opportunities[0]} onOpen={onOpen} />);
    await fireEvent.press(screen.getByRole('button', { name: /Help plant winter greens/ }));
    expect(onOpen).toHaveBeenCalledWith('sample-opportunity-winter-greens');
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

  it('opens Verify a badge, and its volunteer buttons do not navigate', async () => {
    mockParams = { id: 'sample-farm-clover-creek' };
    await render(<FarmDetailScreen />);

    await fireEvent.press(screen.getByRole('button', { name: /^Help plant winter greens/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'See all volunteer opportunities' }));
    expect(mockRouter.push).not.toHaveBeenCalled();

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
