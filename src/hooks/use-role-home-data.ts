import { useState } from 'react';

import { SHOW_SAMPLE_HOME_DATA } from '@/constants/role-home';
import { sampleAdminHome, sampleCommunityHome, sampleReviewerHome } from '@/constants/role-home-samples';

/**
 * Data for the community, reviewer, and administrator homes. Screens render
 * whatever these hooks return and never fetch anything themselves, so wiring
 * up real services (api.md §10) only changes this file.
 *
 * - `unavailable`: the service doesn't exist yet.
 * - `ready` with `sample: true`: labeled sample data (SHOW_SAMPLE_HOME_DATA).
 */
export type HomeData<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'unavailable' }
  | { status: 'ready'; data: T; sample: boolean };

export type SignupStatus = 'upcoming' | 'awaiting_confirmation' | 'completed';

export interface CommunityHomeData {
  /** Sum of the member's balances across farms (profile_token_balances). */
  tokenBalance: number;
  /** The two most recent ledger entries, newest first. */
  recentLedger: { id: string; label: string; date: string; amount: number }[];
  /** The member's own signups. */
  signups: { id: string; title: string; date: string; status: SignupStatus }[];
}

export interface ReviewerHomeData {
  stats: { pending: number; awaitingFarm: number; reviewedThisWeek: number };
  /** Pending submissions, oldest first; the first is "Next in queue". */
  queue: { id: string; farmName: string; criterionName: string; submittedAt: string }[];
  /** Only this reviewer's own decisions, newest first. */
  history: {
    id: string;
    farmName: string;
    criterionName: string;
    outcome: 'approved' | 'rejected' | 'requires_clarification';
    decidedAt: string;
  }[];
}

export interface AdminHomeData {
  /** Program-wide aggregates only; no per-person or per-farm records. */
  metrics: { farms: number; pendingEvidence: number; badgesIssued: number; tokensCredited: number };
  pendingInvites: number;
  /** Pending submissions older than EVIDENCE_WAITING_DAYS. */
  waitingEvidence: number;
  /** The latest three audit events, newest first. */
  recentActivity: { id: string; summary: string; occurredAt: string }[];
  /** Average pilot feedback rating out of 5, or null with no responses. */
  feedbackAverage: number | null;
}

function useSampleOrUnavailable<T>(sample: () => T): HomeData<T> {
  const [data] = useState<HomeData<T>>(() =>
    SHOW_SAMPLE_HOME_DATA ? { status: 'ready', data: sample(), sample: true } : { status: 'unavailable' },
  );
  return data;
}

// TODO: tokenService and volunteerService (api.md §10) don't exist yet.
export function useCommunityHomeData(): HomeData<CommunityHomeData> {
  return useSampleOrUnavailable(sampleCommunityHome);
}

// TODO: evidence submissions and review decisions don't exist yet, and
// "awaiting farm" needs the evidence-submission states agreed (AGENTS.md).
export function useReviewerHomeData(): HomeData<ReviewerHomeData> {
  return useSampleOrUnavailable(sampleReviewerHome);
}

// TODO: needs an administrator-only aggregate interface; the audit log and
// invitations aren't readable through the app API (api.md §4).
export function useAdminHomeData(): HomeData<AdminHomeData> {
  return useSampleOrUnavailable(sampleAdminHome);
}
