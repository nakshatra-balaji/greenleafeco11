import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';

import FarmsScreen from '@/app/(app)/(community)/farms';
import { CommunityHomeView } from '@/components/community-home-view';
import { FarmDiscoveryCard, FarmDiscoveryCardLoading } from '@/components/farm-discovery-card';
import { FarmDiscoveryView, nearMeMessage } from '@/components/farm-discovery-view';
import { sampleDiscoveryFarms } from '@/constants/farm-discovery-samples';
import { type DiscoveryFarm, type FarmDiscoveryData, useFarmDiscovery } from '@/hooks/use-farm-discovery';
import type { HomeData } from '@/hooks/use-role-home-data';
import type { BadgeType } from '@/services/badge-service';
import type { PublicFarmBadge, PublicFarmPage, PublicFarmSummary } from '@/services/farm-discovery-service';
import { farmCardLabel, filterFarms } from '@/utils/farm-discovery';

// GLE-157, GLE-198, GLE-199, and badges plan step 3.5: farm discovery for community members. The
// screen's presentation is tested over labeled sample data; the route and
// useFarmDiscovery() over the farm discovery and badge services, mocked here.

const mockRouter = { navigate: jest.fn(), push: jest.fn(), setParams: jest.fn() };
let mockParams: Record<string, string | undefined> = {};
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (effect: () => void | (() => void)) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ profile: { name: 'Jordan Lee' } }) }));

const mockListFarms = jest.fn();
const mockListBadgeTypes = jest.fn();
jest.mock('@/services/farm-discovery-service', () => ({ listFarms: (...args: unknown[]) => mockListFarms(...args) }));
// The device's location, near Salinas, for the route's Near me.
jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getCurrentPositionAsync: jest.fn(async () => ({ coords: { latitude: 36.7, longitude: -121.65 } })),
  Accuracy: { Balanced: 3 },
}));
jest.mock('@/services/badge-service', () => ({ listBadgeTypes: () => mockListBadgeTypes() }));

function badgeType(name: string, icon: BadgeType['icon'], position: number): BadgeType {
  return { id: `type-${position}`, name, description: null, icon, position, durationMonths: 12 };
}

const badgeTypes = [badgeType('Soil Health', 'soil', 1), badgeType('Biodiversity', 'flower', 5), badgeType('Community', 'community', 6)];

function publicBadge(badgeType: string, grantedAt: string): PublicFarmBadge {
  return { publicId: `badge-${badgeType}`, badgeType, grantedAt, expiresAt: '2027-11-01T00:00:00Z' };
}

// As the service returns them: badges in badge type order, and a full state name.
const fernValley: PublicFarmSummary = {
  publicId: 'public-farm-1',
  name: 'Fern Valley Farm',
  location: { city: 'Salinas', state: 'California' },
  point: { latitude: 36.6612, longitude: -121.6046, exact: true },
  productCategories: ['eggs'],
  badges: [
    publicBadge('Soil Health', '2026-10-01T12:00:00Z'),
    publicBadge('Biodiversity', '2026-11-10T12:00:00Z'),
    // Its type is no longer active, so it has no medal.
    publicBadge('Retired Practice', '2026-09-01T12:00:00Z'),
  ],
  // An upcoming opportunity of its has a spot left.
  volunteersNeeded: true,
};

const willowCreek: PublicFarmSummary = {
  publicId: 'public-farm-2',
  name: 'Willow Creek Orchard',
  location: { city: 'Hood River', state: 'Oregon' },
  point: { latitude: 45.69, longitude: -121.54, exact: false },
  productCategories: ['eggs', 'fruits', 'honey'],
  badges: [publicBadge('Soil Health', '2026-10-17T12:00:00Z')],
  volunteersNeeded: false,
};

