import { FarmOpportunities } from '@/components/farm-opportunities';
import { FarmNavigation } from '@/components/farm-navigation';
import { SHOW_SAMPLE_HOME_DATA } from '@/constants/role-home';
import { FarmColors } from '@/constants/farm-theme';
import { Colors } from '@/constants/theme';
import { useState } from 'react';
import { FarmEvidence, type EvidenceSectionState } from '@/components/farm-evidence';
import { FarmBadges } from '@/components/farm-badges';
import { FarmProducts } from '@/components/farm-products';
import { PracticeIcon } from '@/components/practice-icon';
import { FarmSettings } from '@/components/farm-settings';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Card, ui, FarmButton as Button } from '@/components/farm-dashboard-ui';
import { FarmSetupHeader } from '@/components/farm-setup-header';
import { useAuth } from '@/hooks/use-auth';
import { useFarmApprovalRefresh } from '@/hooks/use-farm-approval-refresh';
import { useMyBadgeProgress, useMySubmissions } from '@/hooks/use-farm-evidence';

// The sample dashboard's badge row (development builds only).
const practiceRow = [
  { name: 'Soil Health', icon: 'soil' }, { name: 'Cover Cropping', icon: 'cover' }, { name: 'No-Till', icon: 'leaf' },
  { name: 'Water Care', icon: 'water' }, { name: 'Biodiversity', icon: 'flower' }, { name: 'Community', icon: 'community' },
] as const;

