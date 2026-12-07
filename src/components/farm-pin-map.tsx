// A map for placing the farm's own pin (farm map plan step 5): tap where the
// farm is, or drag the pin. react-native-maps on phones;
// farm-pin-map.web.tsx is the web version, with the same props.

import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker, type MapPressEvent } from 'react-native-maps';

import { Radii, Sizes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Coordinates } from '@/utils/distance';
import type { MapRegion } from '@/utils/farm-map';

/** How far the map shows around the pin, in degrees: about 5 km. */
export const PIN_SPAN = 0.05;

export interface FarmPinMapProps {
  /** The farm's pin; null before it has one. */
  point: Coordinates | null;
  /** Where the map starts when there's no pin, such as the farm's state. */
  region: MapRegion;
  /** A tap on the map, or the pin dragged, puts the pin there. */
  onPlace: (point: Coordinates) => void;
  disabled?: boolean;
}

function around(point: Coordinates): MapRegion {
  return { latitude: point.latitude, longitude: point.longitude, latitudeDelta: PIN_SPAN, longitudeDelta: PIN_SPAN };
}

export function FarmPinMap({ point, region, onPlace, disabled }: FarmPinMapProps) {
  const theme = useTheme();
  const map = useRef<MapView>(null);
  const latitude = point?.latitude;
  const longitude = point?.longitude;

  // Go to the pin when it changes, such as when geocoding finds the address.
  useEffect(() => {
    if (latitude !== undefined && longitude !== undefined) map.current?.animateToRegion(around({ latitude, longitude }), 300);
  }, [latitude, longitude]);

  function place(coordinate: Coordinates) {
    if (!disabled) onPlace({ latitude: coordinate.latitude, longitude: coordinate.longitude });
  }

  return (
    <View style={[styles.frame, { borderColor: theme.borderSubtle, backgroundColor: theme.mist }]}>
      <MapView
        ref={map}
        style={styles.map}
        initialRegion={point ? around(point) : region}
        accessibilityLabel="Map for placing your farm’s pin"
        showsPointsOfInterests={false}
        toolbarEnabled={false}
        onPress={(event: MapPressEvent) => place(event.nativeEvent.coordinate)}
      >
        {point && (
          <Marker
            coordinate={point}
            draggable={!disabled}
            pinColor={theme.primary}
            accessibilityLabel="Your farm’s pin"
            onDragEnd={(event: { nativeEvent: { coordinate: Coordinates } }) => place(event.nativeEvent.coordinate)}
          />
        )}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: Radii.homeCommunity, borderWidth: Sizes.hairline, overflow: 'hidden' },
  map: { width: '100%', height: 280 },
});
