// What sits under the Farms tab's map on phones and on web (farm map plan
// step 4): how to read it, how many farms aren't on it, and the card of the
// farm whose pin was tapped, which opens the farm's page.

import { StyleSheet, Text, View } from 'react-native';

import { FarmDiscoveryCard } from '@/components/farm-discovery-card';
import { HomeLayout, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { unplacedNote, type PlacedFarm } from '@/utils/farm-map';

export function FarmDiscoveryMapFooter({ placedCount, unplaced, selected, onOpen }: {
  placedCount: number;
  unplaced: number;
  selected: PlacedFarm | null;
  onOpen?: (farmId: string) => void;
}) {
  const theme = useTheme();
  const note = unplacedNote(unplaced);
  return (
    <View style={styles.footer}>
      <Text style={[Typography.homeCaption, { color: theme.gray2 }]}>
        {placedCount === 0
          ? 'None of these farms are on the map yet.'
          : 'Green pins are exact locations. Dark pins show a farm’s approximate area, within about 1 km; zoom in to see its circle. Tap a pin to see the farm.'}
      </Text>
      {note && <Text style={[Typography.homeCaption, { color: theme.gray2 }]}>{note}</Text>}
      {selected && <FarmDiscoveryCard farm={selected} onOpen={onOpen} />}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { gap: HomeLayout.itemGap },
});
