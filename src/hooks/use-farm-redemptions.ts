import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { messageOf } from '@/hooks/use-focused-load';
import { type FarmRedemption, listFarmRedemptions, markRedemptionHandedOver } from '@/services/token-service';

/**
 * The farm's redemptions on its dashboard (api.md §6.23): the ones waiting
 * for pickup, or the ones already handed over, newest first. Marking one
 * handed over moves it out of the waiting list.
 */
export interface FarmRedemptionsResult {
  /** Which list is shown. */
  waiting: boolean;
  setWaiting: (waiting: boolean) => void;
  redemptions: FarmRedemption[];
  /** True while a page is loading. */
  loading: boolean;
  /** Why the last page couldn't load, or null. */
  error: string | null;
  /** Whether there's another page. */
  hasMore: boolean;
  loadMore: () => void;
  reload: () => void;
  /** Marks one handed over; resolves to why it couldn't be, or null. */
  markHandedOver: (exchangeId: string) => Promise<string | null>;
}

export function useFarmRedemptions(): FarmRedemptionsResult {
  const [waiting, setWaitingState] = useState(true);
  const [redemptions, setRedemptions] = useState<FarmRedemption[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Each load gets a number, so an older answer can't replace a newer one.
  const generation = useRef(0);

  const load = useCallback(async (list: boolean, before?: string) => {
    const request = ++generation.current;
    setLoading(true);
    setError(null);
    try {
      const page = await listFarmRedemptions({ waiting: list, before });
      if (request !== generation.current) return;
      setRedemptions((current) => (before ? [...current, ...page.redemptions] : page.redemptions));
      setNext(page.nextBefore);
    } catch (caught) {
      if (request === generation.current) setError(messageOf(caught, 'Your redemptions couldn’t be loaded.'));
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load(waiting);
      return () => {
        generation.current += 1;
      };
    }, [load, waiting]),
  );

  const setWaiting = useCallback((value: boolean) => {
    setRedemptions([]);
    setNext(null);
    setWaitingState(value);
  }, []);

  const loadMore = useCallback(() => {
    if (next && !loading) void load(waiting, next);
  }, [load, loading, next, waiting]);

  const reload = useCallback(() => void load(waiting), [load, waiting]);

  const markHandedOver = useCallback(
    async (exchangeId: string): Promise<string | null> => {
      try {
        const handedOverAt = await markRedemptionHandedOver(exchangeId);
        setRedemptions((current) =>
          waiting
            ? current.filter((entry) => entry.exchangeId !== exchangeId)
            : current.map((entry) => (entry.exchangeId === exchangeId ? { ...entry, handedOverAt } : entry)),
        );
        return null;
      } catch (caught) {
        return messageOf(caught, 'This couldn’t be marked handed over. Please try again.');
      }
    },
    [waiting],
  );

  return { waiting, setWaiting, redemptions, loading, error, hasMore: next !== null, loadMore, reload, markHandedOver };
}
