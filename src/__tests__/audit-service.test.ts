import {
  AUDIT_EVENTS_PAGE_SIZE,
  auditEventTitle,
  auditFieldLabel,
  createAuditService,
  type AuditEvent,
  type AuditEventFilters,
  type AuditEventType,
  type AuditRowChange,
  type AuditSubjectKind,
} from '@/services/audit-service';
import { createFakeSupabaseClient } from '@/test-utils/fake-supabase';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

// Audit log plan step 2: the audit service over admin_audit_events()
// (api.md §6.17).

const ADMIN_ID = '0a0a0a0a-3c1d-4e6f-9a7b-2d5c8e1f0a34';
const FARM_ID = '0f8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a34';
const SUBMISSION_ID = '05050505-3c1d-4e6f-9a7b-2d5c8e1f0a34';

function eventRow(index: number, extra: Record<string, unknown> = {}) {
  return {
    event_id: `${String(index).padStart(8, '0')}-3c1d-4e6f-9a7b-2d5c8e1f0a34`,
    event_type: 'farms',
    // Microseconds, as the database sends them.
    occurred_at: `2026-11-17T10:00:${String(59 - (index % 60)).padStart(2, '0')}.654321+00:00`,
    actor_id: ADMIN_ID,
    actor_name: 'Ada Admin',
    actor_role: 'admin',
    subject_kind: 'farm',
    subject_id: FARM_ID,
    subject_name: 'Willow Creek Orchard',
    farm_id: FARM_ID,
    farm_name: 'Willow Creek Orchard',
    member_id: null,
    member_name: null,
    changes: [
      {
        table: 'farms',
        action: 'update',
        label: null,
        fields: [
          { name: 'approval_status', private: false, old: false, new: true },
          { name: 'contact_phone', private: true },
        ],
      },
    ],
    total_count: 42,
    ...extra,
  };
}

