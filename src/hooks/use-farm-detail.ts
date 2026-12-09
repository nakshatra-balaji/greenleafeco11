import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { sampleFarmDetail } from '@/constants/farm-detail-samples';
import { SHOW_SAMPLE_HOME_DATA } from '@/constants/role-home';
import { type FarmPractice, PRACTICE_BY_ICON } from '@/hooks/use-farm-discovery';
import type { HomeData } from '@/hooks/use-role-home-data';
import { listBadgeTypes } from '@/services/badge-service';
import { isAppError, mapError } from '@/services/errors';
import { getFarm } from '@/services/farm-discovery-service';
import { findOpportunities, type FoundOpportunity } from '@/services/volunteer-service';
import { opportunityParts } from '@/utils/opportunity-time';

/**
 * A farm's own page for community members (Figma community-farm-detail). The
 * screen renders whatever this hook returns: the farm and its valid badges
 * from the farm discovery service (api.md §5.1), and its open volunteer
 * opportunities from the volunteer service (api.md §5.3). The discovery
 * screen's labeled sample farms (`?preview=sample`) open labeled sample pages.
 */

export interface FarmDetailBadge {
  /** The public badge ID shown on the row and used to verify it. */
  id: string;
  /** The medal; null for a badge whose type has none, such as one turned off since. */
  practice: FarmPractice | null;
  /** The badge type's name, such as Soil Health. */
  name: string;
  issuedAt: string;
}

/** One of the farm's products, with its public fields only: never how many are left. */
export interface FarmDetailProduct {
  /** The product's public ID. */
  id: string;
  name: string;
  /** Null when the farm hasn't written one. */
  description: string | null;
  /** In this farm's tokens. */
  tokenValue: number;
  soldOut: boolean;
}

export interface FarmVolunteerOpportunity {
  id: string;
  title: string;
  /** YYYY-MM-DD, in the farm's time zone. */
  date: string;
  spotsFilled: number;
  spotsTotal: number;
}

/**
 * Public fields only: no contact details and no street address. `id` is the
 * same farm `id` the discovery card carries: the farm's public ID.
 */
export interface FarmDetail {
  id: string;
  name: string;
  city: string;
  /** As the farm entered it, such as California. The samples use two-letter codes. */
  state: string;
  /** Valid badges, newest first. */
  badges: FarmDetailBadge[];
  /** Upcoming opportunities accepting volunteers, soonest first, full ones included. The page shows up to two. */
  opportunities: FarmVolunteerOpportunity[];
  /** What members can redeem this farm's tokens for, by name. */
  products: FarmDetailProduct[];
  // TODO: add the farm's description. getFarm() already returns it as a public field (API §5.1).
}

export interface FarmDetailResult {
  state: HomeData<FarmDetail>;
  /** Loads the farm again, for Retry. */
  refetch: () => void;
}

const SAMPLE_PREFIX = 'sample-farm-';
const PUBLIC_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// An unknown farm is an error, like a failed load: the page has no separate
// not-found state (project owner, 2026-11-17).
const NOT_FOUND: HomeData<FarmDetail> = { status: 'error', message: 'That farm could not be found.' };

/** What the page shows before anything loads: a sample farm, a farm ID that can't be one, or loading. */
function initial(id: string | undefined): HomeData<FarmDetail> {
  if (id?.startsWith(SAMPLE_PREFIX)) {
    // Development builds only, like the other samples.
    const data = SHOW_SAMPLE_HOME_DATA ? sampleFarmDetail(id) : null;
    return data ? { status: 'ready', data, sample: true } : NOT_FOUND;
  }
  return id && PUBLIC_ID.test(id) ? { status: 'loading' } : NOT_FOUND;
}

function toOpportunity(opportunity: FoundOpportunity): FarmVolunteerOpportunity {
  return {
    id: opportunity.id,
    title: opportunity.title,
    date: opportunity.farm.timeZone
      ? opportunityParts(opportunity.startAt, opportunity.farm.timeZone).date
      : opportunity.startAt.slice(0, 10),
    spotsFilled: opportunity.capacity - opportunity.spotsLeft,
    spotsTotal: opportunity.capacity,
  };
}

/** The farm, or null if no listed farm has that public ID. */
async function loadFarmDetail(id: string): Promise<FarmDetail | null> {
  // The first page of opportunities is plenty: the page shows two.
  const [farm, types, found] = await Promise.all([getFarm(id), listBadgeTypes(), findOpportunities({ farmPublicId: id })]);
  if (!farm) return null;
  const practices = new Map(types.map((type) => [type.name, PRACTICE_BY_ICON[type.icon]]));
  return {
    id: farm.publicId,
    name: farm.name,
    city: farm.location.city ?? '',
    state: farm.location.state ?? '',
    badges: [...farm.badges]
      .sort((a, b) => Date.parse(b.grantedAt) - Date.parse(a.grantedAt))
      .map((badge) => ({
        id: badge.publicId,
        practice: practices.get(badge.badgeType) ?? null,
        name: badge.badgeType,
        issuedAt: badge.grantedAt,
      })),
    opportunities: found.opportunities.map(toOpportunity),
    products: farm.products.map((product) => ({
      id: product.publicId,
      name: product.name,
      description: product.description,
      tokenValue: product.tokenValue,
      soldOut: product.soldOut,
    })),
  };
}

/** Loads the farm whenever its page comes into view, so its badges and spots are current. */
export function useFarmDetail(id: string | undefined): FarmDetailResult {
  const [state, setState] = useState<HomeData<FarmDetail>>(() => initial(id));
  const [loadedId, setLoadedId] = useState(id);
  if (loadedId !== id) {
    setLoadedId(id);
    setState(initial(id));
  }
  // Only the latest load may set the state, so a slower, older one can't
  // replace it. Leaving the page cancels the load in flight.
  const latest = useRef(0);

  const run = useCallback(() => {
    if (!id || initial(id).status !== 'loading') return undefined;
    const request = ++latest.current;
    loadFarmDetail(id).then(
      (data) => {
        if (latest.current === request) setState(data ? { status: 'ready', data, sample: false } : NOT_FOUND);
      },
      (error: unknown) => {
        if (latest.current === request) {
          setState({ status: 'error', message: (isAppError(error) ? error : mapError(error)).message });
        }
      },
    );
    return () => {
      if (latest.current === request) latest.current++;
    };
  }, [id]);

  useFocusEffect(run);

  const refetch = useCallback(() => {
    setState(initial(id));
    run();
  }, [id, run]);

  return { state, refetch };
}
