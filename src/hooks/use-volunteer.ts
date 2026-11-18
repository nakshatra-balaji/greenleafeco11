import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';

import { SHOW_SAMPLE_HOME_DATA } from '@/constants/role-home';
import {
  cancelSample,
  getSampleVolunteering,
  type SampleVolunteering,
  signUpSample,
  subscribeSampleVolunteering,
} from '@/constants/volunteer-samples';
import type { HomeData } from '@/hooks/use-role-home-data';
import { currentStatus, localToday, type SignUpAvailability, signUpAvailability } from '@/utils/volunteer';

/**
 * The community Volunteer screens (GLE-181, Figma community-volunteer*). No
 * service backs them yet: development builds show labeled sample data, and
 * signing up or cancelling changes only that sample state in memory, so the
 * flow can be shown. Production builds show "not connected yet" and offer no
 * actions. Nothing here calls Supabase.
 */

export type AccessibilityFeature = 'wheelchair_accessible' | 'moderate_physical_activity' | 'outdoor_terrain';

/** The farm's public details only: no contact details and no street address. */
export interface OpportunityFarm {
  name: string;
  city: string;
  /** Two-letter code in the samples, such as NC. */
  state: string;
}

export interface OpportunityItem {
  id: string;
  title: string;
  farm: OpportunityFarm;
  description: string;
  /** The day, YYYY-MM-DD. */
  date: string;
  /** 24-hour HH:mm. */
  startTime: string;
  endTime: string;
  /** "Weekly", or null when it doesn't repeat. TODO(design): the service has no repeats field. */
  repeats: string | null;
  spotsTotal: number;
  spotsFilled: number;
  /** "What you'll do", one item per line. */
  completionRequirements: string[];
  safetyInfo: string;
  accessibilityFeatures: AccessibilityFeature[];
  accessibilityInfo: string;
}

/** Worked out from the date, not stored. */
export type CurrentStatus = 'signed_up' | 'today' | 'completed';

/** The signed-in member's current opportunity: one at a time. */
export interface CurrentOpportunity {
  opportunity: OpportunityItem;
  status: CurrentStatus;
}

export interface VolunteerTabData {
  current: CurrentOpportunity | null;
  /** Every listed opportunity except the current one, Full ones included. */
  opportunities: OpportunityItem[];
}

export interface OpportunityPageData {
  opportunity: OpportunityItem;
  availability: SignUpAvailability;
}

function useSample(): SampleVolunteering {
  return useSyncExternalStore(subscribeSampleVolunteering, getSampleVolunteering, getSampleVolunteering);
}

/** Refetch reloads the sample, giving a new object as a real load would. */
function useReload() {
  const [version, setVersion] = useState(0);
  const refetch = useCallback(() => setVersion((value) => value + 1), []);
  return { version, refetch };
}

function currentOf(sample: SampleVolunteering, today: string): CurrentOpportunity | null {
  const opportunity = sample.opportunities.find((item) => item.id === sample.currentId);
  return opportunity ? { opportunity, status: currentStatus(opportunity.date, today) } : null;
}

const NOT_FOUND = 'That opportunity could not be found.';

export function useVolunteerTab(today: string = localToday()): { state: HomeData<VolunteerTabData>; refetch: () => void } {
  const sample = useSample();
  const { version, refetch } = useReload();
  const state = useMemo<HomeData<VolunteerTabData>>(() => {
    void version;
    if (!SHOW_SAMPLE_HOME_DATA) return { status: 'unavailable' };
    const current = currentOf(sample, today);
    return {
      status: 'ready',
      sample: true,
      data: { current, opportunities: sample.opportunities.filter((item) => item.id !== sample.currentId) },
    };
  }, [sample, today, version]);
  return { state, refetch };
}

export interface OpportunityResult {
  state: HomeData<OpportunityPageData>;
  refetch: () => void;
  /** Takes the spot. Undefined when signing up isn't possible, and in production builds. */
  signUp?: () => void;
}

export function useOpportunity(id: string | undefined, today: string = localToday()): OpportunityResult {
  const sample = useSample();
  const { version, refetch } = useReload();
  const state = useMemo<HomeData<OpportunityPageData>>(() => {
    void version;
    if (!SHOW_SAMPLE_HOME_DATA) return { status: 'unavailable' };
    const opportunity = sample.opportunities.find((item) => item.id === id);
    if (!opportunity) return { status: 'error', message: NOT_FOUND };
    const current = currentOf(sample, today);
    const availability = signUpAvailability(opportunity, current && { id: current.opportunity.id, status: current.status });
    return { status: 'ready', sample: true, data: { opportunity, availability } };
  }, [id, sample, today, version]);

  const open = state.status === 'ready' && state.data.availability.kind === 'open';
  const signUp = useCallback(() => {
    if (id) signUpSample(id);
  }, [id]);
  return { state, refetch, signUp: open ? signUp : undefined };
}

export interface CurrentOpportunityResult {
  state: HomeData<CurrentOpportunity>;
  refetch: () => void;
  /** Gives the spot back. Undefined once it's Completed, and in production builds. */
  cancel?: () => void;
}

export function useCurrentOpportunity(today: string = localToday()): CurrentOpportunityResult {
  const sample = useSample();
  const { version, refetch } = useReload();
  const state = useMemo<HomeData<CurrentOpportunity>>(() => {
    void version;
    if (!SHOW_SAMPLE_HOME_DATA) return { status: 'unavailable' };
    const current = currentOf(sample, today);
    return current ? { status: 'ready', sample: true, data: current } : { status: 'error', message: 'You have no current opportunity.' };
  }, [sample, today, version]);

  const cancellable = state.status === 'ready' && state.data.status !== 'completed';
  const cancel = useCallback(() => {
    cancelSample();
  }, []);
  return { state, refetch, cancel: cancellable ? cancel : undefined };
}
