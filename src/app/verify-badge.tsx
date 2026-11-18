import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatDate } from '@/components/evidence-ui';
import { FarmBrand, FarmButton as Button, ui } from '@/components/farm-dashboard-ui';
import { FarmSetupHeader } from '@/components/farm-setup-header';
import { PracticeIcon } from '@/components/practice-icon';
import { badgeCriteriaPreviews } from '@/constants/evidence-preview';
import { Colors } from '@/constants/theme';
import { getBadgeApprovals, verifyBadge, type BadgeApproval, type BadgeVerification, type BadgeVerificationStatus } from '@/services/badge-service';
import { isAppError, mapError } from '@/services/errors';

/** What the result page shows, from a real verification or the labeled sample. */
interface ResultView {
  status: BadgeVerificationStatus;
  sample: boolean;
  details: [label: string, value: string][];
  /** The criteria the badge was issued or last renewed for. */
  criteria: string[];
  /** Why the badge no longer counts, for an expired or revoked badge. */
  inactive?: string;
}

/** What went wrong with a lookup, and whether it's about the ID that was entered. */
interface Problem {
  kind: 'invalid' | 'not_found' | 'failed';
  message: string;
}

function toResultView(badge: BadgeVerification): ResultView {
  const location = [badge.farm.city, badge.farm.state].filter(Boolean).join(', ');
  const expires = formatDate(badge.expiresAt);
  const ended: Record<BadgeVerificationStatus, [string, string] | null> = {
    valid: ['Valid until', expires],
    expired: ['Expired', expires],
    revoked: badge.revokedAt ? ['Revoked', formatDate(badge.revokedAt)] : null,
  };
  const inactive: Record<BadgeVerificationStatus, string | undefined> = {
    valid: undefined,
    expired: `This badge expired on ${expires} and is no longer active.`,
    // The reason for a revocation is never public (API §5.2).
    revoked: badge.revokedAt
      ? `This badge was revoked on ${formatDate(badge.revokedAt)} and is no longer active.`
      : 'This badge was revoked and is no longer active.',
  };
  const details: [string, string][] = [['Farm', badge.farm.name]];
  if (location) details.push(['Location', location]);
  details.push(['Badge', badge.badgeType], ['Badge ID', badge.publicId], ['Issue date', formatDate(badge.grantedAt)]);
  const end = ended[badge.status];
  if (end) details.push(end);
  return { status: badge.status, sample: false, details, criteria: badge.criteria.map((criterion) => criterion.name), inactive: inactive[badge.status] };
}

/** The Badges tab's sample preview opens this; it never stands in for a real result. */
function sampleResultView(practice: string | undefined): ResultView {
  const badge = badgeCriteriaPreviews.find((item) => item.id === practice)
    ?? badgeCriteriaPreviews.find((item) => item.id === 'cover-cropping')!;
  return {
    status: 'valid',
    sample: true,
    details: [['Farm', 'Sun Valley Farm'], ['Badge', badge.name], ['Badge ID', `Sample · ${badge.id}`], ['Issue date', 'Sep 18, 2026'], ['Valid until', 'Sep 18, 2027']],
    criteria: badge.criteria.map((criterion) => criterion.name),
  };
}

// TODO(design): only Valid and Expired are in the frames; Revoked uses the error colors.
const tones: Record<BadgeVerificationStatus, { label: string; text: string; tint: string; border: string }> = {
  valid: { label: 'Valid', text: Colors.light.primary, tint: Colors.light.accent, border: Colors.light.primary },
  expired: { label: 'Expired', text: Colors.light.warningText, tint: Colors.light.warningTint, border: Colors.light.warningBorder },
  revoked: { label: 'Revoked', text: Colors.light.danger, tint: Colors.light.dangerTint, border: Colors.light.danger },
};

/**
 * Verify a badge (badges plan step 3.3; API §5.2), for anyone, signed in or
 * out. A badge's public ID is typed in, or passed as `?id=` by a screen that
 * links to a badge. `?audience=farm` gives the farm's header and way back,
 * and `?preview=valid` shows the Badges tab's labeled sample.
 */
