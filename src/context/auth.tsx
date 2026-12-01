import { createContext, useContext, useState, type ReactNode } from 'react';

// The signed-in person. Either field can be '' when we don't know it yet
// (e.g. after "Continue with Google" in demo mode, or a plain sign in).
export type User = {
  name: string;
  email: string;
};

// What every screen can read or call
type AuthContextValue = {
  user: User | null; // null = signed out
  isSignedIn: boolean;
  signIn: (user: User) => void;
  updateUser: (changes: Partial<User>) => void;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

// Wraps the whole app (see src/app/_layout.tsx) and remembers who is signed in.
// For now this lives only in memory: closing the app signs you out.
// Later we'll connect a real sign-in service here.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);

  const value: AuthContextValue = {
    user,
    isSignedIn: user !== null,
    signIn: (newUser) => setUser(newUser),
    updateUser: (changes) => setUser((current) => (current ? { ...current, ...changes } : current)),
    signOut: () => setUser(null),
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
