// Geocoding farms (farm map plan step 2). Turns a farm's saved address into
// a point with the US Census Geocoder and saves it through
// record_farm_geocode(), which keeps it only for the address that was looked
// up and never over the farm's own pin.
//
// It runs two ways:
//   - a farm calls it after saving its address, and gets back the point and
//     the address the geocoder matched, for the "Is this your farm?" map;
//   - the database's hourly schedule calls it with the server's key, and it
//     geocodes farms that finished setup but have no point.
//
// A geocoding failure never blocks anything: the address is already saved,
// and the hourly job tries again.

export interface FarmAddress {
  street: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
}

export interface FarmToGeocode extends FarmAddress {
  id: string;
}

export interface GeocodeMatch {
  latitude: number;
  longitude: number;
  /** The address as the geocoder matched it, which can differ from the one saved (a corrected ZIP code, say). */
  matchedAddress: string;
  precision: 'address' | 'zip';
}

export interface GeocodeFarmDependencies {
  /** Whether the request carries the server's key (the hourly schedule). */
  isScheduler(authorization: string | null): boolean;
  /** The signed-in caller, from their token; null when it isn't valid. */
  getCaller(authorization: string): Promise<{ id: string } | null>;
  getCallerRole(callerId: string): Promise<string | null>;
  /** The caller's own farm, read as the caller; null when they have none. */
  getCallerFarm(callerId: string): Promise<FarmToGeocode | null>;
  /** Looks the address up. Null when there's no match; throws when the geocoder can't be reached. */
  geocode(address: FarmAddress): Promise<GeocodeMatch | null>;
  /** record_farm_geocode() with the server's key. Returns whether a point was saved. */
  record(farm: FarmToGeocode, match: GeocodeMatch | null): Promise<boolean>;
  /** farms_needing_location() with the server's key. */
  listFarmsNeedingLocation(limit: number): Promise<FarmToGeocode[]>;
}

export interface GeocodeFarmResult {
  status: number;
  body: Record<string, unknown>;
}

type ApiErrorCode =
  | 'AUTH_REQUIRED'
  | 'FORBIDDEN'
  | 'VALIDATION_FAILED'
  | 'INVALID_STATE_TRANSITION'
  | 'CONFLICT'
  | 'UNAVAILABLE';

/** Farms geocoded per hourly run; more wait for the next hour. */
export const SCHEDULED_BATCH_SIZE = 20;

export const CENSUS_GEOCODER_URL = 'https://geocoding.geo.census.gov/geocoder/locations/onelineaddress';

function failure(status: number, code: ApiErrorCode, message: string, retryable = false): GeocodeFarmResult {
  return { status, body: { error: { code, message, retryable } } };
}

// Compares in time that doesn't depend on where the values first differ.
export function matchesBearer(authorization: string | null, key: string | undefined): boolean {
  if (!authorization || !key) {
    return false;
  }

  const expected = `Bearer ${key}`;

  if (authorization.length !== expected.length) {
    return false;
  }

  let difference = 0;

  for (let index = 0; index < expected.length; index += 1) {
    difference |= authorization.charCodeAt(index) ^ expected.charCodeAt(index);
  }

  return difference === 0;
}

/** Whether every part of the address is filled in, as setup requires. */
export function isCompleteAddress(address: FarmAddress): boolean {
  return [address.street, address.city, address.state, address.zip].every((part) => !!part && part.trim() !== '');
}

/** "1420 Meadowbrook Road, Salinas, California 93901". The geocoder accepts state names and abbreviations. */
export function oneLineAddress(address: FarmAddress): string {
  return `${address.street?.trim()}, ${address.city?.trim()}, ${address.state?.trim()} ${address.zip?.trim()}`;
}

export function censusRequestUrl(address: FarmAddress): string {
  const query = new URLSearchParams({
    address: oneLineAddress(address),
    benchmark: 'Public_AR_Current',
    format: 'json',
  });
  return `${CENSUS_GEOCODER_URL}?${query.toString()}`;
}

/**
 * The first match from the geocoder's reply, or null when there's none or it
 * doesn't look like a point. The geocoder gives longitude as x and latitude
 * as y. A street-address lookup is `address` precision.
 */
