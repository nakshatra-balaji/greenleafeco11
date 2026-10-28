import { useEffect, useRef, useState } from 'react';

import { onAuthChange, signOut } from '@/services/auth-service';
import { getCurrentProfile, type CurrentProfile } from '@/services/profile-service';

// Local bridge until the shared auth provider and onboarding guards are implemented.
export function useHomeAccount() {
  const [profile, setProfile] = useState<CurrentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const generation = useRef(0);

  useEffect(() => {
    let active = true;
    // Supabase emits INITIAL_SESSION for both restored and absent sessions.
    const subscription = onAuthChange((_event, session) => {
      const request = ++generation.current;
      setProfile(null);
      setError(null);
      setLoading(Boolean(session));
      if (!session) return;

      // Leave the auth callback before making another Supabase request.
      void Promise.resolve().then(async () => {
        if (!active || request !== generation.current) return;
        try {
          const result = await getCurrentProfile();
          if (active && request === generation.current) setProfile(result);
        } catch {
          if (active && request === generation.current) {
            setError('Unable to load your profile. Please try again.');
          }
        } finally {
          if (active && request === generation.current) setLoading(false);
        }
      });
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [attempt]);

  async function logout() {
    if (signingOut) return;
    setSigningOut(true);
    setError(null);
    try {
      await signOut();
      generation.current++;
      setProfile(null);
      setLoading(false);
    } catch {
      setError('Unable to sign out. Please try again.');
    } finally {
      setSigningOut(false);
    }
  }

  function retry() {
    setError(null);
    setLoading(true);
    setAttempt((value) => value + 1);
  }

  return { profile, loading, error, signingOut, logout, retry };
}
