import {
  SCHEDULED_BATCH_SIZE,
  censusRequestUrl,
  geocodeFarm,
  isCompleteAddress,
  matchesBearer,
  parseCensusResponse,
  type FarmToGeocode,
  type GeocodeFarmDependencies,
  type GeocodeMatch,
} from './handler';

// Farm map plan step 2: the geocode-farm Edge Function's decisions, with the
// geocoder and Supabase faked.

const FARM: FarmToGeocode = { id: 'farm-1', street: '1420 Meadowbrook Road', city: 'Salinas', state: 'California', zip: '93901' };
const MATCH: GeocodeMatch = { latitude: 36.6777, longitude: -121.6555, matchedAddress: '1420 MEADOWBROOK RD, SALINAS, CA, 93901', precision: 'address' };

function createDependencies(): jest.Mocked<GeocodeFarmDependencies> {
  return {
    isScheduler: jest.fn().mockReturnValue(false),
    getCaller: jest.fn().mockResolvedValue({ id: 'farm-profile' }),
    getCallerRole: jest.fn().mockResolvedValue('farm'),
    getCallerFarm: jest.fn().mockResolvedValue(FARM),
    geocode: jest.fn().mockResolvedValue(MATCH),
    record: jest.fn().mockResolvedValue(true),
    listFarmsNeedingLocation: jest.fn().mockResolvedValue([]),
  };
}

describe('the geocoder request and reply', () => {
  it('asks for the one-line address on the current benchmark', () => {
    const url = new URL(censusRequestUrl(FARM));
    expect(url.origin + url.pathname).toBe('https://geocoding.geo.census.gov/geocoder/locations/onelineaddress');
    expect(url.searchParams.get('address')).toBe('1420 Meadowbrook Road, Salinas, California 93901');
    expect(url.searchParams.get('benchmark')).toBe('Public_AR_Current');
    expect(url.searchParams.get('format')).toBe('json');
  });

  it('reads the first match, with longitude as x and latitude as y', () => {
    expect(parseCensusResponse({
      result: { addressMatches: [
        { matchedAddress: '2 15TH ST NW, WASHINGTON, DC, 20005', coordinates: { x: -77.032986205113, y: 38.889809412571 } },
        { matchedAddress: 'another', coordinates: { x: 0, y: 0 } },
      ] },
    })).toEqual({ latitude: 38.889809412571, longitude: -77.032986205113, matchedAddress: '2 15TH ST NW, WASHINGTON, DC, 20005', precision: 'address' });
  });

  it.each([
    ['no matches', { result: { addressMatches: [] } }],
    ['no result', {}],
    ['not JSON it expects', null],
    ['coordinates that aren\'t numbers', { result: { addressMatches: [{ coordinates: { x: '-77', y: '38' } }] } }],
    ['coordinates out of range', { result: { addressMatches: [{ coordinates: { x: -200, y: 38 } }] } }],
  ])('gives no match for %s', (_name, body) => {
    expect(parseCensusResponse(body)).toBeNull();
  });

  it('needs every part of the address', () => {
    expect(isCompleteAddress(FARM)).toBe(true);
    expect(isCompleteAddress({ ...FARM, zip: '  ' })).toBe(false);
    expect(isCompleteAddress({ ...FARM, street: null })).toBe(false);
  });

  it('compares the server key exactly', () => {
    expect(matchesBearer('Bearer secret', 'secret')).toBe(true);
    expect(matchesBearer('Bearer secreT', 'secret')).toBe(false);
    expect(matchesBearer(null, 'secret')).toBe(false);
    expect(matchesBearer('Bearer secret', undefined)).toBe(false);
  });
});

