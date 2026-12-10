import {
  createVolunteerService,
  MAX_CANCEL_REASON_LENGTH,
  MY_OPPORTUNITIES_PAGE_SIZE,
  type OpportunityInput,
} from '@/services/volunteer-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

// Admin and volunteering plan entry 4.1: a farm's own volunteer opportunities.

const OPPORTUNITY_ID = '0f8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a34';
const FARM_ID = '1a8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a35';
const DAY = 24 * 60 * 60 * 1000;
const inDays = (days: number, hours = 0) => new Date(Date.now() + days * DAY + hours * 60 * 60 * 1000).toISOString();

function row(index: number, extra: Record<string, unknown> = {}) {
  return {
    id: `${String(index).padStart(8, '0')}-3c1d-4e6f-9a7b-2d5c8e1f0a34`,
    title: `Workday ${index}`,
    description: null,
    capacity: 10,
    // Microseconds, as the database sends them.
    start_at: `2099-0${(index % 9) + 1}-01T16:00:00.123456+00:00`,
    end_at: `2099-0${(index % 9) + 1}-01T19:00:00.123456+00:00`,
    status: 'accepting_volunteers',
    token_amt: 25,
    completion_requirements: null,
    safety_info: null,
    accessibility_features: [],
    accessibility_info: null,
    created_at: '2026-11-16T12:00:00+00:00',
    updated_at: '2026-11-16T12:00:00+00:00',
    terms_version: 1,
    spots_taken: 0,
    terms_locked: false,
    deletable: true,
    ...extra,
  };
}

function input(extra: Partial<OpportunityInput> = {}): OpportunityInput {
  return {
    title: 'Garden workday',
    description: '',
    capacity: 12,
    startAt: inDays(7),
    endAt: inDays(7, 3),
    tokenAmount: 25,
    completionRequirements: '',
    safetyInfo: '',
    accessibilityFeatures: [],
    accessibilityInfo: '',
    ...extra,
  };
}

