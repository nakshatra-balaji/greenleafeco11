import { Colors } from '@/constants/theme';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Card, ui } from '@/components/farm-dashboard-ui';
import { PracticeIcon, ProgressRing, type PracticeIconName } from '@/components/practice-icon';

const practices: { id: string; name: string; icon: PracticeIconName; description: string; next: string; count: number; total: number }[] = [
  { id: 'soil-health', name: 'Soil Health', icon: 'soil', description: 'Healthy soil practices verified', next: 'Document your soil health practices.', count: 0, total: 3 },
  { id: 'cover-cropping', name: 'Cover Cropping', icon: 'cover', description: 'Cover crops established', next: 'Document your cover crops.', count: 0, total: 3 },
  { id: 'no-till', name: 'No-Till', icon: 'leaf', description: 'Reduced soil disturbance', next: 'Document reduced soil disturbance.', count: 0, total: 3 },
  { id: 'water-care', name: 'Water Care', icon: 'water', description: '', next: 'Add your irrigation practice statement.', count: 2, total: 3 },
  { id: 'biodiversity', name: 'Biodiversity', icon: 'flower', description: '', next: 'Document a pollinator habitat.', count: 1, total: 3 },
  { id: 'community', name: 'Community', icon: 'community', description: '', next: 'Confirm your first volunteer activity.', count: 0, total: 2 },
];
export function FarmBadges() {
  const router = useRouter();
  const [example, setExample] = useState(false);
  const earned = example ? practices.slice(0, 3) : [];
  const remaining = example ? practices.slice(3) : practices;
  return <>
    <View style={styles.preview}><Text style={ui.muted}>{example ? 'Sample badge progress · not your farm’s records.' : 'Badge records are not connected yet.'}</Text><Pressable accessibilityRole="button" onPress={() => setExample(!example)} style={styles.link}><Text style={ui.green}>{example ? 'Close sample' : 'Preview sample badges'}</Text></Pressable></View>
    <View style={styles.summary}><ProgressRing value={earned.length} total={6} /><View style={ui.grow}><Text style={ui.heading}>{example ? '3 of 6 badges earned' : 'Your badge progress'}</Text><Text style={ui.muted}>Growing a healthier farm, one practice at a time.</Text></View></View>
    <View style={styles.section}><Text accessibilityRole="header" style={ui.heading}>Earned badges</Text><Text style={ui.green}>Verified practices</Text></View>
    {earned.length === 0 && <Card><Text style={ui.muted}>Earned badges will appear here when badge services are available.</Text></Card>}
    <View style={styles.list}>{earned.map(item => <View key={item.name} style={styles.earned}><View style={styles.earnedIcon}><PracticeIcon name={item.icon} color="white" /></View><View style={ui.grow}><Text style={styles.name}>{item.name}</Text><Text style={ui.muted}>{item.description}</Text></View><View style={styles.check}><PracticeIcon name="check" color="white" size={18} /></View></View>)}</View>
    <View style={styles.section}><Text accessibilityRole="header" style={ui.heading}>Keep growing</Text><Text style={ui.muted}>{example ? '3 to unlock' : 'Practice categories'}</Text></View>
    <Text style={ui.muted}>Choose a practice to preview its evidence form. These sample requirements are not the live program requirements.</Text>
    <View style={styles.list}>{remaining.map(item => <Pressable key={item.name} accessibilityRole="button" accessibilityLabel={`Preview evidence for ${item.name}`} onPress={() => router.push({ pathname: '/submit-evidence', params: { practice: item.id } })} style={styles.practice}><View style={styles.row}><View style={styles.pendingIcon}><PracticeIcon name={item.icon} color={Colors.light.gray3} /></View><View style={ui.grow}><Text style={styles.name}>{item.name}</Text><Text style={ui.muted}>{item.next}</Text></View><Text style={styles.chevron}>›</Text></View>{example && <View style={styles.row}><View style={styles.track}><View style={[styles.fill, { width: `${item.count / item.total * 100}%` }]} /></View><Text style={ui.muted}>{item.count} of {item.total} criteria</Text></View>}</Pressable>)}</View>
    <Text style={ui.muted}>New evidence is reviewed before badges update.</Text>
    <Pressable accessibilityRole="button" onPress={() => router.push('/verify-badge')} style={styles.link}><Text style={ui.green}>Verify a badge →</Text></Pressable>
  </>;
}
const styles = StyleSheet.create({
  preview: { gap: 4 }, link: { minHeight: 48, justifyContent: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 18, padding: 16, borderWidth: 1, borderColor: Colors.light.primary, backgroundColor: Colors.light.accent, borderRadius: 12 },
  section: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 6 },
  list: { gap: 10 }, row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  earned: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderWidth: 2, borderColor: Colors.light.primary, borderRadius: 8 },
  earnedIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: Colors.light.primary, alignItems: 'center', justifyContent: 'center' },
  name: { ...ui.cardTitle, marginBottom: 4 }, check: { backgroundColor: Colors.light.success, borderRadius: 14, padding: 3 },
  practice: { borderWidth: 2, borderColor: Colors.light.primary, borderRadius: 8, padding: 14, gap: 12 },
  pendingIcon: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: Colors.light.gray5, backgroundColor: Colors.light.accent, alignItems: 'center', justifyContent: 'center' },
  chevron: { fontSize: 28, color: Colors.light.gray3 }, track: { flex: 1, height: 6, borderRadius: 4, backgroundColor: Colors.light.mist, overflow: 'hidden' }, fill: { height: '100%', borderRadius: 4, backgroundColor: Colors.light.primary },
});
