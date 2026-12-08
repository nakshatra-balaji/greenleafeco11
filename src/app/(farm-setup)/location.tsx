import { useState } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { FarmLocationPicker } from '@/components/farm-location-picker';
import { FarmSetupPage } from '@/components/farm-setup-page';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import { US_STATES, isZipCode } from '@/constants/us-states';
import { useAuth } from '@/hooks/use-auth';
import { useFarmPin } from '@/hooks/use-farm-pin';
import { isAppError, mapError } from '@/services/errors';
import { saveLocation } from '@/services/farm-service';

// The Location step: the address, then "Is this your farm?" with its pin on a
// map (farm map plan step 5). The pin is optional here: the farm can place it
// later in Farm settings, and the hourly job geocodes farms without one.
export default function FarmLocationScreen() {
  const auth = useAuth();
  const router = useRouter();
  const farm = auth.farm;
  const [fields, setFields] = useState({ street: farm?.address_street ?? '', city: farm?.address_city ?? '', state: farm?.address_state ?? '', zip: farm?.address_zip ?? '' });
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const pin = useFarmPin(auth.setFarm);
  const valid = Object.values(fields).every((value) => value.trim()) && isZipCode(fields.zip);

  if (!farm) return <Redirect href="/contact" />;

  async function next() {
    if (!farm || !valid || busy) return;
    setBusy(true); setError(null);
    try {
      // setFarm, not reload: reloading shows the loading screen, which would
      // leave this step before the farm sees its pin.
      auth.setFarm(await saveLocation(farm.id, fields));
      setConfirming(true);
      void pin.locate();
    } catch (err) {
      setError((isAppError(err) ? err : mapError(err)).message);
    } finally { setBusy(false); }
  }

  if (confirming) {
    const working = pin.status.kind === 'locating' || pin.status.kind === 'placing';
    return (
      <FarmSetupPage
        step={2}
        title="Is this your farm?"
        subtitle="Check your pin on the map. You can also place it later in Farm settings."
        busy={working}
        onBack={() => setConfirming(false)}
        onNext={() => router.replace('/profile')}
      >
        <FarmLocationPicker farm={farm} pin={pin} />
      </FarmSetupPage>
    );
  }

  return (
    <FarmSetupPage step={2} title="Farm Location" subtitle="Where is your farm located?" busy={busy} disabled={!valid} error={error} onBack={() => router.replace('/contact?edit=1')} onNext={next}>
      <TextField wundergrow="small" label="Street Address" placeholder="e.g. 1420 Meadowbrook Road" value={fields.street} onChangeText={(street) => setFields({ ...fields, street })} editable={!busy} autoCapitalize="words" />
      <TextField wundergrow="small" label="City" placeholder="e.g. Salinas" value={fields.city} onChangeText={(city) => setFields({ ...fields, city })} editable={!busy} autoCapitalize="words" />
      <View style={field.group}>
        <ThemedText style={field.label}>State / Region</ThemedText>
        <Pressable accessibilityRole="button" accessibilityLabel="State / Region" accessibilityState={{ expanded: choosing, disabled: busy }} disabled={busy} onPress={() => setChoosing((open) => !open)} style={field.select}>
          <ThemedText style={[field.value, !fields.state && field.placeholder]}>{fields.state || 'Select State'} {choosing ? '⌃' : '⌄'}</ThemedText>
        </Pressable>
        {choosing ? (
          <ScrollView
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            style={field.list}
          >
            {US_STATES.map((state) => (
              <Pressable
                key={state}
                accessibilityRole="button"
                accessibilityState={{ selected: fields.state === state }}
                onPress={() => { setFields({ ...fields, state }); setChoosing(false); }}
                style={[field.option, fields.state === state && field.selected]}
              >
                <ThemedText style={field.value}>{state}</ThemedText>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
      </View>
      <TextField wundergrow="small" label="ZIP / Postal Code" placeholder="e.g. 93901" value={fields.zip} onChangeText={(zip) => setFields({ ...fields, zip })} editable={!busy} keyboardType="numbers-and-punctuation" helperText={fields.zip && !isZipCode(fields.zip) ? 'Enter a 5-digit ZIP or ZIP+4 code.' : undefined} />

    </FarmSetupPage>
  );
}

// The State / Region picker, drawn like the setup frames' fields.
const field = StyleSheet.create({
  group: { gap: WundergrowLayout.fieldGap },
  label: { ...WundergrowType.caption, color: Wundergrow.darkGray },
  select: { minHeight: WundergrowLayout.inputHeight, paddingHorizontal: 12, justifyContent: 'center', borderWidth: 1, borderColor: Wundergrow.mist, borderRadius: WundergrowLayout.controlRadius, backgroundColor: Wundergrow.white },
  value: { ...WundergrowType.small, color: Wundergrow.forest },
  placeholder: { color: Wundergrow.darkGray },
  // TODO(design): the frames show the picker closed; the open list uses the card style.
  list: { maxHeight: 240, borderWidth: 1, borderColor: Wundergrow.mist, borderRadius: WundergrowLayout.cardRadius, backgroundColor: Wundergrow.white },
  option: { padding: 14, backgroundColor: Wundergrow.white },
  selected: { backgroundColor: Wundergrow.lightMist },
});
