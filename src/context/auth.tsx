import type { AuthError, Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { supabase } from '@/lib/supabase';

// The signed-in person, as the screens see them
export type User = {
  id: string;
  name: string; // '' until they've told us
  email: string;
  phone?: string;
};

// Every auth action returns an error message to show, or nothing when it worked
export type AuthResult = { error?: string };

type AuthContextValue = {
  user: User | null; // null = signed out
  isSignedIn: boolean;
  isLoading: boolean; // true while we check for a saved sign-in at start-up
  isAdmin: boolean; // may use the admin screens (listed in the database's admins table)
  isCheckingAdmin: boolean; // true while we ask the database whether this account is an admin
  signUp: (name: string, email: string, password: string) => Promise<AuthResult & { needsEmailConfirmation?: boolean }>;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<AuthResult>;
  updateName: (name: string) => Promise<AuthResult>;
  updateProfile: (name: string, phone: string) => Promise<AuthResult>;
  sendPasswordReset: (email: string) => Promise<AuthResult>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

// Supabase's error messages, rewritten in plain words for shoppers
function friendlyError(error: AuthError | Error | null | undefined): string {
  if (!error) return '';
  const message = error.message.toLowerCase();
  const status = 'status' in error ? error.status : undefined;
  if (status === 429 || message.includes('rate limit')) {
    return 'Too many attempts. Please wait a few minutes and try again.';
  }
  if (message.includes('invalid login credentials')) return 'Wrong email or password.';
  if (message.includes('already registered') || message.includes('already exists')) {
    return 'An account with this email already exists. Sign in instead.';
  }
  if (message.includes('email not confirmed')) {
    return 'Please confirm your email first. Check your inbox for the link.';
  }
  if (message.includes('fetch') || message.includes('network')) {
    return "Couldn't connect. Check your internet connection and try again.";
  }
  return error.message;
}

// The name typed at sign-up is saved with the account, so it's there straight away
function userFromSession(session: Session | null): User | null {
  if (!session) return null;
  return {
    id: session.user.id,
    email: session.user.email ?? '',
    name: (session.user.user_metadata?.full_name as string | undefined) ?? '',
  };
}

// Wraps the whole app (see src/app/_layout.tsx). Accounts live in Supabase Auth;
// the sign-in is saved on the device so people stay signed in.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // Which account the admin answer is for, so a different account never inherits it
  const [adminCheck, setAdminCheck] = useState<{ userId: string; isAdmin: boolean } | null>(null);
  const userId = user?.id;

  // Ask the database whether this account is an admin. Only the database can
  // say yes, and it checks again on every admin action, so this only decides
  // whether to show the admin screens. Any problem (e.g. offline, or the admin
  // migration not run yet) means "not an admin".
  useEffect(() => {
    if (!userId) return;
    let active = true;
    Promise.resolve(supabase.rpc('is_admin'))
      .then(({ data, error }) => {
        if (active) setAdminCheck({ userId, isAdmin: !error && data === true });
      })
      .catch(() => {
        if (active) setAdminCheck({ userId, isAdmin: false });
      });
    return () => {
      active = false;
    };
  }, [userId]);

  // The profile (in our profiles table) has the latest name, e.g. after Edit profile
  async function loadProfileName(userId: string) {
    const { data } = await supabase.from('profiles').select('full_name, phone').eq('id', userId).maybeSingle();
    if (data) {
      setUser((current) => (current && current.id === userId ? { ...current, name: data.full_name, phone: data.phone ?? '' } : current));
    }
  }

  useEffect(() => {
    // 1. Is someone already signed in on this device?
    supabase.auth.getSession()
      .then(({ data }) => {
        const restored = userFromSession(data.session);
        setUser(restored);
        if (restored) loadProfileName(restored.id);
      })
      .catch(() => setUser(null)) // saved sign-in unreadable: start signed out
      .finally(() => setIsLoading(false));

    // 2. Keep up with sign-ins, sign-outs and expired sessions from now on
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser((current) => {
        const next = userFromSession(session);
        // Keep the name we already loaded if it's the same person
        if (next && current && current.id === next.id) return { ...next, name: current.name || next.name, phone: current.phone };
        return next;
      });
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function signUp(name: string, email: string, password: string) {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim() } }, // our database copies this into profiles
    });
    if (error) return { error: friendlyError(error) };
    if (!data.session) {
      // "Confirm email" is on in Supabase: they must click the link first
      return { needsEmailConfirmation: true };
    }
    setUser(userFromSession(data.session)); // update now, so the next screen already sees them signed in
    return {};
  }

  async function signIn(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { error: friendlyError(error) };
    const signedIn = userFromSession(data.session);
    setUser(signedIn);
    if (signedIn) loadProfileName(signedIn.id);
    return {};
  }

  async function stillSignedIn() {
    try {
      const { data } = await supabase.auth.getSession();
      return data.session !== null;
    } catch {
      return false; // the saved sign-in can't be read, so nothing keeps them signed in
    }
  }

  async function signOut() {
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      // A local sign-out clears this device's session before it tells the server,
      // so a failed server call (e.g. offline) still leaves the person signed out.
      if (error && (await stillSignedIn())) return { error: friendlyError(error) };
    } catch {
      if (await stillSignedIn()) return { error: "Couldn't sign out. Check your connection and try again." };
    }
    setUser(null);
    return {};
  }

  async function updateName(name: string) {
    if (!user) return { error: 'Please sign in again.' };
    const { error } = await supabase.from('profiles').update({ full_name: name.trim() }).eq('id', user.id);
    if (error) return { error: friendlyError(error) };
    setUser({ ...user, name: name.trim() });
    return {};
  }

  async function updateProfile(name: string, phone: string): Promise<AuthResult> {
    if (!user) return { error: 'Please sign in again.' };
    const fullName = name.trim();
    const contactPhone = phone.replace(/[\s()-]/g, '');
    if (fullName.length < 2 || fullName.length > 100) return { error: 'Use 2 to 100 characters for your name.' };
    if (contactPhone && !/^\+?[0-9]{10,15}$/.test(contactPhone)) return { error: 'Enter a valid phone number, including the country code if needed.' };
    const userId = user.id;
    try {
      const { data, error } = await supabase.from('profiles')
        .update({ full_name: fullName, phone: contactPhone || null })
        .eq('id', userId).select('full_name, phone').single();
      if (error) return { error: friendlyError(error) };
      setUser((current) => current?.id === userId ? { ...current, name: data.full_name, phone: data.phone ?? '' } : current);
      return {};
    } catch {
      return { error: "Couldn't save your details. Check your connection and try again." };
    }
  }

  async function sendPasswordReset(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    return error ? { error: friendlyError(error) } : {};
  }

  const value: AuthContextValue = {
    user,
    isSignedIn: user !== null,
    isLoading,
    isAdmin: !!userId && adminCheck?.userId === userId && adminCheck.isAdmin,
    isCheckingAdmin: !!userId && adminCheck?.userId !== userId,
    signUp,
    signIn,
    signOut,
    updateName,
    updateProfile,
    sendPasswordReset,
  };

  return <AuthContext value={value}>{children}</AuthContext>;
}

// Any screen can call useAuth() to get the user and the sign in/out functions
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return context;
}
