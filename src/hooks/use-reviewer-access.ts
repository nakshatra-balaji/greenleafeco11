import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getMyReviewerAccess } from '@/services/profile-service';

/**
 * Whether an administrator has turned the signed-in reviewer's access off
 * (admin and volunteering plan entry 8.4), checked whenever the reviewer home
 * comes into view. A failed check counts as on: the database refuses every
 * review either way, so the home only loses its explanation.
 */
export function useMyReviewerAccessOff(): boolean {
  const [off, setOff] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let current = true;
      getMyReviewerAccess().then(
        (access) => { if (current) setOff(access.disabled); },
        () => { if (current) setOff(false); },
      );
      return () => { current = false; };
    }, []),
  );

  return off;
}
