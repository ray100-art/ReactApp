import { router, useLocalSearchParams, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth, type User } from '@/context/auth';

import { TextLink } from './buttons';
import { AppColors } from '@/constants/colors';

// Go back to the login screen. If there's nothing to go back to
// (e.g. the app was opened straight on this screen), replace it with Login.
export function goBackToLogin() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/login');
  }
}

// Login and Sign up can be opened with ?returnTo=/checkout (e.g. from the cart).
// This signs the user in and then takes them there, instead of to Home.
export function useSignInAndReturn() {
  const { signIn } = useAuth();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();

  // Only follow paths inside this app ("/checkout"), never full web addresses
  const safeReturnTo = returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : undefined;

  function signInAndReturn(user: User) {
    signIn(user);
    if (safeReturnTo) {
      router.replace(safeReturnTo as Href);
    }
  }

  return { signInAndReturn, returnTo: safeReturnTo };
}

// The frame every sign-in screen sits in:
// safe area + keyboard handling + scrolling + optional back arrow.
export function AuthScreen({
  children,
  showBack = false,
}: {
  children: ReactNode;
  showBack?: boolean;
}) {
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {showBack && (
          <View style={styles.topBar}>
            <Pressable
              onPress={goBackToLogin}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}>
              <Text style={styles.backIcon}>←</Text>
            </Pressable>
          </View>
        )}
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// Big title + grey subtitle at the top of each screen
export function AuthHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View style={styles.header}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
  );
}

// "Don't have an account? Sign up" style line at the bottom
export function AuthFooter({
  text,
  linkTitle,
  onPress,
}: {
  text: string;
  linkTitle: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.footer}>
      <Text style={styles.footerText}>{text} </Text>
      <TextLink title={linkTitle} onPress={onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: AppColors.white,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonPressed: {
    backgroundColor: AppColors.inputBg,
  },
  backIcon: {
    fontSize: 24,
    color: AppColors.text,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  header: {
    gap: 6,
    marginBottom: 32,
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
    color: AppColors.text,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 22,
    color: AppColors.textMuted,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 32,
  },
  footerText: {
    fontSize: 14,
    color: AppColors.textMuted,
  },
});