function page(farms: PublicFarmSummary[], nextAfter: string | null = null): PublicFarmPage {
  return { farms, nextAfter };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockListBadgeTypes.mockResolvedValue(badgeTypes);
  mockListFarms.mockResolvedValue(page([fernValley, willowCreek]));
});

const clover: DiscoveryFarm = {
  id: 'farm-1',
  name: 'Clover Creek Farm',
  city: 'Asheville',
  state: 'NC',
  badges: [{ practice: 'soil-health' }, { practice: 'cover-cropping' }, { practice: 'no-till' }],
  badgeCount: 3,
  productCategories: ['vegetables', 'herbs'],
  volunteersNeeded: true,
  point: { latitude: 35.58, longitude: -82.62, exact: false },
};

function ready(farms: DiscoveryFarm[] = sampleDiscoveryFarms()): HomeData<FarmDiscoveryData> {
  return { status: 'ready', data: { farms }, sample: true };
}

function renderView(state: HomeData<FarmDiscoveryData> = ready(), extra: Partial<Parameters<typeof FarmDiscoveryView>[0]> = {}) {
  return render(<FarmDiscoveryView name="Jordan Lee" state={state} onRefetch={jest.fn()} onHome={jest.fn()} {...extra} />);
}

function cardNames() {
  return screen.queryAllByRole('button', { name: /, \d+ badges?(,|$)/ }).map((card) => card.props.accessibilityLabel.split(',')[0]);
}

/** The farms with a pin on the map, in order (the map stand-in draws each marker as a button). */
function pinNames() {
  return screen.queryAllByRole('button', { name: /, (exact|approximate) location$/ }).map((pin) => pin.props.accessibilityLabel.split(',')[0]);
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

  it('combines product, badge, and state filters', () => {
    expect(filterFarms(farms, '', { productCategory: 'fruits' }).map(farm => farm.name)).toEqual(['Willow Bend Farm']);
    expect(filterFarms(farms, '', { practice: 'water-care' }).map(farm => farm.name)).toEqual(['Willow Bend Farm']);
    expect(filterFarms(farms, '', { state: 'NC' }).map(farm => farm.name)).toEqual(['Clover Creek Farm', 'Willow Bend Farm']);
    expect(filterFarms(farms, 'willow', { productCategory: 'fruits', practice: 'water-care', state: 'NC' })
      .map(farm => farm.name)).toEqual(['Willow Bend Farm']);
  });

  it('narrows the list on the screen, shows no results, and clears', async () => {
    await renderView();
    expect(cardNames()).toHaveLength(5);

    await fireEvent.changeText(screen.getByLabelText('Search farms'), 'Durham');
    expect(cardNames()).toEqual(['Willow Bend Farm']);

    await fireEvent.changeText(screen.getByLabelText('Search farms'), 'Portland');
    expect(screen.getByText('No farms found')).toBeOnTheScreen();
    expect(screen.queryAllByRole('button', { name: /, \d+ badges?(,|$)/ })).toHaveLength(0);

    await fireEvent.press(screen.getByRole('button', { name: 'Clear search' }));
    expect(cardNames()).toHaveLength(5);
    expect(screen.getByLabelText('Search farms').props.value).toBe('');
  });
});

