// Where Supabase keeps the signed-in session on phones (iOS and Android).
// Phones have no browser `localStorage`, so expo-sqlite provides one that
// saves to a small database on the device. That's what keeps people signed
// in after they close the app.
import 'expo-sqlite/localStorage/install';

export const authStorage = globalThis.localStorage;
