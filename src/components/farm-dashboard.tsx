import { useState } from 'react';
import { FarmBadges } from '@/components/farm-badges';
import { FarmProducts } from '@/components/farm-products';
import { PracticeIcon } from '@/components/practice-icon';
import { FarmSettings } from '@/components/farm-settings';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from '@/components/button';
import { SproutIcon } from '@/components/icons';
import { Card, ui } from '@/components/farm-dashboard-ui';
import { useAuth } from '@/hooks/use-auth';

export function FarmDashboard() {
  const router = useRouter();
  const { farm, profile, signOut } = useAuth();
  const { tab: requestedTab } = useLocalSearchParams<{ tab?: string }>();
  const tab = requestedTab === 'Badges' || requestedTab === 'Farm settings' ? requestedTab : 'Home';
  function setTab(value: string) { router.setParams({ tab: value }); }
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');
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
      {tab !== 'Home' ? <View style={ui.header}>
        <View style={ui.grow}><Text accessibilityRole="header" style={ui.title}>{tab}</Text><Text style={ui.muted}>{farm?.farm_name ?? 'Your farm'}</Text></View><SproutIcon />
      </View> : <><View style={ui.header}><SproutIcon /><Text accessibilityRole="header" style={[ui.title, ui.brandTitle]}>Green Leaf</Text><View style={ui.chip}><Text style={ui.green}>FARMER</Text></View></View>
      <Text style={ui.title}>Welcome, {farm?.farm_name ?? 'your farm'}</Text></>}
      {tab === 'Home' && <>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={ui.categories} accessibilityLabel="Practice categories">
          {['Soil Health', 'Cover Cropping', 'No-Till', 'Water Care', 'Biodiversity', 'Community'].map(label => <View key={label} style={ui.category}><View style={ui.categoryIcon}><SproutIcon /></View><Text style={[ui.muted, ui.categoryLabel]}>{label}</Text></View>)}
        </ScrollView>
        <Text style={ui.muted}>Practice categories · Badge progress is not available yet.</Text>
        <Text accessibilityRole="header" style={ui.heading}>Evidence status</Text>
        <Button label="＋ Submit evidence" onPress={() => router.push('/submit-evidence')} />
        <Card><Text style={ui.body}>No evidence status to display</Text><Text style={ui.muted}>Submission history will appear here when evidence services are available.</Text></Card>
        <Text accessibilityRole="header" style={ui.heading}>Your volunteer opportunities</Text>
        <Button label="＋ Post a volunteer opportunity" onPress={() => router.push('/create-opportunity')} />
        <Card><Text style={ui.body}>No opportunities to display</Text><Text style={ui.muted}>Preview an opportunity before publishing becomes available.</Text></Card>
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
      {['Home', 'Badges', 'Farm settings'].map(label => <Pressable key={label} accessibilityRole="tab" accessibilityState={{ selected: tab === label }} onPress={() => setTab(label)} style={ui.tab}><PracticeIcon name={label === 'Home' ? 'home' : label === 'Badges' ? 'badge' : 'settings'} color={tab === label ? '#62A12F' : '#828282'} /><Text style={[tab === label ? ui.green : ui.muted, { textAlign: 'center' }]}>{label}</Text></Pressable>)}
    </View>
  </SafeAreaView>;
}