describe('farm discovery screen', () => {
  it('shows the labeled sample list under "Discover farms"', async () => {
    await renderView();
    expect(screen.getByText('Discover farms')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Notifications' })).toBeNull();
    expect(screen.getByText('Sample data · not connected to Green Leaf records yet')).toBeOnTheScreen();
    expect(cardNames()).toEqual(['Clover Creek Farm', 'Sunbeam Acres', 'Willow Bend Farm', 'Meadow Roots', 'Fern Hollow Farm']);
  });

  it('never shows contact details or a street address', async () => {
    await renderView();
    expect(screen.queryAllByText(/@|phone|street|address|\(\d{3}\)|\b\d{5}\b/i, { includeHiddenElements: true })).toHaveLength(0);
    for (const card of screen.getAllByRole('button', { name: /, \d+ badges?(,|$)/ })) {
      expect(card.props.accessibilityLabel).not.toMatch(/@|phone|street|address|\d{5}/i);
    }
    for (const farm of sampleDiscoveryFarms()) {
      expect(Object.keys(farm).sort()).toEqual(['badgeCount', 'badges', 'city', 'id', 'name', 'point', 'productCategories', 'state', 'volunteersNeeded']);
    }
  });

  it('switches to the map, with a pin for each farm that has a point, and back', async () => {
    await renderView();
    await fireEvent.press(screen.getByRole('button', { name: 'Show farm map' }));

    expect(screen.getByLabelText('Map of 4 farms')).toBeOnTheScreen();
    expect(pinNames()).toEqual(['Clover Creek Farm', 'Sunbeam Acres', 'Willow Bend Farm', 'Meadow Roots']);
    expect(screen.getByRole('button', { name: 'Clover Creek Farm, Asheville, North Carolina, exact location' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Sunbeam Acres, Athens, Georgia, approximate location' })).toBeOnTheScreen();
    // Only approximate points get a circle around them.
    expect(screen.getAllByTestId('map-circle')).toHaveLength(3);
    // Fern Hollow Farm has no point yet.
    expect(screen.getByText('1 farm isn’t on the map yet.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Show farm list' }));
    expect(screen.queryByLabelText(/^Map of/)).toBeNull();
    expect(cardNames()).toHaveLength(5);
  });

  it('shows a tapped pin\'s farm card, which opens the farm\'s page', async () => {
    const onOpenFarm = jest.fn();
    await renderView(ready(), { onOpenFarm });
    await fireEvent.press(screen.getByRole('button', { name: 'Show farm map' }));
    expect(cardNames()).toEqual([]);

    await fireEvent.press(screen.getByRole('button', { name: /^Willow Bend Farm, .*location$/ }));
    expect(cardNames()).toEqual(['Willow Bend Farm']);
    await fireEvent.press(screen.getByRole('button', { name: /^Willow Bend Farm, Durham, North Carolina, 6 badges/ }));
    expect(onOpenFarm).toHaveBeenCalledWith('sample-farm-willow-bend');
  });

  it('puts only matching farms on the map, and moves the map to them', async () => {
    await renderView();
    await fireEvent.changeText(screen.getByLabelText('Search farms'), 'Asheville');
    await fireEvent.press(screen.getByRole('button', { name: 'Show farm map' }));
    expect(pinNames()).toEqual(['Clover Creek Farm']);
    expect(screen.getByTestId('map-view').props.region).toMatchObject({ latitude: 35.578612, longitude: -82.618254 });
  });

  it('says when none of the farms shown are on the map', async () => {
    await renderView();
    await fireEvent.press(screen.getByRole('button', { name: 'Show farm map' }));
    await fireEvent.press(screen.getByRole('button', { name: 'State: All states' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Tennessee' }));
    expect(pinNames()).toEqual([]);
    expect(screen.getByText('None of these farms are on the map yet.')).toBeOnTheScreen();
    expect(screen.getByText('1 farm isn’t on the map yet.')).toBeOnTheScreen();
  });

  it('filters map pins by product, badge, and state, then clears the filters', async () => {
    await renderView();
    await fireEvent.press(screen.getByRole('button', { name: 'Show farm map' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Products: All products' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Fruits' }));
    expect(pinNames()).toEqual(['Willow Bend Farm']);

    await fireEvent.press(screen.getByRole('button', { name: 'Badges: All badges' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Water Care' }));
    await fireEvent.press(screen.getByRole('button', { name: 'State: All states' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'North Carolina' }));
    expect(screen.getByRole('button', { name: 'Products: Fruits' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Badges: Water Care' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'State: North Carolina' })).toBeSelected();

    await fireEvent.press(screen.getByRole('button', { name: 'State: North Carolina' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'South Carolina' }));
    expect(screen.getByText('No farms found')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Clear filters' }));
    expect(pinNames()).toHaveLength(4);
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
    // No sample map stands in for an empty list any more (farm map plan step 4).
    expect(screen.getByRole('button', { name: 'Show farm map' })).toBeDisabled();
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

// Farm map plan step 6: Farms near me, over the sample farms (Durham, Asheville,
// Greenville, and Athens have points; Fern Hollow Farm has none).
describe('farms near me', () => {
  const DURHAM = { latitude: 36.0, longitude: -78.9 };
  function nearMe(location: Parameters<typeof FarmDiscoveryView>[0]['nearMe'] extends infer T ? T extends { location: infer L } ? L : never : never) {
    return { location, onRequest: jest.fn(), onTurnOff: jest.fn() };
  }

  it('sorts nearest first, with each card\'s distance, farms without a point last, and says the location stays on the device', async () => {
    await renderView(ready(), { nearMe: nearMe({ status: 'on', point: DURHAM }) });
    expect(cardNames()).toEqual(['Willow Bend Farm', 'Clover Creek Farm', 'Meadow Roots', 'Sunbeam Acres', 'Fern Hollow Farm']);
    expect(screen.getByText(/Durham, NC · About \d mi/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Willow Bend Farm, .*, about \d miles away$/ })).toBeOnTheScreen();
    // A farm without a point has no distance.
    expect(screen.getByRole('button', { name: /^Fern Hollow Farm, Knoxville, Tennessee, 1 badge$/ })).toBeOnTheScreen();
    expect(screen.getByText(/your location isn’t sent or saved/)).toBeOnTheScreen();
  });

  it('narrows to a distance, says when no farm is that close, and widens again', async () => {
    const view = await renderView(ready(), { nearMe: nearMe({ status: 'on', point: DURHAM }) });
    await fireEvent.press(screen.getByRole('button', { name: 'Near me: any distance' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Within 10 miles' }));
    expect(cardNames()).toEqual(['Willow Bend Farm']);
    expect(screen.getByRole('button', { name: 'Near me: within 10 miles' })).toBeSelected();

    // From Oregon, nothing is within 10 miles.
    await view.rerender(<FarmDiscoveryView name="Jordan Lee" state={ready()} onRefetch={jest.fn()} onHome={jest.fn()}
      nearMe={nearMe({ status: 'on', point: { latitude: 45.69, longitude: -121.54 } })} />);
    expect(screen.getByText('No farms within 10 miles')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Show farm map' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Show any distance' }));
    expect(cardNames()).toHaveLength(5);
  });

  it('asks for the location only when turned on, and turns off from its sheet', async () => {
    const off = nearMe({ status: 'off' });
    const view = await renderView(ready(), { nearMe: off });
    expect(screen.queryByText(/your location/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Near me' }));
    expect(off.onRequest).toHaveBeenCalledTimes(1);

    const on = nearMe({ status: 'on', point: DURHAM });
    await view.rerender(<FarmDiscoveryView name="Jordan Lee" state={ready()} onRefetch={jest.fn()} onHome={jest.fn()} nearMe={on} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Near me: any distance' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Turn off Near me' }));
    expect(on.onTurnOff).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ status: 'asking' } as const, 'Finding where you are…'],
    [{ status: 'denied' } as const, 'Green Leaf can’t use your location. Allow location access for this app or site to see farms near you.'],
    [{ status: 'unavailable' } as const, 'Your location isn’t available right now. Check that location services are on, then try Near me again.'],
  ])('says so when the location is %o, and the list works as before', async (location, text) => {
    await renderView(ready(), { nearMe: nearMe(location) });
    expect(screen.getByText(text)).toBeOnTheScreen();
    expect(cardNames()).toEqual(sampleDiscoveryFarms().map((farm) => farm.name));
    expect(nearMeMessage(location)?.problem).toBe(location.status !== 'asking');
  });

  it('keeps the button from asking twice while it\'s finding the location', async () => {
    await renderView(ready(), { nearMe: nearMe({ status: 'asking' }) });
    expect(screen.getByRole('button', { name: 'Near me' })).toBeDisabled();
    expect(screen.getByText('Finding you…')).toBeOnTheScreen();
  });

  it('marks the member on the map, with only the farms within the distance', async () => {
    await renderView(ready(), { nearMe: nearMe({ status: 'on', point: DURHAM }) });
    await fireEvent.press(screen.getByRole('button', { name: 'Near me: any distance' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Within 25 miles' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Show farm map' }));
    expect(screen.getByRole('button', { name: 'Your location' })).toBeOnTheScreen();
    expect(screen.getByText(/The blue dot is you\.$/)).toBeOnTheScreen();
    expect(pinNames()).toEqual(['Willow Bend Farm']);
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
  it('shows the listed farms, unlabeled, and searches them by name or city', async () => {
    await render(<FarmsScreen />);

    expect(await screen.findByRole('button', { name: 'Fern Valley Farm, Salinas, California, 3 badges, volunteers needed' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Willow Creek Orchard, Hood River, Oregon, 1 badge' })).toBeOnTheScreen();
    expect(screen.getByText('Salinas, California')).toBeOnTheScreen();
    expect(cardNames()).toEqual(['Fern Valley Farm', 'Willow Creek Orchard']);
    expect(screen.queryByText(/Sample data/)).toBeNull();
    // Only the farm with an open spot shows the marker.
    expect(screen.getAllByText('Volunteers needed')).toHaveLength(1);

    await fireEvent.changeText(screen.getByLabelText('Search farms'), 'hood river');
    expect(cardNames()).toEqual(['Willow Creek Orchard']);
  });

  it('sorts by the device\'s location for Near me, without ever sending it to farm browsing', async () => {
    mockListFarms.mockResolvedValue(page([willowCreek, fernValley]));
    await render(<FarmsScreen />);
    expect(await screen.findByText('Willow Creek Orchard')).toBeOnTheScreen();
    expect(cardNames()).toEqual(['Willow Creek Orchard', 'Fern Valley Farm']);
    const callsBefore = mockListFarms.mock.calls.length;

    await fireEvent.press(screen.getByRole('button', { name: 'Near me' }));
    expect(await screen.findByRole('button', { name: 'Near me: any distance' })).toBeOnTheScreen();
    // Fern Valley, in Salinas, is the nearer.
    expect(cardNames()).toEqual(['Fern Valley Farm', 'Willow Creek Orchard']);
    expect(mockListFarms.mock.calls.length).toBe(callsBefore);
    expect(JSON.stringify(mockListFarms.mock.calls)).not.toMatch(/36\.7|121\.65|latitude/);
  });

  it("opens a farm's page from its card, and goes home from the nav", async () => {
    await render(<FarmsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: /Fern Valley Farm/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/farm-detail', params: { id: 'public-farm-1' } });
    expect(mockRouter.navigate).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
    expect(mockRouter.navigate).toHaveBeenCalledWith('/home');
  });

  it('shows the error state when farms can\'t load, and Retry loads them', async () => {
    mockListFarms.mockRejectedValueOnce(new Error('Network request failed'));
    await render(<FarmsScreen />);
    expect(await screen.findByText(/couldn't load farms/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Fern Valley Farm')).toBeOnTheScreen();
    expect(mockRouter.setParams).toHaveBeenCalledWith({ preview: undefined });
  });

  it('shows the empty state when no farms are listed', async () => {
    mockListFarms.mockResolvedValue(page([]));
    await render(<FarmsScreen />);
    expect(await screen.findByText('Good things are growing')).toBeOnTheScreen();
  });

  it('previews the empty state', async () => {
    mockParams = { preview: 'empty' };
    await render(<FarmsScreen />);
    expect(await screen.findByText('Good things are growing')).toBeOnTheScreen();
  });

  it('previews the labeled sample farms', async () => {
    mockParams = { preview: 'sample' };
    await render(<FarmsScreen />);
    expect(screen.getByText('Sample data · not connected to Green Leaf records yet')).toBeOnTheScreen();
    expect(cardNames()).toEqual(sampleDiscoveryFarms().map((farm) => farm.name));
  });
});

describe('useFarmDiscovery', () => {
  async function loaded() {
    const hook = await renderHook(() => useFarmDiscovery());
    await waitFor(() => expect(hook.result.current.state.status).not.toBe('loading'));
    return hook;
  }

  function names(state: HomeData<FarmDiscoveryData>) {
    return state.status === 'ready' ? state.data.farms.map((farm) => farm.name) : [];
  }

  it('loads every page and gives each farm its public ID, place, and medals, newest first', async () => {
    mockListFarms.mockResolvedValueOnce(page([fernValley], 'cursor-1')).mockResolvedValueOnce(page([willowCreek]));
    const { result } = await loaded();

    expect(mockListFarms.mock.calls).toEqual([[{ after: undefined }], [{ after: 'cursor-1' }]]);
    expect(result.current.state).toEqual({
      status: 'ready',
      sample: false,
      data: {
        farms: [
          {
            id: 'public-farm-1',
            name: 'Fern Valley Farm',
            city: 'Salinas',
            state: 'California',
            badges: [{ practice: 'biodiversity' }, { practice: 'soil-health' }],
            badgeCount: 3,
            productCategories: ['eggs'],
            volunteersNeeded: true,
            point: { latitude: 36.6612, longitude: -121.6046, exact: true },
          },
          {
            id: 'public-farm-2',
            name: 'Willow Creek Orchard',
            city: 'Hood River',
            state: 'Oregon',
            badges: [{ practice: 'soil-health' }],
            badgeCount: 1,
            productCategories: ['eggs', 'fruits', 'honey'],
            volunteersNeeded: false,
            point: { latitude: 45.69, longitude: -121.54, exact: false },
          },
        ],
      },
    });
  });

  it('gives a medal by the badge type\'s icon, not its name', async () => {
    mockListBadgeTypes.mockResolvedValue([badgeType('Healthy Soil', 'soil', 1)]);
    mockListFarms.mockResolvedValue(page([{ ...willowCreek, badges: [publicBadge('Healthy Soil', '2026-10-17T12:00:00Z')] }]));
    const { result } = await loaded();
    expect(result.current.state).toMatchObject({ data: { farms: [{ badges: [{ practice: 'soil-health' }] }] } });
  });

  it('reports an error, and refetch loads again', async () => {
    mockListBadgeTypes.mockRejectedValueOnce(new Error('Network request failed'));
    const { result } = await loaded();
    expect(result.current.state.status).toBe('error');

    await act(() => result.current.refetch());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    expect(names(result.current.state)).toEqual(['Fern Valley Farm', 'Willow Creek Orchard']);
  });

  it('keeps the latest load when an older one finishes later', async () => {
    let finishFirst: (value: PublicFarmPage) => void = () => {};
    mockListFarms
      .mockReturnValueOnce(new Promise<PublicFarmPage>((resolve) => { finishFirst = resolve; }))
      .mockResolvedValueOnce(page([willowCreek]));
    const { result } = await renderHook(() => useFarmDiscovery());

    await act(() => result.current.refetch());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    await act(async () => finishFirst(page([fernValley])));
    expect(names(result.current.state)).toEqual(['Willow Creek Orchard']);
  });

  it('labels a card for screen readers', () => {
    expect(farmCardLabel({ ...clover, volunteersNeeded: false })).toBe('Clover Creek Farm, Asheville, North Carolina, 3 badges');
  });
});