export default function VerifyBadgeScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  // A different linked badge starts the page over.
  return <VerifyBadge key={id ?? ''} linkedId={id?.trim() ?? ''} />;
}

function VerifyBadge({ linkedId }: { linkedId: string }) {
  const router = useRouter();
  const { preview, practice, audience, source, badge: badgeTypeId } = useLocalSearchParams<{ preview?: string; practice?: string; audience?: string; source?: string; badge?: string }>();
  const sample = preview === 'valid';
  const [id, setId] = useState(sample ? '' : linkedId);
  const [result, setResult] = useState<ResultView | null>(sample ? sampleResultView(practice) : null);
  const [busy, setBusy] = useState(!sample && !!linkedId);
  const [problem, setProblem] = useState<Problem | null>(null);
  // The farm's own badge also shows who approved each criterion (iteration
  // plan 4B); public verification never does.
  const [approvals, setApprovals] = useState<BadgeApproval[] | null>(null);
  // Counts lookups, so that an answer for an ID that has since changed is dropped.
  const lookup = useRef(0);

  async function resolve(value: string, current: number) {
    try {
      const badge = await verifyBadge(value);
      if (current !== lookup.current) return;
      if (badge) setResult(toResultView(badge));
      else setProblem({ kind: 'not_found', message: 'Badge not found. Check the ID and try again.' });
      if (badge && audience === 'farm') {
        // Only the badge's own farm can read these; for anyone else, or if
        // the request fails, the public result stands on its own.
        try {
          const found = await getBadgeApprovals(badge.publicId);
          if (current === lookup.current) setApprovals(found);
        } catch {
          // Left out.
        }
      }
    } catch (caught) {
      if (current !== lookup.current) return;
      const error = isAppError(caught) ? caught : mapError(caught);
      setProblem({ kind: error.code === 'VALIDATION_FAILED' ? 'invalid' : 'failed', message: error.message });
    } finally {
      if (current === lookup.current) setBusy(false);
    }
  }

  function verify() {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    void resolve(id, ++lookup.current);
  }

  function change(value: string) {
    lookup.current += 1;
    setApprovals(null);
    setId(value);
    setBusy(false);
    setProblem(null);
  }

  function startOver() {
    lookup.current += 1;
    setResult(null);
    setApprovals(null);
    setId('');
    setBusy(false);
    setProblem(null);
  }

  function back() {
    if (audience === 'farm') router.replace({ pathname: '/home', params: { tab: 'Badges' } });
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  // A linked badge is looked up as the page opens.
  useEffect(() => {
    if (sample || !linkedId) return;
    void resolve(linkedId, ++lookup.current);
    // Runs once: the page is keyed by the linked ID.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const badId = problem?.kind === 'invalid' || problem?.kind === 'not_found';

  return <SafeAreaView style={ui.screen}><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={styles.scroll}><View style={styles.page}>
    {result && source === 'earned' ? <FarmBrand /> : <View style={styles.banner}>
      {audience === 'farm' ? <FarmSetupHeader compact /> : <FarmBrand />}
      <View style={styles.bannerText}>
        <Text style={ui.muted}>Badge lookup</Text>
        <Text style={ui.heading}>{result ? 'Badge status' : 'Verify a badge'}</Text>
      </View>
    </View>}
    <Pressable accessibilityRole="button" accessibilityLabel="Back to badges" onPress={back} style={styles.back}><Text style={ui.green}>← Back</Text></Pressable>
    {result
      ? <Result view={result} approvals={approvals} onStartOver={startOver}
          onOpenCriteria={audience === 'farm' && badgeTypeId && !result.sample
            ? () => router.push({ pathname: '/submit-evidence', params: { badge: badgeTypeId } })
            : undefined} />
      : <>
        <Text accessibilityRole="header" style={styles.title}>Verify a badge</Text>
        <Text style={styles.subtitle}>Confirm a badge is valid before you trust it.</Text>
        <View style={styles.hero}><View style={[styles.heroInner, problem?.kind === 'not_found' && { backgroundColor: Colors.light.dangerTint }]}>
          <PracticeIcon name="badge" size={36} color={problem?.kind === 'not_found' ? Colors.light.danger : Colors.light.primary} />
        </View></View>
        <View style={ui.field}>
          <Text style={ui.label}>Badge ID</Text>
          <View style={styles.inputRow}>
            <TextInput accessibilityLabel="Badge ID" aria-invalid={badId} autoCapitalize="none" autoCorrect={false} value={id} onChangeText={change}
              placeholder="Enter badge ID" style={[ui.input, styles.input, badId && { borderColor: Colors.light.danger }]} />
            <Pressable accessibilityRole="button" accessibilityLabel="Scan badge QR code" accessibilityState={{ disabled: true }} disabled style={styles.scan}><PracticeIcon name="scan" /></Pressable>
          </View>
        </View>
        {/* TODO(design): the frames have no checking, not-found, bad-ID, or failure state. */}
        <Button label={busy ? 'Verifying…' : 'Verify'} disabled={busy} onPress={verify} />
        {!!problem && <Text accessibilityRole="alert" style={ui.error}>{problem.message}</Text>}
        <Text style={ui.muted}>QR scanning is not available yet.</Text>
      </>}
    <View style={styles.footer}><View style={styles.line} /><PracticeIcon name="lock" color={Colors.light.gray3} size={16} /><Text style={ui.muted}>Public badge details only</Text><View style={styles.line} /></View>
  </View></ScrollView></KeyboardAvoidingView></SafeAreaView>;
}

function Result({ view, approvals, onStartOver, onOpenCriteria }: {
  view: ResultView; approvals: BadgeApproval[] | null; onStartOver: () => void; onOpenCriteria?: () => void;
}) {
  const tone = tones[view.status];
  const valid = view.status === 'valid';
  return <>
    <Text style={styles.statusLabel}>BADGE STATUS</Text>
    {valid && <View style={[styles.statusCircle, { backgroundColor: tone.tint, borderColor: tone.border }]}><View style={[styles.statusInner, { backgroundColor: tone.text }]}><PracticeIcon name="check" size={36} color="white" /></View></View>}
    <Text accessibilityRole="header" style={[styles.status, { color: tone.text }, !valid && styles.pill, !valid && { backgroundColor: tone.tint, borderColor: tone.border }]}>{tone.label}</Text>
    {view.sample && <Text style={styles.sample}>Design preview · sample badge, not a verification result</Text>}
    <View style={ui.card}>{view.details.map(([label, value], index) => <View key={label} style={[styles.detail, index < view.details.length - 1 && styles.divider]}>
      <Text style={ui.muted}>{label}</Text>
      <Text selectable style={styles.value}>{value}</Text>
    </View>)}</View>
    {!!view.inactive && <View style={[styles.callout, { backgroundColor: tone.tint, borderColor: tone.border }]}>
      <View style={styles.calloutIcon}><PracticeIcon name={view.status === 'revoked' ? 'warning' : 'clock'} color={tone.text} /></View>
      <View style={ui.grow}><Text style={[ui.label, { color: tone.text }]}>{view.status === 'revoked' ? 'Badge revoked' : 'Badge inactive'}</Text><Text style={[ui.body, styles.calloutBody]}>{view.inactive}</Text></View>
    </View>}
    {/* The frames' evidence summary is left out for now (API §5.2); the criteria take its place. */}
    {view.criteria.length > 0 && <View style={[styles.callout, valid ? { backgroundColor: tone.tint, borderColor: tone.border } : styles.neutral]}>
      <View style={styles.calloutIcon}><PracticeIcon name="shield" color={valid ? tone.text : Colors.light.gray3} /></View>
      <View style={ui.grow}>
        <Text accessibilityRole="header" style={[ui.label, valid && { color: tone.text }]}>{valid ? 'Verified criteria' : 'Criteria it was issued for'}</Text>
        <View style={styles.criteria}>{view.criteria.map((name, index) => <Text key={`${index}:${name}`} style={ui.body}>{name}</Text>)}</View>
      </View>
    </View>}
    {/* TODO(design): not in the frames. Only the badge's own farm sees reviewers' names. */}
    {!!approvals?.length && <View style={[styles.callout, styles.neutral]}>
      <View style={styles.calloutIcon}><PracticeIcon name="check" color={Colors.light.gray3} /></View>
      <View style={ui.grow}>
        <Text accessibilityRole="header" style={ui.label}>Approved by</Text>
        <View style={styles.criteria}>{approvals.map((approval) => <Text key={approval.criterionId} style={ui.body}>
          {approval.criterionName}: {approval.reviewerName}, {formatDate(approval.approvedAt)}
        </Text>)}</View>
        <Text style={[ui.muted, styles.calloutBody]}>Only your farm sees reviewers&apos; names.</Text>
      </View>
    </View>}
    {onOpenCriteria && <Pressable accessibilityRole="button" onPress={onOpenCriteria} style={styles.reset}><Text style={ui.green}>View criteria and submissions</Text></Pressable>}
    <Pressable accessibilityRole="button" style={styles.reset} onPress={onStartOver}><PracticeIcon name="reset" /><Text style={ui.green}>Verify another badge</Text></Pressable>
  </>;
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, alignItems: 'center', padding: 24 }, page: { flexGrow: 1, width: '100%', maxWidth: 480, gap: 20 },
  banner: { backgroundColor: Colors.light.mist, borderRadius: 24 }, bannerText: { padding: 12, paddingTop: 0, gap: 4 },
  back: { minHeight: 48, justifyContent: 'center' },
  title: { ...ui.title, fontSize: 24, textAlign: 'center', marginTop: 4, color: Colors.light.forest }, subtitle: { ...ui.muted, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  hero: { width: 120, height: 120, borderWidth: 1, borderColor: Colors.light.gray4, borderRadius: 24, backgroundColor: Colors.light.white, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginVertical: 20 }, heroInner: { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.light.mist, alignItems: 'center', justifyContent: 'center' },
  inputRow: { flexDirection: 'row', gap: 10 }, input: { flex: 1, minWidth: 0, minHeight: 48, borderWidth: 2, borderColor: Colors.light.primary }, scan: { width: 48, borderWidth: 1, borderColor: Colors.light.gray4, borderRadius: 100, alignItems: 'center', justifyContent: 'center' },
  pill: { alignSelf: 'center', borderWidth: 1, borderRadius: 40, paddingVertical: 12, paddingHorizontal: 36, fontSize: 22 },
  statusLabel: { ...ui.label, textAlign: 'center', marginTop: 10 }, statusCircle: { width: 112, height: 112, borderRadius: 56, borderWidth: 1, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }, statusInner: { width: 74, height: 74, borderRadius: 37, alignItems: 'center', justifyContent: 'center' }, status: { ...ui.title, fontSize: 28, textAlign: 'center' }, sample: { ...ui.muted, textAlign: 'center' },
  detail: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingBottom: 14 }, divider: { borderBottomWidth: 1, borderColor: Colors.light.gray5 }, value: { ...ui.cardTitle, flex: 1, textAlign: 'right' },
  callout: { flexDirection: 'row', gap: 16, padding: 18, borderWidth: 1, borderRadius: 24 }, neutral: { backgroundColor: Colors.light.white, borderColor: Colors.light.gray5 },
  calloutIcon: { backgroundColor: Colors.light.white, borderRadius: 12, width: 42, height: 42, alignItems: 'center', justifyContent: 'center' }, calloutBody: { marginTop: 6 }, criteria: { marginTop: 6, gap: 4 },
  reset: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, minHeight: 48 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingTop: 24, paddingBottom: 10 }, line: { height: 1, flex: 1, maxWidth: 36, backgroundColor: Colors.light.gray4 },
});
