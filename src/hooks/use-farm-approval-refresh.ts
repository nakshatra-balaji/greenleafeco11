import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/hooks/use-auth';
import { getMyFarm as defaultGetMyFarm } from '@/services/farm-service';

/**
 * Picks up an administrator's approval without signing out (admin and
 * volunteering plan entry 1.3). The app otherwise reads the farm once, at
 * sign-in.
 *
 * While the signed-in farm is waiting for approval, this reads the farm again
 * whenever the screen comes into view and whenever the app returns to the
 * foreground. Approval is one-way, so it stops once the farm is approved.
 *
 * Only the approval is taken from what it reads, so a farm edit saved in the
 * meantime isn't replaced by an older copy.
 */
export function useFarmApprovalRefresh(getMyFarm: typeof defaultGetMyFarm = defaultGetMyFarm): void {
  const { farm, setFarm } = useAuth();
  const latest = useRef(farm);
  useEffect(() => {
    latest.current = farm;
  }, [farm]);

  const waiting = !!farm && !farm.approval_status;

  const check = useCallback(() => {
    getMyFarm().then(
      (fresh) => {
        const current = latest.current;
        if (!fresh?.approval_status || !current || current.id !== fresh.id || current.approval_status) return;
        setFarm({ ...current, approval_status: true, approved_at: fresh.approved_at });
      },
      // A failed check changes nothing; the next focus or return tries again.
      () => {},
    );
  }, [getMyFarm, setFarm]);

  useFocusEffect(
    useCallback(() => {
      if (waiting) check();
    }, [waiting, check]),
  );

  useEffect(() => {
    if (!waiting) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, [waiting, check]);
}
