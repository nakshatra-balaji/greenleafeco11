import { act, render, waitFor } from '@testing-library/react-native';

import { FarmPinMap, zoomForSpan } from '@/components/farm-pin-map.web';
import { regionForState } from '@/constants/us-state-centers';
import { US_STATES } from '@/constants/us-states';
import { US_REGION } from '@/utils/farm-map';

// Farm map plan step 5: the web map for placing the farm's pin, with Leaflet
// faked, and the states the map opens on.

type ClickHandler = (event: { latlng: { lat: number; lng: number } }) => void;

const mockMarkers: { at: [number, number] }[] = [];
let mockClick: ClickHandler | null = null;
const mockMap = {
  on: jest.fn((event: string, handler: ClickHandler) => { if (event === 'click') mockClick = handler; }),
  setView: jest.fn(),
  remove: jest.fn(),
};
const mockPin = { clearLayers: jest.fn(() => { mockMarkers.length = 0; }), addTo: jest.fn() };

const mockLeaflet = {
  map: jest.fn(() => mockMap),
  tileLayer: jest.fn(() => ({ addTo: jest.fn() })),
  layerGroup: jest.fn(() => mockPin),
  circleMarker: jest.fn((at: [number, number]) => {
    const chain = { bindTooltip: () => chain, addTo: () => { mockMarkers.push({ at }); return chain; } };
    return chain;
  }),
};
jest.mock('leaflet', () => mockLeaflet);

beforeEach(() => {
  jest.clearAllMocks();
  mockMarkers.length = 0;
  mockClick = null;
  mockPin.addTo.mockReturnValue(mockPin);
});

describe('the web pin map', () => {
  it('opens on the farm\'s state with no pin, and a click places the pin there', async () => {
    const onPlace = jest.fn();
    await render(<FarmPinMap point={null} region={regionForState('Iowa')} onPlace={onPlace} />);
    await waitFor(() => expect(mockMap.setView).toHaveBeenCalled());
    expect(mockMap.setView).toHaveBeenLastCalledWith([42.1, -93.5], zoomForSpan(4));
    expect(mockMarkers).toHaveLength(0);

    await act(async () => mockClick?.({ latlng: { lat: 42.03, lng: -93.62 } }));
    expect(onPlace).toHaveBeenCalledWith({ latitude: 42.03, longitude: -93.62 });
  });

  it('shows the pin and goes to it, following it when it moves', async () => {
    const view = await render(<FarmPinMap point={{ latitude: 36.66, longitude: -121.6 }} region={US_REGION} onPlace={jest.fn()} />);
    await waitFor(() => expect(mockMarkers).toEqual([{ at: [36.66, -121.6] }]));
    expect(mockMap.setView).toHaveBeenLastCalledWith([36.66, -121.6], 13);

    await view.rerender(<FarmPinMap point={{ latitude: 36.7, longitude: -121.65 }} region={US_REGION} onPlace={jest.fn()} />);
    expect(mockMarkers).toEqual([{ at: [36.7, -121.65] }]);
  });

  it('ignores clicks while saving, using the latest setting', async () => {
    const onPlace = jest.fn();
    const view = await render(<FarmPinMap point={null} region={US_REGION} onPlace={onPlace} disabled />);
    await waitFor(() => expect(mockClick).not.toBeNull());
    await act(async () => mockClick?.({ latlng: { lat: 40, lng: -100 } }));
    expect(onPlace).not.toHaveBeenCalled();

    await view.rerender(<FarmPinMap point={null} region={US_REGION} onPlace={onPlace} />);
    await act(async () => mockClick?.({ latlng: { lat: 40, lng: -100 } }));
    expect(onPlace).toHaveBeenCalledTimes(1);
  });

  it('removes the Leaflet map when it leaves the page', async () => {
    const view = await render(<FarmPinMap point={null} region={US_REGION} onPlace={jest.fn()} />);
    await waitFor(() => expect(mockLeaflet.map).toHaveBeenCalled());
    await view.unmount();
    expect(mockMap.remove).toHaveBeenCalled();
  });

  it('turns a span into a zoom, between the country and about 5 km', () => {
    expect(zoomForSpan(360)).toBe(3);
    expect(zoomForSpan(4)).toBe(6);
    expect(zoomForSpan(0.01)).toBe(13);
  });
});

describe('where the map opens for a state', () => {
  it('has a starting view for every state in the list', () => {
    for (const state of US_STATES) {
      expect(regionForState(state)).not.toEqual(US_REGION);
    }
  });

  it('opens on the country for anything else', () => {
    expect(regionForState('Ontario')).toEqual(US_REGION);
    expect(regionForState(null)).toEqual(US_REGION);
    expect(regionForState(' Iowa ')).toMatchObject({ latitude: 42.1, longitude: -93.5 });
  });
});
