import { sampleDiscoveryFarms } from '@/constants/farm-discovery-samples';
import { US_REGION, farmPinLabel, placeFarms, regionForPoints, unplacedNote, withOpacity } from '@/utils/farm-map';

// Farm map plan step 4: what both maps show.

describe('placing farms', () => {
  it('keeps farms with a point, in order, and counts the rest', () => {
    const { placed, unplaced } = placeFarms(sampleDiscoveryFarms());
    expect(placed.map((farm) => farm.name)).toEqual(['Clover Creek Farm', 'Sunbeam Acres', 'Willow Bend Farm', 'Meadow Roots']);
    expect(unplaced).toBe(1);
  });

  it('words what isn\'t on the map', () => {
    expect(unplacedNote(0)).toBeNull();
    expect(unplacedNote(1)).toBe('1 farm isn’t on the map yet.');
    expect(unplacedNote(3)).toBe('3 farms aren’t on the map yet.');
  });

  it('labels a pin with the farm, its place, and whether it\'s exact', () => {
    const [clover, sunbeam] = placeFarms(sampleDiscoveryFarms()).placed;
    expect(farmPinLabel(clover)).toBe('Clover Creek Farm, Asheville, North Carolina, exact location');
    expect(farmPinLabel(sunbeam)).toBe('Sunbeam Acres, Athens, Georgia, approximate location');
    expect(farmPinLabel({ ...sunbeam, city: '' })).toBe('Sunbeam Acres, Georgia, approximate location');
  });
});

describe('the region shown', () => {
  it('shows the United States with no points', () => {
    expect(regionForPoints([])).toEqual(US_REGION);
  });

  it('centres on the points with room around them', () => {
    const region = regionForPoints([{ latitude: 35, longitude: -83 }, { latitude: 37, longitude: -79 }]);
    expect(region.latitude).toBeCloseTo(36);
    expect(region.longitude).toBeCloseTo(-81);
    expect(region.latitudeDelta).toBeCloseTo(2.8);
    expect(region.longitudeDelta).toBeCloseTo(5.6);
  });

  it('doesn\'t zoom closer than about 9 km, for one point', () => {
    expect(regionForPoints([{ latitude: 45.69, longitude: -121.54 }])).toEqual({
      latitude: 45.69, longitude: -121.54, latitudeDelta: 0.08, longitudeDelta: 0.08,
    });
  });
});

it('turns a theme colour into a see-through fill', () => {
  expect(withOpacity('#62A12F', 0.18)).toBe('rgba(98, 161, 47, 0.18)');
  expect(withOpacity('rgb(1, 2, 3)', 0.5)).toBe('rgb(1, 2, 3)');
});