describe('auditService', () => {
  describe('listAuditEvents', () => {
    it('maps the events and passes the filters, asking for one more than a page', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: [eventRow(1)], error: null });

      const page = await createAuditService(fake.client).listAuditEvents({
        types: ['farms', 'reviews'],
        search: '  willow ',
        from: '2026-10-18T00:00:00.000Z',
        to: '2026-11-18T00:00:00.000Z',
      });

      expect(fake.rpc).toHaveBeenCalledWith('admin_audit_events', {
        p_types: ['farms', 'reviews'],
        p_search: 'willow',
        p_from: '2026-10-18T00:00:00.000Z',
        p_to: '2026-11-18T00:00:00.000Z',
        p_limit: AUDIT_EVENTS_PAGE_SIZE + 1,
        p_before_at: undefined,
        p_before_id: undefined,
      });
      expect(page.total).toBe(42);
      expect(page.nextAfter).toBeNull();
      expect(page.events).toEqual([
        {
          id: eventRow(1).event_id,
          type: 'farms',
          title: 'Farm approved',
          occurredAt: '2026-11-17T10:00:58.654321+00:00',
          performedBy: { kind: 'user', id: ADMIN_ID, name: 'Ada Admin', role: 'admin' },
          subject: { kind: 'farm', id: FARM_ID, name: 'Willow Creek Orchard' },
          farm: { id: FARM_ID, name: 'Willow Creek Orchard' },
          member: null,
          changes: [
            {
              table: 'farms',
              action: 'update',
              label: null,
              fields: [
                { field: 'approval_status', label: 'Approved', private: false, before: false, after: true },
                { field: 'contact_phone', label: 'Contact phone', private: true },
              ],
            },
          ],
          notes: null,
        },
      ]);
    });

    it('sends no type or search filter when none is chosen', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: [], error: null });

      const page = await createAuditService(fake.client).listAuditEvents({ types: [], search: '   ' });

      expect(fake.rpc).toHaveBeenCalledWith(
        'admin_audit_events',
        expect.objectContaining({ p_types: undefined, p_search: undefined, p_from: undefined, p_to: undefined }),
      );
      expect(page).toEqual({ events: [], total: 0, nextAfter: null });
    });

    it('returns a full page with a cursor that resumes exactly after its last event', async () => {
      const first = createFakeSupabaseClient();
      first.rpc.mockResolvedValue({
        data: Array.from({ length: AUDIT_EVENTS_PAGE_SIZE + 1 }, (_, index) => eventRow(index + 1)),
        error: null,
      });

      const page = await createAuditService(first.client).listAuditEvents();
      expect(page.events).toHaveLength(AUDIT_EVENTS_PAGE_SIZE);
      expect(page.nextAfter).not.toBeNull();

      const second = createFakeSupabaseClient();
      second.rpc.mockResolvedValue({ data: [], error: null });
      await createAuditService(second.client).listAuditEvents({ after: page.nextAfter! });

      const last = eventRow(AUDIT_EVENTS_PAGE_SIZE);
      expect(second.rpc).toHaveBeenCalledWith(
        'admin_audit_events',
        expect.objectContaining({ p_before_at: last.occurred_at, p_before_id: last.event_id }),
      );
    });

    it('names nobody for a change with no user, and marks a deleted account', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: [eventRow(1, { actor_id: null, actor_name: null }), eventRow(2, { actor_name: null })],
        error: null,
      });

      const { events } = await createAuditService(fake.client).listAuditEvents();

      expect(events.map((event) => event.performedBy)).toEqual([
        { kind: 'system' },
        { kind: 'deleted', id: ADMIN_ID },
      ]);
    });

    it('maps a volunteer and a reason', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({
        data: [
          eventRow(1, {
            event_type: 'volunteering',
            subject_kind: 'signup',
            subject_name: 'Harvest day',
            member_id: SUBMISSION_ID,
            member_name: null,
            changes: [
              {
                table: 'volunteer_signups',
                action: 'update',
                label: null,
                fields: [
                  { name: 'reason_incomplete', private: false, old: null, new: 'Left after an hour' },
                  { name: 'status', private: false, old: 'signed_up', new: 'incomplete' },
                ],
              },
            ],
          }),
        ],
        error: null,
      });

      const [event] = (await createAuditService(fake.client).listAuditEvents()).events;

      expect(event.title).toBe('Volunteer marked incomplete');
      expect(event.member).toEqual({ id: SUBMISSION_ID, name: null });
      expect(event.notes).toBe('Left after an hour');
    });

    it.each<[AuditEventFilters, string]>([
      [{ types: ['farms', 'weather' as AuditEventType] }, 'types'],
      [{ search: 'a'.repeat(101) }, 'search'],
      [{ from: 'yesterday' }, 'from'],
      [{ from: '2026-11-02T00:00:00Z', to: '2026-11-01T00:00:00Z' }, 'to'],
      [{ after: 'not-a-cursor' }, 'after'],
    ])('refuses %o before asking the database', async (filters, field) => {
      const fake = createFakeSupabaseClient();

      await expect(createAuditService(fake.client).listAuditEvents(filters)).rejects.toMatchObject({
        code: 'VALIDATION_FAILED',
        fieldErrors: { [field]: expect.any(String) },
      });
      expect(fake.rpc).not.toHaveBeenCalled();
    });

    it('passes on the database refusing a caller who isn’t an administrator', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Administrator account required' } });

      await expect(createAuditService(fake.client).listAuditEvents()).rejects.toMatchObject({ code: 'FORBIDDEN' });
    });
  });

  describe('getAuditEvent', () => {
    it('reads one event by its ID', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: [eventRow(1)], error: null });

      const event = await createAuditService(fake.client).getAuditEvent(` ${eventRow(1).event_id.toUpperCase()} `);

      expect(fake.rpc).toHaveBeenCalledWith('admin_audit_events', { p_event_id: eventRow(1).event_id });
      expect(event.title).toBe('Farm approved');
    });

    it('says so when there’s no such event', async () => {
      const fake = createFakeSupabaseClient();
      fake.rpc.mockResolvedValue({ data: [], error: null });

      await expect(createAuditService(fake.client).getAuditEvent(eventRow(1).event_id)).rejects.toMatchObject({
        code: 'NOT_FOUND',
      });
    });

    it('refuses an ID that isn’t one', async () => {
      const fake = createFakeSupabaseClient();

      await expect(createAuditService(fake.client).getAuditEvent('farm-1')).rejects.toMatchObject({
        code: 'VALIDATION_FAILED',
      });
      expect(fake.rpc).not.toHaveBeenCalled();
    });
  });
});

