import { createContext, useContext, useState, type ReactNode } from 'react';

// What every screen can read or call
type AuthContextValue = {
  isSignedIn: boolean;
  signIn: () => void;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

// Wraps the whole app (see src/app/_layout.tsx) and remembers whether the user is signed in.
// For now this lives only in memory: closing the app signs you out.
// Later we'll connect a real sign-in service here.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [isSignedIn, setIsSignedIn] = useState(false);

  const value: AuthContextValue = {
    isSignedIn,
    signIn: () => setIsSignedIn(true),
    signOut: () => setIsSignedIn(false),
  };

  return <AuthContext value={value}>{children}</AuthContext>;
}

// Any screen can call useAuth() to get isSignedIn, signIn and signOut
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return context;
}
