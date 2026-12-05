// Distances for Farms near me (farm map plan step 2). Worked out on the
// device from farms' public points (api.md §5.1), so neither a farm's exact
// point nor the member's location is ever sent anywhere.

export interface Coordinates {
  latitude: number;
  longitude: number;
}

/** The mean radius of the Earth, in miles. */
const EARTH_RADIUS_MILES = 3958.8;

/** The distances Near me can narrow to, in miles. */
export const NEAR_ME_DISTANCES = [10, 25, 50, 100] as const;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** The great-circle (haversine) distance between two points, in miles. */
export function distanceInMiles(from: Coordinates, to: Coordinates): number {
  const latitudeChange = toRadians(to.latitude - from.latitude);
  const longitudeChange = toRadians(to.longitude - from.longitude);
  const a =
    Math.sin(latitudeChange / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) * Math.cos(toRadians(to.latitude)) * Math.sin(longitudeChange / 2) ** 2;
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * "About 12 mi", for a farm's card. "Under 1 mi" when it's that close. Whole
 * miles only: an approximate point is already up to about half a mile off.
 */
export function formatDistance(miles: number): string {
  if (miles < 1) return 'Under 1 mi';
  return `About ${Math.round(miles).toLocaleString('en-US')} mi`;
}

/** The same, for screen readers: "about 12 miles away". */
export function spokenDistance(miles: number): string {
  if (miles < 1) return 'under 1 mile away';
  const whole = Math.round(miles);
  return `about ${whole.toLocaleString('en-US')} ${whole === 1 ? 'mile' : 'miles'} away`;
}

export interface WithDistance<T> {
  item: T;
  /** Null when the item has no point. */
  miles: number | null;
}

/**
 * Items nearest first, each with its distance. Items without a point come
 * last, in their original order, and so do ties.
 */
export function sortByDistance<T>(
  items: readonly T[],
  pointOf: (item: T) => Coordinates | null,
  origin: Coordinates
): WithDistance<T>[] {
  return items
    .map((item, index) => {
      const point = pointOf(item);
      return { item, miles: point ? distanceInMiles(origin, point) : null, index };
    })
    .sort((a, b) => {
      if (a.miles === null && b.miles === null) return a.index - b.index;
      if (a.miles === null) return 1;
      if (b.miles === null) return -1;
      return a.miles - b.miles || a.index - b.index;
    })
    .map(({ item, miles }) => ({ item, miles }));
}

/** Items within the distance, nearest first. Items without a point are left out. */
export function withinMiles<T>(sorted: readonly WithDistance<T>[], limit: number): WithDistance<T>[] {
  return sorted.filter((entry) => entry.miles !== null && entry.miles <= limit);
}
