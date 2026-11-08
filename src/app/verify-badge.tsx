import { Colors } from '@/constants/theme';
import { useLocalSearchParams } from 'expo-router';
import { badgeEvidencePreviews } from '@/constants/evidence-preview';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PracticeIcon } from '@/components/practice-icon';
import { FarmBrand, ui, FarmButton as Button } from '@/components/farm-dashboard-ui';

/** Visual examples only: expiry and the public badge service are not implemented. */
export default function VerifyBadgeScreen() {
  const { preview, practice } = useLocalSearchParams<{ preview?: string; practice?: string }>();
  const badge = badgeEvidencePreviews.find(item => item.id === practice);
  const [id, setId] = useState('');
  const [result, setResult] = useState<'valid' | 'expired' | null>(preview === 'valid' ? 'valid' : null);
  const [message, setMessage] = useState('');
  const [notFound, setNotFound] = useState(false);
  const expired = result === 'expired';
  const color = expired ? Colors.light.warningText : Colors.light.primary;
  return <SafeAreaView style={ui.screen}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}><View style={styles.page}>
    <FarmBrand />
    {result ? <>
      <Text style={styles.statusLabel}>BADGE STATUS</Text>
      {!expired && <View style={[styles.statusCircle, { backgroundColor: expired ? Colors.light.warningTint : Colors.light.accent, borderColor: expired ? Colors.light.warningBorder : Colors.light.primary }]}><View style={[styles.statusInner, { backgroundColor: color }]}><PracticeIcon name={expired ? 'clock' : 'check'} size={36} color="white" /></View></View>}
      <Text accessibilityRole="header" style={[styles.status, { color }, expired && styles.expiredPill]}>{expired ? 'Expired' : 'Valid'}</Text>
      <Text style={styles.sample}>Design preview · sample badge, not a verification result</Text>
      <View style={[ui.card, !expired && { borderColor: color, borderWidth: 2 }]}>{[['Farm', expired ? 'Meadow Ridge Farm' : 'Sun Valley Farm'], ['Criterion', expired ? 'Water Conservation' : badge?.name ?? 'Cover Cropping'], ['Badge ID', expired ? 'GL-WC-2024-0062' : badge ? `Sample · ${badge.id}` : 'GL-CC-2026-0184'], ['Issue date', expired ? 'Apr 12, 2024' : 'Sep 18, 2026']].map(([label, value], index) => <View key={label} style={[styles.detail, index < 3 && styles.divider]}><Text style={ui.muted}>{label}</Text><Text selectable style={styles.value}>{value}</Text></View>)}</View>
      <View style={[styles.callout, { backgroundColor: expired ? Colors.light.warningTint : Colors.light.accent, borderColor: expired ? Colors.light.warningBorder : Colors.light.primary }]}><View style={styles.calloutIcon}><PracticeIcon name={expired ? 'clock' : 'shield'} color={color} /></View><View style={ui.grow}><Text style={[ui.label, { color }]}>{expired ? 'Badge inactive' : 'Evidence summary'}</Text><Text style={[ui.body, { marginTop: 6 }]}>{expired ? 'This badge expired on Apr 12, 2026 and is no longer active.' : badge ? `Verified: ${badge.description}` : 'Verified: cover cropping practiced across the current growing season.'}</Text></View></View>
      <Pressable accessibilityRole="button" style={styles.reset} onPress={() => { setResult(null); setMessage(''); setNotFound(false); }}><PracticeIcon name="reset" /><Text style={ui.green}>Verify another badge</Text></Pressable>
    </> : <>
      <Text accessibilityRole="header" style={styles.title}>Verify a badge</Text><Text style={styles.subtitle}>Confirm a badge is valid before you trust it.</Text>
      <View style={styles.hero}><View style={[styles.heroInner, notFound && { backgroundColor: Colors.light.dangerTint }]}><PracticeIcon name="badge" size={52} color={notFound ? Colors.light.danger : Colors.light.primary} /></View></View>
      <View style={ui.field}><Text style={ui.label}>Badge ID</Text><View style={styles.inputRow}><TextInput accessibilityLabel="Badge ID" autoCapitalize="none" autoCorrect={false} value={id} onChangeText={value => { setId(value); setNotFound(false); setMessage(''); }} placeholder="Enter badge ID" style={[ui.input, styles.input, (notFound || (!!message && !id.trim())) && { borderColor: Colors.light.danger }]} /><Pressable accessibilityRole="button" accessibilityLabel="Scan badge QR code" accessibilityState={{ disabled: true }} disabled style={styles.scan}><PracticeIcon name="scan" /></Pressable></View></View>
      <Button label="Verify" onPress={() => { setNotFound(false); setMessage(id.trim() ? 'Badge verification is not connected yet. No badge has been verified.' : 'Enter a badge ID.'); }} />
      {!!message && <Text accessibilityRole="alert" style={notFound || !id.trim() ? ui.error : ui.body}>{message}</Text>}
      <Text style={ui.muted}>Design previews · sample data only. QR scanning is not available yet.</Text>
      <View style={styles.examples}>{(['valid', 'expired'] as const).map(state => <Pressable key={state} accessibilityRole="button" onPress={() => setResult(state)} style={styles.example}><Text style={ui.green}>Preview {state} badge</Text></Pressable>)}<Pressable accessibilityRole="button" style={styles.example} onPress={() => { setNotFound(true); setMessage('Badge not found. Check the ID and try again.'); }}><Text style={ui.green}>Preview badge not found</Text></Pressable></View>
    </>}
    <View style={styles.footer}><View style={styles.line} /><PracticeIcon name="lock" color={Colors.light.gray3} size={16} /><Text style={ui.muted}>Public badge details only</Text><View style={styles.line} /></View>
  </View></ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({
  scroll: { flexGrow: 1, alignItems: 'center', padding: 24 }, page: { flexGrow: 1, width: '100%', maxWidth: 480, gap: 20 },
  logo: { width: 46, height: 46, borderWidth: 1, borderColor: Colors.light.gray4, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  title: { ...ui.title, fontSize: 36, textAlign: 'center', marginTop: 30, color: Colors.light.black }, subtitle: { ...ui.muted, fontSize: 17, lineHeight: 26, textAlign: 'center' },
  hero: { width: 168, height: 168, borderWidth: 1, borderColor: Colors.light.gray4, borderRadius: 16, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginVertical: 20 }, heroInner: { width: 112, height: 112, borderRadius: 56, backgroundColor: Colors.light.mist, alignItems: 'center', justifyContent: 'center' },
  inputRow: { flexDirection: 'row', gap: 10 }, input: { flex: 1, minWidth: 0, minHeight: 64, borderWidth: 2, borderColor: Colors.light.primary }, scan: { width: 56, borderWidth: 1, borderColor: Colors.light.gray4, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  examples: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 }, example: { minHeight: 48, justifyContent: 'center' },
  expiredPill: { alignSelf: 'center', backgroundColor: Colors.light.warningTint, borderColor: Colors.light.warningBorder, borderWidth: 1, borderRadius: 40, paddingVertical: 12, paddingHorizontal: 36, fontSize: 22 },
  statusLabel: { ...ui.label, textAlign: 'center', marginTop: 10 }, statusCircle: { width: 112, height: 112, borderRadius: 56, borderWidth: 1, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }, statusInner: { width: 74, height: 74, borderRadius: 37, alignItems: 'center', justifyContent: 'center' }, status: { ...ui.title, fontSize: 38, textAlign: 'center' }, sample: { ...ui.muted, textAlign: 'center' },
  detail: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingBottom: 14 }, divider: { borderBottomWidth: 1, borderColor: Colors.light.gray5 }, value: { ...ui.cardTitle, flex: 1, textAlign: 'right' },
  callout: { flexDirection: 'row', gap: 16, padding: 18, borderWidth: 1, borderRadius: 16 }, calloutIcon: { backgroundColor: Colors.light.white, borderRadius: 12, width: 42, height: 42, alignItems: 'center', justifyContent: 'center' }, reset: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, minHeight: 48 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 'auto', paddingTop: 48, paddingBottom: 10 }, line: { height: 1, flex: 1, maxWidth: 36, backgroundColor: Colors.light.gray4 },
});
