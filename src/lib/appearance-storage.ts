import { authStorage } from '@/lib/auth-storage';
export type AppearanceMode = 'light' | 'dark' | 'system';
const key = 'sokoni.appearance';
let current: AppearanceMode | undefined;
const listeners = new Set<() => void>();
export function getAppearance(): AppearanceMode {
  if (current) return current;
  try {
    const saved = authStorage.getItem(key);
    current = saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch { current = 'system'; }
  return current;
}
export function subscribeAppearance(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function saveAppearance(mode: AppearanceMode): boolean {
  current = mode;
  let saved = true;
  try { authStorage.setItem(key, mode); } catch { saved = false; }
  listeners.forEach(listener => listener());
  return saved;
}
export function getServerAppearance(): AppearanceMode { return 'system'; }
