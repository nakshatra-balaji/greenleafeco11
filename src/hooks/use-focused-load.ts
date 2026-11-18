import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import type { HomeData } from '@/hooks/use-role-home-data';
import { isAppError } from '@/services/errors';

export function messageOf(error: unknown, fallback: string): string {
  return isAppError(error) ? error.message : fallback;
}

/**
 * Loads when the screen comes into view, and again on `reload`; a null
 * `load` loads nothing (a sample shows instead). Each load gets a number, so
 * an older response can't replace a newer one. `reload` calls the loader
 * directly: the React Compiler memoizes callbacks by what they read, so a
 * counter that's only a dependency wouldn't make a load run again.
 */
export function useFocusedLoad<T>(load: (() => Promise<T>) | null, fallback: string) {
  const [state, setState] = useState<HomeData<T>>({ status: 'loading' });
  const latest = useRef(0);

  const run = useCallback(() => {
    const number = ++latest.current;
    if (!load) return number;
    load().then(
      (data) => {
        if (number === latest.current) setState({ status: 'ready', data, sample: false });
      },
      (error) => {
        if (number === latest.current) setState({ status: 'error', message: messageOf(error, fallback) });
      },
    );
    return number;
  }, [load, fallback]);

  useFocusEffect(
    useCallback(() => {
      const number = run();
      return () => {
        if (number === latest.current) latest.current += 1;
      };
    }, [run]),
  );

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    run();
  }, [run]);

  return { state, setState, run, reload, latest };
}
