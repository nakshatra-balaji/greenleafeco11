// A stand-in for react-native-maps in Jest, which has no native map
// (package.json's moduleNameMapper). The map is a View that keeps its region
// for tests to read and passes on `onPress`, so a test can tap a place with
// `props.onPress({ nativeEvent: { coordinate } })`. Each marker is a button
// named by its accessibility label, which passes on `coordinate`,
// `draggable`, and `onDragEnd`. Each circle is a View with its centre and
// radius.

import { forwardRef, useImperativeHandle, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

type Region = { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number };
type Coordinate = { latitude: number; longitude: number };
type CoordinateEvent = { nativeEvent: { coordinate: Coordinate } };

const MapView = forwardRef<
  { animateToRegion(region: Region, duration?: number): void },
  { children?: ReactNode; initialRegion?: Region; accessibilityLabel?: string; onPress?: (event: CoordinateEvent) => void }
>(function MapView({ children, initialRegion, accessibilityLabel, onPress }, ref) {
  const [region, setRegion] = useState(initialRegion);
  useImperativeHandle(ref, () => ({ animateToRegion: (next: Region) => setRegion(next) }), []);
  return (
    <View testID="map-view" accessibilityLabel={accessibilityLabel} {...({ region, onPress } as object)}>
      {children}
    </View>
  );
});

export function Marker({ accessibilityLabel, title, onPress, coordinate, draggable, onDragEnd }: {
  coordinate: Coordinate;
  accessibilityLabel?: string;
  title?: string;
  onPress?: () => void;
  draggable?: boolean;
  onDragEnd?: (event: CoordinateEvent) => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      onPress={onPress}
      {...({ coordinate, draggable, onDragEnd } as object)}
    />
  );
}

export function Circle({ center, radius }: { center: Coordinate; radius: number }) {
  return <View testID="map-circle" {...({ center, radius } as object)} />;
}

export default MapView;
