import { Colors } from '@/constants/theme';
import { useState } from 'react';
import { FarmEvidence } from '@/components/farm-evidence';
import { FarmBadges } from '@/components/farm-badges';
import { FarmProducts } from '@/components/farm-products';
import { PracticeIcon } from '@/components/practice-icon';
import { FarmSettings } from '@/components/farm-settings';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Card, FarmBrand, ui, FarmButton as Button } from '@/components/farm-dashboard-ui';
import { useAuth } from '@/hooks/use-auth';

export function FarmDashboard() {
  const router = useRouter();
  const { farm, profile, signOut } = useAuth();
  const { tab: requestedTab } = useLocalSearchParams<{ tab?: string }>();
  const tab = requestedTab === 'Badges' || requestedTab === 'Farm settings' ? requestedTab : 'Home';
  function setTab(value: string) { router.setParams({ tab: value }); }
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');
  const [sample, setSample] = useState(false);
  async function logout() {
    if (signingOut) return;
    setSigningOut(true);
    setError('');
    try { await signOut(); } catch { setError('Unable to sign out. Please try again.'); setSigningOut(false); }
  }
  return <SafeAreaView style={ui.screen}>
    <KeyboardAvoidingView style={ui.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.scroll}>
      <View style={ui.page}>
      <FarmBrand />
      <Text accessibilityRole="header" style={ui.title}>{tab === 'Home' ? `Welcome, ${farm?.farm_name ?? 'your farm'}` : tab}</Text>
      {tab === 'Home' && <>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={ui.categories} accessibilityLabel="Practice categories">
          {['Soil Health', 'Cover Cropping', 'No-Till', 'Water Care', 'Biodiversity', 'Community'].map((label, index) => <View key={label} style={ui.category}><View style={[ui.categoryIcon, sample && index < 3 && { backgroundColor: Colors.light.primary, borderColor: Colors.light.primary }]}><PracticeIcon name={(['soil', 'cover', 'leaf', 'water', 'flower', 'community'] as const)[index]} color={sample && index < 3 ? "#FFFFFF" : "#BDBDBD"} /></View><Text style={[ui.muted, ui.categoryLabel]}>{label}</Text></View>)}
        </ScrollView>
        <Pressable accessibilityRole="button" onPress={() => setSample(!sample)} style={{ minHeight: 48, justifyContent: 'center' }}><Text style={ui.green}>{sample ? 'Close dashboard sample' : 'Preview sample dashboard'}</Text></Pressable>
        {sample && <Text style={ui.muted}>Sample dashboard · not your farm’s records.</Text>}
        <FarmEvidence state={sample ? { status: 'ready', submissions: [
          { id: 'submitted', criterionName: 'Cover Cropping', status: 'submitted' },
          { id: 'needs_clarification', criterionName: 'No-Till Practices', status: 'needs_clarification' },
        ] } : { status: 'unavailable' }} onSubmit={() => router.push('/submit-evidence')} onOpenSubmission={sample ? id => router.push({ pathname: '/submit-evidence', params: { preview: id } }) : undefined} />
        <Text accessibilityRole="header" style={ui.heading}>Your volunteer opportunities</Text>
        <Button label="＋ Post a volunteer opportunity" onPress={() => router.push('/create-opportunity')} />
        {sample ? <View style={{ gap: 12 }}>{[
          { name: 'Community Garden Workday', date: 'Oct 12', status: 'Active', spots: '3 of 5 spots filled' },
          { name: 'Streambank Planting', date: 'Oct 26', status: 'Full', spots: '5 of 5 spots filled' },
        ].map(item => <Card key={item.name}><View style={ui.row}><View style={ui.iconTile}><PracticeIcon name="calendar" /></View><View style={ui.grow}><Text style={ui.cardTitle}>{item.name}</Text><View style={[ui.row, { marginTop: 8 }]}><Text style={ui.green}>{item.date}</Text><View style={ui.chip}><Text style={ui.green}>{item.status}</Text></View><Text style={ui.muted}>{item.spots}</Text></View></View><Pressable accessibilityRole="button" accessibilityLabel={`Manage ${item.name}`} accessibilityState={{ disabled: true }} disabled style={[ui.backButton, { borderWidth: 1, borderColor: Colors.light.gray5, borderRadius: 24, paddingHorizontal: 12 }]}><Text style={ui.cardTitle}>⋮ Manage</Text></Pressable></View></Card>)}</View> : <Card><Text style={ui.body}>No opportunities to display</Text><Text style={ui.muted}>Preview an opportunity before publishing becomes available.</Text></Card>}
        <FarmProducts />
      </>}
      {tab === 'Badges' && <FarmBadges />}
      {tab === 'Farm settings' && <FarmSettings />}
      <Text style={ui.muted}>Signed in as {profile?.name} ({profile?.role})</Text>
      {tab === 'Farm settings' && <>
      <Button label={signingOut ? 'Signing out…' : 'Sign out'} disabled={signingOut} onPress={() => void logout()} />
      {!!error && <Text accessibilityRole="alert" style={ui.body}>{error}</Text>}
      </>}
      </View>
    </ScrollView>
    </KeyboardAvoidingView>
    <View accessibilityRole="tablist" style={ui.navigation}>
      {['Home', 'Badges', 'Farm settings'].map(label => <Pressable key={label} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: tab === label }} onPress={() => setTab(label)} style={ui.tab}><PracticeIcon name={label === 'Home' ? 'home' : label === 'Badges' ? 'badge' : 'settings'} color={tab === label ? Colors.light.primary : Colors.light.gray3} /><Text style={[tab === label ? ui.green : ui.muted, { textAlign: 'center' }]}>{label === 'Farm settings' ? 'Settings' : label}</Text></Pressable>)}
    </View>
  </SafeAreaView>;
}
