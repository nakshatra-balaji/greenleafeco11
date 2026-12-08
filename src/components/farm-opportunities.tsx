import { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Card, FarmButton, ui } from '@/components/farm-dashboard-ui';
import { WgCalendarIcon } from '@/components/wundergrow-icons';
import { Wundergrow } from '@/constants/theme';
import { useAuth } from '@/hooks/use-auth';
import { listMyOpportunities, listOpportunityVolunteers, type MyOpportunity } from '@/services/volunteer-service';
import { isAppError } from '@/services/errors';
import { opportunitySchedule } from '@/utils/opportunity-time';

export function FarmOpportunities() {
  const { farm } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<MyOpportunity[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const loading = useRef(false);
  const load = useCallback(async (before?: string) => {
    if (before && loading.current) return;
    const request = ++generation.current;
    loading.current = true; setBusy(true); setError('');
    try {
      const page = await listMyOpportunities({ before });
      if (request !== generation.current) return;
      setItems(current => before ? [...current, ...page.opportunities] : page.opportunities);
      setNext(page.nextBefore);
    } catch (caught) {
      if (request === generation.current) setError(isAppError(caught) ? caught.message : 'Unable to load opportunities.');
    } finally { if (request === generation.current) { loading.current = false; setBusy(false); } }
  }, []);
  useFocusEffect(useCallback(() => { void load(); return () => { generation.current++; loading.current = false; }; }, [load]));
  return <>
    {items.map(item => {
      const status = item.cancelledAt ? 'Cancelled' : item.ended ? 'Ended' : item.status === 'not_accepting_volunteers' ? 'Not accepting volunteers' : item.full ? 'Full' : 'Active';
      return <View key={item.id} style={[ui.card, styles.card]}>
        <View style={ui.iconTile}><WgCalendarIcon /></View>
        <View style={[ui.grow, styles.details]}>
          <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>{item.title}</Text>
          <View style={styles.meta}>
            <View style={[ui.chip, chipTones[status]]}><Text style={ui.chipText}>{status}</Text></View>
            <Text style={styles.schedule}>{farm?.time_zone ? opportunitySchedule(item.startAt, item.endAt, farm.time_zone) : 'Set your farm time zone in Farm settings.'}</Text>
            <Text style={styles.spots}>{item.spotsTaken} of {item.capacity} spots filled</Text>
          </View>
          {item.ended && !item.cancelledAt && <VolunteersToConfirm opportunityId={item.id} />}
          <FarmButton tone="link" style={styles.manage} label="Manage" accessibilityLabel={`Manage ${item.title}`} onPress={() => router.push({ pathname: '/manage-opportunity', params: { id: item.id } })} />
        </View>
      </View>;
    })}
    {busy && <Text style={ui.muted}>Loading opportunities…</Text>}
    {!!error && <Card><Text accessibilityRole="alert" style={ui.body}>Opportunities: {error}</Text><FarmButton compact tone="outline" label="Retry opportunities" onPress={() => void load(items.length ? next ?? undefined : undefined)} /></Card>}
    {!busy && !error && !items.length && <Card><Text style={ui.body}>No opportunities to display</Text><Text style={ui.muted}>Post an opportunity to invite your community.</Text></Card>}
    {!!next && !error && <FarmButton compact tone="outline" label="Load more opportunities" disabled={busy} onPress={() => void load(next)} />}
  </>;
}

// Figma status badges: Lime while it's open, Light gray when full. TODO(design):
// Ended is drawn outlined; Cancelled and Not accepting have no frame and match Full.
const chipTones = StyleSheet.create({
  Active: { backgroundColor: Wundergrow.lime, borderColor: Wundergrow.lime },
  Full: { backgroundColor: Wundergrow.lightGray, borderColor: Wundergrow.lightGray },
  Ended: {},
  Cancelled: { backgroundColor: Wundergrow.lightGray, borderColor: Wundergrow.lightGray },
  'Not accepting volunteers': { backgroundColor: Wundergrow.lightGray, borderColor: Wundergrow.lightGray },
});

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  details: { gap: 4 },
  title: { ...ui.green, color: Wundergrow.forest },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 6 },
  schedule: { ...ui.chipText, color: Wundergrow.leaf },
  spots: { ...ui.chipText, color: Wundergrow.darkGray },
  manage: { alignSelf: 'flex-start', paddingHorizontal: 0, minHeight: 32 },
  confirm: { ...ui.chipText, color: Wundergrow.leaf },
});

/** Read the owning farm's existing private roster; only unmarked signups need a decision. */
function VolunteersToConfirm({ opportunityId }: { opportunityId: string }) {
  const [count, setCount] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const generation = useRef(0);
  const load = useCallback(async () => {
    const request = ++generation.current;
    setCount(null); setFailed(false);
    try {
      const volunteers = await listOpportunityVolunteers(opportunityId);
      if (request === generation.current) setCount(volunteers.filter(volunteer => volunteer.status === 'signed_up').length);
    } catch {
      if (request === generation.current) setFailed(true);
    }
  }, [opportunityId]);
  useFocusEffect(useCallback(() => { void load(); return () => { generation.current++; }; }, [load]));
  if (failed) return <><Text style={ui.muted}>Unable to load volunteers awaiting confirmation.</Text><FarmButton tone="link" style={styles.manage} label="Retry confirmation count" onPress={() => void load()} /></>;
  if (count === null) return <Text style={ui.muted}>Checking volunteers to confirm…</Text>;
  return count > 0 ? <Text accessibilityLiveRegion="polite" style={styles.confirm}>{count} {count === 1 ? 'volunteer' : 'volunteers'} to confirm</Text> : null;
}
