import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthColors } from '@/components/auth/theme';
import { BottomTabInset, MaxContentWidth } from '@/constants/theme';

// The frame every signed-in tab screen sits in:
// safe area at the top, scrolling, and room at the bottom so the
// tab bar never covers the last item.
export function AppScreen({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.inner}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: AuthColors.inputBg,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 20,
    // On the web the tab bar floats across the top of the page
    paddingTop: Platform.OS === 'web' ? 96 : 16,
    paddingBottom: BottomTabInset + 32,
  },
  inner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: 24,
  },
});
