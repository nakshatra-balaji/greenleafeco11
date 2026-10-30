import * as Linking from 'expo-linking';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';

/**
 * The address the app was opened with, kept from the moment it starts. A fresh
 * launch passes through the loading screen while the signed-in state loads, and
 * the routing rules then fall back to the first screen the person may see,
 * which drops the address they opened: for example, an invitation link's
 * /accept-invite#access_token=…. The accept screen can read the link's
 * fragment from here.
 */
const openedUrl: string | null = (() => {
  try {
    return Linking.getLinkingURL() || null;
  } catch {
    return null;
  }
})();

export function getOpenedUrl(): string | null {
  return openedUrl;
}

// The screen within the app the opened address points to, if it isn't the start.
// Handles web addresses, Expo Go's exp://host/--/path, and app-scheme links
// (greenleaf://path). The fragment (#…) isn't part of the route.
export function openedRoute(url: string | null): string | null {
  if (!url) {
    return null;
  }

  try {
    const parsed = new URL(url);
    let path: string;
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      path = parsed.pathname;
    } else if (parsed.pathname.includes('/--/')) {
      path = parsed.pathname.slice(parsed.pathname.indexOf('/--/') + 3);
    } else {
      path = `/${parsed.host}${parsed.pathname}`;
    }

    const route = `/${path.replace(/^\/+|\/+$/g, '')}`;
    if (route === '/' || route === '/loading') {
      return null;
    }

    return `${route}${parsed.search}`;
  } catch {
    return null;
  }
}

/**
 * Returns to the opened address once the signed-in state has loaded. If the
 * person may not see that screen, the routing rules redirect as usual.
 */
export function useReturnToOpenedRoute(loading: boolean) {
  const router = useRouter();
  const returned = useRef(false);
  const wasLoading = useRef(loading);

  useEffect(() => {
    if (loading) {
      wasLoading.current = true;
      return;
    }
    if (returned.current) {
      return;
    }

    returned.current = true;
    // Restoring a session can select the first protected screen (for example,
    // Farm Contact). A plain launch must restore the role-selection route too.
    const route = openedRoute(openedUrl) ?? (wasLoading.current ? '/' : null);
    if (route) {
      router.replace(route as Href);
    }
  }, [loading, router]);
}
