import { useState } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { TextInput, View } from 'react-native';

import { FarmSetupPage } from '@/components/farm-setup-page';
import { SproutIcon } from '@/components/icons';
import { ThemedText } from '@/components/themed-text';
import { FarmColors } from '@/constants/farm-theme';
import { Typography } from '@/constants/theme';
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
      <View style={{ borderWidth: 1, backgroundColor: theme.white, borderColor: FarmColors.border, borderRadius: 24, padding: 16, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ borderWidth: 1, borderColor: FarmColors.border, backgroundColor: theme.mist, borderRadius: 100, padding: 12 }}><SproutIcon /></View>
          <View style={{ flex: 1 }}>
            <ThemedText style={{ ...Typography.homeTitle, color: theme.forest }}>{farm.farm_name}</ThemedText>
            <ThemedText style={{ ...Typography.homeSmall, color: theme.gray2 }}>{farm.address_city}, {farm.address_state}</ThemedText>
          </View>
        </View>
        {/* The design's product tags come from the farm's products, which it adds from the dashboard after setup. */}
        <View style={{ borderTopWidth: 1, borderColor: FarmColors.border, paddingTop: 14, gap: 12 }}>
          <ThemedText style={{ ...Typography.homeSmall, color: theme.gray2, fontWeight: '700' }}>Badges Earned</ThemedText>
          <ThemedText style={{ ...Typography.homeSmall, color: theme.gray2 }}>◌ ◌ ◌  Badges will appear here as you earn them</ThemedText>
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <ThemedText style={{ ...Typography.homeSmallBold, color: theme.forest }}>Short Bio / Description</ThemedText>
        <TextInput accessibilityLabel="Short Bio / Description" multiline textAlignVertical="top" editable={!busy} value={bio} onChangeText={setBio} maxLength={2000} placeholder="Tell visitors about your farm..." placeholderTextColor={theme.gray3} style={{ ...Typography.homeBody, minHeight: 128, borderWidth: 1, borderColor: FarmColors.border, borderRadius: 24, padding: 14, color: theme.gray1, backgroundColor: theme.white }} />
      </View>
    </FarmSetupPage>
  );
}
