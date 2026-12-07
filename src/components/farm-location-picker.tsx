// The farm's pin and its public-map choice (farm map plan step 5), on the
// Location step after the address is saved and in Farm settings. Not
// designed: TODO(design). Presentation only: useFarmPin() does the work.

import { StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FarmPinMap } from '@/components/farm-pin-map';
import { Typography } from '@/constants/theme';
import { regionForState } from '@/constants/us-state-centers';
import type { FarmPinStatus, useFarmPin } from '@/hooks/use-farm-pin';
import { useTheme } from '@/hooks/use-theme';
import type { Farm } from '@/services/farm-service';

export interface FarmLocationPickerProps {
  farm: Farm;
  pin: ReturnType<typeof useFarmPin>;
}

/** What the line above the map says, from what just happened or the pin the farm has. */
export function pinMessage(status: FarmPinStatus, farm: Pick<Farm, 'latitude' | 'location_precision'>): string {
  switch (status.kind) {
    case 'locating':
      return 'Finding your farm on the map…';
    case 'matched':
      return `We found ${status.matchedAddress || 'your address'}. If the pin isn’t quite right, tap the map where your farm is to move it.`;
    case 'not_found':
      return 'We couldn’t find that address on the map. Tap the map where your farm is to place your pin.';
    case 'placing':
      return 'Saving your pin…';
    case 'placed':
      return 'Your pin is saved.';
    case 'error':
      return status.message;
  }
  if (farm.latitude === null) return 'Your farm isn’t on the map yet. Find your address on the map, or tap the map where your farm is.';
  // Phones can also drag the pin; tapping works everywhere, so that's what's said.
  if (farm.location_precision === 'farm') return 'This is the pin you placed. Tap the map to move it.';
  return 'This pin is from your address. Tap the map to move it.';
}

export function FarmLocationPicker({ farm, pin }: FarmLocationPickerProps) {
  const theme = useTheme();
  const working = pin.status.kind === 'locating' || pin.status.kind === 'placing';
  const point = farm.latitude !== null && farm.longitude !== null ? { latitude: Number(farm.latitude), longitude: Number(farm.longitude) } : null;

  return (
    <View style={styles.picker}>
      <Text
        accessibilityLiveRegion="polite"
        accessibilityRole={pin.status.kind === 'error' ? 'alert' : undefined}
        style={[Typography.homeSmall, { color: pin.status.kind === 'error' ? theme.danger : theme.gray2 }]}
      >
        {pinMessage(pin.status, farm)}
      </Text>
      <FarmPinMap point={point} region={regionForState(farm.address_state)} onPlace={(next) => void pin.place(next)} disabled={working} />
      {!point && (
        <Button
          variant="outline"
          label={pin.status.kind === 'locating' ? 'Finding your farm…' : 'Find my address on the map'}
          disabled={working}
          onPress={() => void pin.locate()}
        />
      )}
      <View style={styles.choice}>
        <View style={styles.grow}>
          <Text style={[Typography.homeSmallBold, { color: theme.gray1 }]}>Show my exact location on the public map</Text>
          <Text style={[Typography.homeCaption, { color: theme.gray2 }]}>
            Otherwise people see your farm’s area, within about 1 km. Your street address is never shown.
          </Text>
        </View>
        <Switch
          accessibilityLabel="Show my exact location on the public map"
          accessibilityState={{ checked: farm.show_exact_location, disabled: pin.savingChoice }}
          value={farm.show_exact_location}
          disabled={pin.savingChoice}
          onValueChange={(show) => void pin.setShowExact(farm.id, show)}
        />
      </View>
      {pin.choiceError && (
        <Text accessibilityRole="alert" style={[Typography.homeSmall, { color: theme.danger }]}>{pin.choiceError}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { gap: 12 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grow: { flex: 1, gap: 4 },
});
