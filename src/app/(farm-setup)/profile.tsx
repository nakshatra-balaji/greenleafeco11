import { useState } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { StyleSheet, TextInput, View } from 'react-native';

import { FarmSetupPage } from '@/components/farm-setup-page';
import { SproutIcon } from '@/components/icons';
import { ThemedText } from '@/components/themed-text';
import { Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { isAppError, mapError } from '@/services/errors';
import { completeSetup } from '@/services/farm-service';

export default function FarmProfileScreen() {
  const auth = useAuth();
  const router = useRouter();
  const farm = auth.farm;
  const [bio, setBio] = useState(farm?.description ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!farm) return <Redirect href="/contact" />;
  if (![farm.address_street, farm.address_city, farm.address_state, farm.address_zip].every((value) => value?.trim())) return <Redirect href="/location" />;

  async function finish() {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      await completeSetup(bio);
      await auth.reload();
      router.replace('/home');
    } catch (err) { setError((isAppError(err) ? err : mapError(err)).message); }
    finally { setBusy(false); }
  }
  return (
    <FarmSetupPage step={3} title="Public Profile Preview" subtitle="Here is how your farm card will appear to program participants." nextLabel="FINISH SETUP →" busy={busy} disabled={bio.length > 2000} error={error} onBack={() => router.replace('/location')} onNext={finish}>
      <View style={styles.card}>
        <View style={styles.identity}>
          <View style={styles.iconTile}><SproutIcon /></View>
          <View style={{ flex: 1 }}>
            <ThemedText style={styles.name}>{farm.farm_name}</ThemedText>
            <ThemedText style={styles.caption}>{farm.address_city}, {farm.address_state}</ThemedText>
          </View>
        </View>
        {/* The design's product tags come from the farm's products, which it adds from the dashboard after setup. */}
        <View style={styles.badges}>
          <ThemedText style={styles.label}>Badges Earned</ThemedText>
          <ThemedText style={styles.caption}>◌ ◌ ◌  Badges will appear here as you earn them</ThemedText>
        </View>
      </View>
      <View style={styles.field}>
        <ThemedText style={styles.caption}>Short Bio / Description</ThemedText>
        <TextInput accessibilityLabel="Short Bio / Description" multiline textAlignVertical="top" editable={!busy} value={bio} onChangeText={setBio} maxLength={2000} placeholder="Tell visitors about your farm..." placeholderTextColor={Wundergrow.darkGray} style={styles.bio} />
      </View>
    </FarmSetupPage>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: Wundergrow.mist, backgroundColor: Wundergrow.white, borderRadius: WundergrowLayout.cardRadius, padding: WundergrowLayout.cardPadding, gap: WundergrowLayout.cardGap },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconTile: { backgroundColor: Wundergrow.canvas, borderRadius: WundergrowLayout.controlRadius, padding: 12 },
  name: { ...WundergrowType.subheading, color: Wundergrow.forest },
  caption: { ...WundergrowType.caption, color: Wundergrow.darkGray },
  label: { ...WundergrowType.small, color: Wundergrow.forest },
  badges: { borderTopWidth: 1, borderColor: Wundergrow.mist, paddingTop: 14, gap: 12 },
  field: { gap: WundergrowLayout.fieldGap },
  bio: { ...WundergrowType.small, minHeight: 128, borderWidth: 1, borderColor: Wundergrow.mist, borderRadius: WundergrowLayout.cardRadius, padding: 12, color: Wundergrow.forest, backgroundColor: Wundergrow.white },
});
