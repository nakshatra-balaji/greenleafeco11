// SAMPLE DATA for the role homes, from the Figma frames. Not real records.
// Shown only while SHOW_SAMPLE_HOME_DATA is on, always with a "Sample data" label.

import type { AdminHomeData, CommunityHomeData, ReviewerHomeData } from '@/hooks/use-role-home-data';

export function sampleCommunityHome(): CommunityHomeData {
  return {
    tokenBalance: 40,
    recentLedger: [
      { id: 'sample-ledger-1', label: 'Garden workday', date: '2026-10-05T16:00:00Z', amount: 25 },
      { id: 'sample-ledger-2', label: 'Streambank planting', date: '2026-09-28T16:00:00Z', amount: 15 },
    ],
    signups: [
      { id: 'sample-signup-1', title: 'Garden workday', date: '2026-10-12T16:00:00Z', status: 'upcoming' },
      { id: 'sample-signup-2', title: 'Streambank planting', date: '2026-09-28T16:00:00Z', status: 'awaiting_confirmation' },
    ],
  };
}

export function sampleReviewerHome(): ReviewerHomeData {
  return {
    stats: { pending: 5, awaitingFarm: 1, reviewedThisWeek: 8 },
    queue: [
      { id: 'sample-submission-1', farmName: 'Sun Valley Farm', criterionName: 'Soil Health', submittedAt: '2026-10-08T16:00:00Z' },
      { id: 'sample-submission-2', farmName: 'Cedar Grove Farm', criterionName: 'Cover Cropping', submittedAt: '2026-10-07T16:00:00Z' },
      { id: 'sample-submission-3', farmName: 'Willow Creek Farm', criterionName: 'Water Care', submittedAt: '2026-10-06T16:00:00Z' },
    ],
    history: [
      { id: 'sample-decision-1', farmName: 'Maple Ridge Farm', criterionName: 'No-Till', outcome: 'approved', decidedAt: '2026-10-05T16:00:00Z' },
      { id: 'sample-decision-2', farmName: 'River Bend Farm', criterionName: 'Biodiversity', outcome: 'requires_clarification', decidedAt: '2026-10-03T16:00:00Z' },
    ],
  };
}

export function sampleAdminHome(): AdminHomeData {
  const today = new Date();
  const at = (daysAgo: number, hours: number, minutes: number) => {
    const date = new Date(today);
    date.setDate(today.getDate() - daysAgo);
    date.setHours(hours, minutes, 0, 0);
    return date.toISOString();
  };
  return {
    metrics: { farms: 24, pendingEvidence: 12, badgesIssued: 68, tokensCredited: 1240 },
    pendingInvites: 1,
    waitingEvidence: 3,
    recentActivity: [
      { id: 'sample-event-1', summary: 'Soil Health badge issued', occurredAt: at(0, 10, 42) },
      { id: 'sample-event-2', summary: 'Reviewer invited', occurredAt: at(0, 9, 30) },
      { id: 'sample-event-3', summary: '25 tokens credited', occurredAt: at(1, 15, 0) },
    ],
    feedbackAverage: 4.6,
  };
}
