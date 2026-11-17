import { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Text } from 'react-native';
import { Card, FarmButton, ui } from '@/components/farm-dashboard-ui';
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
    {items.map(item => <Card key={item.id} title={item.title} icon="calendar">
      <Text style={ui.body}>{item.cancelledAt ? 'Cancelled' : item.ended ? 'Ended' : item.status === 'not_accepting_volunteers' ? 'Not accepting volunteers' : item.full ? 'Full' : 'Active'}</Text>
      <Text style={ui.muted}>{farm?.time_zone ? opportunitySchedule(item.startAt, item.endAt, farm.time_zone) : 'Set your farm time zone in Farm settings.'}</Text>
      <Text style={ui.muted}>{item.spotsTaken} of {item.capacity} spots filled</Text>
      {item.ended && !item.cancelledAt && <VolunteersToConfirm opportunityId={item.id} />}
      <FarmButton label={`Manage ${item.title}`} onPress={() => router.push({ pathname: '/manage-opportunity', params: { id: item.id } })} />
    </Card>)}
    {busy && <Text style={ui.muted}>Loading opportunities…</Text>}
    {!!error && <><Text accessibilityRole="alert" style={ui.error}>Opportunities: {error}</Text><FarmButton label="Retry opportunities" onPress={() => void load(items.length ? next ?? undefined : undefined)} /></>}
    {!busy && !error && !items.length && <Card><Text style={ui.body}>No opportunities to display</Text><Text style={ui.muted}>Post an opportunity to invite your community.</Text></Card>}
    {!!next && !error && <FarmButton label="Load more opportunities" disabled={busy} onPress={() => void load(next)} />}
  </>;
}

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
  if (failed) return <><Text style={ui.muted}>Unable to load volunteers awaiting confirmation.</Text><FarmButton label="Retry confirmation count" onPress={() => void load()} /></>;
  if (count === null) return <Text style={ui.muted}>Checking volunteers to confirm…</Text>;
  return count > 0 ? <Text accessibilityLiveRegion="polite" style={ui.green}>{count} {count === 1 ? 'volunteer' : 'volunteers'} to confirm</Text> : null;
}
