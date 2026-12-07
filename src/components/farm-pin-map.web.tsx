// The map for placing the farm's own pin on web (farm map plan step 5):
// Leaflet, with the same props as farm-pin-map.tsx. Click where the farm is
// to put the pin there. Like the Farms tab's web map, Leaflet runs only in
// the browser.

import 'leaflet/dist/leaflet.css';

import type * as Leaflet from 'leaflet';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { MAP_TILE_ATTRIBUTION, MAP_TILE_URL } from '@/components/farm-discovery-map.web';
import type { FarmPinMapProps } from '@/components/farm-pin-map';
import { HomeLayout, Radii, Sizes, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** How close the map shows the pin: about 5 km across. */
const PIN_ZOOM = 13;

/** Leaflet's zoom for a span in degrees, roughly: each zoom level halves it. */
export function zoomForSpan(span: number): number {
  return Math.max(3, Math.min(PIN_ZOOM, Math.round(Math.log2(360 / span))));
}

type LoadedMap = { L: typeof Leaflet; map: Leaflet.Map; pin: Leaflet.LayerGroup };

export function FarmPinMap({ point, region, onPlace, disabled }: FarmPinMapProps) {
  const theme = useTheme();
  const loaded = useRef<LoadedMap | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  // The latest handler and setting, for the map's click listener, which is added once.
  const place = useRef({ onPlace, disabled });
  useEffect(() => {
    place.current = { onPlace, disabled };
  }, [onPlace, disabled]);

  const attachMap = useCallback((node: View | null) => {
    const element = node as unknown as HTMLElement | null;
    if (!element) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const module = require('leaflet') as typeof Leaflet & { default?: typeof Leaflet };
      const L = module.default ?? module;
      const map = L.map(element, { zoomControl: true, attributionControl: true });
      L.tileLayer(MAP_TILE_URL, { attribution: MAP_TILE_ATTRIBUTION, maxZoom: 19 }).addTo(map);
      map.on('click', (event: Leaflet.LeafletMouseEvent) => {
        if (!place.current.disabled) place.current.onPlace({ latitude: event.latlng.lat, longitude: event.latlng.lng });
      });
      loaded.current = { L, map, pin: L.layerGroup().addTo(map) };
      setReady(true);
    } catch {
      setFailed(true);
    }
    return () => {
      loaded.current?.map.remove();
      loaded.current = null;
    };
  }, []);

  const latitude = point?.latitude;
  const longitude = point?.longitude;

  // Draw the pin and go to it; with no pin, show the starting region.
  useEffect(() => {
    const current = loaded.current;
    if (!ready || !current) return;
    current.pin.clearLayers();
    if (latitude !== undefined && longitude !== undefined) {
      current.L.circleMarker([latitude, longitude], { radius: 9, color: theme.white, weight: 2, fillColor: theme.primary, fillOpacity: 1 })
        .bindTooltip('Your farm’s pin')
        .addTo(current.pin);
      current.map.setView([latitude, longitude], PIN_ZOOM);
    } else {
      current.map.setView([region.latitude, region.longitude], zoomForSpan(region.latitudeDelta));
    }
  }, [ready, latitude, longitude, region.latitude, region.longitude, region.latitudeDelta, theme]);

  return (
    <View style={[styles.frame, { borderColor: theme.borderSubtle, backgroundColor: theme.mist }]}>
      <View ref={attachMap} accessibilityLabel="Map for placing your farm’s pin" style={styles.map} />
      {failed && (
        <View style={styles.failed}>
          <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>The map couldn’t load. You can place your pin later in Farm settings.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: Radii.homeCommunity, borderWidth: Sizes.hairline, overflow: 'hidden' },
  map: { width: '100%', height: 280 },
  failed: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', padding: HomeLayout.mapInset },
});
