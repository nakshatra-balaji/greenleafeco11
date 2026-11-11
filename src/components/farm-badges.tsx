import { Colors } from '@/constants/theme';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Card, FarmButton, ui } from '@/components/farm-dashboard-ui';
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
    <Text accessibilityRole="header" style={ui.title}>Badges</Text>
    <View style={styles.summary}><ProgressRing value={earned.length} total={6} /><View style={ui.grow}><Text style={ui.heading}>{example ? '3 of 6 badges earned' : 'Your badge progress'}</Text><Text style={ui.muted}>Growing a healthier farm, one practice at a time.</Text></View></View>
    <View style={styles.group}>
    <View style={styles.section}><Text accessibilityRole="header" style={ui.heading}>Earned badges</Text><Text style={styles.verified}>Verified practices</Text></View>
    {earned.length === 0 && <Card><Text style={ui.muted}>Earned badges will appear here when badge services are available.</Text></Card>}
    <View style={styles.list}>{earned.map(item => <Pressable key={item.name} accessibilityRole="button" accessibilityLabel={`View valid badge for ${item.name}`} onPress={() => router.push({ pathname: '/verify-badge', params: { preview: 'valid', practice: item.id, audience: 'farm', source: 'earned' } })} style={styles.earned}><View style={styles.earnedIcon}><PracticeIcon name={item.icon} color="white" size={22} /></View><View style={ui.grow}><Text style={styles.name}>{item.name}</Text><Text style={styles.caption}>{item.description}</Text></View><View style={styles.check}><PracticeIcon name="check" color="white" size={18} /></View></Pressable>)}</View>
    </View>
    <View style={styles.group}>
    <View style={styles.section}><Text accessibilityRole="header" style={ui.heading}>Keep growing</Text><Text style={ui.muted}>{example ? '3 to unlock' : 'Practice categories'}</Text></View>
    <View style={styles.list}>{remaining.map(item => <View key={item.name} style={styles.practice}><Pressable accessibilityRole="button" accessibilityLabel={`View criteria for ${item.name}`} onPress={() => router.push({ pathname: '/submit-evidence', params: { practice: item.id, sampleProgress: example ? 'true' : undefined } })} style={styles.practiceContent}><View style={styles.row}><View style={styles.pendingIcon}><PracticeIcon name={item.icon} color={Colors.light.primary} size={22} /></View><View style={ui.grow}><Text style={styles.name}>{item.name}</Text><Text style={styles.caption}>{item.next}</Text></View><Text style={styles.chevron}>›</Text></View>{example && <View style={styles.row}><View style={styles.track}><View style={[styles.fill, { width: `${item.count / item.total * 100}%` }]} /></View><Text style={styles.caption}>{item.count} of {item.total} criteria</Text></View>}</Pressable>{example && item.count > 0 && <Pressable accessibilityRole="button" accessibilityLabel={`Check submission status for ${item.name}`} onPress={() => router.push({ pathname: '/submit-evidence', params: { preview: 'submitted', practice: item.id } })} style={styles.link}><Text style={ui.green}>Pending review · Check submission status →</Text></Pressable>}</View>)}</View>
    {/* TODO(design): not in the Badges frame. Real criteria aren't assigned to
        badges yet, so this opens every real criterion (Program criteria) until
        the badge pages are connected (badges plan, step 3.2). */}
    <FarmButton accent label="All program criteria" onPress={() => router.push('/submit-evidence')} />
    </View>
    <Text style={styles.caption}>New evidence is reviewed before badges update.</Text>
    <View style={styles.preview}><Text style={ui.muted}>{example ? 'Sample badge progress · not your farm’s records.' : 'Badge records are not connected yet.'}</Text><Pressable accessibilityRole="button" onPress={() => setExample(!example)} style={styles.link}><Text style={ui.green}>{example ? 'Close sample' : 'Preview sample badges'}</Text></Pressable></View>

    <FarmButton label="Lookup existing badges" onPress={() => router.push({ pathname: '/verify-badge', params: { audience: 'farm' } })} />
  </>;
}
const styles = StyleSheet.create({
  group: { gap: 10 },
  caption: { ...ui.muted, fontSize: 12, lineHeight: 18 },
  verified: { ...ui.green, fontSize: 12, fontWeight: '400' },
  preview: { gap: 4 }, link: { minHeight: 48, justifyContent: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 18, padding: 16, borderWidth: 1, borderColor: Colors.light.accent, backgroundColor: Colors.light.accent, borderRadius: 24 },
  section: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 6 },
  list: { gap: 10 }, row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  earned: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, minHeight: 64, borderWidth: 1, borderColor: Colors.light.primary, borderRadius: 24, backgroundColor: Colors.light.white },
  earnedIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.light.primary, alignItems: 'center', justifyContent: 'center' },
  name: { ...ui.cardTitle, marginBottom: 4 }, check: { backgroundColor: Colors.light.primary, borderRadius: 14, padding: 3 },
  practiceContent: { gap: 12 },
  practice: { borderWidth: 1, borderColor: Colors.light.gray5, backgroundColor: Colors.light.white, borderRadius: 24, padding: 14, gap: 12 },
  pendingIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.light.mist, alignItems: 'center', justifyContent: 'center' },
  chevron: { fontSize: 24, color: Colors.light.forest }, track: { flex: 1, height: 4, borderRadius: 4, backgroundColor: Colors.light.mist, overflow: 'hidden' }, fill: { height: '100%', borderRadius: 4, backgroundColor: Colors.light.primary },
});
