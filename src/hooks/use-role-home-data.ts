import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { auditRangeFrom, DEFAULT_AUDIT_DATE_RANGE } from '@/constants/audit-events';
import { EVIDENCE_WAITING_DAYS } from '@/constants/role-home';
import { useFocusedLoad } from '@/hooks/use-focused-load';
import { historyTitle } from '@/hooks/use-wallet';
import { getHomeCounts } from '@/services/admin-service';
import { listAuditEvents } from '@/services/audit-service';
import { isAppError, mapError } from '@/services/errors';
import {
  getStats,
  listMyHistory,
  listQueue,
  type ReviewQueueItem as QueueEntry,
} from '@/services/review-service';
import { listMyBalances, listMyHistory as listMyTokenHistory } from '@/services/token-service';
import { listMySignups } from '@/services/volunteer-service';
import { auditActivitySummary } from '@/utils/audit-format';

/**
 * Data for the community, reviewer, and administrator homes. Screens render
 * whatever these hooks return and never fetch anything themselves, so wiring
 * up real services (api.md §10) only changes this file.
 *
 * - `unavailable`: the service doesn't exist yet.
 * - `ready` with `sample: true`: labeled sample data, shown only as a preview in development builds (SHOW_SAMPLE_HOME_DATA).
 */
export type HomeData<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'unavailable' }
  | { status: 'ready'; data: T; sample: boolean };

/** A signup's standing, from the server (api.md §6.5). */
export type SignupStatus = 'upcoming' | 'awaiting_confirmation' | 'completed' | 'not_completed' | 'cancelled_by_farm';

export interface CommunityHomeData {
  /** Sum of the member's balances across farms (profile_token_balances). */
  tokenBalance: number;
  /** How many farms the total is across. */
  farmCount: number;
  /** The two most recent ledger entries, newest first. */
  recentLedger: { id: string; label: string; date: string; amount: number }[];
  /** The member's own signups, latest start first; withdrawn ones aren't listed. */
  signups: {
    id: string;
    title: string;
    date: string;
    status: SignupStatus;
    /** The farm's reason, for Not completed or Cancelled by the farm. */
    reason?: string | null;
    /** The tokens credited, once completed. */
    tokensEarned?: number | null;
  }[];
}

/** Signups shown on the community home; the Volunteer tab has the rest. */
export const HOME_SIGNUP_COUNT = 5;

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
  /**
   * Program-wide aggregates only; no per-person or per-farm records. Tokens
   * credited is null until the administrator-only aggregate exists
   * (administrators can't read the ledger).
   */
  metrics: { farms: number; pendingEvidence: number; badgesIssued: number; tokensCredited: number | null };
  /** Invitations still open. */
  pendingInvites: number;
  /** Pending submissions older than EVIDENCE_WAITING_DAYS. */
  waitingEvidence: number;
}

async function loadCommunityHome(): Promise<CommunityHomeData> {
  const [balances, history, signups] = await Promise.all([listMyBalances(), listMyTokenHistory(), listMySignups()]);
  return {
    tokenBalance: balances.reduce((total, entry) => total + entry.balance, 0),
    farmCount: balances.length,
    recentLedger: history.entries.slice(0, 2).map((entry) => ({ id: entry.id, label: historyTitle(entry), date: entry.createdAt, amount: entry.amount })),
    signups: signups.signups.slice(0, HOME_SIGNUP_COUNT).map((signup) => ({
      id: signup.id,
      title: signup.opportunity.title,
      date: signup.opportunity.startAt,
      status: signup.standing,
      reason: signup.standing === 'not_completed' ? signup.reasonIncomplete : signup.standing === 'cancelled_by_farm' ? signup.opportunity.cancelledReason : null,
      tokensEarned: signup.tokensEarned,
    })),
  };
}

/** The member's tokens and signups (plan entries 5.3 and 6.3), loaded whenever Home comes into view. */
export function useCommunityHomeData(): { state: HomeData<CommunityHomeData>; refetch: () => void } {
  const { state, reload } = useFocusedLoad(loadCommunityHome, 'Your tokens and volunteering could not be loaded.');
  return { state, refetch: reload };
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

async function loadAdminHome(): Promise<AdminHomeData> {
  const counts = await getHomeCounts({ waitingDays: EVIDENCE_WAITING_DAYS });
  return {
    // TODO: Tokens credited needs the administrator-only aggregate function
    // (plan, Later admin work); administrators can't read the ledger.
    metrics: { farms: counts.farms, pendingEvidence: counts.pendingEvidence, badgesIssued: counts.badgesIssued, tokensCredited: null },
    pendingInvites: counts.pendingInvites,
    waitingEvidence: counts.waitingEvidence,
  };
}

/** The admin home's figures, loaded whenever Home comes into view. */
export function useAdminHomeData(): HomeData<AdminHomeData> {
  return useFocusedLoad(loadAdminHome, 'Program metrics could not be loaded.').state;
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
