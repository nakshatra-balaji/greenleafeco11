import { useCallback, useState, useSyncExternalStore } from 'react';

import { SHOW_SAMPLE_HOME_DATA } from '@/constants/role-home';
import {
  cancelSample,
  getSampleVolunteering,
  isSampleId,
  type SampleVolunteering,
  signUpSample,
  subscribeSampleVolunteering,
} from '@/constants/volunteer-samples';
import { messageOf, useFocusedLoad } from '@/hooks/use-focused-load';
import type { HomeData } from '@/hooks/use-role-home-data';
import { type FarmVisitDetails, getFarmVisitDetails } from '@/services/farm-discovery-service';
import {
  type FoundOpportunity,
  findOpportunities,
  getOpportunityTerms,
  joinOpportunity,
  listMySignups,
  type MySignup,
  type OpportunityTerms,
  withdrawSignup,
} from '@/services/volunteer-service';
import {
  canWithdraw,
  currentStatus,
  farmParts,
  farmToday,
  localToday,
  requirementLines,
  signupStatus,
  type SignUpAvailability,
  signUpAvailability,
} from '@/utils/volunteer';

/**
 * The community Volunteer screens (GLE-181, Figma community-volunteer*),
 * connected to the volunteer service (admin and volunteering plan entry 5.3).
 * A member can hold several signups (decided 2026-11-18). The labeled samples
 * stay as previews in development builds: the Volunteer tab's
 * `?preview=sample`, and any `sample-` ID, which signs up and cancels only in
 * memory.
 */

export type AccessibilityFeature = 'wheelchair_accessible' | 'moderate_physical_activity' | 'outdoor_terrain';

/** The farm's public details only: no contact details and no street address. */
export interface OpportunityFarm {
  name: string;
  /** Empty when the farm hasn't given one. */
  city: string;
  /** Two-letter code, such as NC; empty when the farm hasn't given one. */
  state: string;
}

export interface OpportunityItem {
  id: string;
  title: string;
  farm: OpportunityFarm;
  description: string;
  /** The day, YYYY-MM-DD, in the farm's zone. */
  date: string;
  /** 24-hour HH:mm, in the farm's zone. */
  startTime: string;
  endTime: string;
  /** "Weekly", or null when it doesn't repeat. Real opportunities don't repeat (recurring ones are out of scope). */
  repeats: string | null;
  spotsTotal: number;
  spotsFilled: number;
  /** "What you'll do", one item per line. */
  completionRequirements: string[];
  safetyInfo: string;
  accessibilityFeatures: AccessibilityFeature[];
  accessibilityInfo: string;
}

/** Signed up and Today are upcoming; the rest come from the server's standing (api.md §6.5). */
export type CurrentStatus = 'signed_up' | 'today' | 'awaiting_confirmation' | 'completed' | 'not_completed' | 'cancelled_by_farm';

/** One of the member's signups. */
export interface CurrentOpportunity {
  /** The signup's ID; a sample uses its opportunity's ID. */
  signupId: string;
  opportunity: OpportunityItem;
  status: CurrentStatus;
  /** The farm's reason, for Not completed or Cancelled by the farm. */
  reason: string | null;
  /** The tokens credited, once Completed. */
  tokensEarned: number | null;
  /**
   * Where the farm is and who to contact, while the signup is open: upcoming
   * or awaiting the farm (api.md §6.25). Absent on a sample and on the
   * Volunteer tab's cards.
   */
  visit?: FarmVisitDetails | null;
}

export interface VolunteerTabData {
  /** The member's signups that aren't decided yet: upcoming, or awaiting the farm. Soonest first. */
  mine: CurrentOpportunity[];
  /** Open opportunities the member isn't signed up for, soonest first, Full ones included. */
  opportunities: OpportunityItem[];
  /** For the next page of opportunities; null when there are no more. */
  nextAfter: string | null;
  loadingMore: boolean;
  loadMoreError: string | null;
}

export interface OpportunityPageData {
  opportunity: OpportunityItem;
  availability: SignUpAvailability;
  /** The terms version shown, which signing up accepts. */
  termsVersion: number;
}

const NOT_FOUND = 'That opportunity could not be found.';
const SIGNUP_NOT_FOUND = 'That signup could not be found.';
/** Pages read while looking for one opportunity or signup by ID. */
const MAX_PAGES = 10;

