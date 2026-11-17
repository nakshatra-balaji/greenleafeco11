import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { auditRangeFrom, DEFAULT_AUDIT_DATE_RANGE } from '@/constants/audit-events';
import { SHOW_SAMPLE_HOME_DATA } from '@/constants/role-home';
import { sampleAdminHome, sampleCommunityHome } from '@/constants/role-home-samples';
import { listAuditEvents } from '@/services/audit-service';
import { isAppError, mapError } from '@/services/errors';
import {
  getStats,
  listMyHistory,
  listQueue,
  type ReviewQueueItem as QueueEntry,
} from '@/services/review-service';
import { auditActivitySummary } from '@/utils/audit-format';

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

/**
 * One submitted submission in the reviewer queue (plan step 3.4 `listQueue()`).
 * Reviewers see only a farm's name, city, and state (submission_farm_details);
 * never add contact details or the street address here.
 */
export interface ReviewQueueItem {
  id: string;
  farmName: string;
  farmCity: string;
  /** As the farm entered it, such as California. */
  farmState: string;
  criterionId: string;
  criterionName: string;
  submittedAt: string;
  /** Sent again after a clarification request. */
  resubmitted: boolean;
  /** The reviewer holding an in-progress review, or null when nobody does. */
  heldBy: { self: boolean; name: string } | null;
}

export interface ReviewerHomeData {
  stats: { pending: number; awaitingFarm: number; reviewedThisWeek: number };
  /** Submitted submissions, oldest first. */
  queue: ReviewQueueItem[];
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
  /** Average pilot feedback rating out of 5, or null with no responses. */
  feedbackAverage: number | null;
}

function useSampleOrUnavailable<T>(sample: () => T): HomeData<T> {
  const [data] = useState<HomeData<T>>(() => sampleOrUnavailable(sample));
  return data;
}

// TODO: tokenService and volunteerService (api.md §10) don't exist yet.
export function useCommunityHomeData(): HomeData<CommunityHomeData> {
  return useSampleOrUnavailable(sampleCommunityHome);
}

function sampleOrUnavailable<T>(sample: () => T): HomeData<T> {
  return SHOW_SAMPLE_HOME_DATA ? { status: 'ready', data: sample(), sample: true } : { status: 'unavailable' };
}

export interface ReviewerHomeResult {
  state: HomeData<ReviewerHomeData>;
  /** Loads the home again, for Retry after an error. */
  refetch: () => void;
}

function toQueueItem(entry: QueueEntry): ReviewQueueItem {
  const active = entry.activeReview;
  return {
    id: entry.id,
    farmName: entry.farm.name,
    farmCity: entry.farm.city ?? '',
    farmState: entry.farm.state ?? '',
    criterionId: entry.criterionId,
    criterionName: entry.criterionName,
    submittedAt: entry.submittedAt,
    resubmitted: entry.resubmitted,
    heldBy: active ? { self: active.heldByCurrentReviewer, name: active.reviewerName ?? 'another reviewer' } : null,
  };
}

async function loadReviewerHome(): Promise<ReviewerHomeData> {
  const [queue, stats, history] = await Promise.all([listQueue(), getStats(), listMyHistory()]);
  return {
    stats,
    queue: queue.map(toQueueItem),
    history: history.map((entry) => ({
      id: entry.id,
      farmName: entry.farm.name,
      criterionName: entry.criterionName,
      outcome: entry.outcome,
      decidedAt: entry.decidedAt,
    })),
  };
}

/**
 * The reviewer home from the review service (plan steps 3.4 and 4.5). It loads
 * whenever the home comes into view, so it's current after a decision.
 */
export function useReviewerHomeData(): ReviewerHomeResult {
  const [state, setState] = useState<HomeData<ReviewerHomeData>>({ status: 'loading' });

  // Keeps showing what's loaded while it refreshes; a newer load replaces an
  // older one that finishes later.
  const run = useCallback(() => {
    let current = true;
    loadReviewerHome().then(
      (data) => { if (current) setState({ status: 'ready', data, sample: false }); },
      (error: unknown) => {
        if (current) setState({ status: 'error', message: (isAppError(error) ? error : mapError(error)).message });
      },
    );
    return () => { current = false; };
  }, []);

  useFocusEffect(run);

  const refetch = useCallback(() => {
    setState({ status: 'loading' });
    run();
  }, [run]);

  return { state, refetch };
}

// TODO: needs an administrator-only aggregate interface; invitations aren't
// readable through the app API (api.md §4).
export function useAdminHomeData(): HomeData<AdminHomeData> {
  return useSampleOrUnavailable(sampleAdminHome);
}

/** One line of the admin home's Recent activity. */
export interface RecentActivityItem {
  id: string;
  summary: string;
  occurredAt: string;
}

export const RECENT_ACTIVITY_COUNT = 3;

/**
 * The admin home's Recent activity: the newest audit events of the last 30
 * days, from the audit log (audit log plan step 3). It loads whenever the home
 * comes into view.
 */
export function useAdminRecentActivity(): HomeData<RecentActivityItem[]> {
  const [state, setState] = useState<HomeData<RecentActivityItem[]>>({ status: 'loading' });

  useFocusEffect(
    useCallback(() => {
      let current = true;
      listAuditEvents({ from: auditRangeFrom(DEFAULT_AUDIT_DATE_RANGE) }).then(
        (page) => {
          if (!current) return;
          setState({
            status: 'ready',
            sample: false,
            data: page.events.slice(0, RECENT_ACTIVITY_COUNT).map((event) => ({
              id: event.id,
              summary: auditActivitySummary(event),
              occurredAt: event.occurredAt,
            })),
          });
        },
        (error: unknown) => {
          if (current) setState({ status: 'error', message: (isAppError(error) ? error : mapError(error)).message });
        },
      );
      return () => { current = false; };
    }, []),
  );

  return state;
}
