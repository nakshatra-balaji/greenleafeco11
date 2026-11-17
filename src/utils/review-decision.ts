// The three reviewer decisions (plan step 4.7; ui-spec §3.7 and §4.1) and the
// copy their confirm screens use, from the Figma evidence-review-* frames.

import type { ReviewOutcome } from '@/hooks/use-review-submission';

export type ReviewDecisionMode = 'approve' | 'reject' | 'clarify';

export const REVIEW_DECISION_MODES: readonly ReviewDecisionMode[] = ['approve', 'reject', 'clarify'];

export function isReviewDecisionMode(value: unknown): value is ReviewDecisionMode {
  return typeof value === 'string' && (REVIEW_DECISION_MODES as readonly string[]).includes(value);
}

export interface ReviewDecisionCopy {
  outcome: ReviewOutcome;
  /** The button on Review Submission that opens this screen. */
  action: string;
  title: string;
  /** Null where the frame has no explanation (approve). */
  explanation: string | null;
  notesRequired: boolean;
  placeholder: string;
  confirm: string;
  /** Shown under the notes field when a required note is left blank. TODO(design): not in the frames. */
  blankError: string;
  /** The result toast on the reviewer home. TODO(design): the toast copy isn't designed. */
  resultTitle: string;
}

export const REVIEW_DECISIONS: Record<ReviewDecisionMode, ReviewDecisionCopy> = {
  approve: {
    outcome: 'approved',
    action: 'Approve',
    title: 'Confirm approval',
    // Every decision needs a rationale (iteration plan 2B, decided 2026-11-17);
    // the farm sees it as the reviewer's notes. TODO(design): the frame has
    // no explanation and optional notes.
    explanation: 'Your rationale will be visible to the farm owner.',
    notesRequired: true,
    placeholder: 'Explain how this evidence meets the approval rubric...',
    confirm: 'Confirm approval',
    blankError: 'Write your rationale before approving.',
    resultTitle: 'Approval recorded',
  },
  reject: {
    outcome: 'rejected',
    action: 'Reject',
    title: 'Confirm rejection',
    // The frame continues "They may resubmit with updated evidence." A rejection is
    // final and the farm starts a new submission (plan, Decisions), so that sentence
    // is left out. TODO(design).
    explanation: 'This rejection and your reason will be visible to the farm owner.',
    notesRequired: true,
    placeholder: 'Explain why this evidence does not meet the approval rubric...',
    confirm: 'Confirm rejection',
    blankError: 'Write a reason before confirming.',
    resultTitle: 'Rejection recorded',
  },
  clarify: {
    outcome: 'requires_clarification',
    action: 'Request clarification',
    title: 'Request clarification',
    explanation: 'This will return the submission to the farm for resubmission. The submission stays open — it is not rejected.',
    notesRequired: true,
    placeholder: 'Describe what additional information or detail is needed...',
    confirm: 'Send request',
    blankError: 'Write your request before sending.',
    resultTitle: 'Clarification requested',
  },
};

/** Every decision needs non-blank text; the backend refuses blank reasons. */
export function canConfirmDecision(mode: ReviewDecisionMode, notes: string): boolean {
  return !REVIEW_DECISIONS[mode].notesRequired || notes.trim().length > 0;
}
