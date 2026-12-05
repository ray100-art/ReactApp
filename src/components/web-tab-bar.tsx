// The web top bar shared by the shop (app-tabs.web.tsx) and the admin
// (admin-tabs.web.tsx): the Sokoni logo, an optional label such as "Admin",
// and the tab buttons.
import type { TabListProps, TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, Text, View, type PressableProps } from 'react-native';

import { SokoniLogo } from '@/components/brand';
import type { Palette } from '@/constants/colors';
import { MaxContentWidth } from '@/constants/theme';
import { useThemedStyles } from '@/context/appearance';

export function WebTopBar({ children, style, label, ...props }: TabListProps & { label?: string }) {
  const styles = useThemedStyles(createStyles);

  return (
    <View {...props} style={[style, styles.bar]}>
      <View style={styles.inner}>
        <View style={styles.brand}>
          <SokoniLogo size={30} />
          {!!label && <Text style={styles.label}>{label}</Text>}
        </View>
        {children}
      </View>
    </View>
  );
}

export function WebTabButton({ children, isFocused, ...props }: TabTriggerSlotProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <Pressable
      // The slot props include a ref typed for a View; Pressable accepts the rest as-is
      {...(props as PressableProps)}
      style={({ pressed }) => [styles.tab, isFocused && styles.tabFocused, pressed && styles.pressed]}>
      <Text style={[styles.tabText, isFocused && styles.tabTextFocused]}>{children}</Text>
    </Pressable>
  );
}

const createStyles = (AppColors: Palette) => StyleSheet.create({
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: AppColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: AppColors.border,
  },
  inner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  brand: {
    marginRight: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: AppColors.link,
    backgroundColor: AppColors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
  },
  tabFocused: {
    backgroundColor: AppColors.primarySoft,
  },
  pressed: {
    opacity: 0.7,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: AppColors.label,
  },
  tabTextFocused: {
    fontWeight: '700',
    color: AppColors.link,
  },
});
