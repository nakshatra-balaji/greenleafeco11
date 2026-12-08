import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, ui, FarmButton as Button } from '@/components/farm-dashboard-ui';
import { WgChevronRightIcon, WgClockIcon, WgWarningIcon } from '@/components/wundergrow-icons';
import { Wundergrow } from '@/constants/theme';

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
export function FarmEvidence({ state = { status: 'unavailable' }, onExploreBadges, onOpenSubmission, onRetry }: {
  state?: EvidenceSectionState;
  onExploreBadges?: () => void;
  onOpenSubmission?: (id: string) => void;
  onRetry?: () => void;
}) {
  return <>
    <Text accessibilityRole="header" style={[ui.heading, styles.section]}>Evidence status</Text>
    {/* TODO(design): the unavailable state and the draft, approved and rejected rows have no frame; they use the same card and row. */}
    {state.status === 'unavailable' && <Card>
      <Text style={ui.body}>No evidence status to display</Text>
      <Text style={ui.muted}>Submission history will appear here when evidence services are available.</Text>
    </Card>}
    {state.status === 'loading' && <Card><Text accessibilityLiveRegion="polite" style={ui.body}>Loading…</Text></Card>}
    {state.status === 'error' && <Card>
      <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={ui.body}>{state.message}</Text>
      {onRetry && <Button compact tone="outline" label="Try again" onPress={onRetry} />}
    </Card>}
    {state.status === 'ready' && (state.submissions.length === 0
      ? <Text style={ui.muted}>No evidence submissions yet.</Text>
      : <View style={styles.list}>{state.submissions.map((submission, index) => {
        const label = `${submission.criterionName} — ${labels[submission.status]}`;
        const rowStyle = [styles.row, index < state.submissions.length - 1 && styles.divider];
        const content = <>
          {submission.status === 'submitted' && <WgClockIcon />}
          {submission.status === 'needs_clarification' && <WgWarningIcon />}
          <Text numberOfLines={1} style={[ui.body, ui.grow]}>{label}</Text>
          {onOpenSubmission && <WgChevronRightIcon />}
        </>;
        return onOpenSubmission
          ? <Pressable key={submission.id} accessibilityRole="button" accessibilityLabel={label}
              accessibilityHint="Open evidence submission"
              onPress={() => onOpenSubmission(submission.id)} style={({ pressed }) => [...rowStyle, pressed && styles.pressed]}>{content}</Pressable>
          : <View key={submission.id} style={rowStyle}>{content}</View>;
      })}</View>)}
    <Button compact label="Explore badges" disabled={!onExploreBadges} onPress={onExploreBadges} />
  </>;
}

const styles = StyleSheet.create({
  section: { marginTop: 24 },
  // Figma "Evidence cards": one card, a Mist line between rows.
  list: { ...ui.card, paddingHorizontal: 0, paddingVertical: 8, gap: 0 },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  divider: { borderBottomWidth: 1, borderColor: Wundergrow.mist },
  pressed: { opacity: 0.75 },
});
