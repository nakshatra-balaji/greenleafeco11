import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { listUsers, type AdminUser, type UserRole, type UserStatus } from '@/services/admin-service';
import { isAppError } from '@/services/errors';

// The Users tab's data (admin and volunteering plan entry 8.2). The screen
// renders what this returns and never calls the service itself.

/** How long typing pauses before the search runs, as on the audit log. */
export const USER_SEARCH_DELAY_MS = 300;

export interface AdminUsersFilters {
  role: UserRole | 'all';
  status: UserStatus | 'all';
  query: string;
}

export type AdminUsersState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | {
      status: 'ready';
      users: AdminUser[];
      total: number;
      /** Null after the last page. */
      nextAfter: string | null;
      loadingMore: boolean;
      loadMoreError: string | null;
    };

function messageOf(error: unknown, fallback: string): string {
  return isAppError(error) ? error.message : fallback;
}

/** `initialStatus` starts the list filtered to one status. */
export function useAdminUsers(initialStatus?: UserStatus) {
  const [filters, setFilters] = useState<AdminUsersFilters>({ role: 'all', status: initialStatus ?? 'all', query: '' });
  const [search, setSearch] = useState('');
  const [state, setState] = useState<AdminUsersState>({ status: 'loading' });
  // Each load gets a number, so an older response can't replace a newer one.
  const latest = useRef(0);

  // Each change shows loading where it's made, so the load below only fetches.
  useEffect(() => {
    const next = filters.query.trim();
    const timer = setTimeout(() => {
      if (next === search) return;
      setState({ status: 'loading' });
      setSearch(next);
    }, USER_SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [filters.query, search]);

  const role = filters.role === 'all' ? undefined : filters.role;
  const status = filters.status === 'all' ? undefined : filters.status;

  // Loads the first page and returns its number. Reload calls this directly:
  // the React Compiler memoizes callbacks by what they read, so a counter
  // that's only listed as a dependency wouldn't make the focus load run again.
  const loadFirstPage = useCallback(() => {
    const load = ++latest.current;
    listUsers({ search, role, status }).then(
      (page) => {
        if (load === latest.current) {
          setState({ status: 'ready', users: page.users, total: page.total, nextAfter: page.nextAfter, loadingMore: false, loadMoreError: null });
        }
      },
      (error) => {
        if (load === latest.current) setState({ status: 'error', message: messageOf(error, 'Users could not be loaded.') });
      },
    );
    return load;
  }, [search, role, status]);

  // Loads whenever the tab comes into view, so it's current after an invite.
  useFocusEffect(
    useCallback(() => {
      const load = loadFirstPage();
      return () => {
        if (load === latest.current) latest.current += 1;
      };
    }, [loadFirstPage]),
  );

  const loadMore = useCallback(() => {
    if (state.status !== 'ready' || !state.nextAfter || state.loadingMore) return;
    const load = latest.current;
    const after = state.nextAfter;
    setState({ ...state, loadingMore: true, loadMoreError: null });
    listUsers({ search, role, status, after }).then(
      (page) => {
        if (load !== latest.current) return;
        setState((current) =>
          current.status === 'ready'
            ? { ...current, users: [...current.users, ...page.users], nextAfter: page.nextAfter, loadingMore: false }
            : current,
        );
      },
      (error) => {
        if (load !== latest.current) return;
        setState((current) =>
          current.status === 'ready'
            ? { ...current, loadingMore: false, loadMoreError: messageOf(error, 'More users could not be loaded.') }
            : current,
        );
      },
    );
  }, [search, role, status, state]);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    loadFirstPage();
  }, [loadFirstPage]);

  return {
    filters,
    state,
    setRole: (next: AdminUsersFilters['role']) => {
      if (next === filters.role) return;
      setState({ status: 'loading' });
      setFilters((current) => ({ ...current, role: next }));
    },
    setStatus: (next: AdminUsersFilters['status']) => {
      if (next === filters.status) return;
      setState({ status: 'loading' });
      setFilters((current) => ({ ...current, status: next }));
    },
    setQuery: (query: string) => setFilters((current) => ({ ...current, query })),
    /** Loads the first page again, for Try again and after an action. */
    reload,
    loadMore,
  };
}
