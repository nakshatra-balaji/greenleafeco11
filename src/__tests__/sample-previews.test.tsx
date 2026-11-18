import { render, renderHook, screen } from '@testing-library/react-native';

import FarmsScreen from '@/app/(app)/(community)/farms';
import { FarmBadges } from '@/components/farm-badges';
import { useFarmDetail } from '@/hooks/use-farm-detail';

// Labeled samples are development previews only: production builds never
// show them, whatever the route asks for.

let mockParams: Record<string, string | undefined> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), navigate: jest.fn(), setParams: jest.fn() }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ profile: { name: 'Jordan Lee' } }) }));
jest.mock('@/hooks/use-farm-discovery', () => ({
  ...jest.requireActual('@/hooks/use-farm-discovery'),
  useFarmDiscovery: () => ({ state: { status: 'ready', data: { farms: [] }, sample: false }, refetch: jest.fn() }),
}));
jest.mock('@/services/farm-discovery-service', () => ({ getFarm: jest.fn(), listFarms: jest.fn() }));
jest.mock('@/services/badge-service', () => ({ listBadgeTypes: jest.fn(() => Promise.resolve([])) }));
jest.mock('@/services/volunteer-service', () => ({ findOpportunities: jest.fn() }));

let mockShowSample = false;
jest.mock('@/constants/role-home', () => ({
  get SHOW_SAMPLE_HOME_DATA() {
    return mockShowSample;
  },
  EVIDENCE_WAITING_DAYS: 5,
}));

beforeEach(() => {
  mockParams = {};
  mockShowSample = false;
});

describe('in production builds', () => {
  it("offers no sample badges on a farm's Badges tab", async () => {
    await render(<FarmBadges state={{ status: 'ready', data: [] }} onRetry={jest.fn()} />);
    expect(screen.queryByRole('button', { name: 'Preview sample badges' })).toBeNull();
  });

  it('shows no sample farms, even when the route asks', async () => {
    mockParams = { preview: 'sample' };
    await render(<FarmsScreen />);
    expect(screen.queryByText(/Sample data/)).toBeNull();
  });

  it("opens no sample farm's page", async () => {
    const { result } = await renderHook(() => useFarmDetail('sample-farm-clover-creek'));
    expect(result.current.state).toEqual({ status: 'error', message: 'That farm could not be found.' });
  });
});

describe('in development builds', () => {
  it('keeps the labeled previews', async () => {
    mockShowSample = true;
    await render(<FarmBadges state={{ status: 'ready', data: [] }} onRetry={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Preview sample badges' })).toBeOnTheScreen();
    const { result } = await renderHook(() => useFarmDetail('sample-farm-clover-creek'));
    expect(result.current.state).toMatchObject({ status: 'ready', sample: true });
  });
});
