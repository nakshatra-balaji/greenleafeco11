// The Farms tab's map on web (farm map plan step 4): Leaflet, with the same
// props and footer as the phone map in farm-discovery-map.tsx. Every farm
// the search and filters show that has a point gets a pin; an approximate
// point also gets a soft circle.
//
// Leaflet uses the browser's window, and the web app is first rendered in
// Node (static output), so Leaflet is loaded only in the browser, once the
// map is on the page.

import 'leaflet/dist/leaflet.css';

import type * as Leaflet from 'leaflet';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FarmDiscoveryMapFooter } from '@/components/farm-discovery-map-footer';
import type { FarmDiscoveryMapProps } from '@/components/farm-discovery-map';
import { HomeLayout, Radii, Sizes, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { APPROXIMATE_RADIUS_METERS, US_REGION, farmPinLabel, placeFarms } from '@/utils/farm-map';

/**
 * Map tiles. The provider is still to be chosen (farm map plan, open
 * question 1); until then this is OpenStreetMap's own tile server, which
 * allows light use with its credit shown, fine for development but not for
 * public use. Set both to the chosen provider's in `.env.local`.
 */
export const MAP_TILE_URL = process.env.EXPO_PUBLIC_MAP_TILE_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const MAP_TILE_ATTRIBUTION =
  process.env.EXPO_PUBLIC_MAP_TILE_ATTRIBUTION ?? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** How close the map zooms to one farm, or to a cluster. */
const SINGLE_FARM_ZOOM = 11;
const MAX_FIT_ZOOM = 12;
const US_ZOOM = 4;

type LoadedMap = { L: typeof Leaflet; map: Leaflet.Map; pins: Leaflet.LayerGroup };

export function FarmDiscoveryMap({ farms, onOpen, userLocation }: FarmDiscoveryMapProps) {
  const theme = useTheme();
  const loaded = useRef<LoadedMap | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { placed, unplaced } = useMemo(() => placeFarms(farms), [farms]);
  const selected = placed.find((farm) => farm.id === selectedId) ?? null;

  // Makes the Leaflet map when its container is on the page, and removes it
  // when the container goes. On web, a View's ref is its DOM element.
  const attachMap = useCallback((node: View | null) => {
    const element = node as unknown as HTMLElement | null;
    if (!element) return;
    try {
      // Required here, not imported at the top: Metro runs a module when it's
      // first required, so Leaflet runs only in the browser, once the page is
      // on screen, never in the Node render.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const module = require('leaflet') as typeof Leaflet & { default?: typeof Leaflet };
      const L = module.default ?? module;
      const map = L.map(element, { zoomControl: true, attributionControl: true });
      L.tileLayer(MAP_TILE_URL, { attribution: MAP_TILE_ATTRIBUTION, maxZoom: 19 }).addTo(map);
      loaded.current = { L, map, pins: L.layerGroup().addTo(map) };
      setReady(true);
    } catch {
      setFailed(true);
    }
    return () => {
      loaded.current?.map.remove();
      loaded.current = null;
    };
  }, []);

  // The pins, drawn again whenever the farms shown change, and the view fitted to them.
  useEffect(() => {
    const current = loaded.current;
    if (!ready || !current) return;
    const { L, map, pins } = current;
    pins.clearLayers();

    for (const farm of placed) {
      const at: Leaflet.LatLngTuple = [farm.point.latitude, farm.point.longitude];
      const select = () => setSelectedId(farm.id);
      if (!farm.point.exact) {
        L.circle(at, { radius: APPROXIMATE_RADIUS_METERS, color: theme.primary, weight: 1, fillColor: theme.primary, fillOpacity: 0.18 })
          .on('click', select)
          .addTo(pins);
      }
      L.circleMarker(at, { radius: 8, color: theme.white, weight: 2, fillColor: farm.point.exact ? theme.primary : theme.forest, fillOpacity: 1 })
        .bindTooltip(farmPinLabel(farm))
        .on('click', select)
        .addTo(pins);
    }

    // The member's own location, with Near me on, marked and kept in view.
    const points: Leaflet.LatLngTuple[] = placed.map((farm) => [farm.point.latitude, farm.point.longitude]);
    if (userLocation) {
      const at: Leaflet.LatLngTuple = [userLocation.latitude, userLocation.longitude];
      L.circleMarker(at, { radius: 7, color: theme.white, weight: 3, fillColor: theme.info, fillOpacity: 1 })
        .bindTooltip('Your location')
        .addTo(pins);
      points.push(at);
    }

    if (points.length === 0) {
      map.setView([US_REGION.latitude, US_REGION.longitude], US_ZOOM);
    } else if (points.length === 1) {
      map.setView(points[0], SINGLE_FARM_ZOOM);
    } else {
      map.fitBounds(L.latLngBounds(points), { padding: [32, 32], maxZoom: MAX_FIT_ZOOM });
    }
  }, [ready, placed, theme, userLocation]);

  return (
    <View style={styles.wrap}>
      <View style={[styles.frame, { borderColor: theme.borderSubtle, backgroundColor: theme.mist }]}>
        <View
          ref={attachMap}
          accessibilityLabel={`Map of ${placed.length} ${placed.length === 1 ? 'farm' : 'farms'}`}
          style={styles.map}
        />
        {failed && (
          <View style={styles.failed}>
            <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>The map couldn’t load. The list shows every farm.</Text>
          </View>
        )}
      </View>
      <FarmDiscoveryMapFooter placedCount={placed.length} unplaced={unplaced} selected={selected} onOpen={onOpen} showsMember={!!userLocation} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: HomeLayout.itemGap },
  frame: { borderRadius: Radii.homeCommunity, borderWidth: Sizes.hairline, overflow: 'hidden' },
  map: { width: '100%', height: Sizes.mapHeight },
  failed: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', padding: HomeLayout.mapInset },
});
