import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ErrorBanner } from '@/components/error-banner';
import { Card, ui } from '@/components/farm-dashboard-ui';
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

/** GLE-137 presentation boundary. Wire listMySubmissions and routes when available. */
export function FarmEvidence({ state = { status: 'unavailable' }, onSubmit, onOpenSubmission, onRetry }: {
  state?: EvidenceSectionState;
  onSubmit?: () => void;
  onOpenSubmission?: (id: string) => void;
  onRetry?: () => void;
}) {
  const theme = useTheme();
  return <>
    <Text accessibilityRole="header" style={ui.heading}>Evidence status</Text>
    <Button label="＋ Submit evidence" disabled={!onSubmit} onPress={onSubmit} />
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
        // TODO(design): amber clarification color and final outcome row designs.
        const color = submission.status === 'needs_clarification' ? theme.gray1 : theme.gray2;
        const label = `${submission.criterionName} — ${labels[submission.status]}`;
        const content = <View style={styles.row}>
          {submission.status === 'submitted' && <PracticeIcon name="clock" color={color} />}
          <Text style={[ui.body, ui.grow, { color }]}>{label}</Text>
        </View>;
        return onOpenSubmission
          ? <Pressable key={submission.id} accessibilityRole="button" accessibilityLabel={label}
              onPress={() => onOpenSubmission(submission.id)} style={ui.card}>{content}</Pressable>
          : <Card key={submission.id}>{content}</Card>;
      })}</View>)}
  </>;
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
