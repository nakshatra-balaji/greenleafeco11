import { useCallback, useEffect, useRef, useState } from 'react';

import { auditRangeFrom, DEFAULT_AUDIT_DATE_RANGE, type AuditDateRange } from '@/constants/audit-events';
import { isAppError } from '@/services/errors';
import {
  getAuditEvent,
  listAuditEvents,
  type AuditEvent,
  type AuditEventType,
} from '@/services/audit-service';

// The audit log screens' data (audit log plan step 3). Screens render what
// these return and never call the service themselves.

/** How long typing pauses before the search runs. */
export const AUDIT_SEARCH_DELAY_MS = 300;

export interface AuditLogFilters {
  type: AuditEventType | 'all';
  range: AuditDateRange;
  query: string;
}

export type AuditLogState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | {
      status: 'ready';
      events: AuditEvent[];
      total: number;
      /** Null after the last page. */
      nextAfter: string | null;
      loadingMore: boolean;
      loadMoreError: string | null;
    };

function messageOf(error: unknown, fallback: string): string {
  return isAppError(error) ? error.message : fallback;
}

export function useAuditLog() {
  const [filters, setFilters] = useState<AuditLogFilters>({ type: 'all', range: DEFAULT_AUDIT_DATE_RANGE, query: '' });
  const [search, setSearch] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<AuditLogState>({ status: 'loading' });
  // Each load gets a number, so an older response can't replace a newer one.
  const latest = useRef(0);
  // Later pages keep the first page's range, so the list doesn't shift under them.
  const from = useRef<string | undefined>(undefined);

  // Each change shows loading where it's made, so the load below only fetches.
  useEffect(() => {
    const next = filters.query.trim();
    const timer = setTimeout(() => {
      if (next === search) return;
      setState({ status: 'loading' });
      setSearch(next);
    }, AUDIT_SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [filters.query, search]);

  useEffect(() => {
    const load = ++latest.current;
    from.current = auditRangeFrom(filters.range);
    listAuditEvents({
      types: filters.type === 'all' ? [] : [filters.type],
      search,
      from: from.current,
    }).then(
      (page) => {
        if (load === latest.current) {
          setState({ status: 'ready', events: page.events, total: page.total, nextAfter: page.nextAfter, loadingMore: false, loadMoreError: null });
        }
      },
      (error) => {
        if (load === latest.current) setState({ status: 'error', message: messageOf(error, 'The audit log could not be loaded.') });
      },
    );
  }, [filters.type, filters.range, search, attempt]);

  const loadMore = useCallback(() => {
    if (state.status !== 'ready' || !state.nextAfter || state.loadingMore) return;
    const load = latest.current;
    const after = state.nextAfter;
    setState({ ...state, loadingMore: true, loadMoreError: null });
    listAuditEvents({ types: filters.type === 'all' ? [] : [filters.type], search, from: from.current, after }).then(
      (page) => {
        if (load !== latest.current) return;
        setState((current) =>
          current.status === 'ready'
            ? { ...current, events: [...current.events, ...page.events], nextAfter: page.nextAfter, loadingMore: false }
            : current,
        );
      },
      (error) => {
        if (load !== latest.current) return;
        setState((current) =>
          current.status === 'ready'
            ? { ...current, loadingMore: false, loadMoreError: messageOf(error, 'More events could not be loaded.') }
            : current,
        );
      },
    );
  }, [filters.type, search, state]);

  return {
    filters,
    state,
    setType: (type: AuditLogFilters['type']) => {
      if (type === filters.type) return;
      setState({ status: 'loading' });
      setFilters((current) => ({ ...current, type }));
    },
    setRange: (range: AuditDateRange) => {
      if (range === filters.range) return;
      setState({ status: 'loading' });
      setFilters((current) => ({ ...current, range }));
    },
    setQuery: (query: string) => setFilters((current) => ({ ...current, query })),
    // TODO: a Refresh button (remaining work plan, section 4). Like retry, but it
    // keeps the current rows on screen until the new first page arrives.
    retry: () => {
      setState({ status: 'loading' });
      setAttempt((value) => value + 1);
    },
    loadMore,
  };
}

export type AuditEventState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; event: AuditEvent };

export function useAuditEvent(eventId: string | undefined) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<AuditEventState>({ status: 'loading' });

  useEffect(() => {
    if (!eventId) return;
    let active = true;
    getAuditEvent(eventId).then(
      (event) => { if (active) setState({ status: 'ready', event }); },
      (error) => { if (active) setState({ status: 'error', message: messageOf(error, 'This event could not be loaded.') }); },
    );
    return () => { active = false; };
  }, [eventId, attempt]);

  return {
    state: eventId ? state : ({ status: 'error', message: "This event can't be found." } as const),
    retry: () => {
      setState({ status: 'loading' });
      setAttempt((value) => value + 1);
    },
  };
}
