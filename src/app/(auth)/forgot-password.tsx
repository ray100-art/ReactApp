import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AuthHeader, AuthScreen, FormError, goBackToLogin } from '@/components/auth/auth-screen';
import { PrimaryButton, TextLink } from '@/components/auth/buttons';
import { TextField } from '@/components/auth/text-field';
import type { Palette } from '@/constants/colors';
import { useThemedStyles } from '@/context/appearance';
import { useAuth } from '@/context/auth';
import { isValidEmail } from '@/utils/validation';

export default function ForgotPasswordScreen() {
  const styles = useThemedStyles(createStyles);

  // Login passes along the email it already has, e.g. /forgot-password?email=jane@mail.com
  const params = useLocalSearchParams<{ email?: string }>();
  const { sendPasswordReset } = useAuth();

  const [email, setEmail] = useState(params.email ?? '');
  const [emailError, setEmailError] = useState('');
  const [formError, setFormError] = useState('');
  const [isSending, setIsSending] = useState(false);
  // The screen has two steps: fill in the form, then the "check your email" message
  const [step, setStep] = useState<'form' | 'sent'>('form');

  async function handleSend() {
    if (isSending) return;
    if (!isValidEmail(email)) {
      setEmailError('Enter a valid email address, like name@example.com');
      return;
    }
    // Supabase emails a reset link. For privacy it doesn't say whether the
    // account exists, and neither do we.
    setFormError('');
    setIsSending(true);
    const { error } = await sendPasswordReset(email);
    setIsSending(false);
    if (error) {
      setFormError(error);
      return;
    }
    setStep('sent');
  }

  if (step === 'sent') {
    return (
      <AuthScreen showBack>
        <View style={styles.successIcon}>
          <Text style={styles.successTick}>✓</Text>
        </View>

        <AuthHeader
          title="Check your email"
          subtitle={`If an account exists for ${email.trim()}, you'll get a link to reset your password in a few minutes.`}
        />

        <PrimaryButton title="Back to sign in" onPress={goBackToLogin} />

        <View style={styles.retry}>
          <Text style={styles.retryText}>Didn&apos;t get it? Check your spam folder or </Text>
          <TextLink title="try another email" onPress={() => setStep('form')} />
        </View>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen showBack>
      <AuthHeader
        title="Forgot your password?"
        subtitle="Enter the email you signed up with and we'll send you a link to reset it."
      />

      <FormError message={formError} />

      <TextField
        label="Email"
        placeholder="you@example.com"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          setEmailError('');
        }}
        error={emailError}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        returnKeyType="send"
        onSubmitEditing={() => email.length > 0 && handleSend()}
      />

      <View style={styles.action}>
        <PrimaryButton
          title="Send reset link"
          onPress={handleSend}
          disabled={email.length === 0}
          loading={isSending}
        />
      </View>

      <View style={styles.retry}>
        <Text style={styles.retryText}>Remembered it? </Text>
        <TextLink title="Back to sign in" onPress={goBackToLogin} />
      </View>
    </AuthScreen>
  );
}

const createStyles = (AppColors: Palette) => StyleSheet.create({
  action: {
    marginTop: 24,
  },
  successIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: AppColors.successBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  successTick: {
    fontSize: 30,
    fontWeight: '700',
    color: AppColors.success,
  },
  retry: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  retryText: {
    fontSize: 14,
    color: AppColors.textMuted,
  },
});
