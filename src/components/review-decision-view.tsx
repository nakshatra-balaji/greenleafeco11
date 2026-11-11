// The decision confirm screens (Figma evidence-review-approve-confirm,
// -reject-default, -reject-confirm, -clarify-default, -clarify-filled; plan
// step 4.7). One component, three modes. Presentation only: notes live in
// local state and nothing is written; the route decides what Confirm does.

import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { ErrorBanner } from '@/components/error-banner';
import { ReviewApproveIcon, ReviewClarifyIcon, ReviewRejectIcon } from '@/components/icons';
import {
  ReviewBackLink,
  ReviewContextCard,
  ReviewPage,
  ReviewPageTitle,
  ReviewTextButton,
} from '@/components/review-page-ui';
import { HomeActionButton, HomeCard, HomeMutedText, HomeSampleLabel } from '@/components/role-home-ui';
import { HomeLayout, Radii, Sizes, Typography } from '@/constants/theme';
import type { ReviewSubmissionState } from '@/hooks/use-review-submission';
import { useTheme } from '@/hooks/use-theme';
import { canConfirmDecision, REVIEW_DECISIONS, type ReviewDecisionMode } from '@/utils/review-decision';

export interface ReviewDecisionViewProps {
  mode: ReviewDecisionMode;
  state: ReviewSubmissionState;
  /** "Back to Review" and Cancel: return to Review Submission without saving. */
  onCancel: () => void;
  /** Confirm. Called only with valid notes (trimmed); undefined disables it. */
  onConfirm?: (notes: string) => void;
  /** Why recording the decision failed. */
  error?: string;
}

export function ReviewDecisionView({ mode, state, onCancel, onConfirm, error }: ReviewDecisionViewProps) {
  const copy = REVIEW_DECISIONS[mode];
  return (
    <ReviewPage pageTitle={copy.title}>
      <ReviewBackLink label="Back to review" onPress={onCancel} />
      {state.status === 'ready' ? (
        <DecisionForm
          key={`${state.data.id}:${mode}`}
          mode={mode}
          farm={state.data.farm.name}
          criterion={state.data.criterion.name}
          sample={state.sample}
          heldByOther={!!state.data.heldBy && !state.data.heldBy.self}
          onCancel={onCancel}
          onConfirm={onConfirm}
          error={error}
        />
      ) : (
        <>
          <ReviewPageTitle>{copy.title}</ReviewPageTitle>
          <HomeCard variant="staff" style={styles.cardPadding}>
            {/* TODO(design): the decision screens' other states aren't designed (ui-spec §8). */}
            <HomeMutedText>
              {state.status === 'loading' ? 'Loading…' : 'This submission can’t be reviewed right now. Go back to the queue and try again.'}
            </HomeMutedText>
          </HomeCard>
          <ReviewTextButton label="Cancel" onPress={onCancel} />
        </>
      )}
    </ReviewPage>
  );
}

