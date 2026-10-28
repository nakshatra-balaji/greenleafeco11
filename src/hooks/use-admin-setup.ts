import { useEffect, useState } from 'react';

import { adminExists, onAuthChange } from '@/services/auth-service';

export type AdminSetupStatus = 'loading' | 'available' | 'closed' | 'signed-in' | 'error';

export function useAdminSetup() {
  const [status, setStatus] = useState<AdminSetupStatus>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let generation = 0;
    const subscription = onAuthChange((_event, session) => {
      const request = ++generation;
      if (session) {
        setStatus('signed-in');
        return;
      }
      setStatus('loading');
      void Promise.resolve().then(async () => {
        if (!active || request !== generation) return;
        try {
          const exists = await adminExists();
          if (active && request === generation) setStatus(exists ? 'closed' : 'available');
        } catch {
          if (active && request === generation) setStatus('error');
        }
      });
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [attempt]);

  return { status, retry: () => setAttempt((value) => value + 1) };
}
