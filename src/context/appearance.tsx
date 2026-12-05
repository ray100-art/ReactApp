import { createContext, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { DarkColors, LightColors, type Palette } from '@/constants/colors';
import { getAppearance, getServerAppearance, saveAppearance, subscribeAppearance, type AppearanceMode } from '@/lib/appearance-storage';
export type { AppearanceMode } from '@/lib/appearance-storage';

const AppearanceContext = createContext<{
  mode: AppearanceMode; isDark: boolean; colors: Palette;
  setMode: (mode: AppearanceMode) => void; storageError: string;
} | null>(null);

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const mode = useSyncExternalStore(subscribeAppearance, getAppearance, getServerAppearance);
  const [storageError, setStorageError] = useState('');
  const isDark = mode === 'dark' || (mode === 'system' && system === 'dark');
  function setMode(next: AppearanceMode) {
    setStorageError(saveAppearance(next) ? '' : 'Appearance changed, but could not be saved on this device.');
  }
  return <AppearanceContext.Provider value={{ mode, isDark, colors: isDark ? DarkColors : LightColors, setMode, storageError }}>{children}</AppearanceContext.Provider>;
}
export function useAppearance() {
  const value = useContext(AppearanceContext);
  if (!value) throw new Error('AppearanceProvider is missing');
  return value;
}
export function useThemedStyles<T>(createStyles: (colors: Palette) => T): T {
  const { colors } = useAppearance();
  return useMemo(() => createStyles(colors), [colors, createStyles]);
}
