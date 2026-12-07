import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { FarmDiscoveryMap, MAP_TILE_ATTRIBUTION, MAP_TILE_URL } from '@/components/farm-discovery-map.web';
import { sampleDiscoveryFarms } from '@/constants/farm-discovery-samples';
import { APPROXIMATE_RADIUS_METERS } from '@/utils/farm-map';

// Farm map plan step 4: the web map, with Leaflet faked. Jest uses the phone
// map for '@/components/farm-discovery-map', so this file imports the web one
// by name.

type Handler = () => void;
type FakeLayer = { kind: string; at: [number, number]; options: Record<string, unknown>; tooltip?: string; click?: Handler };

const mockLayers: FakeLayer[] = [];
const mockMap = { remove: jest.fn(), setView: jest.fn(), fitBounds: jest.fn() };
const mockPins = { clearLayers: jest.fn(() => { mockLayers.length = 0; }), addTo: jest.fn() };
mockPins.addTo.mockReturnValue(mockPins);

function mockShape(kind: string) {
  return jest.fn((at: [number, number], options: Record<string, unknown>) => {
    const layer: FakeLayer = { kind, at, options };
    const chain = {
      on: (event: string, handler: Handler) => { if (event === 'click') layer.click = handler; return chain; },
      bindTooltip: (text: string) => { layer.tooltip = text; return chain; },
      addTo: () => { mockLayers.push(layer); return chain; },
    };
    return chain;
  });
}

const mockLeaflet = {
  map: jest.fn(() => mockMap),
  tileLayer: jest.fn(() => ({ addTo: jest.fn() })),
  layerGroup: jest.fn(() => mockPins),
  circle: mockShape('circle'),
  circleMarker: mockShape('marker'),
  latLngBounds: jest.fn((points: [number, number][]) => ({ points })),
};
jest.mock('leaflet', () => mockLeaflet);

const farms = sampleDiscoveryFarms();

async function renderMap(shown = farms, onOpen = jest.fn()) {
  const view = await render(<FarmDiscoveryMap farms={shown} onOpen={onOpen} />);
  await waitFor(() => expect(mockLeaflet.map).toHaveBeenCalled());
  return { ...view, onOpen };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockLayers.length = 0;
  mockPins.addTo.mockReturnValue(mockPins);
});

describe('the web farm map', () => {
  it('loads Leaflet once it\'s on the page, into its container, with tiles and their credit', async () => {
    await renderMap();
    expect(mockLeaflet.map).toHaveBeenCalledTimes(1);
    expect(mockLeaflet.tileLayer).toHaveBeenCalledWith(MAP_TILE_URL, expect.objectContaining({ attribution: MAP_TILE_ATTRIBUTION }));
    expect(MAP_TILE_ATTRIBUTION).toContain('OpenStreetMap');
    expect(screen.getByLabelText('Map of 4 farms')).toBeOnTheScreen();
  });

  it('draws a pin for each farm with a point, and a circle around each approximate one', async () => {
    await renderMap();
    const markers = mockLayers.filter((layer) => layer.kind === 'marker');
    const circles = mockLayers.filter((layer) => layer.kind === 'circle');
    expect(markers.map((layer) => layer.tooltip)).toEqual([
      'Clover Creek Farm, Asheville, North Carolina, exact location',
      'Sunbeam Acres, Athens, Georgia, approximate location',
      'Willow Bend Farm, Durham, North Carolina, approximate location',
      'Meadow Roots, Greenville, South Carolina, approximate location',
    ]);
    expect(circles).toHaveLength(3);
    expect(circles[0]).toMatchObject({ at: [33.96, -83.42], options: { radius: APPROXIMATE_RADIUS_METERS } });
    expect(screen.getByText('1 farm isn’t on the map yet.')).toBeOnTheScreen();
  });

  it('fits several farms in view, zooms to one, and shows the country for none', async () => {
    const { rerender } = await renderMap();
    expect(mockMap.fitBounds).toHaveBeenCalledWith({ points: expect.arrayContaining([[35.578612, -82.618254]]) }, { padding: [32, 32], maxZoom: 12 });

    await rerender(<FarmDiscoveryMap farms={farms.slice(0, 1)} />);
    expect(mockMap.setView).toHaveBeenLastCalledWith([35.578612, -82.618254], 11);
    expect(mockPins.clearLayers).toHaveBeenCalledTimes(2);

    await rerender(<FarmDiscoveryMap farms={farms.slice(4)} />);
    expect(mockMap.setView).toHaveBeenLastCalledWith([39.5, -98.35], 4);
    expect(screen.getByText('None of these farms are on the map yet.')).toBeOnTheScreen();
  });

  it('shows a clicked pin\'s farm card, which opens the farm\'s page', async () => {
    const { onOpen } = await renderMap();
    const willow = mockLayers.find((layer) => layer.kind === 'marker' && layer.tooltip?.startsWith('Willow Bend Farm'))!;
    await act(async () => willow.click?.());
    await fireEvent.press(screen.getByRole('button', { name: /^Willow Bend Farm, Durham, North Carolina/ }));
    expect(onOpen).toHaveBeenCalledWith('sample-farm-willow-bend');
  });

  it('marks the member\'s own location with Near me on, and keeps it in view', async () => {
    const view = await render(<FarmDiscoveryMap farms={farms.slice(2, 3)} userLocation={{ latitude: 36.0, longitude: -78.9 }} />);
    await waitFor(() => expect(mockLeaflet.map).toHaveBeenCalled());
    expect(mockLayers.find((layer) => layer.tooltip === 'Your location')).toMatchObject({ kind: 'marker', at: [36.0, -78.9] });
    // One farm and the member: fitted to both, not zoomed to the farm alone.
    expect(mockMap.fitBounds).toHaveBeenLastCalledWith({ points: [[36.04, -78.95], [36.0, -78.9]] }, { padding: [32, 32], maxZoom: 12 });
    await view.unmount();
  });

  it('removes the Leaflet map when it leaves the page', async () => {
    const { unmount } = await renderMap();
    await unmount();
    expect(mockMap.remove).toHaveBeenCalled();
  });
});
