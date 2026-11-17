import { FarmSetupHeader } from '@/components/farm-setup-header';
import { Colors } from '@/constants/theme';
import { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { Card, FarmPage, FarmButton, ui } from '@/components/farm-dashboard-ui';
import { FarmNavigation } from '@/components/farm-navigation';
import { OpportunityVolunteers } from '@/components/opportunity-volunteers';
import { useAuth } from '@/hooks/use-auth';
import { listMyOpportunities, setAcceptingVolunteers, deleteOpportunity, ACCESSIBILITY_FEATURES, type MyOpportunity } from '@/services/volunteer-service';
import { isAppError } from '@/services/errors';
import { opportunitySchedule } from '@/utils/opportunity-time';

export default function ManageOpportunityScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { farm } = useAuth();
  const router = useRouter();
  const [item, setItem] = useState<MyOpportunity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const request = useRef(0);
  const load = useCallback(async () => {
    const version = ++request.current;
    setLoading(true); setError(''); setConfirmDelete(false);
    try {
      if (!id) throw new Error('This opportunity is no longer available.');
      let before: string | undefined;
      do {
        const page = await listMyOpportunities({ before });
        if (version !== request.current) return;
        const found = page.opportunities.find(row => row.id === id);
        if (found) { setItem(found); return; }
        before = page.nextBefore ?? undefined;
      } while (before);
      setItem(null); throw new Error('This opportunity is no longer available.');
    } catch (caught) {
      if (version === request.current) { setItem(null); setError(isAppError(caught) ? caught.message : caught instanceof Error ? caught.message : 'Unable to load opportunity.'); }
    } finally { if (version === request.current) setLoading(false); }
  }, [id]);
  useFocusEffect(useCallback(() => { void load(); return () => { request.current++; }; }, [load]));
  async function perform(action: () => Promise<void>) {
    if (sending.current || !farm?.approval_status) return;
    sending.current = true; setBusy(true); setError('');
    try { await action(); }
    catch (caught) { setError(isAppError(caught) ? caught.message : 'Unable to update opportunity. Please try again.'); }
    finally { sending.current = false; setBusy(false); }
  }
  return <FarmPage title="Manage opportunity" header={<View style={{ backgroundColor: Colors.light.mist, borderRadius: 24, paddingBottom: 16 }}>
    <FarmSetupHeader compact />
    <View style={{ paddingHorizontal: 12, gap: 4 }}><Text style={ui.muted}>Volunteer opportunities</Text><Text accessibilityRole="header" style={ui.heading}>Manage opportunity</Text></View>
  </View>} navigation={<FarmNavigation selected="Home" />}>
    <FarmButton label="Back to dashboard" secondary disabled={busy} onPress={() => router.replace('/home')} />
    {loading ? <Text style={ui.muted}>Loading opportunity…</Text> : !item ? <>
      <Text accessibilityRole="alert" style={ui.error}>{error}</Text><FarmButton label="Retry opportunity" onPress={() => void load()} />
    </> : <>
      <Card title={item.title}>
        <View style={[ui.chip, { alignSelf: 'flex-start' }]}><Text style={ui.body}>{item.ended ? 'Ended' : item.status === 'not_accepting_volunteers' ? 'Not accepting volunteers' : item.full ? 'Full' : 'Active'}</Text></View>
        <Text style={ui.body}>{farm?.time_zone ? opportunitySchedule(item.startAt, item.endAt, farm.time_zone) : 'Set your time zone in Farm settings.'}</Text>
        <Text style={ui.muted}>Farm time zone: {farm?.time_zone ?? 'Not set'}</Text>
        <View style={[ui.row, { alignItems: 'stretch' }]}>
          <View style={[ui.grow, { backgroundColor: Colors.light.mist, borderRadius: 24, padding: 12, gap: 4 }]}><Text style={ui.heading}>{item.spotsTaken} of {item.capacity}</Text><Text style={ui.muted}>spots filled</Text></View>
          <View style={[ui.grow, { backgroundColor: Colors.light.mist, borderRadius: 24, padding: 12, gap: 4 }]}><Text style={ui.heading}>{item.tokenAmount} tokens</Text><Text style={ui.muted}>{farm?.farm_name ?? 'Your farm'} · per completed signup</Text></View>
        </View>
        {!!item.description && <Text style={ui.body}>{item.description}</Text>}
        <FarmButton accent label="Edit opportunity" disabled={busy || !farm?.approval_status} onPress={() => router.push({ pathname: '/create-opportunity', params: { id: item.id } })} />
      </Card>
      <OpportunityVolunteers opportunityId={item.id} startAt={item.startAt} tokenAmount={item.tokenAmount} approved={!!farm?.approval_status} onStatusChange={(before, after) => {
        const occupied = (status: string) => status === 'signed_up' || status === 'complete' ? 1 : 0;
        setItem(current => {
          if (!current) return current;
          const spotsTaken = current.spotsTaken + occupied(after) - occupied(before);
          return { ...current, spotsTaken, full: spotsTaken >= current.capacity };
        });
      }} />
      <Card title="Completion requirements"><Text style={ui.body}>{item.completionRequirements || 'None specified.'}</Text></Card>
      <Card title="Safety & accessibility">
        <Text style={ui.body}>{item.safetyInfo || 'No safety information specified.'}</Text>
        <Text style={ui.body}>{ACCESSIBILITY_FEATURES.filter(feature => item.accessibilityFeatures.includes(feature.value)).map(feature => feature.label).join('\n') || 'No accessibility options specified.'}</Text>
        {!!item.accessibilityInfo && <Text style={ui.body}>{item.accessibilityInfo}</Text>}
      </Card>
      {item.ended && <Text style={ui.body}>Sign-ups closed — opportunity ended.</Text>}
      {(!item.ended || item.deletable || !!error) && <Card title="Availability">
        {!item.ended && <FarmButton label={item.status === 'accepting_volunteers' ? 'Stop accepting volunteers' : 'Start accepting volunteers'} disabled={busy || item.ended || !farm?.approval_status} onPress={() => void perform(async () => {
          const updated = await setAcceptingVolunteers(item.id, item.status !== 'accepting_volunteers'); setItem({ ...item, ...updated });
        })} />}
        {item.deletable ? <>
          <FarmButton label="Delete opportunity" disabled={busy || !farm?.approval_status} onPress={() => setConfirmDelete(true)} />
          {confirmDelete && <><Text style={ui.body}>Delete this opportunity permanently?</Text><FarmButton label="Confirm delete" disabled={busy} onPress={() => void perform(async () => { await deleteOpportunity(item.id); router.replace('/home'); })} /><FarmButton label="Keep opportunity" disabled={busy} onPress={() => setConfirmDelete(false)} /></>}
        </> : <Text style={ui.muted}>This opportunity cannot be deleted because someone has signed up. You can stop accepting volunteers.</Text>}
        {!!error && <Text accessibilityRole="alert" style={ui.error}>{error}</Text>}
      </Card>}
    </>}
  </FarmPage>;
}
