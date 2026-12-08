import { FarmNavigation, FarmSetupNavigation } from '@/components/farm-navigation';
import { useRouteAccess } from '@/hooks/use-route-access';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatDate } from '@/components/evidence-ui';
import { BackLink, FarmButton as Button, ui } from '@/components/farm-dashboard-ui';
import { badgeCriteriaPreviews } from '@/constants/evidence-preview';
import { Wundergrow, WundergrowLayout } from '@/constants/theme';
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

const labels: Record<BadgeVerificationStatus, string> = { valid: 'Valid', expired: 'Expired', revoked: 'Revoked' };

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
  const access = useRouteAccess();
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
    <BackLink accessibilityLabel="Back to badges" onPress={back} />
    {result
      ? <Result view={result} earned={source === 'earned'} approvals={approvals} onStartOver={startOver}
          onOpenCriteria={audience === 'farm' && badgeTypeId && !result.sample
            ? () => router.push({ pathname: '/submit-evidence', params: { badge: badgeTypeId } })
            : undefined} />
      : <>
        <Text accessibilityRole="header" style={ui.title}>Verify a badge</Text>
        <Text style={ui.body}>Enter a badge ID to check its status.</Text>
        <View style={styles.field}>
          <Text style={ui.body}>Badge ID</Text>
          <TextInput accessibilityLabel="Badge ID" aria-invalid={badId} autoCapitalize="none" autoCorrect={false} value={id} onChangeText={change}
            placeholder="Enter badge ID" placeholderTextColor={Wundergrow.darkGray} style={[ui.input, badId && styles.invalid]} />
        </View>
        {!!problem && <Text accessibilityRole="alert" style={ui.muted}>{problem.message}</Text>}
        <Button tone="leaf" label={busy ? 'Verifying…' : 'Verify'} disabled={busy} onPress={verify} />
      </>}
    <Text style={ui.body}>{source === 'earned' && result ? 'Your farm’s badge details' : 'Public badge details only'}</Text>
  </View></ScrollView>
    {access.farm && <FarmNavigation selected="Badges" />}
    {access.farmSetupGroup && <FarmSetupNavigation />}
  </KeyboardAvoidingView></SafeAreaView>;
}

function Result({ view, earned, approvals, onStartOver, onOpenCriteria }: {
  view: ResultView;
  earned: boolean; approvals: BadgeApproval[] | null; onStartOver: () => void; onOpenCriteria?: () => void;
}) {
  return <>
    <Text accessibilityRole="header" style={ui.title}>{earned ? 'Your earned badge' : 'Badge status'}</Text>
    <Text accessibilityRole="header" style={ui.body}>{labels[view.status]}</Text>
    {view.sample && <Text style={ui.muted}>Design preview · sample badge, not a verification result</Text>}
    {view.details.map(([label, value]) => <View key={label} style={styles.detail}>
      <Text style={[ui.body, ui.grow]}>{label}</Text>
      <Text selectable style={[label === 'Badge ID' ? ui.muted : ui.body, ui.grow]}>{value}</Text>
    </View>)}
    {/* TODO(design): not in the frames. Only the badge's own farm sees reviewers' names. */}
    {!!approvals?.length && <View style={styles.group}>
      <Text accessibilityRole="header" style={ui.body}>Approved by</Text>
      {approvals.map((approval) => <Text key={approval.criterionId} style={ui.body}>
        {approval.criterionName}: {approval.reviewerName}, {formatDate(approval.approvedAt)}
      </Text>)}
      <Text style={ui.muted}>Only your farm sees reviewers&apos; names.</Text>
    </View>}
    {/* The frames' evidence summary is left out for now (API §5.2); the criteria take its place. */}
    {view.criteria.length > 0 && <View style={styles.group}>
      <Text accessibilityRole="header" style={ui.body}>Criteria covered</Text>
      {view.criteria.map((name, index) => <Text key={`${index}:${name}`} style={ui.body}>{name}</Text>)}
    </View>}
    {!!view.inactive && <>
      <Text style={ui.body}>{view.status === 'revoked' ? 'Badge revoked' : 'Badge inactive'}</Text>
      <Text style={ui.body}>{view.inactive}</Text>
    </>}
    {onOpenCriteria && <Pressable accessibilityRole="button" onPress={onOpenCriteria} style={styles.link}><Text style={ui.body}>View criteria and submissions</Text></Pressable>}
    <Pressable accessibilityRole="button" style={styles.link} onPress={onStartOver}><Text style={ui.body}>Verify another badge</Text></Pressable>
  </>;
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, alignItems: 'center', paddingHorizontal: WundergrowLayout.pagePaddingX, paddingTop: WundergrowLayout.pagePaddingTop, paddingBottom: WundergrowLayout.pageGap },
  page: { flexGrow: 1, width: '100%', maxWidth: 480, gap: WundergrowLayout.pageGap },
  field: { gap: WundergrowLayout.cardGap },
  invalid: { borderColor: Wundergrow.error },
  detail: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  group: { gap: WundergrowLayout.cardGap },
  link: { minHeight: 48, justifyContent: 'center' },
});
