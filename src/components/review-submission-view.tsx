// Review Submission (Figma evidence-review-detail; plan step 4.6).
// Presentation only: the route supplies the state from use-review-submission.ts
// and what each action does. Nothing here loads or writes data.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorBanner } from '@/components/error-banner';
import { ClockSmallIcon, ReviewFileImageIcon } from '@/components/icons';
import {
  ReviewBackLink,
  ReviewOutlineButton,
  ReviewPage,
  ReviewPageTitle,
  ReviewSectionLabel,
} from '@/components/review-page-ui';
import { QueueStatusChip } from '@/components/review-queue-card';
import { HomeActionButton, HomeCard, HomeMutedText, HomeSampleLabel } from '@/components/role-home-ui';
import { ReviewerLayout } from '@/constants/reviewer-layout';
import { HomeLayout, MobileLayout, ReviewerTypography, Sizes, Typography } from '@/constants/theme';
import type {
  ReviewAnswer,
  ReviewEarlierDecision,
  ReviewEvidenceField,
  ReviewSubmissionDetail,
  ReviewSubmissionState,
} from '@/hooks/use-review-submission';
import { useTheme } from '@/hooks/use-theme';
import { formatLongDate } from '@/utils/home-format';
import { REVIEW_DECISIONS, type ReviewDecisionMode } from '@/utils/review-decision';

const PAGE_TITLE = 'Evidence Review';
const TITLE = 'Review Submission';

const outcomeLabels: Record<ReviewEarlierDecision['outcome'], string> = {
  approved: 'Approved',
  rejected: 'Rejected',
  requires_clarification: 'Clarification requested',
};

export interface ReviewSubmissionViewProps {
  state: ReviewSubmissionState;
  onBack: () => void;
  onRetry?: () => void;
  /** Opens a decision screen. */
  onDecide?: (mode: ReviewDecisionMode) => void;
  /** Undefined while the review service isn't connected (plan 3.4). */
  onStartReview?: () => void;
  onReleaseReview?: () => void;
  /** Opens a file through its signed link (plan 2.4, 3.3). */
  onViewFile?: (fileId: string) => void;
  /** Why starting or releasing the review, or opening a file, failed. */
  actionError?: string;
}

export function ReviewSubmissionView({ state, onBack, onRetry, onDecide, onStartReview, onReleaseReview, onViewFile, actionError }: ReviewSubmissionViewProps) {
  let body;
  switch (state.status) {
    case 'loading':
      // ui-spec §8: plain "Loading…" text in the card area. TODO(design).
      body = (
        <HomeCard variant="reviewer" style={styles.cardPadding}>
          <View accessible accessibilityLabel="Loading submission" accessibilityState={{ busy: true }}>
            <HomeMutedText>Loading…</HomeMutedText>
          </View>
        </HomeCard>
      );
      break;
    case 'error':
      // ui-spec §8: the login-style error box with a plain message. TODO(design).
      body = (
        <>
          <ErrorBanner message="We couldn't load this submission. Check your connection and try again." />
          <HomeActionButton variant="reviewer" tone="primaryDarkLabel" label="Retry" onPress={onRetry} />
        </>
      );
      break;
    case 'not_found':
      // TODO(design): not designed.
      body = (
        <HomeCard variant="reviewer" style={styles.cardPadding}>
          <HomeMutedText>This submission isn&apos;t in the review queue. It may have been reviewed already.</HomeMutedText>
        </HomeCard>
      );
      break;
    case 'unavailable':
      body = (
        <HomeCard variant="reviewer" style={styles.cardPadding}>
          <HomeMutedText>Submission details will appear here once evidence review is connected.</HomeMutedText>
        </HomeCard>
      );
      break;
    default:
      body = (
        <Ready
          detail={state.data}
          sample={state.sample}
          onDecide={onDecide}
          onStartReview={onStartReview}
          onReleaseReview={onReleaseReview}
          onViewFile={onViewFile}
          actionError={actionError}
        />
      );
  }
  return (
    <ReviewPage pageTitle={PAGE_TITLE}>
      <ReviewBackLink label="Back to queue" onPress={onBack} />
      <ReviewPageTitle>{TITLE}</ReviewPageTitle>
      {body}
    </ReviewPage>
  );
}

