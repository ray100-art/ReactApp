import {
  Tabs,
  TabList,
  TabSlot,
  TabTrigger,
  type TabListProps,
  type TabTriggerSlotProps,
} from 'expo-router/ui';
import { Pressable, StyleSheet, Text, View, type PressableProps } from 'react-native';

import { SokoniLogo } from '@/components/brand';
import type { Palette } from '@/constants/colors';
import { useThemedStyles } from '@/context/appearance';
import { MaxContentWidth } from '@/constants/theme';
import { useCart } from '@/context/cart';

// The web tab bar: a white bar across the top with the Sokoni name and the tabs.
// The phone version is in app-tabs.tsx.
export default function AppTabs() {
  const { itemCount } = useCart();

  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      {/* The TabTriggers must be TabList's direct children (that's how it finds
          the tabs), so the bar's layout lives in TopBar, which wraps them. */}
      <TabList asChild>
        <TopBar>
          <TabTrigger name="index" href="/" asChild>
            <TabButton>Home</TabButton>
          </TabTrigger>
          <TabTrigger name="categories" href="/categories" asChild>
            <TabButton>Categories</TabButton>
          </TabTrigger>
          <TabTrigger name="cart" href="/cart" asChild>
            <TabButton>{itemCount > 0 ? `Cart (${itemCount})` : 'Cart'}</TabButton>
          </TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild>
            <TabButton>Account</TabButton>
          </TabTrigger>
        </TopBar>
      </TabList>
    </Tabs>
  );
}

function TopBar({ children, style, ...props }: TabListProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <View {...props} style={[style, styles.bar]}>
      <View style={styles.inner}>
        <View style={styles.brand}>
          <SokoniLogo size={30} />
        </View>
        {children}
      </View>
    </View>
  );
}

function TabButton({ children, isFocused, ...props }: TabTriggerSlotProps) {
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
