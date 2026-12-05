// The admin screens' colours, spacing and layout sizes, in one place.
// useAdminStyles works like the shop's useThemedStyles, but with the admin
// colours (light or dark, following the app's Appearance setting).
import { useMemo } from 'react';
import { Platform, useWindowDimensions, type ViewProps } from 'react-native';

import { AdminDarkColors, AdminLightColors, type AdminPalette } from '@/constants/admin-colors';
import { useAppearance } from '@/context/appearance';

export type { AdminPalette } from '@/constants/admin-colors';

// One spacing scale for every admin screen
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 14 } as const;

export const SIDEBAR_WIDTH = 248;
const SIDEBAR_FROM = 900; // web windows at least this wide get the sidebar
const MAX_CONTENT = 1180;

export function useAdminTheme() {
  const { isDark } = useAppearance();
  return { isDark, colors: isDark ? AdminDarkColors : AdminLightColors };
}

export function useAdminStyles<T>(createStyles: (colors: AdminPalette) => T): T {
  const { colors } = useAdminTheme();
  return useMemo(() => createStyles(colors), [colors, createStyles]);
}

// How much room the page has, so screens can pick one, two or four columns.
// Large text (the phone's text size setting) always gets one column.
export function useAdminLayout() {
  const { width, fontScale } = useWindowDimensions();
  const hasSidebar = Platform.OS === 'web' && width >= SIDEBAR_FROM;
  const pagePadding = hasSidebar ? space.xxl : space.lg;
  const contentWidth = Math.min(width - (hasSidebar ? SIDEBAR_WIDTH : 0) - pagePadding * 2, MAX_CONTENT);
  const largeText = fontScale > 1.3;
  return {
    hasSidebar,
    pagePadding,
    maxWidth: MAX_CONTENT,
    contentWidth,
    largeText,
    // Wide enough for aligned columns instead of stacked lines
    isWide: contentWidth >= 720 && !largeText,
  };
}

// Marks admin areas on the web so global.css can draw a clear focus ring
// around whatever the keyboard has focused (see [data-admin] there).
export const adminWebArea = (Platform.OS === 'web' ? { dataSet: { admin: 'page' } } : {}) as ViewProps;
export const adminWebNav = (Platform.OS === 'web' ? { dataSet: { admin: 'nav' } } : {}) as ViewProps;
