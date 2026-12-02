// The app's ONE connection to Supabase (our backend: database, accounts, photos).
// Every other file imports `supabase` from here.
//
// The two values come from .env.local (never committed to Git). Both are safe
// to ship inside the app: the "publishable" key only allows what our database
// rules (Row Level Security) allow. Never put the *secret* key in the app.
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { authStorage } from './auth-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// A clear message instead of a confusing crash if .env.local isn't filled in yet
export const isSupabaseConfigured = Boolean(
  supabaseUrl?.startsWith('https://') && supabasePublishableKey,
);

if (!isSupabaseConfigured) {
  console.warn(
    '[Sokoni] Supabase is not set up yet. Add EXPO_PUBLIC_SUPABASE_URL and ' +
      'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local, then restart `npx expo start`.',
  );
}

export const supabase = createClient(
  supabaseUrl ?? 'https://not-configured.supabase.co',
  supabasePublishableKey ?? 'not-configured',
  {
    auth: {
      storage: authStorage,
      autoRefreshToken: true, // keep the sign-in fresh in the background
      persistSession: true, // stay signed in after closing the app
      // Only the web has a page address that a sign-in link could return to
      detectSessionInUrl: Platform.OS === 'web',
    },
  },
);

// On phones, only refresh the sign-in while the app is open on screen.
// (Recommended by Supabase: it saves battery and avoids errors in the background.)
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
