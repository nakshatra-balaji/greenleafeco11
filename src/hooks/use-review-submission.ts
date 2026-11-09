import { useCallback, useState } from 'react';

import { SHOW_SAMPLE_HOME_DATA } from '@/constants/role-home';
import { sampleReviewSubmission } from '@/constants/review-samples';
import type { Enums } from '@/types/database';

/**
 * One submission as the reviewer sees it (plan step 4.6). The shape follows the
 * review service's `getSubmissionForReview()` (plan 3.4) so connecting it only
 * changes this hook. The farm is its name, city, and state only: never contact
 * details or the street address (plan, "What reviewers see of a farm").
 */
export type ReviewFieldType = Enums<'evidence_field_type'>;
export type ReviewOutcome = Exclude<Enums<'review_decision_outcome'>, 'in_progress'>;

export interface ReviewEvidenceField {
  id: string;
  label: string;
  fieldType: ReviewFieldType;
  required: boolean;
  position: number;
  helpText: string | null;
}

export interface ReviewAnswer {
  fieldId: string;
  textValue: string | null;
  /** YYYY-MM-DD. */
  dateValue: string | null;
  /** The farm's caption for the answer. */
  description: string | null;
  /** File names for photo and PDF answers. Viewing needs signed links (plan 2.4). */
  files: { id: string; name: string }[];
}

export interface ReviewEarlierDecision {
  id: string;
  outcome: ReviewOutcome;
  reason: string | null;
  decidedAt: string;
}

export interface ReviewSubmissionDetail {
  id: string;
  farm: { name: string; city: string; state: string };
  criterion: { id: string; name: string; rubric: string | null; fields: ReviewEvidenceField[] };
  submittedAt: string;
  resubmitted: boolean;
  /** The reviewer holding an in-progress review, if any. */
  heldBy: { self: boolean; name: string } | null;
  answers: ReviewAnswer[];
  /** Finished decisions on this submission, newest first. */
  decisions: ReviewEarlierDecision[];
}

export type ReviewSubmissionState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'unavailable' }
  | { status: 'not_found' }
  | { status: 'ready'; data: ReviewSubmissionDetail; sample: boolean };

function load(id: string | undefined): ReviewSubmissionState {
  if (!SHOW_SAMPLE_HOME_DATA) return { status: 'unavailable' };
  const data = id ? sampleReviewSubmission(id) : null;
  return data ? { status: 'ready', data, sample: true } : { status: 'not_found' };
}

export interface ReviewSubmissionResult {
  state: ReviewSubmissionState;
  /** Loads the submission again, for Retry after an error. */
  refetch: () => void;
}

// TODO: replace the body with the review service's getSubmissionForReview(id)
// and evidence file links (plan 3.3 and 3.4). GLE-141 is frontend only.
export function useReviewSubmission(id: string | undefined): ReviewSubmissionResult {
  const [state, setState] = useState<ReviewSubmissionState>(() => load(id));
  const [loadedId, setLoadedId] = useState(id);
  if (loadedId !== id) {
    setLoadedId(id);
    setState(load(id));
  }
  const refetch = useCallback(() => setState(load(id)), [id]);
  return { state, refetch };
}
