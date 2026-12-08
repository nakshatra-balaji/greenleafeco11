import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Wundergrow, WundergrowLayout, WundergrowType } from '@/constants/theme';
import { PracticeIcon, type PracticeIconName } from '@/components/practice-icon';
import { ui } from '@/components/farm-dashboard-ui';
import type { EvidenceCriterionPreview, EvidenceStatus } from '@/constants/evidence-preview';

export type SelectableCriterion = EvidenceCriterionPreview & { active: boolean };
export type CriteriaSelectionState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | {
      status: 'ready';
      criteria: SelectableCriterion[];
      submissions: { criterionId: string; status: EvidenceStatus }[];
    };

/**
 * Presentation only; the caller supplies criteria and the farm's submissions.
 * With `onContinue`, a criterion the farm has a draft or a clarification
 * request for shows with that status; without it, such criteria are left out.
 */
export function CriteriaSelection({ state, onSelect, onRetry, onBack, description, onOpenSubmission, onContinue, submissionDisabled = false }: {
  submissionDisabled?: boolean;
  state: CriteriaSelectionState;
  onSelect: (criterion: SelectableCriterion) => void;
  onOpenSubmission?: (criterion: SelectableCriterion) => void;
  onContinue?: (criterion: SelectableCriterion) => void;
  /** The badge's practice icon. The criterion frames show none, so it is unused for now. */
  icon?: PracticeIconName;
  onRetry?: () => void;
  onBack?: () => void;
  description?: string | null;
}) {
  if (state.status === 'loading') return <View style={styles.list} accessibilityLabel="Loading criteria" accessibilityState={{ busy: true }}>
    <Text accessibilityLiveRegion="polite" style={ui.muted}>Loading criteria…</Text>
    {[0, 1, 2].map(index => <View key={index} style={styles.card} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <View style={[styles.skeleton, styles.skeletonTitle]} />
      <View style={styles.skeleton} />
      <View style={[styles.skeleton, { width: '70%' }]} />
      <View style={[styles.skeleton, { width: '80%' }]} />
      <View style={[styles.skeleton, styles.skeletonButton]} />
    </View>)}
  </View>;

  if (state.status === 'error') return <View style={styles.stateSpace}>
    <View style={styles.stateCard}>
      <View style={styles.stateIcon}><Text style={styles.errorIcon}>ⓘ</Text></View>
      <Text accessibilityRole="alert" style={styles.stateMessage}>{state.message}</Text>
      {onRetry && <SelectionButton label="Try again" onPress={onRetry} />}
    </View>
  </View>;

  const openCriteria = new Set(state.submissions
    .filter(item => ['draft', 'needs_clarification'].includes(item.status))
    .map(item => item.criterionId));
  const submittedCriteria = new Set(state.submissions.filter(item => item.status === 'submitted' || item.status === 'approved').map(item => item.criterionId));
  const clarificationCriteria = new Set(state.submissions.filter(item => item.status === 'needs_clarification').map(item => item.criterionId));
  const available = state.criteria.filter(item => item.active && (!!onContinue || !openCriteria.has(item.id)));

  if (available.length === 0) return <View style={styles.stateSpace}>
    <View style={styles.stateCard}>
      <View style={styles.stateIcon}><PracticeIcon name="soil" size={44} /></View>
      <Text accessibilityRole="header" style={styles.emptyTitle}>No criteria available</Text>
      <Text style={styles.stateMessage}>There are no criteria available for a new submission. Check your existing evidence or come back later.</Text>
      {onBack && <SelectionButton label="Back to dashboard" onPress={onBack} />}
    </View>
  </View>;

  return <View style={styles.list}>
    {description !== null && <Text style={ui.muted}>{description ?? 'Choose a criterion to submit evidence for.'}</Text>}
    {available.map(item => <View key={item.id} style={styles.card}>
      <View style={styles.criterionRow}>
        <View style={ui.grow}>
          <Text accessibilityRole="header" style={styles.name}>{item.name}</Text>

        </View>

      </View>
      {!!item.description && <Text style={ui.body}>{item.description}</Text>}
      <View style={styles.requirements}>
        {item.fields.length === 0 && <Text style={ui.muted}>No evidence fields listed.</Text>}
        {item.fields.map(field => <View key={field.id} style={styles.requirement} accessible accessibilityLabel={`${field.label} (${field.required ? 'required' : 'optional'})`}>
          <Text style={[styles.fieldLabel, ui.grow]}>{field.label}</Text>
          <Text style={[styles.fieldLabel, field.required ? styles.required : styles.optional]}>{field.required ? 'Required' : 'Optional'}</Text>
        </View>)}
      </View>
      {/* TODO(design): the draft and clarification rows aren't in the criterion card frames. */}
      {onContinue && openCriteria.has(item.id)
        ? (clarificationCriteria.has(item.id)
          ? <View><View accessible accessibilityLabel={`More information needed for ${item.name}`} style={styles.submittedRow}><PracticeIcon name="warning" color={Wundergrow.forest} /><Text style={[ui.green, styles.clarification]}>Needs more info • A reviewer has a question</Text></View><SelectionButton label="Respond to reviewer" accessibilityLabel={`Respond to reviewer for ${item.name}`} onPress={() => onContinue(item)} /></View>
          : <View><View accessible accessibilityLabel={`Draft started for ${item.name}`} style={styles.submittedRow}><PracticeIcon name="clock" color={Wundergrow.darkGray} /><Text style={[ui.green, styles.draft]}>Draft • Not submitted yet</Text></View><SelectionButton label="Continue draft" accessibilityLabel={`Continue draft for ${item.name}`} onPress={() => onContinue(item)} /></View>)
        : submittedCriteria.has(item.id)
        ? <View><View accessible accessibilityLabel={`Evidence submitted for ${item.name}`} style={styles.submittedRow}><PracticeIcon name="check" /><Text style={ui.green}>Complete • {state.submissions.some(submission => submission.criterionId === item.id && submission.status === 'approved') ? 'Approved' : 'Submitted for review'}</Text></View>{onOpenSubmission && <SelectionButton label="View submission" accessibilityLabel={`View submission for ${item.name}`} onPress={() => onOpenSubmission(item)} />}</View>
        : <SelectionButton disabled={submissionDisabled} label="Submit evidence" accessibilityLabel={`Submit evidence for ${item.name}`} onPress={() => onSelect(item)} />}
    </View>)}
  </View>;
}

