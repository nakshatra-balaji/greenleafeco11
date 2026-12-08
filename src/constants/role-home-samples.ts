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
    // From the Figma community-home frame.
    tokenBalance: 40,
    signups: [
      { id: 'sample-signup-1', title: 'Garden workday', farmName: 'Sunbeam Acres', date: '2026-10-12T16:00:00Z', day: '2026-10-12', status: 'upcoming' },
      { id: 'sample-signup-2', title: 'Egg collecting', farmName: 'Clover Creek Farm', date: '2026-11-02T16:00:00Z', day: '2026-11-02', status: 'upcoming' },
      { id: 'sample-signup-3', title: 'Building chicken coops', farmName: 'Sunbeam Acres', date: '2026-11-21T16:00:00Z', day: '2026-11-21', status: 'upcoming' },
      { id: 'sample-signup-4', title: 'Seeding', farmName: 'Sunbeam Acres', date: '2026-09-28T16:00:00Z', day: '2026-09-28', status: 'awaiting_confirmation' },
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

// Recent activity is live from the audit log (useAdminRecentActivity), so it
// isn't sampled.
export function sampleAdminHome(): AdminHomeData {
  return {
    metrics: { farms: 24, pendingEvidence: 12, badgesIssued: 68, tokensCredited: 1240 },
    pendingInvites: 1,
    waitingEvidence: 3,
  };
}
