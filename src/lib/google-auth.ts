import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { supabase } from './supabase';

export async function signInWithGoogle(returnTo?: string): Promise<{ error?: string; signedIn?: boolean }> {
  const safeReturnTo = returnTo?.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/';
  const redirectTo = Platform.OS === 'web'
    ? new URL(safeReturnTo, window.location.origin).toString()
    : Linking.createURL('login');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: Platform.OS !== 'web' },
  });
  if (error) return { error: 'Google sign-in is unavailable right now. Please sign in with your email.' };
  if (Platform.OS === 'web') return {};
  if (!data.url) return { error: 'Google sign-in could not start. Please try again.' };

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return {};
  const callback = new URL(result.url);
  const params = new URLSearchParams(callback.hash.slice(1));
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (!accessToken || !refreshToken) {
    return { error: 'Google sign-in was not completed. Please try again.' };
  }
  const { error: sessionError } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });
  return sessionError
    ? { error: 'Your Google session could not be saved. Please try again.' }
    : { signedIn: true };
}