function placeOf(farm: { name: string; city: string | null; state: string | null }): OpportunityFarm {
  return { name: farm.name, city: farm.city ?? '', state: farm.state ?? '' };
}

function itemFromFound(found: FoundOpportunity): OpportunityItem {
  const start = farmParts(found.startAt, found.farm.timeZone);
  return {
    id: found.id,
    title: found.title,
    farm: placeOf(found.farm),
    description: found.description ?? '',
    date: start.date,
    startTime: start.time,
    endTime: farmParts(found.endAt, found.farm.timeZone).time,
    repeats: null,
    spotsTotal: found.capacity,
    spotsFilled: found.capacity - found.spotsLeft,
    completionRequirements: requirementLines(found.completionRequirements),
    safetyInfo: found.safetyInfo ?? '',
    accessibilityFeatures: found.accessibilityFeatures,
    accessibilityInfo: found.accessibilityInfo ?? '',
  };
}

/**
 * One of the member's signups. Its times are the opportunity's now; the
 * details, when given, are the terms version the member accepted, which is
 * the version they can read (api.md §6.4).
 */
function currentFromSignup(signup: MySignup, terms: OpportunityTerms | null, now: Date): CurrentOpportunity {
  const zone = signup.farm.timeZone;
  const start = farmParts(signup.opportunity.startAt, zone);
  return {
    signupId: signup.id,
    opportunity: {
      id: signup.opportunity.id,
      title: signup.opportunity.title,
      farm: placeOf(signup.farm),
      description: '',
      date: start.date,
      startTime: start.time,
      endTime: farmParts(signup.opportunity.endAt, zone).time,
      repeats: null,
      // The signup's page doesn't show spots.
      spotsTotal: 0,
      spotsFilled: 0,
      completionRequirements: requirementLines(terms?.completionRequirements ?? null),
      safetyInfo: terms?.safetyInfo ?? '',
      accessibilityFeatures: terms?.accessibilityFeatures ?? [],
      accessibilityInfo: terms?.accessibilityInfo ?? '',
    },
    status: signupStatus(signup.standing, start.date, farmToday(zone, now)),
    reason: signup.standing === 'not_completed' ? signup.reasonIncomplete : signup.standing === 'cancelled_by_farm' ? signup.opportunity.cancelledReason : null,
    tokensEarned: signup.tokensEarned,
  };
}

function sampleCurrent(sample: SampleVolunteering, today: string): CurrentOpportunity[] {
  return sample.signedUp.flatMap((id) => {
    const opportunity = sample.opportunities.find((item) => item.id === id);
    return opportunity ? [{ signupId: id, opportunity, status: currentStatus(opportunity.date, today), reason: null, tokensEarned: null }] : [];
  });
}

function useSample(): SampleVolunteering {
  return useSyncExternalStore(subscribeSampleVolunteering, getSampleVolunteering, getSampleVolunteering);
}

/** The member's undecided signups, soonest first. */
async function loadMine(now: Date): Promise<CurrentOpportunity[]> {
  const page = await listMySignups();
  return page.signups
    .filter((signup) => signup.standing === 'upcoming' || signup.standing === 'awaiting_confirmation')
    .map((signup) => currentFromSignup(signup, null, now))
    .reverse();
}

export interface VolunteerTabResult {
  state: HomeData<VolunteerTabData>;
  refetch: () => void;
  /** Loads the next page of open opportunities. */
  loadMore: () => void;
}

/**
 * The Volunteer tab. `farmPublicId` narrows the open opportunities to one
 * farm, from its page's "See all", and leaves out the member's own signups.
 */
