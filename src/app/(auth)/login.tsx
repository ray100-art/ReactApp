import type { Palette } from '@/constants/colors';
import { useThemedStyles } from '@/context/appearance';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View, type TextInputInstance } from 'react-native';

import {
  AuthFooter,
  AuthScreen,
  FormError,
  useReturnAfterSignIn,
} from '@/components/auth/auth-screen';
import { GoogleButton, OrDivider, PrimaryButton, TextLink } from '@/components/auth/buttons';
import { SokoniLogo } from '@/components/brand';
import { TextField } from '@/components/auth/text-field';
import { useAuth } from '@/context/auth';
import { signInWithGoogle } from '@/lib/google-auth';
import { isValidEmail } from '@/utils/validation';

export default function LoginScreen() {
  const styles = useThemedStyles(createStyles);

  const { signIn } = useAuth();
  const { continueAfterSignIn, returnTo } = useReturnAfterSignIn();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [formError, setFormError] = useState(''); // e.g. "Wrong email or password"
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Lets the keyboard's "Next" key jump from email to password
  const passwordRef = useRef<TextInputInstance>(null);

  // The Sign in button only works once both fields have something in them
  const canSubmit = email.trim().length > 0 && password.length > 0;

  async function handleSignIn() {
    if (isSubmitting || isGoogleSubmitting || !canSubmit) return;
    if (!isValidEmail(email)) {
      setEmailError('Enter a valid email address, like name@example.com');
      return;
    }
    setFormError('');
    setIsSubmitting(true);
    try {
      const { error } = await signIn(email.trim(), password);
      if (error) {
        setFormError(error);
        return;
      }
      continueAfterSignIn();
    } catch {
      setFormError('We couldn’t sign you in. Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    if (isSubmitting || isGoogleSubmitting) return;
    setFormError('');
    setIsGoogleSubmitting(true);
    try {
      const result = await signInWithGoogle(returnTo);
      if (result.error) setFormError(result.error);
      else if (result.signedIn) continueAfterSignIn();
    } catch {
      setFormError('Google sign-in could not connect. Please try again.');
    } finally {
      setIsGoogleSubmitting(false);
    }
  }

  function openForgotPassword() {
    // Pass along what's already typed, so they don't have to type it again
    const typed = email.trim();
    router.push({ pathname: '/forgot-password', params: typed ? { email: typed } : {} });
  }

  return (
    // Show a back arrow when Login was opened from the shop (e.g. from the cart)
    <AuthScreen showBack={router.canGoBack()}>
      <View style={styles.container}>
        <View style={styles.logo}><SokoniLogo size={34} /></View>
        <Text style={styles.title} accessibilityRole="header">Sign in to Sokoni</Text>
        <Text style={styles.subtitle}>Welcome back. Enter your details below.</Text>
        <GoogleButton
          label="Continue with Google"
          onPress={handleGoogleSignIn}
          loading={isGoogleSubmitting}
          disabled={isSubmitting}
        />
        <OrDivider />
        <FormError message={formError} />
          <View style={styles.form}>
            <TextField
              label="Email address"
              placeholder="you@example.com"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                setEmailError(''); // clear the error as soon as they start fixing it
                setFormError('');
              }}
              error={emailError}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!isSubmitting && !isGoogleSubmitting}
              autoComplete="email"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              submitBehavior="submit"
            />

            <TextField
              ref={passwordRef}
              label="Password"
              labelAccessory={<TextLink title="Forgot password?" onPress={openForgotPassword} />}
              placeholder="Enter your password"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                setFormError('');
              }}
              isPassword
              autoCapitalize="none"
              autoCorrect={false}
              editable={!isSubmitting && !isGoogleSubmitting}
              autoComplete="password"
              returnKeyType="go"
              onSubmitEditing={() => canSubmit && handleSignIn()}
            />
          </View>

          <View style={styles.action}>
            <PrimaryButton
              title="Sign in"
              onPress={handleSignIn}
              disabled={!canSubmit || isGoogleSubmitting}
              loading={isSubmitting}
            />
          </View>

        <AuthFooter
          text="New to Sokoni?"
          linkTitle="Create an account"
          onPress={() => router.push({ pathname: '/signup', params: returnTo ? { returnTo } : {} })}
        />
      </View>
    </AuthScreen>
  );
}

const createStyles = (AppColors: Palette) => StyleSheet.create({
  container: { width: '100%', maxWidth: 400, alignSelf: 'center' },
  logo: { alignSelf: 'flex-start', marginBottom: 40 },
  title: { fontSize: 28, lineHeight: 36, fontWeight: '600', letterSpacing: -0.5, color: AppColors.text },
  subtitle: { fontSize: 15, lineHeight: 23, color: AppColors.textMuted, marginTop: 8, marginBottom: 28 },
  form: { gap: 20 },
  action: { marginTop: 24 },
});