export function FarmDashboard() {
  const router = useRouter();
  const { farm, profile, session, signOut } = useAuth();
  // A farm waiting for approval sees it here without signing out (admin plan entry 1.3).
  useFarmApprovalRefresh();
  const { tab: requestedTab } = useLocalSearchParams<{ tab?: string }>();
  const tab = requestedTab === 'Badges' || requestedTab === 'Farm settings' ? requestedTab : 'Home';
  const [showAccount, setShowAccount] = useState(false);
  function setTab(value: string) {
    setShowAccount(false);
    router.setParams({ tab: value });
  }
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');
  const [sample, setSample] = useState(false);
  // Loaded here for both the Home row and the Badges tab (badges plan step 3.1).
  const badges = useMyBadgeProgress();
  // The farm's own badge types once they load; nothing stands in for them,
  // since administrators can add or rename types.
  const badgeRow = sample
    ? practiceRow.map((item, index) => ({ ...item, earned: index < 3 }))
    : badges.state.status === 'ready'
      ? badges.state.data.map(item => ({ name: item.badgeType.name, icon: item.badgeType.icon, earned: item.earned }))
      : null;
  async function logout() {
    if (signingOut) return;
    setSigningOut(true);
    setError('');
    try { await signOut(); } catch { setError('Unable to sign out. Please try again.'); setSigningOut(false); }
  }
  return <SafeAreaView style={ui.screen}>
    <KeyboardAvoidingView style={ui.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={ui.scroll}>
      <View style={ui.page}>
      <FarmSetupHeader action={!showAccount && tab === 'Home' && (
        <Pressable accessibilityRole="button" onPress={() => setShowAccount(true)}
          style={[ui.backButton, ui.chip, { backgroundColor: Colors.light.white, paddingHorizontal: 18 }]}>
          <Text style={ui.green}>Account</Text>
        </Pressable>
      )} />
      <View style={{ gap: 4 }}>
        <Text style={ui.muted}>{showAccount ? 'Your account' : tab === 'Home' ? 'Welcome back' : tab === 'Farm settings' ? 'Settings' : 'Your badges'}</Text>
        <Text accessibilityRole="header" style={ui.title}>{showAccount ? 'Account details' : tab === 'Farm settings' ? tab : farm?.farm_name ?? 'Your farm'}</Text>
      </View>
      {showAccount && <>
        <Card title="Account information">
          <View><Text style={ui.muted}>Name</Text><Text style={ui.body}>{profile?.name}</Text></View>
          {!!session?.user.email && <View><Text style={ui.muted}>Email</Text><Text style={ui.body}>{session.user.email}</Text></View>}
          <View><Text style={ui.muted}>Role</Text><Text style={ui.body}>Farm</Text></View>
        </Card>
        <Button label={signingOut ? 'Signing out…' : 'Sign out'} disabled={signingOut} onPress={() => void logout()} />
        {!!error && <Text accessibilityRole="alert" style={ui.error}>{error}</Text>}
        <Pressable accessibilityRole="link" disabled={signingOut} onPress={() => router.push('/delete-account')}
          style={{ alignSelf: 'center', minHeight: 48, justifyContent: 'center' }}>
          <Text style={ui.green}>Delete account</Text>
        </Pressable>
      </>}
      {!showAccount && tab === 'Home' && <>
        {!farm?.approval_status && <View style={[ui.card, { backgroundColor: FarmColors.warning, borderColor: FarmColors.warning }]}>
          <Text accessibilityRole="header" style={ui.heading}>Awaiting approval</Text>
          <Text style={ui.body}>An administrator needs to approve your farm before you can submit evidence, post volunteer opportunities, or list your farm.</Text>
        </View>}
        {badgeRow ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={ui.categories} accessibilityLabel="Practice categories">
            {badgeRow.map(item => <View key={item.name} accessible accessibilityLabel={`${item.name}: ${item.earned ? 'badge earned' : 'not earned yet'}`} style={ui.category}><View style={[ui.categoryIcon, item.earned && { backgroundColor: Colors.light.primary, borderColor: Colors.light.primary }]}><PracticeIcon size={20} name={item.icon} color={item.earned ? "#FFFFFF" : "#BDBDBD"} /></View><Text style={[ui.muted, ui.categoryLabel]}>{item.name}</Text></View>)}
          </ScrollView>
        ) : (
          // TODO(design): no frame for the row loading or failing; a muted line, and the Badges tab has Retry.
          <Text style={ui.muted}>{badges.state.status === 'error' ? 'Your badges couldn’t be loaded. Open the Badges tab to try again.' : 'Loading your badges…'}</Text>
        )}
        {/* The labeled sample is a development preview, never shown to real farms. */}
        {SHOW_SAMPLE_HOME_DATA && <Pressable accessibilityRole="button" onPress={() => setSample(!sample)} style={{ minHeight: 48, justifyContent: 'center' }}><Text style={ui.green}>{sample ? 'Close dashboard sample' : 'Preview sample dashboard'}</Text></Pressable>}
        {sample && <Text style={ui.muted}>Sample dashboard · not your farm’s records.</Text>}
        {sample
          ? <FarmEvidence state={{ status: 'ready', submissions: [
            { id: 'submitted', criterionName: 'Cover Cropping', status: 'submitted' },
            { id: 'needs_clarification', criterionName: 'No-Till Practices', status: 'needs_clarification' },
          ] }} onExploreBadges={() => setTab('Badges')} onOpenSubmission={id => router.push({ pathname: '/submit-evidence', params: { preview: id } })} />
          : <DashboardEvidence onExploreBadges={() => setTab('Badges')} />}
        <Text accessibilityRole="header" style={ui.heading}>Your volunteer opportunities</Text>
        <Button accent label="＋ Post a volunteer opportunity" disabled={!farm?.approval_status} onPress={() => router.push('/create-opportunity')} />
        {!farm?.approval_status && <Text style={ui.muted}>You can post volunteer opportunities once an administrator approves your farm.</Text>}
        {sample ? <View style={{ gap: 12 }}>{[
          { name: 'Community Garden Workday', date: 'Oct 12', status: 'Active', spots: '3 of 5 spots filled' },
          { name: 'Streambank Planting', date: 'Oct 26', status: 'Full', spots: '5 of 5 spots filled' },
        ].map(item => <Card key={item.name}><View style={ui.row}><View style={ui.iconTile}><PracticeIcon size={20} name="calendar" /></View><View style={ui.grow}><Text style={ui.cardTitle}>{item.name}</Text><View style={[ui.row, { marginTop: 8 }]}><Text style={ui.green}>{item.date}</Text><View style={ui.chip}><Text style={ui.green}>{item.status}</Text></View><Text style={ui.muted}>{item.spots}</Text></View></View><Pressable accessibilityRole="button" accessibilityLabel={`Manage ${item.name}`} accessibilityState={{ disabled: true }} disabled style={[ui.backButton, { borderWidth: 1, borderColor: Colors.light.gray5, borderRadius: 24, paddingHorizontal: 12 }]}><Text style={ui.cardTitle}>⋮ Manage</Text></Pressable></View></Card>)}</View> : <FarmOpportunities />}
        <FarmProducts />
      </>}
      {!showAccount && tab === 'Badges' && <FarmBadges state={badges.state} onRetry={badges.reload} />}
      {!showAccount && tab === 'Farm settings' && <FarmSettings />}
      </View>
    </ScrollView>
    </KeyboardAvoidingView>
    <FarmNavigation selected={tab} onSelect={setTab} />
  </SafeAreaView>;
}

/** The farm's real evidence submissions (plan step 4.1). */
function DashboardEvidence({ onExploreBadges }: { onExploreBadges: () => void }) {
  const router = useRouter();
  const { state, reload } = useMySubmissions();
  const section: EvidenceSectionState = state.status === 'ready'
    ? { status: 'ready', submissions: state.data.map(item => ({ id: item.id, criterionName: item.criterionName, status: item.status })) }
    : state;
  return <FarmEvidence state={section} onRetry={reload} onExploreBadges={onExploreBadges}
    onOpenSubmission={id => router.push({ pathname: '/submit-evidence', params: { submission: id } })} />;
}
