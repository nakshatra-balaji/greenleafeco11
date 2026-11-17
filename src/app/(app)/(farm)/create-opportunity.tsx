import { OpportunityTimeSelect } from '@/components/opportunity-time-select';
import { FarmNavigation } from '@/components/farm-navigation';
import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { listMyOpportunities, postOpportunity, updateOpportunity, setAcceptingVolunteers, deleteOpportunity, cancelOpportunity, MAX_CANCEL_REASON_LENGTH, type MyOpportunity, type AccessibilityFeature } from '@/services/volunteer-service';
import { isAppError } from '@/services/errors';
import { opportunityInstant, opportunityParts, opportunitySchedule } from '@/utils/opportunity-time';
import { Pressable, Text, View } from 'react-native';
import { Colors } from '@/constants/theme';
import { FarmSetupHeader } from '@/components/farm-setup-header';
import { useAuth } from '@/hooks/use-auth';
import { Card, FarmPage, Field, ui, FarmButton } from '@/components/farm-dashboard-ui';

export default function CreateOpportunityScreen() {
  const [accessTags, setAccessTags] = useState<string[]>([]);

  const { farm } = useAuth();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const zone = farm?.time_zone;
  const [existing, setExisting] = useState<MyOpportunity | null>(null);
  const [loading, setLoading] = useState(!!id);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [starts, setStarts] = useState('');
  const [ends, setEnds] = useState('');
  const [completion, setCompletion] = useState('');
  const [safety, setSafety] = useState('');
  const [access, setAccess] = useState('');
  const [tokens, setTokens] = useState('');
  const [capacity, setCapacity] = useState('');
  useEffect(() => {
    if (!id || !zone) return;
    let active = true;
    (async () => {
      let before: string | undefined;
      do {
        const page = await listMyOpportunities({ before });
        const item = page.opportunities.find(item => item.id === id);
        if (item) {
          if (!active) return;
          setExisting(item); setTitle(item.title); setDescription(item.description ?? '');
          setCapacity(String(item.capacity)); setTokens(String(item.tokenAmount));
          setCompletion(item.completionRequirements ?? ''); setSafety(item.safetyInfo ?? '');
          setAccess(item.accessibilityInfo ?? '');
          setAccessTags(item.accessibilityFeatures.map(value => ({ wheelchair_accessible: 'Wheelchair accessible', moderate_physical_activity: 'Moderate physical activity', outdoor_terrain: 'Outdoor terrain' })[value]));
          const start = opportunityParts(item.startAt, zone);
          setDate(start.date); setStarts(start.time); setEnds(opportunityParts(item.endAt, zone).time);
          return;
        }
        before = page.nextBefore ?? undefined;
      } while (before && active);
      if (active) setError('This opportunity is no longer available.');
    })().catch(caught => { if (active) setError(isAppError(caught) ? caught.message : 'Unable to load opportunity.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, zone, attempt]);
  const locked = !!existing?.termsLocked;
  // Cancelling is final (decided 2026-11-17), so a cancelled one is read-only.
  const cancelled = !!existing?.cancelledAt;
  const readOnly = busy || cancelled;
  // When the page opened; the server refuses cancelling once it has started.
  const [openedAt] = useState(() => Date.now());
  const allowed = !!farm?.approval_status && !!zone && (!id || !!existing);
  async function perform(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try { await action(); } catch (caught) { setError(isAppError(caught) ? caught.message : caught instanceof Error ? caught.message : 'Unable to save opportunity. Please try again.'); }
    finally { setBusy(false); }
  }
  async function save() {
    if (!allowed || !zone || cancelled) return;
    await perform(async () => {
      if (!title.trim() || title.length > 100) throw new Error('Enter an activity title of 1–100 characters.');
      if ([description, completion, safety, access].some(value => value.length > 1000)) throw new Error('Descriptions and details must be at most 1,000 characters each.');
      if (!/^\d+$/.test(capacity) || Number(capacity) < 1 || Number(capacity) > 500) throw new Error('Capacity must be a whole number from 1 to 500.');
      if (!/^\d+$/.test(tokens)) throw new Error('Tokens must be a nonnegative whole number.');
      if (existing && Number(capacity) < existing.spotsTaken) throw new Error('Capacity cannot be below the occupied spots.');
      const sameStart = existing && date === opportunityParts(existing.startAt, zone).date && starts === opportunityParts(existing.startAt, zone).time;
      const sameEnd = existing && date === opportunityParts(existing.startAt, zone).date && ends === opportunityParts(existing.endAt, zone).time;
      const startAt = locked || sameStart ? existing!.startAt : opportunityInstant(date, starts, zone);
      const endAt = locked || sameEnd ? existing!.endAt : opportunityInstant(date, ends, zone);
      if (Date.parse(endAt) <= Date.parse(startAt)) throw new Error('End time must be after start time.');
      const rescheduled = !existing || startAt !== existing.startAt || endAt !== existing.endAt;
      if (rescheduled && Date.parse(startAt) <= Date.now()) throw new Error('The start must be in the future.');
      const input = { title, description, capacity: Number(capacity), startAt, endAt, tokenAmount: Number(tokens), completionRequirements: completion, safetyInfo: safety, accessibilityInfo: access,
        accessibilityFeatures: accessTags.map(label => ({ 'Wheelchair accessible': 'wheelchair_accessible', 'Moderate physical activity': 'moderate_physical_activity', 'Outdoor terrain': 'outdoor_terrain' })[label] as AccessibilityFeature) };
      if (existing) {
        const updated = await updateOpportunity(existing.id, input);
        setExisting({ ...existing, ...updated }); setNotice('Changes saved.');
      } else {
        const posted = await postOpportunity(input);
        setNotice(farm?.listed_status ? 'Opportunity posted.' : 'Opportunity posted. Volunteers cannot see it until you turn on Public farm profile in Farm settings.');
        router.setParams({ id: posted.id });
      }
    });
  }
  if (id && (!zone || loading || !existing)) return <FarmPage title="Manage opportunity" navigation={<FarmNavigation selected="Home" />}>
    <Text style={ui.body}>{!zone ? 'Set your farm time zone in Farm settings.' : loading ? 'Loading opportunity…' : error}</Text>
    {!loading && <FarmButton label="Retry" onPress={() => { setLoading(true); setError(''); setAttempt(value => value + 1); }} />}
  </FarmPage>;
  return <FarmPage title="Create opportunity"
    header={<View style={{ backgroundColor: Colors.light.mist, borderRadius: 24, paddingBottom: 16 }}>
      <FarmSetupHeader compact />
      <View style={{ paddingHorizontal: 12, gap: 4 }}>
        <Text style={ui.muted}>{id ? 'Manage opportunity' : 'New opportunity'}</Text>
        <Text accessibilityRole="header" style={ui.heading}>{id ? 'Manage your opportunity' : 'Invite your community to help'}</Text>
      </View>
    </View>}
    navigation={<FarmNavigation selected="Home" />}
  >
    <Text style={ui.body}>Share the essentials volunteers need to arrive ready.</Text>
    {existing && zone && <Text style={ui.muted}>Saved schedule: {opportunitySchedule(existing.startAt, existing.endAt, zone)}</Text>}
    <Card title="Opportunity basics" icon="soil">
      <View style={[ui.chip, { alignSelf: 'flex-start', backgroundColor: Colors.light.accent }]}><Text style={ui.body}>Required</Text></View>
      <Field label="Activity title" editable={!readOnly} placeholder="Activity title" value={title} onChangeText={setTitle} />
      <Field label="Short description" editable={!readOnly} value={description} onChangeText={setDescription} multiline placeholder="Help prepare garden beds and plant fall seedlings with our farm team." />
      <Field label="Volunteer capacity" editable={!readOnly} value={capacity} onChangeText={setCapacity} numeric placeholder="Number of spots" />
    </Card>
    <Card title="Schedule" icon="calendar">
      <Text style={ui.muted}>All times in {zone ?? 'your farm time zone (set it in Farm settings)'}. Select times in 15-minute increments (24-hour format).</Text>
      {locked && !cancelled && <Text style={ui.muted}>Schedule, tokens, and completion requirements are locked while volunteers are signed up.</Text>}
      <Field label="Date" editable={!readOnly && !locked} value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
      <View style={ui.row}><View style={[ui.grow, { minWidth: 120 }]}><OpportunityTimeSelect label="Starts" disabled={readOnly || locked} value={starts} onChange={setStarts} /></View><View style={[ui.grow, { minWidth: 120 }]}><OpportunityTimeSelect label="Ends" disabled={readOnly || locked} value={ends} onChange={setEnds} /></View></View>
      <Field label="Completion requirements" editable={!readOnly && !locked}  value={completion} onChangeText={setCompletion} placeholder="Example: complete assigned planting row" multiline />
    </Card>
    <Card title="Safety & access" icon="shield">
      <Field label="Safety information" editable={!readOnly} value={safety} onChangeText={setSafety} multiline placeholder="What should volunteers know before arriving?" />
      <Text style={ui.label}>Accessibility information</Text>
      <View style={ui.row}>
        {['Wheelchair accessible', 'Moderate physical activity', 'Outdoor terrain'].map(label => {
          const selected = accessTags.includes(label);
          return <Pressable key={label} disabled={readOnly} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: selected, disabled: readOnly }} onPress={() => setAccessTags(current => selected ? current.filter(tag => tag !== label) : [...current, label])} style={[ui.chip, { minHeight: 48, justifyContent: 'center', borderWidth: 1, borderColor: selected ? Colors.light.primary : Colors.light.gray5, backgroundColor: selected ? Colors.light.mist : Colors.light.white }]}>
            <Text style={ui.body}>{selected ? '✓ ' : ''}{label}</Text>
          </Pressable>;
        })}
      </View>
      <Field label="Additional accessibility details" editable={!readOnly}  value={access} onChangeText={setAccess} multiline placeholder="Describe terrain, physical activity, and wheelchair access." />
    </Card>
    <Card title="Token terms" icon="badge"><Field label="Activity value" editable={!readOnly && !locked} value={tokens} onChangeText={setTokens} numeric placeholder="Tokens per completed signup" /><Text style={ui.muted}>Volunteers receive this farm’s tokens after completion is confirmed.</Text></Card>
    <Text accessibilityRole="header" style={ui.heading}>Live preview</Text>
    <Card><View style={ui.row}><View style={ui.chip}><Text style={ui.green}>Community view · Preview</Text></View></View><Text style={ui.cardTitle}>{title.trim() || 'Activity title'}</Text><Text style={ui.body}>{description.trim() || 'Your description will appear here.'}</Text><Text style={ui.muted}>{date || 'Date'} · {starts || 'Start'}–{ends || 'End'} · {zone ?? 'Farm time zone'}</Text>
    {accessTags.length > 0 && <Text style={ui.muted}>{accessTags.join(' · ')}</Text>}<Text style={ui.muted}>{farm?.farm_name ?? 'Your farm'} · {capacity || '—'} spots · {tokens || '0'} tokens</Text></Card>
    {!farm?.approval_status && <Text style={ui.muted}>An administrator must approve your farm before you can post or manage opportunities.</Text>}
    {!!error && <Text accessibilityRole="alert" style={ui.error}>{error}</Text>}
    {!!notice && <Text accessibilityRole="alert" style={ui.green}>{notice}</Text>}
    {!cancelled && <FarmButton label={busy ? 'Saving…' : id ? 'Save changes' : 'Post opportunity'} disabled={busy || !allowed || !title.trim() || !date || !starts || !ends || !capacity || !tokens} onPress={() => void save()} />}
    {existing && <Card title="Availability">
      <Text style={ui.body}>{cancelled ? 'Cancelled' : existing.ended ? 'Ended' : existing.status === 'accepting_volunteers' ? 'Accepting volunteers' : 'Not accepting volunteers'} · {existing.spotsTaken} of {existing.capacity} spots filled</Text>
      {cancelled ? <>
        <Text style={ui.body}>Your farm cancelled this opportunity{zone && existing.cancelledAt ? ` on ${opportunityParts(existing.cancelledAt, zone).date}` : ''}. Volunteers who signed up see it as cancelled by your farm. It can no longer be changed.</Text>
        {!!existing.cancelledReason && <Text style={ui.muted}>Reason given: {existing.cancelledReason}</Text>}
      </> : <>
        <FarmButton label={existing.status === 'accepting_volunteers' ? 'Stop accepting volunteers' : 'Start accepting volunteers'} disabled={busy || !allowed || existing.ended} onPress={() => void perform(async () => {
          const updated = await setAcceptingVolunteers(existing.id, existing.status !== 'accepting_volunteers');
          setExisting({ ...existing, ...updated }); setNotice('Availability updated.');
        })} />
        {existing.deletable ? <>
          <FarmButton label="Delete opportunity" disabled={busy || !allowed} onPress={() => setConfirmDelete(true)} />
          {confirmDelete && <><Text style={ui.body}>Delete this opportunity permanently?</Text><FarmButton label="Confirm delete" disabled={busy} onPress={() => void perform(async () => { await deleteOpportunity(existing.id); router.replace('/home'); })} /><FarmButton label="Keep opportunity" disabled={busy} onPress={() => setConfirmDelete(false)} /></>}
        </> : Date.parse(existing.startAt) > openedAt ? <>
          <Text style={ui.muted}>Someone has signed up, so this opportunity can’t be deleted. You can stop accepting volunteers, or cancel it.</Text>
          <FarmButton label="Cancel opportunity" disabled={busy || !allowed} onPress={() => setConfirmCancel(true)} />
          {confirmCancel && <>
            <Text style={ui.body}>Cancel this opportunity? This is final and can’t be undone. Volunteers who signed up will see it as cancelled by your farm, nobody can join it, and no tokens are given for it.</Text>
            <Field label="Reason for cancelling (optional)" editable={!busy} value={cancelReason} onChangeText={setCancelReason} multiline maxLength={MAX_CANCEL_REASON_LENGTH} placeholder="Volunteers will see this reason." />
            <FarmButton label="Confirm cancellation" disabled={busy} onPress={() => void perform(async () => {
              const updated = await cancelOpportunity(existing.id, cancelReason);
              setExisting({ ...existing, ...updated }); setConfirmCancel(false); setNotice('Opportunity cancelled.');
            })} />
            <FarmButton label="Keep opportunity" disabled={busy} onPress={() => setConfirmCancel(false)} />
          </>}
        </> : <Text style={ui.muted}>Someone has signed up, and this opportunity has started, so it can’t be deleted or cancelled.</Text>}
      </>}
    </Card>}
    <FarmButton label="Back to dashboard" disabled={busy} onPress={() => router.replace('/home')} />
  </FarmPage>;
}