function DecisionForm({
  mode,
  farm,
  criterion,
  sample,
  heldByOther,
  onCancel,
  onConfirm,
  error,
}: {
  mode: ReviewDecisionMode;
  farm: string;
  criterion: string;
  sample: boolean;
  heldByOther: boolean;
} & Pick<ReviewDecisionViewProps, 'onCancel' | 'onConfirm' | 'error'>) {
  const theme = useTheme();
  const copy = REVIEW_DECISIONS[mode];
  const [notes, setNotes] = useState('');
  const [touched, setTouched] = useState(false);
  const valid = canConfirmDecision(mode, notes);
  const showError = copy.notesRequired && touched && !valid;
  const inputId = `review-${mode}-notes`;
  const errorId = `${inputId}-error`;

  const tones = {
    approve: { icon: <ReviewApproveIcon />, badge: theme.mist, fill: theme.mist, border: theme.borderSubtle },
    // TODO(design): the frames' pale red and pale amber aren't tokens; the nearest tints are used (ui-spec §2, Provisional tints).
    reject: { icon: <ReviewRejectIcon />, badge: theme.dangerTint, fill: theme.dangerTint, border: theme.danger },
    clarify: { icon: <ReviewClarifyIcon />, badge: theme.warningTint, fill: theme.warningTint, border: theme.warning },
  } as const;
  const tone = tones[mode];

  return (
    <>
      <ReviewContextCard farm={farm} criterion={criterion} />
      <View style={styles.titleRow}>
        <View style={[styles.badge, { backgroundColor: tone.badge }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {tone.icon}
        </View>
        <View style={styles.grow}>
          <ReviewPageTitle>{copy.title}</ReviewPageTitle>
        </View>
      </View>
      {copy.explanation && <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>{copy.explanation}</Text>}

      <View style={styles.field}>
        <View style={styles.labelRow}>
          <Text style={[Typography.homeCaption, styles.bold, { color: theme.forest }]}>Decision notes</Text>
          {/* Danger text on Canvas is about 3.3:1 (ui-spec §5); kept as in the frames. */}
          <Text style={[Typography.homeCaption, { color: copy.notesRequired ? theme.danger : theme.gray2 }]}>
            {copy.notesRequired ? '(Required)' : '(Optional)'}
          </Text>
        </View>
        <TextInput
          nativeID={inputId}
          accessibilityLabel={`Decision notes, ${copy.notesRequired ? 'required' : 'optional'}`}
          accessibilityHint={showError ? copy.blankError : undefined}
          aria-describedby={showError ? errorId : undefined}
          aria-invalid={showError}
          aria-required={copy.notesRequired}
          multiline
          value={notes}
          onChangeText={setNotes}
          onBlur={() => setTouched(true)}
          placeholder={copy.placeholder}
          placeholderTextColor={theme.gray2}
          textAlignVertical="top"
          style={[
            Typography.homeSmall,
            styles.notes,
            { backgroundColor: tone.fill, borderColor: tone.border, color: theme.forest },
          ]}
        />
        {showError && (
          <Text nativeID={errorId} accessibilityRole="alert" accessibilityLiveRegion="polite" style={[Typography.homeCaption, styles.bold, { color: theme.danger }]}>
            {copy.blankError}
          </Text>
        )}
      </View>

      <View style={styles.actions}>
        {sample && <HomeSampleLabel>Sample only · confirming doesn&apos;t record a decision</HomeSampleLabel>}
        {heldByOther && <HomeMutedText>Another reviewer holds this submission, so you can&apos;t record a decision.</HomeMutedText>}
        {/* TODO(design): a failed decision isn't designed; the login-style error box (ui-spec §8). */}
        {error ? <ErrorBanner message={error} /> : null}
        {/* White on Leaf (approve) and on Error (reject) fail 4.5:1 (ui-spec §5); kept as in the frames. */}
        <HomeActionButton
          variant="staff"
          tone={mode === 'approve' ? 'primary' : mode === 'reject' ? 'danger' : 'warning'}
          label={copy.confirm}
          onPress={valid && onConfirm && !heldByOther ? () => onConfirm(notes.trim()) : undefined}
        />
        <ReviewTextButton label="Cancel" onPress={onCancel} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  cardPadding: { padding: HomeLayout.rowPadding },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.queueGap },
  badge: {
    width: Sizes.reviewTitleIcon,
    height: Sizes.reviewTitleIcon,
    borderRadius: Sizes.reviewTitleIcon / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grow: { flex: 1, minWidth: 0 },
  field: { gap: HomeLayout.itemGap },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.textGap },
  bold: { fontWeight: '700' },
  notes: {
    minHeight: Sizes.reviewNotesHeight,
    padding: HomeLayout.rowPadding,
    borderWidth: Sizes.hairline,
    borderRadius: Radii.homeStaff,
  },
  actions: { gap: HomeLayout.queueGap },
});
