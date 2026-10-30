import { useState } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { FarmSetupPage } from '@/components/farm-setup-page';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { isAppError, mapError } from '@/services/errors';
import { saveProduce } from '@/services/farm-service';

const CATEGORIES = ['Vegetables', 'Fruits', 'Grains', 'Dairy', 'Eggs', 'Honey', 'Herbs', 'Flowers', 'Meat', 'Poultry'];

export default function FarmProductsScreen() {
  const auth = useAuth();
  const router = useRouter();
  const theme = useTheme();
  const farm = auth.farm;
  const [selected, setSelected] = useState(farm?.produce_selections ?? []);
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!farm) return <Redirect href="/contact" />;
  if (![farm.address_street, farm.address_city, farm.address_state, farm.address_zip].every((value) => value?.trim())) return <Redirect href="/location" />;

  function toggle(value: string) {
    setSelected((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  }
  async function next() {
    if (!farm || busy) return;
    setBusy(true); setError(null);
    try {
      await saveProduce(farm.id, [...selected, ...(custom.trim() ? [custom.trim()] : [])]);
      await auth.reload();
      router.replace('/profile');
    } catch (err) { setError((isAppError(err) ? err : mapError(err)).message); }
    finally { setBusy(false); }
  }
  const choices = [...new Set([...CATEGORIES, ...selected])];
  return (
    <FarmSetupPage step={3} title="What does your farm produce?" subtitle="Select all categories that apply to your current operations." onBack={() => router.replace('/location')} onNext={next} busy={busy} disabled={(!selected.length && !custom.trim()) || custom.trim().length > 80} error={error}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {choices.map((value) => <Pressable key={value} accessibilityRole="checkbox" accessibilityLabel={value} accessibilityState={{ checked: selected.includes(value), disabled: busy }} disabled={busy} onPress={() => toggle(value)} style={{ paddingHorizontal: 14, paddingVertical: 8, borderWidth: 2, borderColor: theme.primary, borderRadius: 24, backgroundColor: selected.includes(value) ? theme.primary : theme.white }}><ThemedText style={{ color: selected.includes(value) ? theme.white : theme.primary, fontWeight: '700' }}>{value}</ThemedText></Pressable>)}
      </View>
      <TextField label="Add custom product" placeholder="＋ e.g. Maple Syrup" value={custom} onChangeText={setCustom} editable={!busy} helperText={custom.length > 80 ? 'Use at most 80 characters.' : undefined} />
      {custom.trim() && custom.trim().length <= 80 ? <Pressable accessibilityRole="button" accessibilityLabel="Add custom product" disabled={busy} onPress={() => { setSelected((items) => [...new Set([...items, custom.trim()])]); setCustom(''); }}><ThemedText style={{ color: theme.primary }}>＋ Add {custom.trim()}</ThemedText></Pressable> : null}
    </FarmSetupPage>
  );
}
