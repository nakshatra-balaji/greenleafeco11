import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';

import FarmsScreen from '@/app/(app)/(community)/farms';
import { CommunityHomeView } from '@/components/community-home-view';
import { FarmDiscoveryCard, FarmDiscoveryCardLoading } from '@/components/farm-discovery-card';
import { FarmDiscoveryView } from '@/components/farm-discovery-view';
import { sampleDiscoveryFarms } from '@/constants/farm-discovery-samples';
import { type DiscoveryFarm, type FarmDiscoveryData, useFarmDiscovery } from '@/hooks/use-farm-discovery';
import type { HomeData } from '@/hooks/use-role-home-data';
import { farmCardLabel, filterFarms } from '@/utils/farm-discovery';

// GLE-157: farm discovery for community members. Presentation over labeled
// sample data; nothing calls Supabase.

const mockRouter = { navigate: jest.fn(), push: jest.fn(), setParams: jest.fn() };
let mockParams: Record<string, string | undefined> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ profile: { name: 'Jordan Lee' } }) }));

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
});

const clover: DiscoveryFarm = {
  id: 'farm-1',
  name: 'Clover Creek Farm',
  city: 'Asheville',
  state: 'NC',
  badges: [{ practice: 'soil-health' }, { practice: 'cover-cropping' }, { practice: 'no-till' }],
  badgeCount: 3,
  volunteersNeeded: true,
};

function ready(farms: DiscoveryFarm[] = sampleDiscoveryFarms()): HomeData<FarmDiscoveryData> {
  return { status: 'ready', data: { farms }, sample: true };
}

function renderView(state: HomeData<FarmDiscoveryData> = ready(), extra: Partial<Parameters<typeof FarmDiscoveryView>[0]> = {}) {
  return render(<FarmDiscoveryView name="Jordan Lee" state={state} onRefetch={jest.fn()} onHome={jest.fn()} {...extra} />);
}

function cardNames() {
  return screen.getAllByRole('button', { name: / badges?/ }).map((card) => card.props.accessibilityLabel.split(',')[0]);
}