function Ready({
  detail,
  sample,
  onDecide,
  onStartReview,
  onReleaseReview,
  onViewFile,
  actionError,
}: {
  detail: ReviewSubmissionDetail;
  sample: boolean;
} & Pick<ReviewSubmissionViewProps, 'onDecide' | 'onStartReview' | 'onReleaseReview' | 'onViewFile' | 'actionError'>) {
  const theme = useTheme();
  const heldByOther = !!detail.heldBy && !detail.heldBy.self;
  const fields = [...detail.criterion.fields].sort((a, b) => a.position - b.position);
  const decide = (mode: ReviewDecisionMode) => (onDecide && !heldByOther ? () => onDecide(mode) : undefined);

  return (
    <>
      {sample && <HomeSampleLabel />}
      <SummaryCard detail={detail} />

      <View style={styles.section}>
        <ReviewSectionLabel>Approval rubric</ReviewSectionLabel>
        <View style={[styles.box, { backgroundColor: theme.white, borderColor: theme.reviewerBorder }]}>
          <Text style={[ReviewerTypography.small, { color: theme.reviewerMuted }]}>
            {detail.criterion.rubric ?? 'No rubric has been written for this criterion yet.'}
          </Text>
        </View>
      </View>

      <View style={styles.evidence}>
        <ReviewSectionLabel>Submitted evidence</ReviewSectionLabel>
        {fields.map((field) => (
          <Answer key={field.id} field={field} answer={detail.answers.find((entry) => entry.fieldId === field.id)} onViewFile={onViewFile} />
        ))}
      </View>

      <EarlierDecisions decisions={detail.decisions} />

      {/* TODO(design): failures here aren't designed; the login-style error box (ui-spec §8). */}
      {actionError ? <ErrorBanner message={actionError} /> : null}
      <ReviewLock detail={detail} onStartReview={onStartReview} onReleaseReview={onReleaseReview} />

      <View style={styles.actions}>
        {/* White on Leaf (3.15:1) and the frame's label colours are kept as designed (ui-spec §5). */}
        <HomeActionButton variant="reviewer" label={REVIEW_DECISIONS.approve.action} onPress={decide('approve')} />
        <ReviewOutlineButton tone="danger" label={REVIEW_DECISIONS.reject.action} onPress={decide('reject')} />
        <ReviewOutlineButton tone="warning" label={REVIEW_DECISIONS.clarify.action} onPress={decide('clarify')} />
      </View>
    </>
  );
}

function SummaryCard({ detail }: { detail: ReviewSubmissionDetail }) {
  const theme = useTheme();
  return (
    <View style={[styles.summary, { backgroundColor: theme.white, borderColor: theme.reviewerBorder, shadowColor: theme.navShadow }]}>
      <View style={styles.summaryTop}>
        <View style={styles.grow}>
          <Text accessibilityRole="header" style={[ReviewerTypography.smallSemibold, { color: theme.reviewerForest }]}>
            {detail.farm.name}
          </Text>
        </View>
        {detail.heldBy ? <View style={[styles.holdChip, { backgroundColor: theme.reviewerCanvas }]}>
          <ClockSmallIcon />
          <Text style={[ReviewerTypography.caption, { color: theme.reviewerForest }]}>{detail.heldBy.self ? 'In review by you' : `In review by ${detail.heldBy.name}`}</Text>
        </View> : <QueueStatusChip status={detail.resubmitted ? 'resubmitted' : 'awaiting'} />}
      </View>
      <View style={[styles.rule, { backgroundColor: theme.reviewerBorder }]} />
      <View style={styles.meta}>
        <View accessible accessibilityLabel={`Criterion: ${detail.criterion.name}`} style={styles.metaRow}>
          <Text style={[ReviewerTypography.caption, styles.uppercase, { color: theme.reviewerMuted }]}>Criterion</Text>
          {/* Leaf text on white is 3.15:1 (ui-spec §5); kept as in the frame. */}
          <Text style={[ReviewerTypography.caption, styles.semibold, { color: theme.reviewerPrimary }]}>{detail.criterion.name}</Text>
        </View>
        <View accessible accessibilityLabel={`Submitted ${formatLongDate(detail.submittedAt)}`} style={styles.metaRow}>
          <Text style={[ReviewerTypography.caption, styles.uppercase, { color: theme.reviewerMuted }]}>Submitted</Text>
          <Text style={[Typography.monoCaption, { color: theme.gray2 }]}>{formatLongDate(detail.submittedAt)}</Text>
        </View>
      </View>
    </View>
  );
}

function Answer({ field, answer, onViewFile }: { field: ReviewEvidenceField; answer?: ReviewAnswer; onViewFile?: (fileId: string) => void }) {
  const theme = useTheme();
  const box = [styles.box, { backgroundColor: theme.white, borderColor: theme.reviewerBorder }];
  let value;
  if (field.fieldType === 'image' || field.fieldType === 'file') {
    value = answer?.files.length ? (
      answer.files.map((file) => (
        <View key={file.id} style={[box, styles.fileRow]}>
          {/* TODO(design): the frame only shows a photo row; PDFs reuse its icon. */}
          <View style={styles.fileIcon}>
            <ReviewFileImageIcon />
          </View>
          <Text numberOfLines={1} style={[ReviewerTypography.small, styles.medium, styles.grow, { color: theme.reviewerForest }]}>
            {file.name}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`View ${file.name}`}
            accessibilityState={{ disabled: !onViewFile }}
            disabled={!onViewFile}
            onPress={onViewFile && (() => onViewFile(file.id))}
            hitSlop={HomeLayout.reviewBoxPadding}
            style={styles.view}
          >
            <Text style={[ReviewerTypography.smallSemibold, { color: onViewFile ? theme.reviewerPrimary : theme.reviewerDisabled }]}>View</Text>
          </Pressable>
        </View>
      ))
    ) : (
      <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>Not answered</Text>
    );
  } else if (field.fieldType === 'date') {
    value = answer?.dateValue ? (
      <View style={box}>
        <Text style={[ReviewerTypography.small, styles.medium, { color: theme.reviewerForest }]}>{formatLongDate(`${answer.dateValue}T12:00:00Z`)}</Text>
      </View>
    ) : (
      <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>Not answered</Text>
    );
  } else {
    value = answer?.textValue ? (
      <View style={box}>
        <Text style={[ReviewerTypography.small, { color: theme.reviewerForest }]}>{answer.textValue}</Text>
      </View>
    ) : (
      <Text style={[Typography.homeSmall, { color: theme.gray2 }]}>Not answered</Text>
    );
  }
  return (
    <View style={styles.field}>
      <Text style={[ReviewerTypography.caption, styles.semibold, { color: theme.reviewerMuted }]}>{field.label}</Text>
      {value}
      {/* TODO(design): captions aren't in the frame. */}
      {answer?.description ? <Text style={[Typography.homeCaption, { color: theme.gray2 }]}>Caption: {answer.description}</Text> : null}
    </View>
  );
}

