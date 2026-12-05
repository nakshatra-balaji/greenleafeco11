// Roughly where each state is, for opening the map on the farm's state when
// geocoding can't find its address and the farm places its own pin (farm map
// plan step 5). Approximate centres and spans: a starting view, never stored.

import { US_STATES } from '@/constants/us-states';
import { US_REGION, type MapRegion } from '@/utils/farm-map';

type Center = [latitude: number, longitude: number, span: number];

const CENTERS: Record<(typeof US_STATES)[number], Center> = {
  Alabama: [32.8, -86.8, 5],
  Alaska: [64.2, -149.5, 20],
  Arizona: [34.3, -111.7, 6],
  Arkansas: [34.9, -92.4, 4],
  California: [37.2, -119.5, 10],
  Colorado: [39.0, -105.5, 5],
  Connecticut: [41.6, -72.7, 1.5],
  Delaware: [39.0, -75.5, 1.5],
  'District of Columbia': [38.9, -77.03, 0.25],
  Florida: [28.6, -82.4, 7],
  Georgia: [32.7, -83.4, 5],
  Hawaii: [20.8, -156.3, 4],
  Idaho: [44.4, -114.6, 7],
  Illinois: [40.0, -89.2, 6],
  Indiana: [39.9, -86.3, 4],
  Iowa: [42.1, -93.5, 4],
  Kansas: [38.5, -98.4, 5],
  Kentucky: [37.5, -85.3, 5],
  Louisiana: [31.1, -92.0, 5],
  Maine: [45.4, -69.2, 4],
  Maryland: [39.0, -76.8, 2.5],
  Massachusetts: [42.3, -71.8, 2],
  Michigan: [44.3, -85.4, 6],
  Minnesota: [46.3, -94.3, 7],
  Mississippi: [32.7, -89.7, 5],
  Missouri: [38.4, -92.5, 5],
  Montana: [47.0, -109.6, 8],
  Nebraska: [41.5, -99.8, 5],
  Nevada: [39.3, -116.6, 7],
  'New Hampshire': [43.7, -71.6, 2],
  'New Jersey': [40.2, -74.7, 2],
  'New Mexico': [34.4, -106.1, 6],
  'New York': [42.9, -75.5, 5],
  'North Carolina': [35.5, -79.4, 6],
  'North Dakota': [47.5, -100.5, 5],
  Ohio: [40.3, -82.8, 4],
  Oklahoma: [35.6, -97.5, 6],
  Oregon: [43.9, -120.6, 6],
  Pennsylvania: [40.9, -77.8, 4],
  'Rhode Island': [41.7, -71.5, 0.8],
  'South Carolina': [33.9, -80.9, 4],
  'South Dakota': [44.4, -100.2, 5],
  Tennessee: [35.9, -86.4, 6],
  Texas: [31.5, -99.3, 12],
  Utah: [39.3, -111.7, 6],
  Vermont: [44.1, -72.7, 2],
  Virginia: [37.5, -78.9, 5],
  Washington: [47.4, -120.5, 5],
  'West Virginia': [38.6, -80.6, 3],
  Wisconsin: [44.6, -89.9, 5],
  Wyoming: [43.0, -107.6, 5],
};

/** The map's starting view for a state, by its name as farms enter it; the United States for anything else. */
export function regionForState(state: string | null | undefined): MapRegion {
  const center = state ? CENTERS[state.trim() as keyof typeof CENTERS] : undefined;
  if (!center) return US_REGION;
  const [latitude, longitude, span] = center;
  return { latitude, longitude, latitudeDelta: span, longitudeDelta: span };
}