describe('farm card', () => {
  it('shows the name, place, badge count, and volunteers marker, read as one label', async () => {
    await render(<FarmDiscoveryCard farm={clover} />);

    expect(screen.getByText('Clover Creek Farm')).toBeOnTheScreen();
    expect(screen.getByText('Asheville, NC')).toBeOnTheScreen();
    expect(screen.getByText('3')).toBeOnTheScreen();
    expect(screen.getByText('badges')).toBeOnTheScreen();
    expect(screen.getByText('Volunteers needed')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Clover Creek Farm, Asheville, North Carolina, 3 badges, volunteers needed' })).toBeOnTheScreen();
    expect(screen.queryByText(/^\+\d/)).toBeNull();
  });

  it('says "1 badge" and leaves out the volunteers marker when it does not apply', async () => {
    await render(<FarmDiscoveryCard farm={{ ...clover, badges: [{ practice: 'soil-health' }], badgeCount: 1, volunteersNeeded: false }} />);
    expect(screen.getByText('badge')).toBeOnTheScreen();
    expect(screen.queryByText('Volunteers needed')).toBeNull();
    expect(screen.getByRole('button', { name: 'Clover Creek Farm, Asheville, North Carolina, 1 badge' })).toBeOnTheScreen();
  });

  it('shows four medals, then a "+N" pill', async () => {
    const willow = sampleDiscoveryFarms().find((farm) => farm.name === 'Willow Bend Farm')!;
    await render(<FarmDiscoveryCard farm={willow} />);
    // The medal row is decorative and hidden from screen readers; the label states the count.
    expect(screen.getByText('+2', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByText('6')).toBeOnTheScreen();
  });

  it('is disabled until the farm page exists, and opens it once it does', async () => {
    const onOpen = jest.fn();
    const { rerender } = await render(<FarmDiscoveryCard farm={clover} />);
    const card = screen.getByRole('button', { name: /Clover Creek Farm/ });
    expect(card).toBeDisabled();
    await fireEvent.press(card);

    await rerender(<FarmDiscoveryCard farm={clover} onOpen={onOpen} />);
    await fireEvent.press(screen.getByRole('button', { name: /Clover Creek Farm/ }));
    expect(onOpen).toHaveBeenCalledWith('farm-1');
  });

  it('has a loading skeleton hidden from screen readers', async () => {
    await render(<FarmDiscoveryCardLoading />);
    expect(screen.toJSON()).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});

describe('search', () => {
  const farms = sampleDiscoveryFarms();

  it('filters by name or city, ignoring case and spaces', () => {
    expect(filterFarms(farms, ' willow ').map((farm) => farm.name)).toEqual(['Willow Bend Farm']);
    expect(filterFarms(farms, 'athens').map((farm) => farm.name)).toEqual(['Sunbeam Acres']);
    expect(filterFarms(farms, 'farm')).toHaveLength(3);
    expect(filterFarms(farms, '')).toHaveLength(5);
  });

  it('narrows the list on the screen, shows no results, and clears', async () => {
    await renderView();
    expect(cardNames()).toHaveLength(5);

    await fireEvent.changeText(screen.getByLabelText('Search farms'), 'Durham');
    expect(cardNames()).toEqual(['Willow Bend Farm']);

    await fireEvent.changeText(screen.getByLabelText('Search farms'), 'Portland');
    expect(screen.getByText('No farms found')).toBeOnTheScreen();
    expect(screen.queryAllByRole('button', { name: / badges?/ })).toHaveLength(0);

    await fireEvent.press(screen.getByRole('button', { name: 'Clear search' }));
    expect(cardNames()).toHaveLength(5);
    expect(screen.getByLabelText('Search farms').props.value).toBe('');
  });
});

describe('farm discovery screen', () => {
  it('shows the labeled sample list under "Discover farms"', async () => {
    await renderView();
    expect(screen.getByText('Discover farms')).toBeOnTheScreen();
    expect(screen.getByText('Sample data · not connected to Green Leaf records yet')).toBeOnTheScreen();
    expect(cardNames()).toEqual(['Clover Creek Farm', 'Sunbeam Acres', 'Willow Bend Farm', 'Meadow Roots', 'Fern Hollow Farm']);
  });

  it('never shows contact details or a street address', async () => {
    await renderView();
    expect(screen.queryAllByText(/@|phone|street|address|\(\d{3}\)|\b\d{5}\b/i, { includeHiddenElements: true })).toHaveLength(0);
    for (const card of screen.getAllByRole('button', { name: / badges?/ })) {
      expect(card.props.accessibilityLabel).not.toMatch(/@|phone|street|address|\d{5}/i);
    }
    for (const farm of sampleDiscoveryFarms()) {
      expect(Object.keys(farm).sort()).toEqual(['badgeCount', 'badges', 'city', 'id', 'name', 'state', 'volunteersNeeded']);
    }
  });

  it('switches to the placeholder map and back', async () => {
    await renderView();
    await fireEvent.press(screen.getByRole('button', { name: 'Show farm map' }));

    expect(screen.getByText('Farm map')).toBeOnTheScreen();
    expect(screen.getByText('Placeholder · sample locations')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Clover Creek Farm, Asheville, North Carolina. Sample location' })).toBeDisabled();
    expect(screen.getAllByRole('button', { name: /Sample location$/ })).toHaveLength(5);

    await fireEvent.press(screen.getByRole('button', { name: 'Show farm list' }));
    expect(screen.queryByText('Farm map')).toBeNull();
    expect(cardNames()).toHaveLength(5);
  });

  it('puts only matching farms on the map', async () => {
    await renderView();
    await fireEvent.changeText(screen.getByLabelText('Search farms'), 'Asheville');
    await fireEvent.press(screen.getByRole('button', { name: 'Show farm map' }));
    expect(screen.getAllByRole('button', { name: /Sample location$/ })).toHaveLength(1);
  });

  it('shows loading, with the search and map toggle disabled', async () => {
    await renderView({ status: 'loading' });
    expect(screen.getByLabelText('Loading farms')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Show farm map' })).toBeDisabled();
    expect(screen.getByLabelText('Search farms').props.editable).toBe(false);
  });

  it('shows the empty state, and Check again refetches', async () => {
    const onRefetch = jest.fn();
    await renderView(ready([]), { onRefetch });
    expect(screen.getByText('Good things are growing')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Check again' }));
    expect(onRefetch).toHaveBeenCalled();
  });

  it('shows the error state, and Retry refetches', async () => {
    const onRefetch = jest.fn();
    await renderView({ status: 'error', message: 'x' }, { onRefetch });
    expect(screen.getByText(/couldn't load farms/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(onRefetch).toHaveBeenCalled();
  });

  it('shows the not-connected state', async () => {
    await renderView({ status: 'unavailable' });
    expect(screen.getByText('Farms will appear here once farm listings are connected.')).toBeOnTheScreen();
    expect(screen.queryByText(/Sample data/)).toBeNull();
  });
});

describe('bottom bar', () => {
  it('selects Farms, opens Home, and keeps Volunteer and Wallet disabled', async () => {
    const onHome = jest.fn();
    await renderView(ready(), { onHome });

    expect(screen.getByRole('tab', { name: 'Farms' })).toBeSelected();
    await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
    expect(onHome).toHaveBeenCalled();
    for (const name of ['Volunteer', 'Wallet']) {
      expect(screen.getByRole('tab', { name })).toBeDisabled();
    }
  });

  it('opens farm discovery from the community home', async () => {
    const onOpenFarms = jest.fn();
    await render(
      <CommunityHomeView
        name="Jordan Lee"
        state={{ status: 'unavailable' }}
        onVerifyBadge={jest.fn()}
        onOpenFarms={onOpenFarms}
        signOut={{ signingOut: false, error: null, onSignOut: jest.fn() }}
      />,
    );
    expect(screen.getByRole('tab', { name: 'Home' })).toBeSelected();
    await fireEvent.press(screen.getByRole('tab', { name: 'Farms' }));
    expect(onOpenFarms).toHaveBeenCalled();
    expect(screen.getByRole('tab', { name: 'Volunteer' })).toBeDisabled();
    expect(screen.getByRole('tab', { name: 'Wallet' })).toBeDisabled();
  });
});

describe('farms route', () => {
  it('opens a farm\'s page from its card, and goes home from the nav', async () => {
    await render(<FarmsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: /Clover Creek Farm/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/farm-detail', params: { id: 'sample-farm-clover-creek' } });
    expect(mockRouter.navigate).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/home');
  });

  it('previews the empty state', async () => {
    mockParams = { preview: 'empty' };
    await render(<FarmsScreen />);
    expect(screen.getByText('Good things are growing')).toBeOnTheScreen();
  });
});

describe('useFarmDiscovery', () => {
  it('returns labeled sample farms and reloads on refetch', async () => {
    const { result } = await renderHook(() => useFarmDiscovery());
    expect(result.current.state).toMatchObject({ status: 'ready', sample: true });
    const first = result.current.state;
    await act(() => result.current.refetch());
    expect(result.current.state).not.toBe(first);
    expect(result.current.state).toEqual(first);
  });

  it('labels a card for screen readers', () => {
    expect(farmCardLabel({ ...clover, volunteersNeeded: false })).toBe('Clover Creek Farm, Asheville, North Carolina, 3 badges');
  });
});
