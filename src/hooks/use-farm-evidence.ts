import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { listActiveCriteria, type Criterion } from '@/services/criteria-service';
import { isAppError, mapError, type AppError } from '@/services/errors';
import { listEvidenceFiles, type EvidenceFile } from '@/services/evidence-file-service';
import {
  getSubmission,
  listMySubmissions,
  type EvidenceSubmissionDetail,
  type EvidenceSubmissionSummary,
} from '@/services/evidence-service';

/**
 * The farm's evidence data for the dashboard rows, the criterion picker, and
 * Submit evidence (plan steps 4.1–4.4). Each loads when its screen comes into
 * view, so returning from a submission shows its new status.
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

export interface EvidenceCriteriaData {
  criteria: Criterion[];
  /** Newest first. */
  submissions: EvidenceSubmissionSummary[];
}

async function loadCriteria(): Promise<EvidenceCriteriaData> {
  const [criteria, submissions] = await Promise.all([listActiveCriteria(), listMySubmissions()]);
  return { criteria, submissions };
}

export function useEvidenceCriteria() {
  return useLoadOnFocus(loadCriteria);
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
