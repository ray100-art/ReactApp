// The frame every admin screen sits in: the sage page background, safe
// areas, scrolling, keyboard handling, and optionally
//   header: a full-width band at the top (the Overview's green header)
//   title:  a back-arrow bar for screens opened on top of the tabs
//   footer: a bar pinned to the bottom for the screen's main action
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { adminWebArea, space, useAdminLayout, useAdminStyles, useAdminTheme, type AdminPalette } from '@/components/admin/theme';
import { goBackOrHome } from '@/components/app-screen';
import { Icon } from '@/components/icon';
import { BottomTabInset } from '@/constants/theme';

type AdminScreenProps = {
  children: ReactNode;
  inTabs?: boolean; // the four tab screens leave room for the phone tab bar
  header?: ReactNode;
  title?: string;
  footer?: ReactNode;
};

export function AdminScreen({ children, inTabs = false, header, title, footer }: AdminScreenProps) {
  const styles = useAdminStyles(createStyles);
  const { isDark } = useAdminTheme();
  const insets = useSafeAreaInsets();
  const { pagePadding, maxWidth } = useAdminLayout();

  // Phones draw their tab bar over the bottom of the page; the web's sits beside or below it
  const bottomSpace = (inTabs && Platform.OS !== 'web' && !footer ? BottomTabInset : 0) + space.xxl;
  const width = { maxWidth, paddingHorizontal: pagePadding };

  return (
    <View style={styles.page} {...adminWebArea}>
      {/* Light status bar text on the green header and in dark mode */}
      <StatusBar style={header || isDark ? 'light' : 'dark'} />
      {/* The phone's status bar area: green above the header, otherwise page-coloured */}
      <View style={[{ height: title !== undefined ? 0 : insets.top }, header ? styles.topBrand : null]} />
      {title !== undefined && <BackBar title={title} topInset={insets.top} />}

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: bottomSpace }}>
          {header}
          <View style={styles.center}>
            <View style={[styles.inner, width]}>{children}</View>
          </View>
        </ScrollView>

        {footer && (
          <View style={[styles.footer, { paddingBottom: space.md + (inTabs ? 0 : insets.bottom) }]}>
            <View style={styles.center}>
              <View style={[styles.footerInner, width]}>{footer}</View>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

function BackBar({ title, topInset }: { title: string; topInset: number }) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  return (
    <View style={[styles.bar, { paddingTop: topInset + 4 }]}>
      <Pressable onPress={goBackOrHome} accessibilityRole="button" accessibilityLabel="Go back"
        style={({ pressed }) => [styles.back, pressed && styles.backPressed]}>
        <Icon name="back" size={22} color={colors.text} />
      </Pressable>
      <Text style={styles.barTitle} numberOfLines={1} accessibilityRole="header">{title}</Text>
      {/* Same width as the back button, so the title stays centred */}
      <View style={styles.back} />
    </View>
  );
}

const createStyles = (colors: AdminPalette) => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.pageBg },
  flex: { flex: 1 },
  topBrand: { backgroundColor: colors.nav },
  center: { alignItems: 'center' },
  inner: { width: '100%', gap: 28, paddingTop: space.xl },
  bar: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm, paddingBottom: 4,
    backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  backPressed: { backgroundColor: colors.neutralSoft },
  barTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: colors.text },
  footer: {
    paddingTop: space.md, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border,
  },
  footerInner: { width: '100%' },
});
