import {
  NEAR_ME_DISTANCES,
  distanceInMiles,
  formatDistance,
  sortByDistance,
  spokenDistance,
  withinMiles,
  type Coordinates,
} from '@/utils/distance';

// Farm map plan step 2: distances for Farms near me, worked out on the device.

const NEW_YORK: Coordinates = { latitude: 40.7128, longitude: -74.006 };
const LOS_ANGELES: Coordinates = { latitude: 34.0522, longitude: -118.2437 };
const SALINAS: Coordinates = { latitude: 36.6612, longitude: -121.6046 };
const HOOD_RIVER: Coordinates = { latitude: 45.69, longitude: -121.54 };

describe('distanceInMiles', () => {
  it('gives the great-circle distance', () => {
    // About 2,445 miles as the crow flies.
    expect(distanceInMiles(NEW_YORK, LOS_ANGELES)).toBeCloseTo(2445, -1);
    // One degree of latitude is about 69 miles.
    expect(distanceInMiles({ latitude: 40, longitude: -100 }, { latitude: 41, longitude: -100 })).toBeCloseTo(69.1, 0);
  });

  it('is zero for the same point, and the same both ways', () => {
    expect(distanceInMiles(SALINAS, SALINAS)).toBe(0);
    expect(distanceInMiles(SALINAS, HOOD_RIVER)).toBeCloseTo(distanceInMiles(HOOD_RIVER, SALINAS), 9);
  });
});

describe('the distance\'s wording', () => {
  it.each([
    [0.4, 'Under 1 mi', 'under 1 mile away'],
    [1.2, 'About 1 mi', 'about 1 mile away'],
    [12.4, 'About 12 mi', 'about 12 miles away'],
    [2445.3, 'About 2,445 mi', 'about 2,445 miles away'],
  ])('%s miles reads "%s"', (miles, shown, spoken) => {
    expect(formatDistance(miles)).toBe(shown);
    expect(spokenDistance(miles)).toBe(spoken);
  });
});

describe('sorting and narrowing by distance', () => {
  type Farm = { name: string; point: Coordinates | null };
  const farms: Farm[] = [
    { name: 'Hood River', point: HOOD_RIVER },
    { name: 'No point', point: null },
    { name: 'Salinas', point: SALINAS },
    { name: 'Also no point', point: null },
    { name: 'Salinas twin', point: SALINAS },
  ];
  const nearSalinas: Coordinates = { latitude: 36.68, longitude: -121.65 };

  it('puts the nearest first, ties and farms without a point in their original order, the latter last', () => {
    const sorted = sortByDistance(farms, (farm) => farm.point, nearSalinas);
    expect(sorted.map((entry) => entry.item.name)).toEqual(['Salinas', 'Salinas twin', 'Hood River', 'No point', 'Also no point']);
    expect(sorted[0].miles).toBeLessThan(5);
    expect(sorted[3].miles).toBeNull();
  });

  it('narrows to a distance, leaving out farms without a point', () => {
    const sorted = sortByDistance(farms, (farm) => farm.point, nearSalinas);
    expect(withinMiles(sorted, 25).map((entry) => entry.item.name)).toEqual(['Salinas', 'Salinas twin']);
    expect(withinMiles(sorted, 1000).map((entry) => entry.item.name)).toEqual(['Salinas', 'Salinas twin', 'Hood River']);
  });

  it('offers 10, 25, 50, and 100 miles', () => {
    expect(NEAR_ME_DISTANCES).toEqual([10, 25, 50, 100]);
  });
});
