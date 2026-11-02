import { useState } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { TextInput, View } from 'react-native';

import { FarmSetupPage } from '@/components/farm-setup-page';
import { SproutIcon } from '@/components/icons';
import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { isAppError, mapError } from '@/services/errors';
import { completeSetup } from '@/services/farm-service';

export default function FarmProfileScreen() {
  const auth = useAuth();
  const router = useRouter();
  const theme = useTheme();
  const farm = auth.farm;
  const [bio, setBio] = useState(farm?.description ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!farm) return <Redirect href="/contact" />;
  if (![farm.address_street, farm.address_city, farm.address_state, farm.address_zip].every((value) => value?.trim())) return <Redirect href="/location" />;
  if (!farm.produce_selections?.length) return <Redirect href="/products" />;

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
    <FarmSetupPage step={4} title="Public Profile Preview" subtitle="Here is how your farm card will appear to program participants." nextLabel="FINISH SETUP →" busy={busy} disabled={bio.length > 2000} error={error} onBack={() => router.replace('/products')} onNext={finish}>
      <View style={{ borderWidth: 1, borderColor: theme.gray4, borderRadius: 14, padding: 16, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ borderWidth: 1, borderColor: theme.borderSubtle, borderRadius: 6, padding: 8 }}><SproutIcon /></View>
          <ThemedText style={{ flex: 1, fontSize: 20, fontWeight: '700' }}>{farm.farm_name}</ThemedText>
        </View>
        <ThemedText style={{ color: theme.gray3 }}>{farm.address_city}, {farm.address_state}</ThemedText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{farm.produce_selections.map((item) => <View key={item} style={{ backgroundColor: theme.borderSubtle, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 4 }}><ThemedText style={{ fontWeight: '700' }}>{item}</ThemedText></View>)}</View>
        <View style={{ borderTopWidth: 1, borderColor: theme.borderSubtle, paddingTop: 14, gap: 12 }}>
          <ThemedText style={{ color: theme.gray3, fontWeight: '700' }}>Badges Earned</ThemedText>
          <ThemedText style={{ color: theme.gray3 }}>◌ ◌ ◌  Badges will appear here as you earn them</ThemedText>
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <ThemedText style={{ fontWeight: '700' }}>Short Bio / Description</ThemedText>
        <TextInput accessibilityLabel="Short Bio / Description" multiline textAlignVertical="top" editable={!busy} value={bio} onChangeText={setBio} maxLength={2000} placeholder="Tell visitors about your farm..." placeholderTextColor={theme.gray3} style={{ minHeight: 114, borderWidth: 1, borderColor: theme.gray4, borderRadius: 6, padding: 14, color: theme.gray1, backgroundColor: theme.white }} />
      </View>
    </FarmSetupPage>
  );
}
