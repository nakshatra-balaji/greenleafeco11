import { useCallback, useEffect, useRef, useState } from 'react';

import { isAppError, mapError } from '@/services/errors';
import { listEvidenceFiles, needsFreshLink, type EvidenceFile } from '@/services/evidence-file-service';
import { getSubmissionForReview, type ReviewSubmissionDetail as ServiceDetail } from '@/services/review-service';
import type { Enums } from '@/types/database';

/**
 * One submission as the reviewer sees it (plan step 4.6), mapped from the
 * review service's `getSubmissionForReview()` (plan 3.4). The farm is its name, city, and state only: never contact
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
  /** Photo and PDF answers: the upload id, and a name such as "Photo 1". */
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

// The service's submission as this screen shows it. Answers include every
// field, with its files from listEvidenceFiles named in upload order.
function toDetail(detail: ServiceDetail, files: EvidenceFile[]): ReviewSubmissionDetail {
  const active = detail.activeReview;
  const finished = detail.decisions.filter((decision) => decision.outcome !== 'in_progress' && decision.submittedAt);
  return {
    id: detail.id,
    farm: { name: detail.farm.name, city: detail.farm.city ?? '', state: detail.farm.state ?? '' },
    criterion: {
      id: detail.criterion.id,
      name: detail.criterion.name,
      rubric: detail.criterion.rubric,
      fields: detail.criterion.fields,
    },
    submittedAt: detail.submittedAt ?? detail.updatedAt,
    resubmitted: finished.some((decision) => decision.outcome === 'requires_clarification'),
    heldBy: active ? { self: active.heldByCurrentReviewer, name: active.reviewerName ?? 'another reviewer' } : null,
    answers: detail.criterion.fields.map((field) => {
      const answer = detail.answers.find((entry) => entry.fieldId === field.id);
      const fieldFiles = files
        .filter((file) => file.fieldId === field.id)
        .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
      return {
        fieldId: field.id,
        textValue: answer?.textValue ?? null,
        dateValue: answer?.dateValue ?? null,
        description: answer?.description ?? null,
        files: fieldFiles.map((file, index) => ({
          id: file.uploadId,
          name: `${file.kind === 'jpeg' ? 'Photo' : 'PDF'} ${index + 1}`,
        })),
      };
    }),
    decisions: finished.reverse().map((decision) => ({
      id: decision.id,
      outcome: decision.outcome as ReviewOutcome,
      reason: decision.reason,
      decidedAt: decision.submittedAt as string,
    })),
  };
}

async function loadReview(id: string): Promise<{ state: ReviewSubmissionState; files: EvidenceFile[] }> {
  try {
    const [detail, files] = await Promise.all([getSubmissionForReview(id), listEvidenceFiles(id)]);
    // Only submitted submissions are in the queue; anything else has been
    // decided or sent back to the farm.
    if (detail.status !== 'submitted') return { state: { status: 'not_found' }, files: [] };
    return { state: { status: 'ready', data: toDetail(detail, files), sample: false }, files };
  } catch (caught) {
    const error = isAppError(caught) ? caught : mapError(caught);
    if (error.code === 'NOT_FOUND') return { state: { status: 'not_found' }, files: [] };
    return { state: { status: 'error', message: error.message }, files: [] };
  }
}

export interface ReviewSubmissionResult {
  state: ReviewSubmissionState;
  /** Loads the submission again, for Retry after an error. */
  refetch: () => void;
  /** Loads it again while still showing it, after starting or releasing a review. */
  reload: () => void;
  /** A five-minute link to one of its files, fetched again if it's about to expire. */
  fileLink: (fileId: string) => Promise<string | null>;
}

/**
 * One submission for review, from the review service and its files' links
 * (plan steps 3.3, 3.4, and 4.6).
 */
export function useReviewSubmission(id: string | undefined): ReviewSubmissionResult {
  const [request, setRequest] = useState({ version: 0, quiet: false });
  const [loaded, setLoaded] = useState<{ id: string; version: number; state: ReviewSubmissionState } | null>(null);
  const files = useRef<EvidenceFile[]>([]);

  useEffect(() => {
    if (!id) return;
    let current = true;
    const version = request.version;
    void loadReview(id).then((result) => {
      if (!current) return;
      files.current = result.files;
      setLoaded({ id, version, state: result.state });
    });
    return () => { current = false; };
  }, [id, request.version]);

  const fresh = loaded !== null && loaded.id === id && (loaded.version === request.version || request.quiet);
  const state: ReviewSubmissionState = !id ? { status: 'not_found' } : fresh ? loaded.state : { status: 'loading' };

  const refetch = useCallback(() => setRequest((current) => ({ version: current.version + 1, quiet: false })), []);
  const reload = useCallback(() => setRequest((current) => ({ version: current.version + 1, quiet: true })), []);
  const fileLink = useCallback(async (fileId: string) => {
    if (!id) return null;
    let file = files.current.find((entry) => entry.uploadId === fileId);
    if (!file || needsFreshLink(file)) {
      files.current = await listEvidenceFiles(id);
      file = files.current.find((entry) => entry.uploadId === fileId);
    }
    return file?.url ?? null;
  }, [id]);

  return { state, refetch, reload, fileLink };
}
