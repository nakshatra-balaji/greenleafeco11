import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { listFarmsAwaitingApproval, type FarmsAwaitingApprovalPage } from '@/services/admin-service';
import { isAppError } from '@/services/errors';

export type FarmApprovalQueue =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; page: FarmsAwaitingApprovalPage };

export function useFarmsAwaitingApproval() {
  const [queue, setQueue] = useState<FarmApprovalQueue>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => {
    setAttempt(value => value + 1);
  }, []);

  useFocusEffect(useCallback(() => {
    if (attempt > 0) setQueue({ status: 'loading' });
    let active = true;
    listFarmsAwaitingApproval().then(
      page => { if (active) setQueue({ status: 'ready', page }); },
      error => {
        if (active) setQueue({
          status: 'error',
          message: isAppError(error) ? error.message : 'The farm approval queue could not be loaded.',
        });
      },
    );
    return () => { active = false; };
  }, [attempt]));

  return { queue, reload };
}
