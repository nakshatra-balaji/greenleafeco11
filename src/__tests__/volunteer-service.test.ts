import {
  createVolunteerService,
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
