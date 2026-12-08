// What sits under the Farms tab's map on phones and on web (farm map plan
// step 4): how to read it, how many farms aren't on it, and the card of the
// farm whose pin was tapped, which opens the farm's page.

import { StyleSheet, Text, View } from 'react-native';

import { FarmDiscoveryCard } from '@/components/farm-discovery-card';
import { CommunityColors, CommunityLayout, CommunityType } from '@/constants/community-theme';
import { unplacedNote, type PlacedFarm } from '@/utils/farm-map';

export function FarmDiscoveryMapFooter({ placedCount, unplaced, selected, onOpen, showsMember = false }: {
  placedCount: number;
  unplaced: number;
  selected: PlacedFarm | null;
  onOpen?: (farmId: string) => void;
  /** Near me is on, so the member's location is marked (farm map plan step 6). */
  showsMember?: boolean;
}) {
  const note = unplacedNote(unplaced);
  const legend = placedCount === 0
    ? 'None of these farms are on the map yet.'
    : 'Green pins are exact locations. Dark pins show a farm’s approximate area, within about 1 km; zoom in to see its circle. Tap a pin to see the farm.';
  return (
    <View style={styles.footer}>
      <Text style={[CommunityType.caption, styles.gray]}>
        {showsMember ? `${legend} The blue dot is you.` : legend}
      </Text>
      {note && <Text style={[CommunityType.caption, styles.gray]}>{note}</Text>}
      {selected && <FarmDiscoveryCard farm={selected} onOpen={onOpen} />}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { gap: CommunityLayout.listGap },
  gray: { color: CommunityColors.darkGray },
});
