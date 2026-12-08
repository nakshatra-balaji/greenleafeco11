import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Field, FarmButton, ui } from '@/components/farm-dashboard-ui';
import { listOpportunityVolunteers, completeSignup, markSignupIncomplete, MAX_INCOMPLETE_REASON_LENGTH, type OpportunityVolunteer } from '@/services/volunteer-service';
import { isAppError } from '@/services/errors';

export function OpportunityVolunteers({ opportunityId, startAt, tokenAmount, approved, onStatusChange, timeZone }: {
  opportunityId: string; startAt: string; tokenAmount: number; approved: boolean; timeZone?: string | null; onStatusChange?: (before: OpportunityVolunteer['status'], after: OpportunityVolunteer['status']) => void;
}) {
  const [volunteers, setVolunteers] = useState<OpportunityVolunteer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [decision, setDecision] = useState<{ volunteer: OpportunityVolunteer; outcome: 'complete' | 'incomplete' } | null>(null);
  const [reason, setReason] = useState('');
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const started = now >= Date.parse(startAt);
  const generation = useRef(0);
  const load = useCallback(async () => {
    const request = ++generation.current;
    setLoading(true); setError('');
    try {
      const rows = await listOpportunityVolunteers(opportunityId);
      if (request === generation.current) setVolunteers(rows.filter(row => row.status !== 'cancelled'));
    } catch (caught) {
      if (request === generation.current) setError(isAppError(caught) ? caught.message : 'Unable to load volunteers.');
    } finally { if (request === generation.current) setLoading(false); }
  }, [opportunityId]);
  useFocusEffect(useCallback(() => { void load(); return () => { generation.current++; }; }, [load]));
  async function confirm() {
    if (!decision || sending.current || !approved || !started) return;
    if (decision.outcome === 'incomplete' && (!reason.trim() || reason.trim().length > MAX_INCOMPLETE_REASON_LENGTH)) {
      setError('Enter a reason of 1–500 characters. The volunteer will see it.'); return;
    }
    sending.current = true; setBusy(true); setError(''); setNotice('');
    try {
      const result = decision.outcome === 'complete'
        ? await completeSignup(decision.volunteer.signupId)
        : await markSignupIncomplete(decision.volunteer.signupId, reason);
      setVolunteers(rows => rows.map(row => row.signupId === result.id ? { ...row, status: result.status, decidedAt: result.decidedAt } : row));
      onStatusChange?.(decision.volunteer.status, result.status);
      setNotice(decision.outcome === 'complete' ? 'Completion confirmed. Tokens credited once.' : 'Volunteer marked incomplete.');
      setDecision(null); setReason('');
    } catch (caught) { setError(isAppError(caught) ? caught.message : 'Unable to update volunteer. Please try again.'); }
    finally { sending.current = false; setBusy(false); }
  }
  const toConfirm = volunteers.filter(row => row.status === 'signed_up').length;
  return <View style={{ gap: 16 }}>
    {/* The frames hold the whole list in one card. */}
    <View style={ui.card}>
      <Text accessibilityRole="header" style={ui.body}>Volunteers</Text>
      {!loading && started && toConfirm > 0 && <Text style={ui.body}>{toConfirm} {toConfirm === 1 ? 'volunteer' : 'volunteers'} to confirm</Text>}
      {loading ? <Text accessibilityLiveRegion="polite" style={ui.muted}>Loading volunteers…</Text> : <>
        {!volunteers.length && !error && <Text style={ui.body}>No volunteers have signed up yet.</Text>}
        {!started && !!volunteers.length && <Text style={ui.muted}>You can confirm completion once the opportunity starts.</Text>}
        {volunteers.map(volunteer => <View key={volunteer.signupId} style={styles.volunteer}>
          <Text accessibilityRole="header" style={ui.body}>{volunteer.name}</Text>
          <Text style={ui.muted}>{volunteer.status === 'complete' ? 'Completed' : volunteer.status === 'incomplete' ? 'Not completed' : 'Signed up'}</Text>
          {!!volunteer.decidedAt && <Text style={ui.muted}>Decided: {new Intl.DateTimeFormat('en-US', { ...(timeZone ? { timeZone } : {}), dateStyle: 'medium', timeStyle: 'short' }).format(new Date(volunteer.decidedAt))}{timeZone ? ` · ${timeZone}` : ''}</Text>}
          <Text style={ui.muted}>Accepted terms version {volunteer.termsVersion}</Text>
          {volunteer.status === 'signed_up' && <View style={styles.actions}>
            <FarmButton compact tone="leaf" label="Complete" accessibilityLabel={`Complete ${volunteer.name}`} disabled={busy || !started || !approved} onPress={() => { setDecision({ volunteer, outcome: 'complete' }); setReason(''); setError(''); }} />
            <FarmButton label="Incomplete" secondary accessibilityLabel={`Incomplete ${volunteer.name}`} disabled={busy || !started || !approved} onPress={() => { setDecision({ volunteer, outcome: 'incomplete' }); setReason(''); setError(''); }} />
          </View>}
        </View>)}
      </>}
    </View>
    {!loading && !decision && !!error && <View style={ui.card}>
      <Text accessibilityRole="alert" style={ui.body}>{error}</Text>
      <FarmButton compact tone="outline" label="Retry volunteers" disabled={busy} onPress={() => void load()} />
    </View>}
    {!!notice && <Text accessibilityRole="alert" style={ui.green}>{notice}</Text>}
    {decision && <View style={ui.card}>
      <Text accessibilityRole="header" style={ui.heading}>{decision.outcome === 'complete' ? 'Confirm completion?' : 'Mark as incomplete?'}</Text>
      <Text style={ui.body}>{decision.volunteer.name}</Text>
      {decision.outcome === 'complete'
        ? <Text style={ui.body}>This awards {tokenAmount} of your farm’s tokens. Completion is final.</Text>
        : <><Text style={ui.body}>Give a reason. The volunteer will see it. This decision is final.</Text><Field label="Incomplete reason" value={reason} onChangeText={setReason} multiline editable={!busy} maxLength={MAX_INCOMPLETE_REASON_LENGTH} /><Text style={ui.muted}>{reason.length} / {MAX_INCOMPLETE_REASON_LENGTH} characters</Text></>}
      {!!error && <Text accessibilityRole="alert" style={ui.error}>{error}</Text>}
      <FarmButton tone={decision.outcome === 'complete' ? 'leaf' : 'danger'} label={busy ? 'Confirming…' : decision.outcome === 'complete' ? 'Confirm completion' : 'Confirm incomplete'} disabled={busy || (decision.outcome === 'incomplete' && !reason.trim())} onPress={() => void confirm()} />
      <FarmButton label="Cancel decision" secondary disabled={busy} onPress={() => { setDecision(null); setError(''); }} />
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  volunteer: { gap: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
});