/** TODO(design): evidence-review-history has no frame; a plain read-only list. */
function EarlierDecisions({ decisions }: { decisions: ReviewEarlierDecision[] }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <ReviewSectionLabel>Earlier decisions</ReviewSectionLabel>
      {decisions.length === 0 ? (
        <HomeMutedText>No earlier decisions on this submission.</HomeMutedText>
      ) : (
        decisions.map((decision) => (
          <View key={decision.id} style={[styles.box, styles.decision, { backgroundColor: theme.white, borderColor: theme.reviewerBorder }]}>
            <View style={styles.metaRow}>
              <Text style={[ReviewerTypography.smallSemibold, styles.grow, { color: theme.reviewerForest }]}>{outcomeLabels[decision.outcome]}</Text>
              <Text style={[Typography.monoCaption, { color: theme.gray2 }]}>{formatLongDate(decision.decidedAt)}</Text>
            </View>
            {decision.reason ? <Text style={[ReviewerTypography.small, { color: theme.reviewerMuted }]}>{decision.reason}</Text> : null}
          </View>
        ))
      )}
    </View>
  );
}

/**
 * Starting and releasing a review (plan Decisions, Reviews). TODO(design): not in
 * the frames. Choosing a decision also starts the review if needed.
 */
function ReviewLock({
  detail,
  onStartReview,
  onReleaseReview,
}: {
  detail: ReviewSubmissionDetail;
} & Pick<ReviewSubmissionViewProps, 'onStartReview' | 'onReleaseReview'>) {
  const theme = useTheme();
  if (detail.heldBy && !detail.heldBy.self) {
    return (
      <View accessible accessibilityLabel={`In review by ${detail.heldBy.name}. Only they can record a decision.`} style={[styles.box, { backgroundColor: theme.reviewerCanvas, borderColor: theme.reviewerBorder }]}>
        <Text style={[ReviewerTypography.small, { color: theme.reviewerMuted }]}>In review by {detail.heldBy.name}. Only they can record a decision.</Text>
      </View>
    );
  }
  const held = !!detail.heldBy?.self;
  return (
    <View style={styles.section}>
      <Text style={[ReviewerTypography.small, { color: theme.reviewerMuted }]}>
        {held ? 'In review by you.' : 'Start a review to hold this submission while you decide.'}
      </Text>
      <ReviewOutlineButton
        tone="neutral"
        label={held ? 'Release review' : 'Start review'}
        onPress={held ? onReleaseReview : onStartReview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  cardPadding: { padding: ReviewerLayout.cardPadding },
  section: { gap: HomeLayout.reviewFieldGap },
  evidence: { gap: HomeLayout.queueGap },
  field: { gap: HomeLayout.reviewFieldGap },
  box: { padding: ReviewerLayout.cardPadding, borderWidth: Sizes.hairline, borderRadius: ReviewerLayout.cardRadius },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.queueGap, minHeight: MobileLayout.minTouchTarget },
  fileIcon: { width: Sizes.reviewFileIcon, height: Sizes.reviewFileIcon },
  view: { minWidth: MobileLayout.minTouchTarget, alignItems: 'flex-end', justifyContent: 'center' },
  decision: { gap: HomeLayout.textGap },
  summary: { padding: ReviewerLayout.cardPadding, gap: HomeLayout.rowGap, borderWidth: Sizes.hairline, borderRadius: ReviewerLayout.cardRadius, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 },
  summaryTop: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.itemGap },
  rule: { height: Sizes.hairline },
  meta: { gap: HomeLayout.textGap },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: HomeLayout.itemGap },
  actions: { gap: HomeLayout.reviewActionGap },
  holdChip: { minHeight: 36, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  grow: { flex: 1, minWidth: 0 },
  bold: { fontWeight: '700' },
  semibold: { fontWeight: '600' },
  medium: { fontWeight: '500' },
  uppercase: { textTransform: 'uppercase' },
});
