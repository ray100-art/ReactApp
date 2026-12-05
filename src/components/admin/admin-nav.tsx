// The admin's web navigation, in forest green:
//   wide windows:   a sidebar with the four sections and "Back to shop"
//   narrow windows: a bottom bar like the phone app's tabs
// admin-tabs.web.tsx puts the real tab buttons inside; phones use
// admin-tabs.tsx (the system tab bar) instead.
import { Image } from 'expo-image';
import type { Href } from 'expo-router';
import type { TabListProps, TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, Text, View, type PressableProps } from 'react-native';

import { adminWebNav, SIDEBAR_WIDTH, space, radius, useAdminStyles, useAdminTheme, type AdminPalette } from '@/components/admin/theme';
import { goToShopHome } from '@/components/app-screen';
import { Icon, type IconName } from '@/components/icon';

const mark = require('@/assets/images/sokoni-mark.png');

// The four sections, in order. "/admin" opens admin/(tabs)/index; typed
// routes only list it as /admin/index, hence the cast.
export const ADMIN_SECTIONS: { name: string; href: Href; label: string; icon: IconName }[] = [
  { name: 'index', href: '/admin' as Href, label: 'Overview', icon: 'dashboard' },
  { name: 'orders', href: '/admin/orders', label: 'Orders', icon: 'receipt' },
  { name: 'products', href: '/admin/products', label: 'Products', icon: 'tag' },
  { name: 'more', href: '/admin/more', label: 'More', icon: 'more' },
];

type NavProps = TabListProps & { variant: 'side' | 'bottom' };

// The bar itself. Its children are the TabTriggers.
export function AdminNav({ children, style, variant, ...props }: NavProps) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();

  if (variant === 'bottom') {
    return (
      <View {...props} {...adminWebNav} style={[style, styles.bottom]} accessibilityRole="tablist">
        {children}
      </View>
    );
  }

  return (
    <View {...props} {...adminWebNav} style={[style, styles.side]}>
      <View style={styles.brand} accessible accessibilityRole="header" accessibilityLabel="Sokoni Admin">
        <Image source={mark} style={styles.mark} contentFit="contain" />
        <Text style={styles.brandName}>Sokoni</Text>
        <Text style={styles.brandTag}>Admin</Text>
      </View>
      <View style={styles.sideItems} accessibilityRole="tablist">{children}</View>
      <View style={styles.sideFooter}>
        <Pressable onPress={goToShopHome} accessibilityRole="link" accessibilityLabel="Back to the shop"
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
            styles.sideItem, hovered && styles.sideItemHover, pressed && styles.pressed,
          ]}>
          <Icon name="store" size={22} color={colors.navMuted} />
          <Text style={styles.sideText}>Back to shop</Text>
        </Pressable>
      </View>
    </View>
  );
}

// One section button. TabTrigger fills in isFocused and onPress.
export function AdminNavItem({
  isFocused, label, icon, variant, ...props
}: TabTriggerSlotProps & { label: string; icon: IconName; variant: 'side' | 'bottom' }) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  const color = isFocused ? colors.navText : colors.navMuted;

  return (
    <Pressable
      // The slot props include a ref typed for a View; Pressable accepts the rest as-is
      {...(props as PressableProps)}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!isFocused }}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => variant === 'side'
        ? [styles.sideItem, hovered && styles.sideItemHover, isFocused && styles.sideItemActive, pressed && styles.pressed]
        : [styles.bottomItem, pressed && styles.pressed]}>
      {variant === 'side' ? (
        <>
          {isFocused && <View style={styles.activeBar} />}
          <Icon name={icon} size={22} color={color} />
          <Text style={[styles.sideText, isFocused && styles.textActive]}>{label}</Text>
        </>
      ) : (
        <>
          <View style={[styles.bottomIcon, isFocused && styles.bottomIconActive]}>
            <Icon name={icon} size={22} color={color} />
          </View>
          <Text style={[styles.bottomText, isFocused && styles.textActive]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const createStyles = (colors: AdminPalette) => StyleSheet.create({
  pressed: { opacity: 0.75 },

  side: {
    width: SIDEBAR_WIDTH, height: '100%', backgroundColor: colors.nav,
    paddingHorizontal: space.md, paddingVertical: space.xl, gap: space.xl,
    borderRightWidth: 1, borderRightColor: colors.navBorder,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: space.sm },
  mark: { width: 32, height: 32, borderRadius: radius.sm },
  brandName: { fontSize: 20, fontWeight: '800', color: colors.navText, letterSpacing: -0.4 },
  brandTag: {
    fontSize: 12, fontWeight: '700', color: colors.nav, backgroundColor: colors.navAccent,
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, overflow: 'hidden',
  },
  sideItems: { gap: 4 },
  sideItem: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 46,
    paddingHorizontal: space.md, borderRadius: radius.md,
  },
  sideItemHover: { backgroundColor: colors.navActive },
  sideItemActive: { backgroundColor: colors.navActive },
  activeBar: {
    position: 'absolute', left: 0, top: 10, bottom: 10, width: 3, borderRadius: 2, backgroundColor: colors.navAccent,
  },
  sideText: { fontSize: 15, fontWeight: '500', color: colors.navMuted },
  textActive: { color: colors.navText, fontWeight: '700' },
  sideFooter: { marginTop: 'auto', borderTopWidth: 1, borderTopColor: colors.navBorder, paddingTop: space.md },

  bottom: {
    flexDirection: 'row', backgroundColor: colors.nav, borderTopWidth: 1, borderTopColor: colors.navBorder,
    paddingHorizontal: space.xs, paddingTop: 6, paddingBottom: 8,
  },
  bottomItem: { flex: 1, alignItems: 'center', gap: 2, minHeight: 56, justifyContent: 'center' },
  bottomIcon: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  bottomIconActive: { backgroundColor: colors.navIndicator },
  bottomText: { fontSize: 12, fontWeight: '500', color: colors.navMuted },
});