function SelectionButton({ label, accessibilityLabel, onPress, disabled = false }: { disabled?: boolean; label: string; accessibilityLabel?: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} disabled={disabled} accessibilityState={{ disabled }} onPress={onPress}
    style={({ pressed }) => [styles.button, disabled && { opacity: 0.5 }, pressed && { opacity: 0.8 }]}>
    <Text style={styles.buttonText}>{label}</Text>
  </Pressable>;
}

// Figma select-criterion-main: white cards, Subheading names, body rows with a caption tag.
const styles = StyleSheet.create({
  list: { gap: 12 },
  card: { borderWidth: 1, borderColor: Wundergrow.mist, borderRadius: WundergrowLayout.cardRadius, backgroundColor: Wundergrow.white, padding: WundergrowLayout.cardPadding, gap: WundergrowLayout.cardGap },
  submittedRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // TODO(design): the frames have no clarification or draft rows; forest and dark gray stand in for the old amber and gray.
  clarification: { color: Wundergrow.forest },
  draft: { color: Wundergrow.darkGray },
  criterionRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { ...WundergrowType.subheading, color: Wundergrow.forest },
  requirements: { gap: 8 },
  requirement: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fieldLabel: { ...WundergrowType.body, color: Wundergrow.forest },
  required: { ...WundergrowType.caption, color: Wundergrow.darkGray },
  optional: { ...WundergrowType.caption, color: Wundergrow.darkGray },
  button: { minHeight: 44, alignSelf: 'center', borderRadius: WundergrowLayout.controlRadius, borderWidth: 1, borderColor: Wundergrow.mist, backgroundColor: Wundergrow.lime, paddingVertical: 8, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  buttonText: { ...WundergrowType.body, color: Wundergrow.forest, textAlign: 'center' },
  stateSpace: { paddingTop: 80 },
  stateCard: { borderWidth: 1, borderColor: Wundergrow.mist, borderRadius: WundergrowLayout.cardRadius, backgroundColor: Wundergrow.white, padding: 20, gap: 24 },
  stateIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: Wundergrow.canvas, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  errorIcon: { fontSize: 36, color: Wundergrow.leaf },
  emptyTitle: { ...WundergrowType.h3, color: Wundergrow.forest, textAlign: 'center' },
  stateMessage: { ...WundergrowType.body, color: Wundergrow.darkGray, textAlign: 'center' },
  skeleton: { height: 14, borderRadius: 5, backgroundColor: Wundergrow.lightMist },
  skeletonTitle: { height: 24, width: '55%', marginBottom: 12, backgroundColor: Wundergrow.lightMist },
  skeletonButton: { height: 52, marginTop: 12, backgroundColor: Wundergrow.lightMist },
});