export function parseCensusResponse(body: unknown): GeocodeMatch | null {
  const matches = (body as { result?: { addressMatches?: unknown } } | null)?.result?.addressMatches;

  if (!Array.isArray(matches) || matches.length === 0) {
    return null;
  }

  const first = matches[0] as { coordinates?: { x?: unknown; y?: unknown }; matchedAddress?: unknown };
  const longitude = first.coordinates?.x;
  const latitude = first.coordinates?.y;

  if (
    typeof latitude !== 'number' || typeof longitude !== 'number'
    || !Number.isFinite(latitude) || !Number.isFinite(longitude)
    || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180
  ) {
    return null;
  }

  return {
    latitude,
    longitude,
    matchedAddress: typeof first.matchedAddress === 'string' ? first.matchedAddress : '',
    precision: 'address',
  };
}

// The hourly run: one farm at a time. A geocoder that can't be reached stops
// the run, since the rest would fail too; they wait for the next hour.
async function geocodeWaitingFarms(dependencies: GeocodeFarmDependencies): Promise<GeocodeFarmResult> {
  let farms: FarmToGeocode[];

  try {
    farms = await dependencies.listFarmsNeedingLocation(SCHEDULED_BATCH_SIZE);
  } catch {
    return failure(503, 'UNAVAILABLE', 'Farms couldn’t be listed for geocoding.', true);
  }

  let located = 0;
  let unmatched = 0;
  let stoppedEarly = false;

  for (const farm of farms) {
    let match: GeocodeMatch | null;

    try {
      match = await dependencies.geocode(farm);
    } catch {
      stoppedEarly = true;
      break;
    }

    try {
      const saved = await dependencies.record(farm, match);
      if (saved) located += 1;
      else unmatched += 1;
    } catch {
      stoppedEarly = true;
      break;
    }
  }

  // Counts only: no addresses or coordinates.
  return { status: 200, body: { checked: farms.length, located, unmatched, stoppedEarly } };
}

// A farm asking for its own address to be geocoded.
async function geocodeCallersFarm(authorization: string, dependencies: GeocodeFarmDependencies): Promise<GeocodeFarmResult> {
  let farm: FarmToGeocode | null;

  try {
    const caller = await dependencies.getCaller(authorization);
    if (!caller) {
      return failure(401, 'AUTH_REQUIRED', 'Sign in to continue.');
    }

    if ((await dependencies.getCallerRole(caller.id)) !== 'farm') {
      return failure(403, 'FORBIDDEN', 'Only a farm account can place its farm on the map.');
    }

    farm = await dependencies.getCallerFarm(caller.id);
  } catch {
    return failure(503, 'UNAVAILABLE', 'The map lookup is unavailable right now. Please try again.', true);
  }

  if (!farm) {
    return failure(409, 'INVALID_STATE_TRANSITION', 'Start your farm’s setup first.');
  }

  if (!isCompleteAddress(farm)) {
    return failure(422, 'VALIDATION_FAILED', 'Save your farm’s full address first.');
  }

  let match: GeocodeMatch | null;

  try {
    match = await dependencies.geocode(farm);
  } catch {
    return failure(503, 'UNAVAILABLE', 'The map lookup is unavailable right now. Your address is saved; you can place your pin yourself or try again later.', true);
  }

  let saved: boolean;

  try {
    saved = await dependencies.record(farm, match);
  } catch {
    return failure(503, 'UNAVAILABLE', 'Your farm’s location couldn’t be saved. Please try again.', true);
  }

  if (!match) {
    return { status: 200, body: { status: 'not_found' } };
  }

  if (!saved) {
    // The address changed during the lookup, or the farm has placed its own pin.
    return failure(409, 'CONFLICT', 'Your farm’s address or pin changed while we looked it up. Please try again.');
  }

  return {
    status: 200,
    body: {
      status: 'matched',
      location: { latitude: match.latitude, longitude: match.longitude, precision: match.precision },
      matchedAddress: match.matchedAddress,
    },
  };
}

export async function geocodeFarm(
  authorization: string | null,
  dependencies: GeocodeFarmDependencies
): Promise<GeocodeFarmResult> {
  if (dependencies.isScheduler(authorization)) {
    return geocodeWaitingFarms(dependencies);
  }

  if (!authorization) {
    return failure(401, 'AUTH_REQUIRED', 'Sign in to continue.');
  }

  return geocodeCallersFarm(authorization, dependencies);
}