describe('volunteerService', () => {
  describe('listMyOpportunities', () => {
    it('maps the farm\'s opportunities with what it needs from the signups', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: [
          row(1, { spots_taken: 10, terms_locked: true, deletable: false, accessibility_features: ['outdoor_terrain', 'pets'] }),
          row(2, { end_at: '2020-01-01T19:00:00+00:00', start_at: '2020-01-01T16:00:00+00:00', status: 'not_accepting_volunteers' }),
        ],
        error: null,
      });

      const page = await createVolunteerService(fake.client).listMyOpportunities();

      expect(fake.rpc).toHaveBeenCalledWith('my_volunteer_opportunities', {
        p_limit: MY_OPPORTUNITIES_PAGE_SIZE + 1,
        p_before_start_at: undefined,
        p_before_id: undefined,
      });
      expect(page.nextBefore).toBeNull();
      expect(page.opportunities[0]).toMatchObject({
        title: 'Workday 1', capacity: 10, tokenAmount: 25, status: 'accepting_volunteers', ended: false,
        spotsTaken: 10, full: true, termsLocked: true, deletable: false, accessibilityFeatures: ['outdoor_terrain'],
      });
      expect(page.opportunities[1]).toMatchObject({ status: 'not_accepting_volunteers', ended: true, full: false, deletable: true });
      expect(page.opportunities[0]).toMatchObject({ cancelledAt: null, cancelledReason: null, termsVersion: 1 });
    });

    it('says when one was cancelled, and why', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: [row(1, {
          status: 'not_accepting_volunteers', cancelled_at: '2026-11-17T21:00:00+00:00', cancelled_reason: 'Rain all week.',
          spots_taken: 2, terms_locked: true, deletable: false,
        })],
        error: null,
      });
      const [item] = (await createVolunteerService(fake.client).listMyOpportunities()).opportunities;
      expect(item).toMatchObject({ cancelledAt: '2026-11-17T21:00:00+00:00', cancelledReason: 'Rain all week.', spotsTaken: 2 });
    });

    it('returns a full page with a cursor that resumes exactly after its last opportunity', async () => {
      const first = createFakeSupabaseClient();
      first.rpc.mockResolvedValue({ data: Array.from({ length: MY_OPPORTUNITIES_PAGE_SIZE + 1 }, (_, i) => row(i + 1)), error: null });
      const page = await createVolunteerService(first.client).listMyOpportunities();
      expect(page.opportunities).toHaveLength(MY_OPPORTUNITIES_PAGE_SIZE);

      const second = createFakeSupabaseClient();
      second.rpc.mockResolvedValue({ data: [], error: null });
      await createVolunteerService(second.client).listMyOpportunities({ before: page.nextBefore! });
      const last = row(MY_OPPORTUNITIES_PAGE_SIZE);
      expect(second.rpc).toHaveBeenCalledWith('my_volunteer_opportunities', {
        p_limit: MY_OPPORTUNITIES_PAGE_SIZE + 1,
        p_before_start_at: last.start_at,
        p_before_id: last.id,
      });
    });

    it('refuses a cursor it didn\'t make before calling Supabase', async () => {
      const fake = createFakeSupabaseClient();
      await expect(createVolunteerService(fake.client).listMyOpportunities({ before: 'nope' })).rejects.toMatchObject({
        code: 'VALIDATION_FAILED',
        fieldErrors: { before: expect.any(String) },
      });
      expect(fake.rpc).not.toHaveBeenCalled();
    });
  });

  describe('postOpportunity', () => {
    it('posts trimmed fields for the farm, with blank text saved as empty', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.maybeSingle.mockResolvedValue({ data: { id: FARM_ID }, error: null });
      fake.query.single.mockResolvedValue({ data: row(1), error: null });
      const startAt = inDays(7);
      const endAt = inDays(7, 3);

      const posted = await createVolunteerService(fake.client).postOpportunity(input({
        title: '  Garden workday  ', description: ' Beds and seedlings. ', safetyInfo: '   ', startAt, endAt,
        accessibilityFeatures: ['outdoor_terrain', 'wheelchair_accessible', 'outdoor_terrain'],
      }));

      expect(fake.from).toHaveBeenCalledWith('farms');
      expect(fake.from).toHaveBeenCalledWith('volunteer_opportunities');
      expect(fake.query.insert).toHaveBeenCalledWith({
        farm_id: FARM_ID,
        title: 'Garden workday',
        description: 'Beds and seedlings.',
        capacity: 12,
        start_at: startAt,
        end_at: endAt,
        token_amt: 25,
        completion_requirements: null,
        safety_info: null,
        accessibility_features: ['wheelchair_accessible', 'outdoor_terrain'],
        accessibility_info: null,
      });
      expect(posted).toMatchObject({ id: row(1).id, title: 'Workday 1' });
    });

    it('names every field that\'s wrong, before calling Supabase', async () => {
      const fake = createFakeSupabaseClient();
      const start = inDays(7);

      await expect(createVolunteerService(fake.client).postOpportunity(input({
        title: '   ',
        description: 'x'.repeat(1001),
        capacity: 0,
        tokenAmount: -1,
        startAt: start,
        endAt: start,
        accessibilityFeatures: ['pets' as never],
      }))).rejects.toMatchObject({
        code: 'VALIDATION_FAILED',
        message: 'Please check the highlighted fields.',
        fieldErrors: {
          title: expect.any(String),
          description: expect.any(String),
          capacity: expect.any(String),
          tokenAmount: expect.any(String),
          endAt: 'The end must be after the start.',
          accessibilityFeatures: expect.any(String),
        },
      });
      expect(fake.from).not.toHaveBeenCalled();
    });

    it('refuses a start that isn\'t in the future, and more than 500 spots', async () => {
      const fake = createFakeSupabaseClient();
      const service = createVolunteerService(fake.client);
      await expect(service.postOpportunity(input({ startAt: inDays(-1), endAt: inDays(-1, 2) }))).rejects.toMatchObject({
        message: 'The start must be in the future.',
        fieldErrors: { startAt: 'The start must be in the future.' },
      });
      await expect(service.postOpportunity(input({ capacity: 501 }))).rejects.toMatchObject({ fieldErrors: { capacity: expect.any(String) } });
      await expect(service.postOpportunity(input({ capacity: 2.5 }))).rejects.toMatchObject({ fieldErrors: { capacity: expect.any(String) } });
      expect(fake.from).not.toHaveBeenCalled();
    });

    it('says the farm must be approved when the database refuses it', async () => {
      const waiting = createFakeSupabaseClient();
      waiting.query.maybeSingle.mockResolvedValue({ data: { id: FARM_ID }, error: null });
      waiting.query.single.mockResolvedValue({ data: null, error: { code: '42501', message: 'new row violates row-level security policy' } });
      await expect(createVolunteerService(waiting.client).postOpportunity(input())).rejects.toMatchObject({
        code: 'FORBIDDEN',
        message: 'Your farm must be approved before it can post volunteer opportunities.',
      });

      const noFarm = createFakeSupabaseClient();
      noFarm.query.maybeSingle.mockResolvedValue({ data: null, error: null });
      await expect(createVolunteerService(noFarm.client).postOpportunity(input())).rejects.toMatchObject({ code: 'FORBIDDEN' });
      expect(noFarm.query.insert).not.toHaveBeenCalled();
    });

    it('shows the database\'s refusal of a past start on the start field', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.maybeSingle.mockResolvedValue({ data: { id: FARM_ID }, error: null });
      fake.query.single.mockResolvedValue({ data: null, error: { code: '22023', message: 'The start must be in the future' } });
      await expect(createVolunteerService(fake.client).postOpportunity(input())).rejects.toMatchObject({
        code: 'VALIDATION_FAILED',
        fieldErrors: { startAt: 'The start must be in the future.' },
      });
    });
  });

  describe('updateOpportunity', () => {
    it('saves every editable field, keeping a start that has already passed', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.single.mockResolvedValue({ data: row(1), error: null });

      await createVolunteerService(fake.client).updateOpportunity(OPPORTUNITY_ID.toUpperCase(), input({
        title: 'Renamed', startAt: inDays(-1), endAt: inDays(1),
      }));

      expect(fake.query.update).toHaveBeenCalledWith(expect.objectContaining({ title: 'Renamed', capacity: 12 }));
      expect(fake.query.eq).toHaveBeenCalledWith('id', OPPORTUNITY_ID);
    });

    it('explains the locked terms while anyone is signed up', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.single.mockResolvedValue({ data: null, error: { code: '55000', message: 'People have signed up' } });
      await expect(createVolunteerService(fake.client).updateOpportunity(OPPORTUNITY_ID, input())).rejects.toMatchObject({
        code: 'INVALID_STATE_TRANSITION',
        message: expect.stringMatching(/People have signed up, so the tokens, date and times, and completion requirements can't change/),
      });
    });

    it('reports an opportunity it can\'t reach as not found, and refuses a bad ID', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.single.mockResolvedValue({ data: null, error: { code: 'PGRST116', message: 'no rows' } });
      const service = createVolunteerService(fake.client);
      await expect(service.updateOpportunity(OPPORTUNITY_ID, input())).rejects.toMatchObject({
        code: 'NOT_FOUND',
        message: "This opportunity couldn't be found.",
      });
      await expect(service.updateOpportunity('opportunity-1', input())).rejects.toMatchObject({ fieldErrors: { id: expect.any(String) } });
    });
  });

  describe('setAcceptingVolunteers', () => {
    it('stops and restarts accepting volunteers', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.single.mockResolvedValue({ data: row(1, { status: 'not_accepting_volunteers' }), error: null });
      const service = createVolunteerService(fake.client);

      await expect(service.setAcceptingVolunteers(OPPORTUNITY_ID, false)).resolves.toMatchObject({ status: 'not_accepting_volunteers' });
      expect(fake.query.update).toHaveBeenLastCalledWith({ status: 'not_accepting_volunteers' });
      await service.setAcceptingVolunteers(OPPORTUNITY_ID, true);
      expect(fake.query.update).toHaveBeenLastCalledWith({ status: 'accepting_volunteers' });
    });
  });

  describe('cancelOpportunity', () => {
    it('cancels with the reason trimmed, and returns it cancelled', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: row(1, { status: 'not_accepting_volunteers', cancelled_at: '2026-11-17T21:00:00+00:00', cancelled_reason: 'Rain all week.' }),
        error: null,
      });

      await expect(createVolunteerService(fake.client).cancelOpportunity(` ${OPPORTUNITY_ID.toUpperCase()} `, '  Rain all week.  '))
        .resolves.toMatchObject({ status: 'not_accepting_volunteers', cancelledAt: '2026-11-17T21:00:00+00:00', cancelledReason: 'Rain all week.' });
      expect(fake.rpc).toHaveBeenCalledWith('cancel_volunteer_opportunity', { p_opportunity_id: OPPORTUNITY_ID, p_reason: 'Rain all week.' });
    });

    it('sends no reason when none, or a blank one, is given', async () => {
      for (const reason of [undefined, '   ']) {
        const fake = createFakeSupabaseClient();
        fake.rpc.mockResolvedValue({ data: row(1, { cancelled_at: '2026-11-17T21:00:00+00:00' }), error: null });
        await createVolunteerService(fake.client).cancelOpportunity(OPPORTUNITY_ID, reason);
        expect(fake.rpc).toHaveBeenCalledWith('cancel_volunteer_opportunity', { p_opportunity_id: OPPORTUNITY_ID });
      }
    });

    it('refuses a long reason or a bad ID before calling Supabase', async () => {
      const fake = createFakeSupabaseClient();
      const service = createVolunteerService(fake.client);
      await expect(service.cancelOpportunity(OPPORTUNITY_ID, 'x'.repeat(MAX_CANCEL_REASON_LENGTH + 1))).rejects.toMatchObject({
        code: 'VALIDATION_FAILED', fieldErrors: { reason: 'The reason must be 500 characters or fewer.' },
      });
      await expect(service.cancelOpportunity('opportunity-1')).rejects.toMatchObject({ fieldErrors: { id: expect.any(String) } });
      expect(fake.rpc).not.toHaveBeenCalled();
    });

    it('says when it has started, or can\'t be found', async () => {
      const cases: [string, string, string][] = [
        ['55000', 'INVALID_STATE_TRANSITION', "This opportunity has already started, so it can't be cancelled."],
        ['42501', 'FORBIDDEN', "This opportunity couldn't be found."],
      ];
      for (const [dbCode, code, message] of cases) {
        const fake = createFakeSupabaseClient();
        fake.rpc.mockResolvedValue({ data: null, error: { code: dbCode, message: 'from the database' } });
        await expect(createVolunteerService(fake.client).cancelOpportunity(OPPORTUNITY_ID)).rejects.toMatchObject({ code, message });
      }
    });

    it('explains that a cancelled opportunity can\'t be edited or reopened', async () => {
      const refusal = { code: '55000', message: "This opportunity was cancelled, so it can't be changed" };
      const edit = createFakeSupabaseClient();
      edit.query.single.mockResolvedValue({ data: null, error: refusal });
      await expect(createVolunteerService(edit.client).updateOpportunity(OPPORTUNITY_ID, input())).rejects.toMatchObject({
        code: 'INVALID_STATE_TRANSITION', message: "This opportunity was cancelled, so it can't be changed.",
      });
      const reopen = createFakeSupabaseClient();
      reopen.query.single.mockResolvedValue({ data: null, error: refusal });
      await expect(createVolunteerService(reopen.client).setAcceptingVolunteers(OPPORTUNITY_ID, true)).rejects.toMatchObject({
        code: 'INVALID_STATE_TRANSITION', message: "This opportunity was cancelled, so it can't be changed.",
      });
    });
  });

  describe('joinOpportunity', () => {
    const signupRow = {
      id: 'signup-1', volunteer_opportunity_id: OPPORTUNITY_ID, profile_id: 'member-1', status: 'signed_up',
      signed_up_at: '2026-11-16T12:00:00+00:00', cancelled_at: null, reason_incomplete: null,
      terms_version: 3, terms_accepted_at: '2026-11-16T12:00:00+00:00', decided_at: null, decided_by: null,
      created_at: '2026-11-16T12:00:00+00:00', updated_at: '2026-11-16T12:00:00+00:00',
    };

    it('joins with the terms version read, and returns the signup with it, without the member\'s ID', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: signupRow, error: null });

      await expect(createVolunteerService(fake.client).joinOpportunity(` ${OPPORTUNITY_ID.toUpperCase()} `, 3)).resolves.toEqual({
        id: 'signup-1', opportunityId: OPPORTUNITY_ID, status: 'signed_up', signedUpAt: signupRow.signed_up_at, cancelledAt: null,
        reasonIncomplete: null, termsVersion: 3, termsAcceptedAt: signupRow.terms_accepted_at, decidedAt: null,
      });
      expect(fake.rpc).toHaveBeenCalledWith('join_volunteer_opportunity', { p_opportunity_id: OPPORTUNITY_ID, p_terms_version: 3 });
    });

    it('says when it\'s full, closed, not available, or its terms have changed', async () => {
      const cases: [string, string, RegExp][] = [
        ['GL001', 'CAPACITY_REACHED', /This opportunity is full/],
        ['55000', 'INVALID_STATE_TRANSITION', /Signups for this opportunity are closed/],
        ['42501', 'FORBIDDEN', /isn't available to join/],
        ['GL002', 'CONFLICT', /changed the terms since you opened this opportunity\. Review them, then sign up again/],
      ];
      for (const [dbCode, code, message] of cases) {
        const fake = createFakeSupabaseClient();
        fake.rpc.mockResolvedValue({ data: null, error: { code: dbCode, message: 'from the database' } });
        await expect(createVolunteerService(fake.client).joinOpportunity(OPPORTUNITY_ID, 1)).rejects.toMatchObject({ code, message });
      }
    });

    it('refuses a bad opportunity ID or terms version before calling Supabase', async () => {
      const fake = createFakeSupabaseClient();
      const service = createVolunteerService(fake.client);
      await expect(service.joinOpportunity('opportunity-1', 1)).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
      for (const version of [0, -1, 1.5, Number.NaN]) {
        await expect(service.joinOpportunity(OPPORTUNITY_ID, version)).rejects.toMatchObject({
          code: 'VALIDATION_FAILED', fieldErrors: { termsVersion: 'Terms version is not valid.' },
        });
      }
      expect(fake.rpc).not.toHaveBeenCalled();
    });
  });

  describe('withdrawSignup', () => {
    const SIGNUP_ID = '2b8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a36';

    it('withdraws and returns the cancelled signup', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: { id: SIGNUP_ID, volunteer_opportunity_id: OPPORTUNITY_ID, status: 'cancelled', signed_up_at: '2026-11-16T12:00:00+00:00', cancelled_at: '2026-11-17T09:00:00+00:00' },
        error: null,
      });
      await expect(createVolunteerService(fake.client).withdrawSignup(SIGNUP_ID)).resolves.toMatchObject({
        status: 'cancelled', cancelledAt: '2026-11-17T09:00:00+00:00',
      });
      expect(fake.rpc).toHaveBeenCalledWith('withdraw_volunteer_signup', { p_signup_id: SIGNUP_ID });
    });

    it('says why it can\'t withdraw', async () => {
      const late = createFakeSupabaseClient();
      late.rpc.mockResolvedValue({ data: null, error: { code: '55000', message: 'This opportunity has already started' } });
      await expect(createVolunteerService(late.client).withdrawSignup(SIGNUP_ID)).rejects.toMatchObject({
        code: 'INVALID_STATE_TRANSITION',
        message: expect.stringMatching(/can't withdraw once the opportunity has started/),
      });

      const cancelled = createFakeSupabaseClient();
      cancelled.rpc.mockResolvedValue({ data: null, error: { code: '55000', message: 'The farm cancelled this opportunity' } });
      await expect(createVolunteerService(cancelled.client).withdrawSignup(SIGNUP_ID)).rejects.toMatchObject({
        code: 'INVALID_STATE_TRANSITION',
        message: expect.stringMatching(/cancelled the opportunity/),
      });

      const other = createFakeSupabaseClient();
      other.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Signup not found' } });
      await expect(createVolunteerService(other.client).withdrawSignup(SIGNUP_ID)).rejects.toMatchObject({
        code: 'FORBIDDEN', message: "This signup couldn't be found.",
      });
    });
  });

  describe('listMySignups', () => {
    const SIGNUP_FARM_ID = '3c8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a37';
    function signup(index: number, extra: Record<string, unknown> = {}) {
      return {
        id: `${String(index).padStart(8, '0')}-4c1d-4e6f-9a7b-2d5c8e1f0a34`,
        status: 'signed_up',
        signed_up_at: '2026-11-16T12:00:00+00:00',
        reason_incomplete: null,
        opportunity_id: OPPORTUNITY_ID,
        title: `Workday ${index}`,
        start_at: '2099-01-01T16:00:00.123456+00:00',
        end_at: '2099-01-01T19:00:00.123456+00:00',
        opportunity_status: 'accepting_volunteers',
        token_amt: 25,
        farm_name: 'Fern Valley Farm',
        farm_city: 'Salinas',
        farm_state: 'California',
        farm_time_zone: 'America/Los_Angeles',
        terms_version: 1,
        terms_accepted_at: '2026-11-16T12:00:00+00:00',
        decided_at: null,
        farm_public_id: SIGNUP_FARM_ID,
        ...extra,
      };
    }

    it('gives the terms version each signup accepted, and when the farm decided', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: [signup(1, { status: 'complete', terms_version: 2, token_amt: 15, decided_at: '2026-11-17T20:00:00+00:00' })],
        error: null,
      });
      const [item] = (await createVolunteerService(fake.client).listMySignups()).signups;
      expect(item).toMatchObject({
        standing: 'completed', termsVersion: 2, termsAcceptedAt: '2026-11-16T12:00:00+00:00', decidedAt: '2026-11-17T20:00:00+00:00',
        opportunity: { tokenAmount: 15 },
      });
    });

    it('maps each signup with where it stands for the member', async () => {
      const fake = createFakeSupabaseClient();
      const past = { start_at: '2020-01-01T16:00:00+00:00', end_at: '2020-01-01T19:00:00+00:00' };
      fake.rpc.mockResolvedValue({
        data: [
          signup(1),
          signup(2, past),
          signup(3, { ...past, status: 'complete' }),
          signup(4, { ...past, status: 'incomplete', reason_incomplete: 'Left early.' }),
        ],
        error: null,
      });

      const page = await createVolunteerService(fake.client).listMySignups();

      expect(fake.rpc).toHaveBeenCalledWith('my_volunteer_signups', { p_limit: 51, p_before_start_at: undefined, p_before_id: undefined });
      expect(page.signups.map((item) => item.standing)).toEqual(['upcoming', 'awaiting_confirmation', 'completed', 'not_completed']);
      expect(page.signups[0]).toMatchObject({
        opportunity: { id: OPPORTUNITY_ID, title: 'Workday 1', tokenAmount: 25, status: 'accepting_volunteers' },
        farm: { publicId: SIGNUP_FARM_ID, name: 'Fern Valley Farm', city: 'Salinas', state: 'California', timeZone: 'America/Los_Angeles' },
      });
      expect(page.signups[3].reasonIncomplete).toBe('Left early.');
      expect(page.signups[0].opportunity).toMatchObject({ cancelledAt: null, cancelledReason: null });
      expect(page.nextBefore).toBeNull();
    });

    it('shows a signup on an opportunity the farm cancelled as cancelled by the farm, with the reason', async () => {
      const fake = createFakeSupabaseClient();
      const cancelled = {
        opportunity_status: 'not_accepting_volunteers',
        opportunity_cancelled_at: '2026-11-17T21:00:00+00:00',
        opportunity_cancelled_reason: 'Rain all week.',
      };
      fake.rpc.mockResolvedValue({
        data: [
          signup(1, cancelled),
          // Its end passing doesn't make it awaiting confirmation.
          signup(2, { ...cancelled, opportunity_cancelled_reason: null, start_at: '2020-01-01T16:00:00+00:00', end_at: '2020-01-01T19:00:00+00:00' }),
        ],
        error: null,
      });

      const page = await createVolunteerService(fake.client).listMySignups();

      expect(page.signups.map((item) => item.standing)).toEqual(['cancelled_by_farm', 'cancelled_by_farm']);
      expect(page.signups[0].opportunity).toMatchObject({ cancelledAt: '2026-11-17T21:00:00+00:00', cancelledReason: 'Rain all week.' });
      expect(page.signups[1].opportunity.cancelledReason).toBeNull();
    });

    it('returns a cursor that resumes after the last signup on a full page', async () => {
      const first = createFakeSupabaseClient();
      first.rpc.mockResolvedValue({ data: Array.from({ length: 51 }, (_, i) => signup(i + 1)), error: null });
      const page = await createVolunteerService(first.client).listMySignups();
      expect(page.signups).toHaveLength(50);

      const second = createFakeSupabaseClient();
      second.rpc.mockResolvedValue({ data: [], error: null });
      await createVolunteerService(second.client).listMySignups({ before: page.nextBefore! });
      expect(second.rpc).toHaveBeenCalledWith('my_volunteer_signups', {
        p_limit: 51, p_before_start_at: signup(50).start_at, p_before_id: signup(50).id,
      });
    });
  });

  describe('findOpportunities', () => {
    const FARM_PUBLIC_ID = '3c8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a37';
    function found(index: number, extra: Record<string, unknown> = {}) {
      return {
        id: `${String(index).padStart(8, '0')}-5c1d-4e6f-9a7b-2d5c8e1f0a34`,
        title: `Workday ${index}`,
        description: null,
        start_at: '2099-01-01T16:00:00.123456+00:00',
        end_at: '2099-01-01T19:00:00.123456+00:00',
        token_amt: 20,
        capacity: 2,
        spots_left: 1,
        is_full: false,
        completion_requirements: null,
        safety_info: 'Closed shoes.',
        accessibility_features: ['wheelchair_accessible', 'unknown'],
        accessibility_info: null,
        farm_public_id: FARM_PUBLIC_ID,
        farm_name: 'Fern Valley Farm',
        farm_city: 'Salinas',
        farm_state: 'California',
        farm_time_zone: 'America/Los_Angeles',
        terms_version: 4,
        my_signup_id: null,
        ...extra,
      };
    }

    it('maps each opportunity with its farm, the spots left, and the caller\'s own signup', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: [found(1, { spots_left: 0, is_full: true, my_signup_id: 'signup-1' }), found(2)], error: null });

      const page = await createVolunteerService(fake.client).findOpportunities();

      expect(fake.rpc).toHaveBeenCalledWith('list_volunteer_opportunities', {
        p_farm_public_id: undefined, p_limit: 21, p_after_start_at: undefined, p_after_id: undefined,
      });
      expect(page.nextAfter).toBeNull();
      expect(page.opportunities[0]).toMatchObject({
        title: 'Workday 1', tokenAmount: 20, capacity: 2, spotsLeft: 0, full: true, mySignupId: 'signup-1', termsVersion: 4,
        safetyInfo: 'Closed shoes.', accessibilityFeatures: ['wheelchair_accessible'],
        farm: { publicId: FARM_PUBLIC_ID, name: 'Fern Valley Farm', city: 'Salinas', state: 'California', timeZone: 'America/Los_Angeles' },
      });
      expect(page.opportunities[1]).toMatchObject({ spotsLeft: 1, full: false, mySignupId: null });
    });

    it('narrows to one farm, and pages with a cursor that resumes after the last opportunity', async () => {
      const first = createFakeSupabaseClient();
      first.rpc.mockResolvedValue({ data: Array.from({ length: 21 }, (_, i) => found(i + 1)), error: null });
      const page = await createVolunteerService(first.client).findOpportunities({ farmPublicId: FARM_PUBLIC_ID.toUpperCase() });
      expect(page.opportunities).toHaveLength(20);
      expect(first.rpc).toHaveBeenCalledWith('list_volunteer_opportunities', expect.objectContaining({ p_farm_public_id: FARM_PUBLIC_ID }));

      const second = createFakeSupabaseClient();
      second.rpc.mockResolvedValue({ data: [], error: null });
      await createVolunteerService(second.client).findOpportunities({ after: page.nextAfter! });
      expect(second.rpc).toHaveBeenCalledWith('list_volunteer_opportunities', {
        p_farm_public_id: undefined, p_limit: 21, p_after_start_at: found(20).start_at, p_after_id: found(20).id,
      });
    });

    it('refuses a bad farm ID or cursor before calling Supabase', async () => {
      const fake = createFakeSupabaseClient();
      const service = createVolunteerService(fake.client);
      await expect(service.findOpportunities({ farmPublicId: 'farm-1' })).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
      await expect(service.findOpportunities({ after: 'nope' })).rejects.toMatchObject({ fieldErrors: { after: expect.any(String) } });
      expect(fake.rpc).not.toHaveBeenCalled();
    });
  });

  describe('completeSignup and markSignupIncomplete', () => {
    const SIGNUP_ID = '4d8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a38';
    const marked = (status: string, reason: string | null = null) => ({
      id: SIGNUP_ID, volunteer_opportunity_id: OPPORTUNITY_ID, status, signed_up_at: '2026-11-16T12:00:00+00:00',
      cancelled_at: null, reason_incomplete: reason,
    });

    it('marks a volunteer complete', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: marked('complete'), error: null });
      await expect(createVolunteerService(fake.client).completeSignup(SIGNUP_ID)).resolves.toMatchObject({ status: 'complete', reasonIncomplete: null });
      expect(fake.rpc).toHaveBeenCalledWith('verify_volunteer_completion', { p_signup_id: SIGNUP_ID, p_outcome: 'complete' });
    });

    it('marks a volunteer incomplete with a trimmed reason', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: marked('incomplete', 'Left early.'), error: null });
      await expect(createVolunteerService(fake.client).markSignupIncomplete(SIGNUP_ID, '  Left early.  ')).resolves.toMatchObject({
        status: 'incomplete', reasonIncomplete: 'Left early.',
      });
      expect(fake.rpc).toHaveBeenCalledWith('verify_volunteer_completion', { p_signup_id: SIGNUP_ID, p_outcome: 'incomplete', p_reason: 'Left early.' });
    });

    it('needs a reason of at most 500 characters, before calling Supabase', async () => {
      const fake = createFakeSupabaseClient();
      const service = createVolunteerService(fake.client);
      await expect(service.markSignupIncomplete(SIGNUP_ID, '   ')).rejects.toMatchObject({ fieldErrors: { reason: expect.stringMatching(/volunteer will see it/) } });
      await expect(service.markSignupIncomplete(SIGNUP_ID, 'x'.repeat(501))).rejects.toMatchObject({ fieldErrors: { reason: expect.any(String) } });
      await expect(service.completeSignup('signup-1')).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
      expect(fake.rpc).not.toHaveBeenCalled();
    });

    it('says a decision is final, in the database\'s words, either way', async () => {
      for (const message of ["This volunteer is already marked incomplete, and that's final", "This volunteer is already marked complete, and that's final"]) {
        const fake = createFakeSupabaseClient();
        fake.rpc.mockResolvedValue({ data: null, error: { code: '55000', message } });
        await expect(createVolunteerService(fake.client).completeSignup(SIGNUP_ID)).rejects.toMatchObject({
          code: 'INVALID_STATE_TRANSITION', message: `${message}.`,
        });
      }
    });

    it('returns when the farm decided', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: { ...marked('complete'), terms_version: 1, terms_accepted_at: '2026-11-16T12:00:00+00:00', decided_at: '2026-11-17T20:00:00+00:00' },
        error: null,
      });
      await expect(createVolunteerService(fake.client).completeSignup(SIGNUP_ID)).resolves.toMatchObject({
        decidedAt: '2026-11-17T20:00:00+00:00', termsVersion: 1,
      });
    });

    it('says which rule stops it, in the database\'s words', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: null, error: { code: '55000', message: "The opportunity hasn't started yet, so volunteers can't be marked" } });
      await expect(createVolunteerService(fake.client).completeSignup(SIGNUP_ID)).rejects.toMatchObject({
        code: 'INVALID_STATE_TRANSITION',
        message: "The opportunity hasn't started yet, so volunteers can't be marked.",
      });

      const other = createFakeSupabaseClient();
      other.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Signup not found' } });
      await expect(createVolunteerService(other.client).completeSignup(SIGNUP_ID)).rejects.toMatchObject({
        code: 'FORBIDDEN', message: "This signup couldn't be found.",
      });
    });
  });

  describe('listOpportunityVolunteers', () => {
    it('lists each volunteer\'s name and status for the farm', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: [{
          signup_id: 'signup-1', name: 'Ana Volunteer', status: 'complete', signed_up_at: '2026-11-16T12:00:00+00:00',
          terms_version: 2, terms_accepted_at: '2026-11-16T12:00:00+00:00', decided_at: '2026-11-17T20:00:00+00:00',
        }],
        error: null,
      });
      await expect(createVolunteerService(fake.client).listOpportunityVolunteers(OPPORTUNITY_ID)).resolves.toEqual([
        {
          signupId: 'signup-1', name: 'Ana Volunteer', status: 'complete', signedUpAt: '2026-11-16T12:00:00+00:00',
          termsVersion: 2, termsAcceptedAt: '2026-11-16T12:00:00+00:00', decidedAt: '2026-11-17T20:00:00+00:00',
        },
      ]);
      expect(fake.rpc).toHaveBeenCalledWith('opportunity_volunteers', { p_opportunity_id: OPPORTUNITY_ID });
    });

    it('reports another farm\'s opportunity as not found', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Opportunity not found' } });
      await expect(createVolunteerService(fake.client).listOpportunityVolunteers(OPPORTUNITY_ID)).rejects.toMatchObject({
        code: 'FORBIDDEN', message: "This opportunity couldn't be found.",
      });
    });
  });

  describe('getOpportunityTerms', () => {
    const terms = {
      volunteer_opportunity_id: OPPORTUNITY_ID, version: 2, start_at: '2099-01-01T16:00:00+00:00', end_at: '2099-01-01T19:00:00+00:00',
      token_amt: 20, completion_requirements: 'Stay the whole shift.', safety_info: 'Gloves.',
      accessibility_features: ['outdoor_terrain', 'unknown'], accessibility_info: null, created_at: '2026-11-16T12:00:00+00:00',
    };

    it('reads one version of an opportunity\'s terms', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: terms, error: null });
      await expect(createVolunteerService(fake.client).getOpportunityTerms(OPPORTUNITY_ID.toUpperCase(), 2)).resolves.toEqual({
        opportunityId: OPPORTUNITY_ID, version: 2, startAt: terms.start_at, endAt: terms.end_at, tokenAmount: 20,
        completionRequirements: 'Stay the whole shift.', safetyInfo: 'Gloves.', accessibilityFeatures: ['outdoor_terrain'],
        accessibilityInfo: null, createdAt: terms.created_at,
      });
      expect(fake.rpc).toHaveBeenCalledWith('volunteer_opportunity_terms_version', { p_opportunity_id: OPPORTUNITY_ID, p_version: 2 });
    });

    it('reports a version the caller can\'t read as not found, and refuses a bad one before calling', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Terms not found' } });
      const service = createVolunteerService(fake.client);
      await expect(service.getOpportunityTerms(OPPORTUNITY_ID, 1)).rejects.toMatchObject({ code: 'FORBIDDEN', message: "These terms couldn't be found." });
      await expect(service.getOpportunityTerms(OPPORTUNITY_ID, 0)).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
      expect(fake.rpc).toHaveBeenCalledTimes(1);
    });
  });

  describe('deleteOpportunity', () => {
    it('deletes an opportunity nobody signed up for', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.select.mockResolvedValueOnce({ data: [{ id: OPPORTUNITY_ID }], error: null });
      await expect(createVolunteerService(fake.client).deleteOpportunity(OPPORTUNITY_ID)).resolves.toBeUndefined();
      expect(fake.query.delete).toHaveBeenCalled();
      expect(fake.query.eq).toHaveBeenCalledWith('id', OPPORTUNITY_ID);
    });

    it('says to stop accepting volunteers instead once anyone has signed up', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.select.mockResolvedValueOnce({ data: null, error: { code: '55000', message: 'People have signed up' } });
      await expect(createVolunteerService(fake.client).deleteOpportunity(OPPORTUNITY_ID)).rejects.toMatchObject({
        code: 'INVALID_STATE_TRANSITION',
        message: expect.stringMatching(/Stop accepting volunteers instead/),
      });
    });

    it('reports nothing deleted as not found', async () => {
      const fake = createFakeSupabaseClient();
      fake.query.select.mockResolvedValueOnce({ data: [], error: null });
      await expect(createVolunteerService(fake.client).deleteOpportunity(OPPORTUNITY_ID)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    });
  });
});