describe('a farm geocoding its own address', () => {
  it('saves the match and returns the point with the address the geocoder matched', async () => {
    const dependencies = createDependencies();
    const result = await geocodeFarm('Bearer user-token', dependencies);

    expect(dependencies.getCaller).toHaveBeenCalledWith('Bearer user-token');
    expect(dependencies.getCallerFarm).toHaveBeenCalledWith('farm-profile');
    expect(dependencies.geocode).toHaveBeenCalledWith(FARM);
    expect(dependencies.record).toHaveBeenCalledWith(FARM, MATCH);
    expect(result).toEqual({
      status: 200,
      body: {
        status: 'matched',
        location: { latitude: 36.6777, longitude: -121.6555, precision: 'address' },
        matchedAddress: '1420 MEADOWBROOK RD, SALINAS, CA, 93901',
      },
    });
  });

  it('records the attempt and says so when the address can\'t be matched', async () => {
    const dependencies = createDependencies();
    dependencies.geocode.mockResolvedValue(null);
    dependencies.record.mockResolvedValue(false);

    const result = await geocodeFarm('Bearer user-token', dependencies);
    expect(dependencies.record).toHaveBeenCalledWith(FARM, null);
    expect(result).toEqual({ status: 200, body: { status: 'not_found' } });
  });

  it('says the address or pin changed when the match wasn\'t saved', async () => {
    const dependencies = createDependencies();
    dependencies.record.mockResolvedValue(false);
    const result = await geocodeFarm('Bearer user-token', dependencies);
    expect(result.status).toBe(409);
    expect(result.body).toMatchObject({ error: { code: 'CONFLICT', retryable: false } });
  });

  it('is retryable when the geocoder can\'t be reached, and saves nothing', async () => {
    const dependencies = createDependencies();
    dependencies.geocode.mockRejectedValue(new Error('timeout'));
    const result = await geocodeFarm('Bearer user-token', dependencies);
    expect(result.status).toBe(503);
    expect(result.body).toMatchObject({ error: { code: 'UNAVAILABLE', retryable: true } });
    expect(dependencies.record).not.toHaveBeenCalled();
  });

  it.each<[string, (d: jest.Mocked<GeocodeFarmDependencies>) => void, number, string]>([
    ['an invalid token', (d) => d.getCaller.mockResolvedValue(null), 401, 'AUTH_REQUIRED'],
    ['an account that isn\'t a farm', (d) => d.getCallerRole.mockResolvedValue('community_member'), 403, 'FORBIDDEN'],
    ['a farm account with no farm yet', (d) => d.getCallerFarm.mockResolvedValue(null), 409, 'INVALID_STATE_TRANSITION'],
    ['an address not filled in', (d) => d.getCallerFarm.mockResolvedValue({ ...FARM, city: '' }), 422, 'VALIDATION_FAILED'],
  ])('refuses %s without looking anything up', async (_name, arrange, status, code) => {
    const dependencies = createDependencies();
    arrange(dependencies);
    const result = await geocodeFarm('Bearer user-token', dependencies);
    expect(result.status).toBe(status);
    expect(result.body).toMatchObject({ error: { code } });
    expect(dependencies.geocode).not.toHaveBeenCalled();
    expect(dependencies.record).not.toHaveBeenCalled();
  });

  it('needs a token', async () => {
    const dependencies = createDependencies();
    const result = await geocodeFarm(null, dependencies);
    expect(result.status).toBe(401);
    expect(dependencies.getCaller).not.toHaveBeenCalled();
  });
});

describe('the hourly run', () => {
  const farms: FarmToGeocode[] = [
    { ...FARM, id: 'a' },
    { ...FARM, id: 'b', street: '9 Unknown Lane' },
    { ...FARM, id: 'c' },
  ];

  it('geocodes each waiting farm in turn and reports counts only', async () => {
    const dependencies = createDependencies();
    dependencies.isScheduler.mockReturnValue(true);
    dependencies.listFarmsNeedingLocation.mockResolvedValue(farms);
    dependencies.geocode.mockImplementation(async (farm) => (farm.street === '9 Unknown Lane' ? null : MATCH));
    dependencies.record.mockImplementation(async (_farm, match) => match !== null);

    const result = await geocodeFarm('Bearer server-key', dependencies);
    expect(dependencies.listFarmsNeedingLocation).toHaveBeenCalledWith(SCHEDULED_BATCH_SIZE);
    expect(dependencies.record).toHaveBeenCalledTimes(3);
    expect(result).toEqual({ status: 200, body: { checked: 3, located: 2, unmatched: 1, stoppedEarly: false } });
    expect(JSON.stringify(result.body)).not.toMatch(/Meadowbrook|36\.6/);
    expect(dependencies.getCaller).not.toHaveBeenCalled();
  });

  it('stops when the geocoder can\'t be reached, leaving the rest for the next hour', async () => {
    const dependencies = createDependencies();
    dependencies.isScheduler.mockReturnValue(true);
    dependencies.listFarmsNeedingLocation.mockResolvedValue(farms);
    dependencies.geocode.mockResolvedValueOnce(MATCH).mockRejectedValueOnce(new Error('down'));

    const result = await geocodeFarm('Bearer server-key', dependencies);
    expect(dependencies.geocode).toHaveBeenCalledTimes(2);
    expect(dependencies.record).toHaveBeenCalledTimes(1);
    expect(result.body).toEqual({ checked: 3, located: 1, unmatched: 0, stoppedEarly: true });
  });

  it('is retryable when the farms can\'t be listed', async () => {
    const dependencies = createDependencies();
    dependencies.isScheduler.mockReturnValue(true);
    dependencies.listFarmsNeedingLocation.mockRejectedValue(new Error('db down'));
    const result = await geocodeFarm('Bearer server-key', dependencies);
    expect(result.status).toBe(503);
    expect(result.body).toMatchObject({ error: { code: 'UNAVAILABLE', retryable: true } });
  });
});
