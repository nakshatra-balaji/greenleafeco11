// What the Farms tab's map shows (farm map plan step 4), shared by the phone
// map (react-native-maps) and the web map (Leaflet).

import { usStateName } from '@/constants/us-states';
import type { DiscoveryFarm } from '@/hooks/use-farm-discovery';
import type { PublicFarmPoint } from '@/services/farm-discovery-service';

/** A farm with a point, so it can go on the map. */
export type PlacedFarm = DiscoveryFarm & { point: PublicFarmPoint };

/**
 * The circle drawn around an approximate point, in metres. The point is
 * rounded to two decimal places, so the farm is within about 800 m of it.
 */
export const APPROXIMATE_RADIUS_METERS = 1000;

export interface MapRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

/** The contiguous United States, for a map with no farms on it. */
export const US_REGION: MapRegion = { latitude: 39.5, longitude: -98.35, latitudeDelta: 30, longitudeDelta: 58 };

/** The smallest span the map zooms to, in degrees, about 9 km: closer adds nothing for an approximate point. */
const MINIMUM_SPAN = 0.08;
/** Room around the outermost pins. */
const SPAN_PADDING = 1.4;

/** The farms with a point, in their order, and how many have none. */
export function placeFarms(farms: readonly DiscoveryFarm[]): { placed: PlacedFarm[]; unplaced: number } {
  const placed = farms.filter((farm): farm is PlacedFarm => farm.point !== null);
  return { placed, unplaced: farms.length - placed.length };
}

/** A region that shows every point, with room around them; the United States when there are none. */
export function regionForPoints(points: readonly { latitude: number; longitude: number }[]): MapRegion {
  if (points.length === 0) return US_REGION;
  const latitudes = points.map((point) => point.latitude);
  const longitudes = points.map((point) => point.longitude);
  const [minLatitude, maxLatitude] = [Math.min(...latitudes), Math.max(...latitudes)];
  const [minLongitude, maxLongitude] = [Math.min(...longitudes), Math.max(...longitudes)];
  return {
    latitude: (minLatitude + maxLatitude) / 2,
    longitude: (minLongitude + maxLongitude) / 2,
    latitudeDelta: Math.max((maxLatitude - minLatitude) * SPAN_PADDING, MINIMUM_SPAN),
    longitudeDelta: Math.max((maxLongitude - minLongitude) * SPAN_PADDING, MINIMUM_SPAN),
  };
}

/** "Fern Valley Farm, Salinas, California, exact location", for a pin. */
export function farmPinLabel(farm: PlacedFarm): string {
  const place = [farm.city, usStateName(farm.state)].filter(Boolean).join(', ');
  return [farm.name, place, farm.point.exact ? 'exact location' : 'approximate location'].filter(Boolean).join(', ');
}

/** "#62A12F" at an opacity, as "rgba(98, 161, 47, 0.18)", for an approximate area's fill. Other colours pass through. */
export function withOpacity(color: string, opacity: number): string {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color);
  if (!match) return color;
  const [red, green, blue] = match.slice(1).map((part) => parseInt(part, 16));
  return `rgba(${red}, ${green}, ${blue}, ${opacity})`;
}

/** "2 farms aren't on the map yet." Null when every farm is. */
export function unplacedNote(unplaced: number): string | null {
  if (unplaced <= 0) return null;
  return unplaced === 1 ? '1 farm isn’t on the map yet.' : `${unplaced} farms aren’t on the map yet.`;
}