export function useVolunteerTab(options: { sample?: boolean; farmPublicId?: string } = {}, today: string = localToday()): VolunteerTabResult {
  const sampleData = useSample();
  const sample = !!options.sample;
  const farmPublicId = options.farmPublicId;

  const load = useCallback(async (): Promise<VolunteerTabData> => {
    const now = new Date();
    const [page, mine] = await Promise.all([findOpportunities({ farmPublicId }), farmPublicId ? Promise.resolve([]) : loadMine(now)]);
    return {
      mine,
      opportunities: page.opportunities.filter((found) => !found.mySignupId).map(itemFromFound),
      nextAfter: page.nextAfter,
      loadingMore: false,
      loadMoreError: null,
    };
  }, [farmPublicId]);

  const real = useFocusedLoad(sample ? null : load, 'Opportunities could not be loaded.');
  const { state: realState, setState, latest, reload } = real;

  const loadMore = useCallback(() => {
    if (realState.status !== 'ready' || !realState.data.nextAfter || realState.data.loadingMore) return;
    const number = latest.current;
    const after = realState.data.nextAfter;
    setState({ ...realState, data: { ...realState.data, loadingMore: true, loadMoreError: null } });
    findOpportunities({ farmPublicId, after }).then(
      (page) => {
        if (number !== latest.current) return;
        setState((current) =>
          current.status === 'ready'
            ? {
                ...current,
                data: {
                  ...current.data,
                  opportunities: [...current.data.opportunities, ...page.opportunities.filter((found) => !found.mySignupId).map(itemFromFound)],
                  nextAfter: page.nextAfter,
                  loadingMore: false,
                },
              }
            : current,
        );
      },
      (error) => {
        if (number !== latest.current) return;
        setState((current) =>
          current.status === 'ready'
            ? { ...current, data: { ...current.data, loadingMore: false, loadMoreError: messageOf(error, 'More opportunities could not be loaded.') } }
            : current,
        );
      },
    );
  }, [realState, farmPublicId, latest, setState]);

  if (sample) {
    const state: HomeData<VolunteerTabData> = SHOW_SAMPLE_HOME_DATA
      ? {
          status: 'ready',
          sample: true,
          data: {
            mine: sampleCurrent(sampleData, today),
            opportunities: sampleData.opportunities.filter((item) => !sampleData.signedUp.includes(item.id)),
            nextAfter: null,
            loadingMore: false,
            loadMoreError: null,
          },
        }
      : { status: 'unavailable' };
    return { state, refetch: () => undefined, loadMore: () => undefined };
  }
  return { state: realState, refetch: reload, loadMore };
}

export interface OpportunityResult {
  state: HomeData<OpportunityPageData>;
  refetch: () => void;
  /** Takes a spot, accepting the terms shown; resolves to whether it went through. Undefined when signing up isn't possible. */
  signUp?: () => Promise<boolean>;
  /** Why the last sign-up didn't go through, such as terms the farm has changed since. */
  message: string | null;
  signingUp: boolean;
}

/** Finds one open opportunity by reading the list a page at a time. */
async function findOne(id: string, farmPublicId: string | undefined): Promise<FoundOpportunity> {
  let after: string | undefined;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result = await findOpportunities({ farmPublicId, after });
    const found = result.opportunities.find((item) => item.id === id);
    if (found) return found;
    if (!result.nextAfter) break;
    after = result.nextAfter;
  }
  throw { code: 'NOT_FOUND', message: NOT_FOUND, retryable: false };
}

/**
 * An opportunity's page, by ID. `farmPublicId`, when the farm's page opened
 * it, narrows the search to that farm.
 */
export function useOpportunity(id: string | undefined, options: { farmPublicId?: string } = {}): OpportunityResult {
  const sampleData = useSample();
  const sample = isSampleId(id);
  const farmPublicId = options.farmPublicId;
  const [action, setAction] = useState<{ busy: boolean; message: string | null }>({ busy: false, message: null });

  const load = useCallback(async (): Promise<OpportunityPageData> => {
    if (!id) throw { code: 'NOT_FOUND', message: NOT_FOUND, retryable: false };
    const found = await findOne(id, farmPublicId);
    const opportunity = itemFromFound(found);
    return { opportunity, availability: signUpAvailability(opportunity, !!found.mySignupId), termsVersion: found.termsVersion };
  }, [id, farmPublicId]);

  const { state: realState, run, reload } = useFocusedLoad(sample ? null : load, 'The opportunity could not be loaded.');

  const realSignUp = useCallback(async (): Promise<boolean> => {
    if (!id || realState.status !== 'ready') return false;
    setAction({ busy: true, message: null });
    try {
      await joinOpportunity(id, realState.data.termsVersion);
      setAction({ busy: false, message: null });
      return true;
    } catch (error) {
      // Terms the farm changed, or the last spot taken: show why, with the page as it is now.
      setAction({ busy: false, message: messageOf(error, 'You couldn’t be signed up. Please try again.') });
      run();
      return false;
    }
  }, [id, realState, run]);

  if (sample) {
    if (!SHOW_SAMPLE_HOME_DATA) return { state: { status: 'unavailable' }, refetch: () => undefined, message: null, signingUp: false };
    const opportunity = sampleData.opportunities.find((item) => item.id === id);
    if (!opportunity) return { state: { status: 'error', message: NOT_FOUND }, refetch: () => undefined, message: null, signingUp: false };
    const availability = signUpAvailability(opportunity, sampleData.signedUp.includes(opportunity.id));
    return {
      state: { status: 'ready', sample: true, data: { opportunity, availability, termsVersion: 1 } },
      refetch: () => undefined,
      signUp: availability.kind === 'open' ? () => Promise.resolve(signUpSample(opportunity.id)) : undefined,
      message: null,
      signingUp: false,
    };
  }
  const open = realState.status === 'ready' && realState.data.availability.kind === 'open' && !action.busy;
  return {
    state: realState,
    refetch: () => {
      setAction({ busy: false, message: null });
      reload();
    },
    signUp: open ? realSignUp : undefined,
    message: action.message,
    signingUp: action.busy,
  };
}

