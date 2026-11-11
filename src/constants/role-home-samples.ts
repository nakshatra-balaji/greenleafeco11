// SAMPLE DATA for the role homes, from the Figma frames. Not real records.
// Shown only while SHOW_SAMPLE_HOME_DATA is on, always with a "Sample data" label.

import type { AdminHomeData, CommunityHomeData, ReviewerHomeData, ReviewQueueItem } from '@/hooks/use-role-home-data';

function queueItem(
  id: string,
  farmName: string,
  farmCity: string,
  farmState: string,
  criterionId: string,
  criterionName: string,
  day: string,
  extra: Partial<Pick<ReviewQueueItem, 'resubmitted' | 'heldBy'>> = {},
): ReviewQueueItem {
  return {
    id,
    farmName,
    farmCity,
    farmState,
    criterionId: `sample-criterion-${criterionId}`,
    criterionName,
    submittedAt: `${day}T16:00:00Z`,
    resubmitted: false,
    heldBy: null,
    ...extra,
  };
}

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
    // The frame shows 5 pending beside 6 queue cards; pending matches the cards here.
    stats: { pending: 6, awaitingFarm: 1, reviewedThisWeek: 8 },
    // From the Figma reviewer-home frame. Blue Oak Ranch shows another
    // reviewer's in-progress review; Meadow Ridge Farm was resubmitted.
    queue: [
      queueItem('sample-submission-1', 'Sun Valley Farm', 'Fresno', 'CA', 'cover-cropping', 'Cover Cropping', '2026-10-08'),
      queueItem('sample-submission-2', 'Cedar Grove Farm', 'Portland', 'OR', 'no-till', 'No-Till Practices', '2026-10-09'),
      queueItem('sample-submission-3', 'Meadow Ridge Farm', 'Bend', 'OR', 'water-conservation', 'Water Conservation', '2026-10-10', { resubmitted: true }),
      queueItem('sample-submission-4', 'Sunrise Acres', 'Salem', 'OR', 'pollinator-habitat', 'Pollinator Habitat', '2026-10-11'),
      queueItem('sample-submission-5', 'Blue Oak Ranch', 'Corvallis', 'OR', 'no-till', 'No-Till Practices', '2026-10-12', {
        heldBy: { self: false, name: 'Marcus T.' },
      }),
      queueItem('sample-submission-6', 'Fern Valley Farm', 'Ashland', 'OR', 'pollinator-habitat', 'Pollinator Habitat', '2026-10-13'),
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
