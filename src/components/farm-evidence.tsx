import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorBanner } from '@/components/error-banner';
import { Card, ui, FarmButton as Button } from '@/components/farm-dashboard-ui';
import { PracticeIcon } from '@/components/practice-icon';
import { useTheme } from '@/hooks/use-theme';

export type EvidenceStatus = 'draft' | 'submitted' | 'needs_clarification' | 'approved' | 'rejected';
export type EvidenceSummary = { id: string; criterionName: string; status: EvidenceStatus };
export type EvidenceSectionState =
  | { status: 'unavailable' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; submissions: EvidenceSummary[] };

const labels: Record<EvidenceStatus, string> = {
  draft: 'Draft', submitted: 'Awaiting review', needs_clarification: 'Needs more info',
  approved: 'Approved', rejected: 'Rejected',
};

/** GLE-137 presentation boundary. Services and navigation supply state/callbacks. */
export function FarmEvidence({ state = { status: 'unavailable' }, onExploreBadges, onOpenSubmission, onRetry, onSubmitEvidence }: {
  state?: EvidenceSectionState;
  onExploreBadges?: () => void;
  /** Opens the program criteria to start a submission (user-flows Flow 6). */
  onSubmitEvidence?: () => void;
  onOpenSubmission?: (id: string) => void;
  onRetry?: () => void;
}) {
  const theme = useTheme();
  return <>
    <Text accessibilityRole="header" style={ui.heading}>Badge Evidence Status</Text>
    {/* TODO(design): Flow 6's `+ Submit evidence`; not in the current Home frames. */}
    {onSubmitEvidence && <Button accent label="＋ Submit evidence" onPress={onSubmitEvidence} />}
    <Button label="Explore badges" disabled={!onExploreBadges} onPress={onExploreBadges} />
    {/* TODO(design): loading, empty, draft and final outcome rows use §8 fallbacks. */}
    {state.status === 'unavailable' && <Card>
      <Text style={ui.body}>No evidence status to display</Text>
      <Text style={ui.muted}>Submission history will appear here when evidence services are available.</Text>
    </Card>}
    {state.status === 'loading' && <Card><Text accessibilityLiveRegion="polite" style={ui.body}>Loading…</Text></Card>}
    {state.status === 'error' && <View style={styles.stack}>
      <ErrorBanner message={state.message} />
      {onRetry && <Button label="Try again" onPress={onRetry} />}
    </View>}
    {state.status === 'ready' && (state.submissions.length === 0
      ? <Text style={ui.muted}>No evidence submissions yet.</Text>
      : <View style={styles.stack}>{state.submissions.map(submission => {
        const clarification = submission.status === 'needs_clarification';
        const color = clarification ? theme.gray1 : theme.gray2;
        const rowStyle = [ui.card, styles.evidenceRow, clarification && { backgroundColor: theme.warningTint, borderColor: theme.warning }];
        const label = `${submission.criterionName} — ${labels[submission.status]}`;
        const content = <View style={styles.row}>
          {submission.status === 'submitted' && <PracticeIcon name="clock" color={color} />}
          {clarification && <PracticeIcon name="warning" color={color} />}
          <Text style={[ui.body, ui.grow, { color }]}>{label}</Text>
          {onOpenSubmission && <Text accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden style={[styles.chevron, { color }]}>›</Text>}
        </View>;
        return onOpenSubmission
          ? <Pressable key={submission.id} accessibilityRole="button" accessibilityLabel={label}
              accessibilityHint="Open evidence submission"
              onPress={() => onOpenSubmission(submission.id)} style={({ pressed }) => [...rowStyle, pressed && styles.pressed]}>{content}</Pressable>
          : <View key={submission.id} style={rowStyle}>{content}</View>;
      })}</View>)}
  </>;
}

const styles = StyleSheet.create({
  stack: { gap: 10 },
  evidenceRow: { paddingVertical: 6, paddingHorizontal: 14 },
  pressed: { opacity: 0.75 },
  chevron: { fontSize: 28 },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
