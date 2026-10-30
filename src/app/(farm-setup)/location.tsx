import { useState } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

import { FarmSetupPage } from '@/components/farm-setup-page';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { isAppError, mapError } from '@/services/errors';
import { saveLocation } from '@/services/farm-service';

const STATES = ['Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming'];

export default function FarmLocationScreen() {
  const auth = useAuth();
  const router = useRouter();
  const theme = useTheme();
  const farm = auth.farm;
  const [fields, setFields] = useState({ street: farm?.address_street ?? '', city: farm?.address_city ?? '', state: farm?.address_state ?? '', zip: farm?.address_zip ?? '' });
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = Object.values(fields).every((value) => value.trim()) && /^\d{5}(-\d{4})?$/.test(fields.zip.trim());

  if (!farm) return <Redirect href="/contact" />;

  async function next() {
    if (!farm || !valid || busy) return;
    setBusy(true); setError(null);
    try {
      await saveLocation(farm.id, fields);
      await auth.reload();
      router.replace('/products');
    } catch (err) {
      setError((isAppError(err) ? err : mapError(err)).message);
    } finally { setBusy(false); }
  }

  return (
    <FarmSetupPage step={2} title="Farm Location" subtitle="Where is your farm located?" busy={busy} disabled={!valid} error={error} onBack={() => router.replace('/contact?edit=1')} onNext={next}>
      <TextField label="Street Address" placeholder="e.g. 1420 Meadowbrook Road" value={fields.street} onChangeText={(street) => setFields({ ...fields, street })} editable={!busy} autoCapitalize="words" />
      <TextField label="City" placeholder="e.g. Salinas" value={fields.city} onChangeText={(city) => setFields({ ...fields, city })} editable={!busy} autoCapitalize="words" />
      <View style={{ gap: 8 }}>
        <ThemedText style={{ ...Typography.bodySmallBold, color: theme.gray2 }}>State / Region</ThemedText>
        <Pressable accessibilityRole="button" accessibilityLabel="State / Region" accessibilityState={{ expanded: choosing, disabled: busy }} disabled={busy} onPress={() => setChoosing((open) => !open)} style={{ padding: 16, borderWidth: 1, borderColor: fields.state ? theme.primary : theme.gray4, borderRadius: 6, backgroundColor: theme.inputBackground }}>
          <ThemedText style={{ ...Typography.bodySmall, color: fields.state ? theme.gray1 : theme.gray3 }}>{fields.state || 'Select State'} {choosing ? '⌃' : '⌄'}</ThemedText>
        </Pressable>
        {choosing ? (
          <ScrollView
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            style={{ maxHeight: 240, borderWidth: 1, borderColor: theme.gray4, borderRadius: 6, backgroundColor: theme.white }}
          >
            {STATES.map((state) => (
              <Pressable
                key={state}
                accessibilityRole="button"
                accessibilityState={{ selected: fields.state === state }}
                onPress={() => { setFields({ ...fields, state }); setChoosing(false); }}
                style={{ padding: 14, backgroundColor: fields.state === state ? theme.primaryTint : theme.white }}
              >
                <ThemedText style={{ ...Typography.bodySmall, color: theme.gray1 }}>{state}</ThemedText>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
      </View>
      <TextField label="ZIP / Postal Code" placeholder="e.g. 93901" value={fields.zip} onChangeText={(zip) => setFields({ ...fields, zip })} editable={!busy} keyboardType="numbers-and-punctuation" helperText={fields.zip && !/^\d{5}(-\d{4})?$/.test(fields.zip.trim()) ? 'Enter a 5-digit ZIP or ZIP+4 code.' : undefined} />

    </FarmSetupPage>
  );
}
