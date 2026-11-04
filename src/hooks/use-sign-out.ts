import { useState } from 'react';

import { useAuth } from '@/hooks/use-auth';

/** Signs out through the signed-in state; the routing rules then return to Landing. */
export function useSignOut() {
  const { signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (signingOut) return;
    setSigningOut(true);
    setError(null);
    try {
      await signOut();
    } catch {
      setError('Unable to sign out. Please try again.');
      setSigningOut(false);
    }
  }

  return { signingOut, error, signOut: run };
}
