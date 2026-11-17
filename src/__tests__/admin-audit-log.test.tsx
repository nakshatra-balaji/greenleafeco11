import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';

import { AdminAuditEventView } from '@/components/admin-audit-event-view';
import { AdminAuditLogView, type AdminAuditLogViewProps } from '@/components/admin-audit-log-view';
import { auditRangeFrom } from '@/constants/audit-events';
import { useAuditLog, type AuditLogFilters, type AuditLogState } from '@/hooks/use-audit-log';
import type { AuditEvent } from '@/services/audit-service';
import {
  auditActivitySummary,
  auditContextLine,
  auditFieldValue,
  auditRowHeading,
  auditStatusChange,
  formatAuditCardTime,
  formatAuditTimestamp,
  formatAuditValue,
} from '@/utils/audit-format';

// Audit log plan step 3: the Audit log tab, Log Detail, their wording, and
// the list's data.

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const mockListAuditEvents = jest.fn();
jest.mock('@/services/audit-service', () => ({
  ...jest.requireActual('@/services/audit-service'),
  listAuditEvents: (...args: unknown[]) => mockListAuditEvents(...args),
  getAuditEvent: jest.fn(),
}));

const FARM_ID = '0f8f4a52-3c1d-4e6f-9a7b-2d5c8e1f0a34';

function approval(extra: Partial<AuditEvent> = {}): AuditEvent {
  return {
    id: 'event-1',
    type: 'reviews',
    title: 'Evidence approved',
    occurredAt: '2026-11-17T09:15:00',
    performedBy: { kind: 'user', id: 'reviewer-1', name: 'Riley Reviewer', role: 'reviewer' },
    subject: { kind: 'submission', id: 'submission-1', name: 'Soil testing' },
    farm: { id: FARM_ID, name: 'Willow Creek Orchard' },
    member: null,
    changes: [
      {
        table: 'review_decisions',
        action: 'update',
        label: null,
        fields: [
          { field: 'decision', label: 'Decision', private: false, before: 'in_progress', after: 'approved' },
          { field: 'reason', label: 'Reason', private: false, before: null, after: 'Clear photos.' },
        ],
      },
      {
        table: 'evidence_submissions',
        action: 'update',
        label: null,
        fields: [{ field: 'status', label: 'Status', private: false, before: 'submitted', after: 'approved' }],
      },
    ],
    notes: 'Clear photos.',
    ...extra,
  };
}

const answers = approval({
  id: 'event-2',
  type: 'evidence',
  title: 'Evidence answers saved',
  performedBy: { kind: 'deleted', id: 'farm-1' },
  changes: [
    {
      table: 'evidence_submission_fields',
      action: 'update',
      label: 'What you did',
      fields: [{ field: 'text_value', label: 'Answer', private: true }],
    },
  ],
  notes: null,
});

const filters: AuditLogFilters = { type: 'all', range: 'month', query: '' };

function listProps(extra: Partial<AdminAuditLogViewProps> = {}): AdminAuditLogViewProps {
  return {
    filters,
    state: { status: 'ready', events: [approval(), answers], total: 12, nextAfter: 'cursor', loadingMore: false, loadMoreError: null },
    onTypeChange: jest.fn(),
    onRangeChange: jest.fn(),
    onQueryChange: jest.fn(),
    onRetry: jest.fn(),
    onLoadMore: jest.fn(),
    onOpenEvent: jest.fn(),
    onHome: jest.fn(),
    onCriteria: jest.fn(),
    ...extra,
  };
}

beforeEach(() => jest.clearAllMocks());

