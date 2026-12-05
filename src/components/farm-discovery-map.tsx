// The Farms tab's map on phones (farm map plan step 4; replaces GLE-198's
// placeholder drawing). react-native-maps: Apple Maps on iOS and Google Maps
// on Android, both in Expo Go. farm-discovery-map.web.tsx is the web version,
// with the same props. Every farm the search and filters show that has a
// point gets a pin; an approximate point also gets a soft circle.

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';

import { FarmDiscoveryMapFooter } from '@/components/farm-discovery-map-footer';
import { HomeLayout, Radii, Sizes } from '@/constants/theme';
import type { DiscoveryFarm } from '@/hooks/use-farm-discovery';
import { useTheme } from '@/hooks/use-theme';
import type { Coordinates } from '@/utils/distance';
import {
  APPROXIMATE_RADIUS_METERS,
  farmPinLabel,
  placeFarms,
  regionForPoints,
  withOpacity,
} from '@/utils/farm-map';

export interface FarmDiscoveryMapProps {
  farms: DiscoveryFarm[];
  /** Opens the farm's page from the tapped pin's card. */
  onOpen?: (farmId: string) => void;
  /** The member's own location, with Near me on (farm map plan step 6): marked, and kept in view. */
  userLocation?: Coordinates | null;
}

export function FarmDiscoveryMap({ farms, onOpen, userLocation }: FarmDiscoveryMapProps) {
  const theme = useTheme();
  const map = useRef<MapView>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { placed, unplaced } = useMemo(() => placeFarms(farms), [farms]);
  const region = useMemo(
    () => regionForPoints([...placed.map((farm) => farm.point), ...(userLocation ? [userLocation] : [])]),
    [placed, userLocation],
  );
  // A farm the filters have taken off the map isn't selected any more.
  const selected = placed.find((farm) => farm.id === selectedId) ?? null;

  // Follow the search and filters to the farms now shown.
  useEffect(() => {
    map.current?.animateToRegion(region, 300);
  }, [region]);

  return (
    <View style={styles.wrap}>
      <View style={[styles.frame, { borderColor: theme.borderSubtle, backgroundColor: theme.mist }]}>
        <MapView
          ref={map}
          style={styles.map}
          initialRegion={region}
          accessibilityLabel={`Map of ${placed.length} ${placed.length === 1 ? 'farm' : 'farms'}`}
          showsPointsOfInterests={false}
          toolbarEnabled={false}
        >
          {placed.map((farm) => {
            const coordinate = { latitude: farm.point.latitude, longitude: farm.point.longitude };
            return (
              <Fragment key={farm.id}>
                {!farm.point.exact && (
                  <Circle
                    center={coordinate}
                    radius={APPROXIMATE_RADIUS_METERS}
                    strokeColor={theme.primary}
                    strokeWidth={1}
                    fillColor={withOpacity(theme.primary, 0.18)}
                  />
                )}
                <Marker
                  coordinate={coordinate}
                  title={farm.name}
                  accessibilityLabel={farmPinLabel(farm)}
                  pinColor={farm.point.exact ? theme.primary : theme.forest}
                  tracksViewChanges={false}
                  onPress={() => setSelectedId(farm.id)}
                />
              </Fragment>
            );
          })}
          {userLocation && (
            <Marker coordinate={userLocation} title="Your location" accessibilityLabel="Your location" pinColor={theme.info} tracksViewChanges={false} />
          )}
        </MapView>
      </View>
      <FarmDiscoveryMapFooter placedCount={placed.length} unplaced={unplaced} selected={selected} onOpen={onOpen} showsMember={!!userLocation} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: HomeLayout.itemGap },
  frame: { borderRadius: Radii.homeCommunity, borderWidth: Sizes.hairline, overflow: 'hidden' },
  map: { width: '100%', height: Sizes.mapHeight },
});
