import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/button';
import { SproutIcon } from '@/components/icons';
import { PracticeIcon } from '@/components/practice-icon';
import { ui } from '@/components/farm-dashboard-ui';

/** Visual examples only: expiry and the public badge service are not implemented. */
export default function VerifyBadgeScreen() {
  const [id, setId] = useState('');
  const [result, setResult] = useState<'valid' | 'expired' | null>(null);
  const [message, setMessage] = useState('');
  const expired = result === 'expired';
  const color = expired ? '#CA7816' : '#62A12F';
  return <SafeAreaView style={ui.screen}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}><View style={styles.page}>
    <View style={ui.header}><View style={styles.logo}><SproutIcon /></View><View style={ui.grow}><Text style={ui.title}>Green Leaf</Text><Text style={ui.muted}>{result ? 'Badge verification result' : 'Community badge verification'}</Text></View><PracticeIcon name="shield" /></View>
    {result ? <>
      <Text style={styles.statusLabel}>BADGE STATUS</Text>
      <View style={[styles.statusCircle, { backgroundColor: expired ? '#FFF4DF' : '#E7F5E9', borderColor: expired ? '#F4D297' : '#C8E9CB' }]}><View style={[styles.statusInner, { backgroundColor: color }]}><PracticeIcon name={expired ? 'clock' : 'check'} size={36} color="white" /></View></View>
      <Text accessibilityRole="header" style={[styles.status, { color }]}>{expired ? 'Expired' : 'Valid'}</Text>
      <Text style={styles.sample}>Design preview · sample badge, not a verification result</Text>
      <View style={ui.card}>{[['Farm', expired ? 'Meadow Ridge Farm' : 'Sun Valley Farm'], ['Criterion', expired ? 'Water Conservation' : 'Cover Cropping'], ['Badge ID', expired ? 'GL-WC-2024-0062' : 'GL-CC-2026-0184'], ['Issue date', expired ? 'Apr 12, 2024' : 'Sep 18, 2026']].map(([label, value], index) => <View key={label} style={[styles.detail, index < 3 && styles.divider]}><Text style={ui.muted}>{label}</Text><Text selectable style={styles.value}>{value}</Text></View>)}</View>
      <View style={[styles.callout, { backgroundColor: expired ? '#FFF4DF' : '#E7F5E9', borderColor: expired ? '#F4D297' : '#C8E9CB' }]}><View style={styles.calloutIcon}><PracticeIcon name={expired ? 'clock' : 'shield'} color={color} /></View><View style={ui.grow}><Text style={[ui.label, { color }]}>{expired ? 'Badge inactive' : 'Evidence summary'}</Text><Text style={[ui.body, { marginTop: 6 }]}>{expired ? 'This badge expired on Apr 12, 2026 and is no longer active.' : 'Verified: cover cropping practiced across the current growing season.'}</Text></View></View>
      <Pressable accessibilityRole="button" style={styles.reset} onPress={() => { setResult(null); setMessage(''); }}><PracticeIcon name="reset" /><Text style={ui.green}>Verify another badge</Text></Pressable>
    </> : <>
      <Text accessibilityRole="header" style={styles.title}>Verify a badge</Text><Text style={styles.subtitle}>Confirm a badge is valid before you trust it.</Text>
      <View style={styles.hero}><View style={styles.heroInner}><PracticeIcon name="badge" size={52} /></View></View>
      <View style={ui.field}><Text style={ui.label}>Badge ID</Text><View style={styles.inputRow}><TextInput accessibilityLabel="Badge ID" autoCapitalize="none" autoCorrect={false} value={id} onChangeText={setId} style={[ui.input, styles.input]} /><Pressable accessibilityRole="button" accessibilityLabel="Scan badge QR code" accessibilityState={{ disabled: true }} disabled style={styles.scan}><PracticeIcon name="scan" /></Pressable></View></View>
      <Button label="Verify" onPress={() => setMessage(id.trim() ? 'Badge verification is not connected yet. No badge has been verified.' : 'Enter a badge ID.')} />
      {!!message && <Text accessibilityRole="alert" style={ui.body}>{message}</Text>}
      <Text style={ui.muted}>Design previews · sample data only. QR scanning is not available yet.</Text>
      <View style={styles.examples}>{(['valid', 'expired'] as const).map(state => <Pressable key={state} accessibilityRole="button" onPress={() => setResult(state)} style={styles.example}><Text style={ui.green}>Preview {state} badge</Text></Pressable>)}</View>
    </>}
    <View style={styles.footer}><View style={styles.line} /><PracticeIcon name="lock" color="#828282" size={16} /><Text style={ui.muted}>Public badge details only</Text><View style={styles.line} /></View>
  </View></ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({
  scroll: { flexGrow: 1, alignItems: 'center', padding: 24 }, page: { flexGrow: 1, width: '100%', maxWidth: 480, gap: 20 },
  logo: { width: 46, height: 46, borderWidth: 1, borderColor: '#BDBDBD', borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  title: { ...ui.title, fontSize: 36, textAlign: 'center', marginTop: 30, color: '#000' }, subtitle: { ...ui.muted, fontSize: 17, lineHeight: 26, textAlign: 'center' },
  hero: { width: 168, height: 168, borderWidth: 1, borderColor: '#BDBDBD', borderRadius: 84, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginVertical: 20 }, heroInner: { width: 112, height: 112, borderRadius: 56, backgroundColor: '#E7F5E9', alignItems: 'center', justifyContent: 'center' },
  inputRow: { flexDirection: 'row', gap: 10 }, input: { flex: 1, minWidth: 0, minHeight: 56 }, scan: { width: 56, borderWidth: 1, borderColor: '#BDBDBD', borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  examples: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 }, example: { minHeight: 48, justifyContent: 'center' },
  statusLabel: { ...ui.label, textAlign: 'center', marginTop: 10 }, statusCircle: { width: 112, height: 112, borderRadius: 56, borderWidth: 1, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }, statusInner: { width: 74, height: 74, borderRadius: 37, alignItems: 'center', justifyContent: 'center' }, status: { ...ui.title, fontSize: 38, textAlign: 'center' }, sample: { ...ui.muted, textAlign: 'center' },
  detail: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingBottom: 14 }, divider: { borderBottomWidth: 1, borderColor: '#E0E0E0' }, value: { ...ui.cardTitle, flex: 1, textAlign: 'right' },
  callout: { flexDirection: 'row', gap: 16, padding: 18, borderWidth: 1, borderRadius: 16 }, calloutIcon: { backgroundColor: '#FFF', borderRadius: 12, width: 42, height: 42, alignItems: 'center', justifyContent: 'center' }, reset: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, minHeight: 48 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 'auto', paddingTop: 48, paddingBottom: 10 }, line: { height: 1, flex: 1, maxWidth: 36, backgroundColor: '#BDBDBD' },
});
