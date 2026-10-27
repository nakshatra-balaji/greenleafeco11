import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import type { Database } from '@/types/database';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    'Missing Supabase settings. Copy .env.example to .env.local, fill it in, ' +
      'then restart with `npx expo start --clear`.'
  );
}

// On web, Expo Router first renders pages in Node, where there is no `window`
// and no browser storage. Skip session storage there; the browser takes over
// once the page loads.
const isServer = Platform.OS === 'web' && typeof window === 'undefined';

// The single Supabase client for the whole app.
// Import it with: import { supabase } from '@/lib/supabase';
// Never create a second client.
export const supabase = createClient<Database>(supabaseUrl, supabaseKey, {
  auth: {
    storage: isServer ? undefined : AsyncStorage, // keeps users signed in between launches
    autoRefreshToken: !isServer,
    persistSession: !isServer,
    detectSessionInUrl: false, // no browser redirects in a native app
  },
});

// Refresh the session only while the app is in the foreground.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
