// A stand-in for react-native-maps in Jest, which has no native map
// (package.json's moduleNameMapper). The map is a View that keeps its region
// for tests to read, each marker is a button named by its accessibility
// label, and each circle is a View with its centre and radius.

import { forwardRef, useImperativeHandle, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

type Region = { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number };
type Coordinate = { latitude: number; longitude: number };

const MapView = forwardRef<
  { animateToRegion(region: Region, duration?: number): void },
  { children?: ReactNode; initialRegion?: Region; accessibilityLabel?: string }
>(function MapView({ children, initialRegion, accessibilityLabel }, ref) {
  const [region, setRegion] = useState(initialRegion);
  useImperativeHandle(ref, () => ({ animateToRegion: (next: Region) => setRegion(next) }), []);
  return (
    <View testID="map-view" accessibilityLabel={accessibilityLabel} {...({ region } as object)}>
      {children}
    </View>
  );
});

export function Marker({ accessibilityLabel, title, onPress }: {
  coordinate: Coordinate;
  accessibilityLabel?: string;
  title?: string;
  onPress?: () => void;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} onPress={onPress} />;
}

export function Circle({ center, radius }: { center: Coordinate; radius: number }) {
  return <View testID="map-circle" {...({ center, radius } as object)} />;
}

export default MapView;
