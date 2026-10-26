import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

// Nothing to subscribe to: we only need to know whether we're on the client.
const subscribe = () => () => {};

/**
 * Web pages are first rendered statically (on the server), where the user's
 * color scheme is unknown. Report 'light' there and during hydration, then the
 * real scheme once running in the browser. useSyncExternalStore handles that
 * server/client switch without a setState-in-effect re-render.
 */
export function useColorScheme() {
  const isClient = useSyncExternalStore(
    subscribe,
    () => true, // in the browser
    () => false // during static rendering and hydration
  );
  const colorScheme = useRNColorScheme();

  return isClient ? colorScheme : 'light';
}
