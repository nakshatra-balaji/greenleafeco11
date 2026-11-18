// Placeholder farm map (Figma community-farms-map; GLE-198). A drawing, not a map: no
// map library and no real locations. Pins sit in the frame's five positions, in
// list order, and each one names its farm for screen readers.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { NavFarmsIcon } from '@/components/icons';
import { HomeLayout, Radii, Sizes, Typography } from '@/constants/theme';
import { usStateName } from '@/constants/us-states';
import type { DiscoveryFarm } from '@/hooks/use-farm-discovery';
import { useTheme } from '@/hooks/use-theme';

// The frame's drawing is 342 × 576; the drawing keeps that size and centers.
const MAP_WIDTH = 342;
const FIELD = { width: 88, height: 120 };
const FIELD_COLUMNS = [16, 128, 240];
const FIELD_ROWS = [92, 244, 396];
const ROADS_X = [112, 224];
const ROADS_Y = [228, 380];
const ROAD_TOP = 80;
/** Pin centers and label positions from the frame. TODO(design): only five positions exist. */
const PIN_SLOTS = [
  { pin: { x: 40, y: 126 }, label: { x: 16, y: 180 } },
  { pin: { x: 222, y: 206 }, label: { x: 190, y: 260 } },
  { pin: { x: 72, y: 304 }, label: { x: 32, y: 358 } },
  { pin: { x: 220, y: 392 }, label: { x: 190, y: 446 } },
  { pin: { x: 80, y: 476 }, label: { x: 36, y: 530 } },
];

export interface FarmDiscoveryMapProps {
  farms: DiscoveryFarm[];
  /** Opens the farm's page. Undefined until that page exists, so pins are disabled. */
  onOpen?: (farmId: string) => void;
}

export function FarmDiscoveryMap({ farms, onOpen }: FarmDiscoveryMapProps) {
  const theme = useTheme();
  const shown = farms.slice(0, PIN_SLOTS.length);
  const unplaced = farms.length - shown.length;

  return (
    <View style={[styles.card, { backgroundColor: theme.mist }]}>
      <View style={styles.drawing}>
        {/* The streets and fields are decoration. */}
        <View style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {FIELD_ROWS.flatMap((top) =>
            FIELD_COLUMNS.map((left) => (
              <View key={`${left}-${top}`} style={[styles.field, { left, top, backgroundColor: theme.canvas }]} />
            )),
          )}
          {ROADS_X.map((left) => (
            <View key={`x${left}`} style={[styles.roadVertical, { left, backgroundColor: theme.white }]} />
          ))}
          {ROADS_Y.map((top) => (
            <View key={`y${top}`} style={[styles.roadHorizontal, { top, backgroundColor: theme.white }]} />
          ))}
        </View>

        <View style={styles.title}>
          <Text accessibilityRole="header" style={[Typography.homeTitle, { color: theme.forest }]}>
            Farm map
          </Text>
          <Text style={[Typography.homeCaption, { color: theme.gray2 }]}>Placeholder · sample locations</Text>
        </View>

        {shown.map((farm, index) => {
          const slot = PIN_SLOTS[index];
          const label = `${farm.name}, ${farm.city}, ${usStateName(farm.state)}. Sample location`;
          return (
            <Pressable
              key={farm.id}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ disabled: !onOpen }}
              disabled={!onOpen}
              onPress={onOpen && (() => onOpen(farm.id))}
              style={[styles.pinGroup, { left: Math.min(slot.pin.x, slot.label.x), top: slot.pin.y }]}
            >
              <View
                style={[
                  styles.pin,
                  { marginLeft: slot.pin.x - Math.min(slot.pin.x, slot.label.x), backgroundColor: theme.accent },
                ]}
              >
                <View style={styles.pinIcon}>
                  <NavFarmsIcon />
                </View>
              </View>
              <View
                style={[
                  styles.label,
                  {
                    marginLeft: slot.label.x - Math.min(slot.pin.x, slot.label.x),
                    marginTop: slot.label.y - slot.pin.y - Sizes.mapPin,
                    backgroundColor: theme.white,
                  },
                ]}
              >
                <Text style={[Typography.homeCaption, { color: theme.forest }]}>{farm.name}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {unplaced > 0 && (
        <Text style={[Typography.homeCaption, styles.unplaced, { color: theme.gray2 }]}>
          {unplaced} more {unplaced === 1 ? 'farm isn’t' : 'farms aren’t'} on this placeholder map.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radii.homeCommunity, overflow: 'hidden', alignItems: 'center' },
  drawing: { width: MAP_WIDTH, height: Sizes.mapHeight },
  field: { position: 'absolute', width: FIELD.width, height: FIELD.height, borderRadius: Radii.homeCommunity },
  roadVertical: { position: 'absolute', top: ROAD_TOP, bottom: 0, width: Sizes.mapRoad },
  roadHorizontal: { position: 'absolute', left: 0, right: 0, height: Sizes.mapRoad },
  title: { position: 'absolute', left: HomeLayout.mapInset, top: HomeLayout.mapInset, gap: HomeLayout.textGap },
  pinGroup: { position: 'absolute', alignItems: 'flex-start' },
  pin: {
    width: Sizes.mapPin,
    height: Sizes.mapPin,
    borderRadius: Radii.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinIcon: { width: Sizes.homeIcon, height: Sizes.homeIcon, alignItems: 'center', justifyContent: 'center' },
  label: {
    paddingHorizontal: HomeLayout.mapLabelPaddingX,
    paddingVertical: HomeLayout.mapLabelPaddingY,
    borderRadius: Radii.round,
  },
  unplaced: { alignSelf: 'stretch', padding: HomeLayout.mapInset },
});