describe('Audit log tab', () => {
  it('lists events with their type, who acted, what it was about, and when', async () => {
    const props = listProps();
    await render(<AdminAuditLogView {...props} />);

    expect(screen.getByText('Evidence Review')).toBeOnTheScreen();
    expect(screen.getByText('Riley Reviewer')).toBeOnTheScreen();
    // Both events are about the same submission.
    expect(screen.getAllByText('Soil testing — Willow Creek Orchard')).toHaveLength(2);
    expect(screen.getByText('Deleted user')).toBeOnTheScreen();
    expect(screen.getByText('Showing 1–2 of 12 events')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Audit log' })).toBeSelected();

    await fireEvent.press(screen.getByRole('button', { name: /Evidence approved by Riley Reviewer/ }));
    expect(props.onOpenEvent).toHaveBeenCalledWith('event-1');
    await fireEvent.press(screen.getByRole('button', { name: 'Load more' }));
    expect(props.onLoadMore).toHaveBeenCalled();
  });

  it('filters by search, type, and date range', async () => {
    const props = listProps();
    await render(<AdminAuditLogView {...props} />);

    await fireEvent.changeText(screen.getByLabelText('Search the audit log'), 'willow');
    expect(props.onQueryChange).toHaveBeenCalledWith('willow');

    await fireEvent.press(screen.getByRole('button', { name: 'Event type: All types' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Badge Change' }));
    expect(props.onTypeChange).toHaveBeenCalledWith('badges');

    await fireEvent.press(screen.getByRole('button', { name: 'Date range: Last 30 days' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'All time' }));
    expect(props.onRangeChange).toHaveBeenCalledWith('all');
  });

  it('hides Load more after the last page and shows a failed page', async () => {
    const view = await render(
      <AdminAuditLogView {...listProps({ state: { status: 'ready', events: [approval()], total: 1, nextAfter: null, loadingMore: false, loadMoreError: null } })} />,
    );
    expect(screen.getByText('Showing 1–1 of 1 event')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();

    await view.rerender(
      <AdminAuditLogView {...listProps({ state: { status: 'ready', events: [approval()], total: 12, nextAfter: 'cursor', loadingMore: false, loadMoreError: 'Check your connection.' } })} />,
    );
    expect(screen.getByText('Check your connection.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
  });

  it('renders loading, failure, and empty states', async () => {
    const props = listProps({ state: { status: 'loading' } });
    const view = await render(<AdminAuditLogView {...props} />);
    expect(screen.getAllByLabelText('Loading event')).toHaveLength(3);

    await view.rerender(<AdminAuditLogView {...props} state={{ status: 'error', message: 'Administrator account required' }} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(props.onRetry).toHaveBeenCalled();

    const empty: AuditLogState = { status: 'ready', events: [], total: 0, nextAfter: null, loadingMore: false, loadMoreError: null };
    await view.rerender(<AdminAuditLogView {...props} state={empty} />);
    expect(screen.getByText('Nothing happened in this date range.')).toBeOnTheScreen();
    await view.rerender(<AdminAuditLogView {...props} state={empty} filters={{ ...filters, type: 'badges' }} />);
    expect(screen.getByText('Nothing matches these filters. Try another type, date range, or search.')).toBeOnTheScreen();
  });
});

describe('Log Detail', () => {
  it('shows the event, its status change, every change, and its notes', async () => {
    const onBack = jest.fn();
    await render(
      <AdminAuditEventView state={{ status: 'ready', event: approval() }} onBack={onBack} onRetry={jest.fn()} onHome={jest.fn()} onCriteria={jest.fn()} />,
    );

    expect(screen.getByText('Evidence Review')).toBeOnTheScreen();
    expect(screen.getByText('November 17, 2026 at 9:15 AM')).toBeOnTheScreen();
    expect(screen.getByText('Evidence approved')).toBeOnTheScreen();
    expect(screen.getByText('Riley Reviewer (Reviewer)')).toBeOnTheScreen();
    expect(screen.getByText('Soil testing')).toBeOnTheScreen();
    expect(screen.getByText('Willow Creek Orchard')).toBeOnTheScreen();
    expect(screen.getByText('In progress')).toBeOnTheScreen();
    expect(screen.getByText('Review — changed')).toBeOnTheScreen();
    expect(screen.getByText('In progress → Approved')).toBeOnTheScreen();
    expect(screen.getAllByText('Clear photos.').length).toBeGreaterThan(0);

    await fireEvent.press(screen.getByRole('link', { name: '‹ Back to audit log' }));
    expect(onBack).toHaveBeenCalled();
  });

  it('shows a private change without its value, and a deleted account by name', async () => {
    await render(
      <AdminAuditEventView state={{ status: 'ready', event: answers }} onBack={jest.fn()} onRetry={jest.fn()} onHome={jest.fn()} onCriteria={jest.fn()} />,
    );
    expect(screen.getByText('Deleted user')).toBeOnTheScreen();
    expect(screen.getByText('Answer · What you did — changed')).toBeOnTheScreen();
    expect(screen.getByText('Changed (private)')).toBeOnTheScreen();
    expect(screen.queryByText('Notes')).toBeNull();
  });

  it('renders loading and failure', async () => {
    const onRetry = jest.fn();
    const props = { onBack: jest.fn(), onRetry, onHome: jest.fn(), onCriteria: jest.fn() };
    const view = await render(<AdminAuditEventView {...props} state={{ status: 'loading' }} />);
    expect(screen.getByLabelText('Loading event')).toBeOnTheScreen();
    await view.rerender(<AdminAuditEventView {...props} state={{ status: 'error', message: "This event can't be found." }} />);
    expect(screen.getByText("This event can't be found.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });
});

describe('audit wording', () => {
  it('formats times and values for people', () => {
    expect(formatAuditCardTime('2026-09-27T09:15:00', new Date('2026-11-17T12:00:00'))).toBe('Sep 27, 9:15 AM');
    expect(formatAuditCardTime('2025-09-27T21:05:00', new Date('2026-11-17T12:00:00'))).toBe('Sep 27, 2025, 9:05 PM');
    expect(formatAuditTimestamp('2026-09-27T08:30:00')).toBe('September 27, 2026 at 8:30 AM');
    expect(formatAuditValue(null)).toBe('—');
    expect(formatAuditValue(true)).toBe('Yes');
    expect(formatAuditValue(25)).toBe('25');
    expect(formatAuditValue('not_accepting_volunteers')).toBe('Not accepting volunteers');
    expect(formatAuditValue('2026-03-04')).toBe('Mar 4, 2026');
    expect(formatAuditValue(['vegetables', 'Wild rice'])).toBe('Vegetables, Wild rice');
    expect(formatAuditValue('Soil Health')).toBe('Soil Health');
  });

  it('words a change by its action, and keeps private values out', () => {
    const field = { field: 'token_value', label: 'Token value', private: false, before: 3, after: 4 };
    expect(auditFieldValue(field, 'update')).toBe('3 → 4');
    expect(auditFieldValue(field, 'create')).toBe('4');
    expect(auditFieldValue(field, 'delete')).toBe('3');
    expect(auditFieldValue({ field: 'path', label: 'Files', private: true }, 'update')).toBe('Changed (private)');
    expect(auditFieldValue({ field: 'path', label: 'Files', private: true }, 'create')).toBe('Private');
    expect(auditRowHeading({ table: 'badge_submissions', action: 'create', label: 'Soil testing', fields: [] })).toBe(
      'Approval that earned it · Soil testing — added',
    );
  });

  it('describes what an event is about', () => {
    expect(auditContextLine(approval())).toBe('Soil testing — Willow Creek Orchard');
    expect(auditContextLine(approval({ subject: { kind: 'farm', id: FARM_ID, name: 'Willow Creek Orchard' } }))).toBe('Willow Creek Orchard');
    expect(
      auditContextLine(approval({ subject: { kind: 'signup', id: 's', name: 'Harvest day' }, member: { id: 'm', name: null } })),
    ).toBe('Harvest day — Willow Creek Orchard — Deleted user');
    expect(auditActivitySummary(approval())).toBe('Evidence approved · Soil testing');
    expect(auditStatusChange(approval())?.field).toBe('decision');
    expect(auditStatusChange(answers)).toBeNull();
  });
});

describe('useAuditLog', () => {
  function page(events: AuditEvent[], nextAfter: string | null = null) {
    return { events, total: 12, nextAfter };
  }

  it('opens on every type for the last 30 days, and the next page keeps that range', async () => {
    mockListAuditEvents.mockResolvedValueOnce(page([approval()], 'cursor-1')).mockResolvedValueOnce(page([answers]));
    const { result } = await renderHook(() => useAuditLog());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));

    const [first] = mockListAuditEvents.mock.calls[0];
    expect(first.types).toEqual([]);
    expect(Math.abs(Date.parse(first.from) - Date.parse(auditRangeFrom('month')!))).toBeLessThan(5000);

    await act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.state.status === 'ready' && result.current.state.events).toHaveLength(2));
    expect(mockListAuditEvents.mock.calls[1][0]).toEqual({ types: [], search: '', from: first.from, after: 'cursor-1' });
  });

  it('reloads for a type, a range, and a search once typing pauses', async () => {
    mockListAuditEvents.mockResolvedValue(page([approval()]));
    const { result } = await renderHook(() => useAuditLog());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));

    await act(() => result.current.setType('badges'));
    await waitFor(() => expect(mockListAuditEvents).toHaveBeenLastCalledWith(expect.objectContaining({ types: ['badges'] })));
    await act(() => result.current.setRange('all'));
    await waitFor(() => expect(mockListAuditEvents).toHaveBeenLastCalledWith(expect.objectContaining({ from: undefined })));

    const calls = mockListAuditEvents.mock.calls.length;
    await act(() => result.current.setQuery('  willow '));
    expect(mockListAuditEvents.mock.calls.length).toBe(calls);
    await waitFor(() => expect(mockListAuditEvents).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'willow' })));
  });

  it('shows a failure and loads again on retry', async () => {
    mockListAuditEvents.mockRejectedValueOnce({ code: 'UNAVAILABLE', message: 'Check your connection.', retryable: true });
    mockListAuditEvents.mockResolvedValueOnce(page([approval()]));
    const { result } = await renderHook(() => useAuditLog());
    await waitFor(() => expect(result.current.state).toEqual({ status: 'error', message: 'Check your connection.' }));

    await act(() => result.current.retry());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
  });
});
