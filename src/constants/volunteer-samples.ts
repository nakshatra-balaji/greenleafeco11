// Labeled sample volunteer opportunities for the community Volunteer screens
// (GLE-181, Figma community-volunteer*), and the in-memory sign-up state that
// the previews use to show the sign-up and cancel flow in development builds
// (`?preview=sample`, and any `sample-` ID); the real screens read the
// volunteer service. Nothing here is stored or sent anywhere: a reload resets it.

import type { OpportunityItem } from '@/hooks/use-volunteer';

const SAFETY = 'Wear closed-toe shoes and gloves.\nBring water and sun protection.';

/** The frames' opportunities, at the sample farms. Public fields only. */
export function sampleOpportunities(): OpportunityItem[] {
  return [
    {
      id: 'sample-opportunity-winter-greens',
      title: 'Help plant winter greens',
      farm: { name: 'Clover Creek Farm', city: 'Asheville', state: 'NC' },
      description: 'Help plant winter greens and keep fresh food growing for local neighbors.',
      date: '2026-11-21',
      startTime: '09:00',
      endTime: '12:00',
      repeats: 'Weekly',
      spotsTotal: 5,
      spotsFilled: 3,
      completionRequirements: ['Plant seedlings in prepared beds.', 'Water and mulch each row.', 'Check out with the farm lead.'],
      safetyInfo: SAFETY,
      accessibilityFeatures: ['wheelchair_accessible'],
      accessibilityInfo: 'Level paths and raised beds.\nAccessible restroom available.',
    },
    {
      id: 'sample-opportunity-compost-beds',
      title: 'Build compost beds',
      farm: { name: 'Sunbeam Acres', city: 'Athens', state: 'GA' },
      description: 'Build new compost beds so kitchen scraps turn into rich soil for spring.',
      date: '2026-11-22',
      startTime: '10:00',
      endTime: '12:00',
      repeats: null,
      spotsTotal: 4,
      spotsFilled: 2,
      completionRequirements: ['Stack pallets into three bays.', 'Layer greens and browns in the first bay.', 'Check out with the farm lead.'],
      safetyInfo: SAFETY,
      accessibilityFeatures: ['moderate_physical_activity', 'outdoor_terrain'],
      accessibilityInfo: 'Some lifting and uneven ground.',
    },
    {
      id: 'sample-opportunity-mulch-orchard',
      title: 'Mulch the orchard',
      farm: { name: 'Clover Creek Farm', city: 'Asheville', state: 'NC' },
      description: 'Spread fresh mulch in the orchard to protect the trees through winter.',
      date: '2026-11-28',
      startTime: '09:00',
      endTime: '11:00',
      repeats: 'Weekly',
      spotsTotal: 5,
      spotsFilled: 2,
      completionRequirements: ['Spread mulch around orchard trees.', 'Keep mulch clear of each trunk.', 'Check out with the farm lead.'],
      safetyInfo: SAFETY,
      accessibilityFeatures: ['wheelchair_accessible'],
      accessibilityInfo: 'Firm orchard paths and level work areas.\nAccessible restroom available.',
    },
    {
      id: 'sample-opportunity-pollinator-beds',
      title: 'Restore pollinator beds',
      farm: { name: 'Sunbeam Acres', city: 'Athens', state: 'GA' },
      description: 'Clear and replant the pollinator beds along the south field.',
      date: '2026-11-28',
      startTime: '13:00',
      endTime: '15:00',
      repeats: null,
      spotsTotal: 6,
      spotsFilled: 6,
      completionRequirements: ['Pull weeds from each bed.', 'Plant native flower plugs.', 'Check out with the farm lead.'],
      safetyInfo: SAFETY,
      accessibilityFeatures: ['outdoor_terrain'],
      accessibilityInfo: 'Grass paths between the beds.',
    },
    {
      id: 'sample-opportunity-cover-crops',
      title: 'Plant cover crops',
      farm: { name: 'Willow Bend Farm', city: 'Durham', state: 'NC' },
      description: 'Sow winter rye and clover to keep the soil covered until spring.',
      date: '2026-11-29',
      startTime: '09:00',
      endTime: '11:00',
      repeats: null,
      spotsTotal: 6,
      spotsFilled: 4,
      completionRequirements: ['Broadcast seed across the marked rows.', 'Rake seed lightly into the soil.', 'Check out with the farm lead.'],
      safetyInfo: SAFETY,
      accessibilityFeatures: ['moderate_physical_activity'],
      accessibilityInfo: 'Walking on tilled soil for most of the shift.',
    },
  ];
}

/** The frames start signed up for Mulch the orchard (Figma community-volunteer). */
export const SAMPLE_CURRENT_OPPORTUNITY_ID = 'sample-opportunity-mulch-orchard';

/** Sample opportunities and signups use this prefix, so a page can tell one from a real ID. */
export const SAMPLE_ID_PREFIX = 'sample-';

export function isSampleId(id: string | undefined): boolean {
  return !!id?.startsWith(SAMPLE_ID_PREFIX);
}

export interface SampleVolunteering {
  opportunities: OpportunityItem[];
  /** The opportunities the sample member is signed up for, in sign-up order; each spot is counted in spotsFilled. */
  signedUp: string[];
}

function initialState(signedUp: string[] = [SAMPLE_CURRENT_OPPORTUNITY_ID]): SampleVolunteering {
  const opportunities = sampleOpportunities().map((opportunity) =>
    signedUp.includes(opportunity.id) ? { ...opportunity, spotsFilled: opportunity.spotsFilled + 1 } : opportunity,
  );
  return { opportunities, signedUp };
}

let state = initialState();
const listeners = new Set<() => void>();

function setState(next: SampleVolunteering) {
  state = next;
  listeners.forEach((listener) => listener());
}

export function subscribeSampleVolunteering(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSampleVolunteering(): SampleVolunteering {
  return state;
}

function withSpots(opportunities: OpportunityItem[], id: string | null, change: number): OpportunityItem[] {
  return opportunities.map((opportunity) =>
    opportunity.id === id ? { ...opportunity, spotsFilled: Math.max(0, opportunity.spotsFilled + change) } : opportunity,
  );
}

/** Takes a spot in the sample state, refusing what would corrupt the counts: a full or unknown one, or one already taken. */
export function signUpSample(id: string): boolean {
  const target = state.opportunities.find((opportunity) => opportunity.id === id);
  if (!target || target.spotsFilled >= target.spotsTotal || state.signedUp.includes(id)) return false;
  setState({ opportunities: withSpots(state.opportunities, id, 1), signedUp: [...state.signedUp, id] });
  return true;
}

/** Gives one sample spot back. */
export function cancelSample(id: string): boolean {
  if (!state.signedUp.includes(id)) return false;
  setState({ opportunities: withSpots(state.opportunities, id, -1), signedUp: state.signedUp.filter((taken) => taken !== id) });
  return true;
}

/** Back to the frames' starting state, or to other signups (tests). */
export function resetSampleVolunteering(options: { signedUp?: string[] } = {}) {
  setState(initialState(options.signedUp ?? [SAMPLE_CURRENT_OPPORTUNITY_ID]));
}