describe('auditEventTitle', () => {
  function change(
    table: string,
    action: AuditRowChange['action'],
    fields: Record<string, [unknown, unknown]> = {},
  ): AuditRowChange {
    return {
      table,
      action,
      label: null,
      fields: Object.entries(fields).map(([field, [before, after]]) => ({
        field,
        label: field,
        private: false,
        before,
        after,
      })),
    };
  }

  function title(
    type: AuditEventType,
    changes: AuditRowChange[],
    subjectKind: AuditSubjectKind,
    performedBy: AuditEvent['performedBy'] = { kind: 'user', id: ADMIN_ID, name: 'Ada Admin', role: 'admin' },
    subjectId = FARM_ID,
  ) {
    return auditEventTitle({ type, changes, performedBy, subject: { kind: subjectKind, id: subjectId, name: null } });
  }

  const self = { kind: 'user' as const, id: FARM_ID, name: 'Fern Farmer', role: 'farm' as const };

  it.each<[string, AuditEventType, AuditRowChange[], AuditSubjectKind, AuditEvent['performedBy']?]>([
    ['Signed up', 'accounts', [change('profiles', 'create'), change('consents', 'create')], 'profile', self],
    ['Account created', 'accounts', [change('profiles', 'create')], 'profile'],
    ['Role changed', 'accounts', [change('profiles', 'update', { role: ['community_member', 'reviewer'] })], 'profile'],
    ['Name changed', 'accounts', [change('profiles', 'update', { name: ['Fern', 'Fern Farmer'] })], 'profile'],
    ['Account deleted', 'accounts', [change('profiles', 'delete'), change('consents', 'delete')], 'profile'],
    ['Invitation sent', 'invitations', [change('invitations', 'create')], 'invitation'],
    ['Reviewing turned off', 'accounts', [change('profiles', 'update', { disabled_at: [null, '2026-11-17T21:00:00Z'] })], 'profile'],
    ['Reviewing turned on', 'accounts', [change('profiles', 'update', { disabled_at: ['2026-11-17T21:00:00Z', null] })], 'profile'],
    ['Invitation revoked', 'invitations', [change('invitations', 'update', { revoked_at: [null, '2026-11-17T21:00:00Z'] })], 'invitation'],
    ['Invitation accepted', 'invitations', [change('invitations', 'update', { accepted_at: [null, '2026-11-17'] })], 'invitation'],
    ['Invitation re-sent', 'invitations', [change('invitations', 'update', { expires_at: ['2026-11-16', '2026-11-18'] })], 'invitation'],
    ['Invitation changed', 'invitations', [change('invitations', 'update', { expires_at: ['2026-11-18', '2026-11-16'] })], 'invitation', { kind: 'system' }],
    ['Farm created', 'farms', [change('farms', 'create')], 'farm'],
    ['Farm approved', 'farms', [change('farms', 'update', { approval_status: [false, true] })], 'farm'],
    ['Farm approval removed', 'farms', [change('farms', 'update', { approval_status: [true, false] })], 'farm'],
    ['Farm setup finished', 'farms', [change('farms', 'update', { setup_at: [null, '2026-11-17'] })], 'farm'],
    ['Farm listed', 'farms', [change('farms', 'update', { listed_status: [false, true] })], 'farm'],
    ['Farm unlisted', 'farms', [change('farms', 'update', { listed_status: [true, false] })], 'farm'],
    ['Farm details changed', 'farms', [change('farms', 'update', { description: ['Old', 'New'] })], 'farm'],
    ['Product added', 'products', [change('products', 'create')], 'product'],
    ['Product deleted', 'products', [change('products', 'delete')], 'product'],
    ['Badge type added', 'criteria', [change('badge_types', 'create')], 'badge_type'],
    ['Badge type turned off', 'criteria', [change('badge_types', 'update', { active: [true, false] })], 'badge_type'],
    ['Badge type edited', 'criteria', [change('badge_types', 'update', { name: ['Soil', 'Soil Health'] })], 'badge_type'],
    ['Criterion added', 'criteria', [change('criteria', 'create'), change('evidence_fields', 'create')], 'criterion'],
    ['Criterion turned on', 'criteria', [change('criteria', 'update', { active: [false, true] })], 'criterion'],
    ['Criterion edited', 'criteria', [change('evidence_fields', 'delete'), change('evidence_fields', 'create')], 'criterion'],
    ['Evidence draft started', 'evidence', [change('evidence_submissions', 'create', { status: [null, 'draft'] })], 'submission'],
    ['Evidence submitted', 'evidence', [change('evidence_submissions', 'update', { status: ['draft', 'submitted'] })], 'submission'],
    ['Evidence answers saved', 'evidence', [change('evidence_submission_fields', 'update', { text_value: ['a', 'b'] })], 'submission'],
    ['Evidence files changed', 'evidence', [change('evidence_submission_fields', 'update', { path: [null, 'x'] })], 'submission'],
    ['Evidence summary edited', 'evidence', [change('evidence_submissions', 'update', { summary: ['a', 'b'] })], 'submission'],
    ['Review started', 'reviews', [change('review_decisions', 'create', { decision: [null, 'in_progress'] })], 'submission'],
    ['Evidence approved', 'reviews', [change('review_decisions', 'create', { decision: [null, 'approved'] })], 'submission'],
    ['Evidence submitted', 'evidence', [change('evidence_submissions', 'create', { status: [null, 'submitted'] })], 'submission'],
    ['Review released', 'reviews', [change('review_decisions', 'delete')], 'submission'],
    ['Evidence approved', 'reviews', [change('review_decisions', 'update', { decision: ['in_progress', 'approved'] }), change('evidence_submissions', 'update', { status: ['submitted', 'approved'] })], 'submission'],
    ['Evidence rejected', 'reviews', [change('review_decisions', 'update', { decision: ['in_progress', 'rejected'] })], 'submission'],
    ['Clarification requested', 'reviews', [change('review_decisions', 'update', { decision: ['in_progress', 'requires_clarification'] })], 'submission'],
    ['Badge issued', 'badges', [change('badges', 'create'), change('badge_submissions', 'create')], 'badge'],
    ['Badge renewed', 'badges', [change('badges', 'update', { expires_at: ['2026-11-01', '2027-11-17'] })], 'badge'],
    ['Badge revoked', 'badges', [change('badges', 'update', { status: ['valid', 'revoked'], revoked_reason: [null, 'Misleading'] })], 'badge'],
    ['Badge revoked', 'badges', [change('badges', 'update', { status: ['valid', 'revoked'] }), change('badge_status_changes', 'create', { to_status: [null, 'revoked'] })], 'badge'],
    ['Badge expired early', 'badges', [change('badges', 'update', { expires_at: ['2027-11-17', '2026-11-17'] }), change('badge_status_changes', 'create', { to_status: [null, 'expired'], reason: [null, 'Ended'] })], 'badge'],
    ['Opportunity posted', 'volunteering', [change('volunteer_opportunities', 'create')], 'opportunity'],
    ['Opportunity closed to volunteers', 'volunteering', [change('volunteer_opportunities', 'update', { status: ['accepting_volunteers', 'not_accepting_volunteers'] })], 'opportunity'],
    ['Opportunity cancelled', 'volunteering', [change('volunteer_opportunities', 'update', { status: ['accepting_volunteers', 'not_accepting_volunteers'], cancelled_at: [null, '2026-11-17T21:00:00+00:00'], cancelled_reason: [null, 'Rain all week.'] })], 'opportunity'],
    ['Opportunity cancelled', 'volunteering', [change('volunteer_opportunities', 'update', { cancelled_at: [null, '2026-11-17T21:00:00+00:00'] })], 'opportunity'],
    ['Opportunity edited', 'volunteering', [change('volunteer_opportunities', 'update', { title: ['Harvest', 'Harvest day'] })], 'opportunity'],
    ['Opportunity terms changed', 'volunteering', [change('volunteer_opportunities', 'update', { safety_info: ['Gloves', 'Hats'], terms_version: [1, 2] }), change('volunteer_opportunity_terms', 'create')], 'opportunity'],
    ['Opportunity posted', 'volunteering', [change('volunteer_opportunities', 'create'), change('volunteer_opportunity_terms', 'create')], 'opportunity'],
    ['Volunteer signed up', 'volunteering', [change('volunteer_signups', 'create')], 'signup'],
    ['Volunteer withdrew', 'volunteering', [change('volunteer_signups', 'update', { status: ['signed_up', 'cancelled'] })], 'signup'],
    ['Volunteer marked complete', 'volunteering', [change('volunteer_signups', 'update', { status: ['signed_up', 'complete'] })], 'signup'],
    ['Volunteer signed up again', 'volunteering', [change('volunteer_signups', 'update', { status: ['cancelled', 'signed_up'] })], 'signup'],
    ['Tokens credited', 'tokens', [change('token_transactions', 'create', { kind: [null, 'credit'], amount: [null, 25] })], 'token'],
    ['Token record deleted', 'tokens', [change('token_transactions', 'delete')], 'token'],
    ['Tokens exchanged', 'tokens', [change('token_transactions', 'create', { kind: [null, 'exchange'], amount: [null, -3] })], 'token'],
    ['Redemption handed over', 'tokens', [change('redemption_handovers', 'create', { handed_over_at: [null, '2026-12-08T15:00:00Z'] })], 'token'],
    // A rest parameter, since a fifth named one would be taken for Jest's
    // `done` callback on the rows that leave it out.
  ])('%s', (expected, type, changes, subjectKind, ...actor) => {
    const performedBy = actor[0];
    const subjectId = performedBy?.kind === 'user' && performedBy.id === FARM_ID ? FARM_ID : SUBMISSION_ID;
    expect(title(type, changes, subjectKind, performedBy, subjectId)).toBe(expected);
  });
});

describe('auditFieldLabel', () => {
  it('names columns for people, by table where it matters', () => {
    expect(auditFieldLabel('evidence_submission_fields', 'description')).toBe('Caption');
    expect(auditFieldLabel('farms', 'description')).toBe('Bio');
    expect(auditFieldLabel('criteria', 'description')).toBe('Description');
    expect(auditFieldLabel('farms', 'approval_status')).toBe('Approved');
    expect(auditFieldLabel('farms', 'contact_email')).toBe('Contact email');
  });
});