export interface CurrentOpportunityResult {
  state: HomeData<CurrentOpportunity>;
  refetch: () => void;
  /** Gives the spot back; resolves to whether it went through. Undefined once it has started or the farm has decided. */
  cancel?: () => Promise<boolean>;
  /** Why the last withdrawal didn't go through. */
  message: string | null;
  cancelling: boolean;
}

/** Finds one of the member's signups by reading their list a page at a time. */
async function findSignup(signupId: string): Promise<MySignup> {
  let before: string | undefined;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result = await listMySignups({ before });
    const found = result.signups.find((signup) => signup.id === signupId);
    if (found) return found;
    if (!result.nextBefore) break;
    before = result.nextBefore;
  }
  throw { code: 'NOT_FOUND', message: SIGNUP_NOT_FOUND, retryable: false };
}

/** One of the member's signups, by its ID (a sample's is its opportunity's ID). */
export function useCurrentOpportunity(signupId: string | undefined, today: string = localToday()): CurrentOpportunityResult {
  const sampleData = useSample();
  const sample = isSampleId(signupId);
  const [action, setAction] = useState<{ busy: boolean; message: string | null }>({ busy: false, message: null });

  const load = useCallback(async (): Promise<CurrentOpportunity> => {
    if (!signupId) throw { code: 'NOT_FOUND', message: SIGNUP_NOT_FOUND, retryable: false };
    const signup = await findSignup(signupId);
    const open = signup.standing === 'upcoming' || signup.standing === 'awaiting_confirmation';
    const [terms, visit] = await Promise.all([
      getOpportunityTerms(signup.opportunity.id, signup.termsVersion),
      open ? getFarmVisitDetails(signup.farm.publicId) : Promise.resolve(null),
    ]);
    return { ...currentFromSignup(signup, terms, new Date()), visit };
  }, [signupId]);

  const { state: realState, run, reload } = useFocusedLoad(sample ? null : load, 'Your opportunity could not be loaded.');

  const realCancel = useCallback(async (): Promise<boolean> => {
    if (!signupId) return false;
    setAction({ busy: true, message: null });
    try {
      await withdrawSignup(signupId);
      setAction({ busy: false, message: null });
      return true;
    } catch (error) {
      setAction({ busy: false, message: messageOf(error, 'Your sign-up couldn’t be cancelled. Please try again.') });
      run();
      return false;
    }
  }, [signupId, run]);

  if (sample) {
    if (!SHOW_SAMPLE_HOME_DATA) return { state: { status: 'unavailable' }, refetch: () => undefined, message: null, cancelling: false };
    const current = sampleCurrent(sampleData, today).find((item) => item.signupId === signupId);
    if (!current) return { state: { status: 'error', message: SIGNUP_NOT_FOUND }, refetch: () => undefined, message: null, cancelling: false };
    return {
      state: { status: 'ready', sample: true, data: current },
      refetch: () => undefined,
      cancel: canWithdraw(current.status) ? () => Promise.resolve(cancelSample(current.signupId)) : undefined,
      message: null,
      cancelling: false,
    };
  }
  const cancellable = realState.status === 'ready' && canWithdraw(realState.data.status) && !action.busy;
  return {
    state: realState,
    refetch: () => {
      setAction({ busy: false, message: null });
      reload();
    },
    cancel: cancellable ? realCancel : undefined,
    message: action.message,
    cancelling: action.busy,
  };
}
