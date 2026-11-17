import { useCallback, useState } from 'react';

import { sampleFarmDetail } from '@/constants/farm-detail-samples';
import { SHOW_SAMPLE_HOME_DATA } from '@/constants/role-home';
import type { FarmPractice } from '@/hooks/use-farm-discovery';
import type { HomeData } from '@/hooks/use-role-home-data';

/**
 * A farm's own page for community members (Figma community-farm-detail). Like
 * farm discovery, the screen renders whatever this hook returns: labeled sample
 * data in development builds and a "not connected yet" state in production.
 */

export interface FarmDetailBadge {
  /** The public badge ID shown on the row and used to verify it. */
  id: string;
  practice: FarmPractice;
  /** As shown on the row, such as "Soil health". */
  name: string;
  issuedAt: string;
}

export interface FarmVolunteerOpportunity {
  id: string;
  title: string;
  /** YYYY-MM-DD. */
  date: string;
  spotsFilled: number;
  spotsTotal: number;
}

/**
 * Public fields only: no contact details and no street address. `id` is the
 * same farm `id` the discovery card carries.
 */
export interface FarmDetail {
  id: string;
  name: string;
  city: string;
  /** Two-letter US state code. */
  state: string;
  /** Valid badges, newest first. */
  badges: FarmDetailBadge[];
  /** Open opportunities, soonest first. The page shows up to two. */
  opportunities: FarmVolunteerOpportunity[];
}

export interface FarmDetailResult {
  state: HomeData<FarmDetail>;
  /** Loads the farm again, for Retry. */
  refetch: () => void;
}

// An unknown farm is an error, like a failed load: the page has no separate
// not-found state (project owner, 2026-11-17).
function load(id: string | undefined): HomeData<FarmDetail> {
  if (!SHOW_SAMPLE_HOME_DATA) return { status: 'unavailable' };
  const data = id ? sampleFarmDetail(id) : null;
  return data ? { status: 'ready', data, sample: true } : { status: 'error', message: 'That farm could not be found.' };
}

// TODO: replace the body with a service once farm detail has a public source
// for badges and volunteer opportunities. Frontend only, like GLE-157.
export function useFarmDetail(id: string | undefined): FarmDetailResult {
  const [state, setState] = useState<HomeData<FarmDetail>>(() => load(id));
  const [loadedId, setLoadedId] = useState(id);
  if (loadedId !== id) {
    setLoadedId(id);
    setState(load(id));
  }
  const refetch = useCallback(() => setState(load(id)), [id]);
  return { state, refetch };
}
