import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getMyBadgeProgress, type BadgeProgress } from '@/services/badge-service';
import { listActiveCriteria, type Criterion } from '@/services/criteria-service';
import { isAppError, mapError, type AppError } from '@/services/errors';
import { listEvidenceFiles, type EvidenceFile } from '@/services/evidence-file-service';
import {
  getSubmission,
  listMySubmissions,
  type EvidenceSubmissionDetail,
} from '@/services/evidence-service';

/**
 * The farm's evidence and badge data for the dashboard, the Badges tab, the
 * badge pages, and Submit evidence (evidence plan steps 4.1–4.4; badges plan
 * steps 3.1 and 3.2). Each loads when its screen comes into view, so
 * returning from a submission shows its new status.
 */
export type Loadable<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: T };

export function toAppError(error: unknown): AppError {
  return isAppError(error) ? error : mapError(error);
}

function useLoadOnFocus<T>(load: () => Promise<T>) {
  const [state, setState] = useState<Loadable<T>>({ status: 'loading' });

  // Keeps showing what's loaded while it refreshes; a newer load replaces an
  // older one that finishes later.
  const run = useCallback(() => {
    let current = true;
    load().then(
      (data) => { if (current) setState({ status: 'ready', data }); },
      (error: unknown) => { if (current) setState({ status: 'error', message: toAppError(error).message }); },
    );
    return () => { current = false; };
  }, [load]);

  useFocusEffect(run);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    run();
  }, [run]);

  const setData = useCallback((update: (data: T) => T) => {
    setState((current) => (current.status === 'ready' ? { status: 'ready', data: update(current.data) } : current));
  }, []);

  return { state, reload, setData };
}

export function useMySubmissions() {
  return useLoadOnFocus(listMySubmissions);
}

/** The farm's progress toward each active badge type, in the Badges tab's order. */
export function useMyBadgeProgress() {
  return useLoadOnFocus(getMyBadgeProgress);
}

export interface EvidenceCriteriaData {
  /** One badge type's active criteria, or every active criterion. */
  criteria: Criterion[];
  /** The farm's progress on every active badge type: where each criterion stands. */
  progress: BadgeProgress[];
}

/** A badge page's criteria; without a badge type, every active criterion. */
export function useEvidenceCriteria(badgeTypeId?: string) {
  const load = useCallback(async (): Promise<EvidenceCriteriaData> => {
    const [criteria, progress] = await Promise.all([listActiveCriteria({ badgeTypeId }), getMyBadgeProgress()]);
    return { criteria, progress };
  }, [badgeTypeId]);
  return useLoadOnFocus(load);
}

export interface EvidenceSubmissionData {
  submission: EvidenceSubmissionDetail;
  files: EvidenceFile[];
}

/** Remount the caller (a `key` of the id) to load a different submission. */
export function useEvidenceSubmission(id: string) {
  const load = useCallback(async (): Promise<EvidenceSubmissionData> => {
    const [submission, files] = await Promise.all([getSubmission(id), listEvidenceFiles(id)]);
    return { submission, files };
  }, [id]);
  return useLoadOnFocus(load);
}
