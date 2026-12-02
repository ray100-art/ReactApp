import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';

import {
  AuthFooter,
  AuthHeader,
  AuthScreen,
  FormError,
  useReturnAfterSignIn,
} from '@/components/auth/auth-screen';
import { PrimaryButton, TextLink } from '@/components/auth/buttons';
import { SokoniLogo } from '@/components/brand';
import { TextField } from '@/components/auth/text-field';
import { useAuth } from '@/context/auth';
import { isValidEmail } from '@/utils/validation';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const { continueAfterSignIn, returnTo } = useReturnAfterSignIn();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [formError, setFormError] = useState(''); // e.g. "Wrong email or password"
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Lets the keyboard's "Next" key jump from email to password
  const passwordRef = useRef<TextInputInstance>(null);

  // The Sign in button only works once both fields have something in them
  const canSubmit = email.length > 0 && password.length > 0;

  async function handleSignIn() {
    if (isSubmitting) return;
    if (!isValidEmail(email)) {
      setEmailError('Enter a valid email address, like name@example.com');
      return;
    }
    setFormError('');
    setIsSubmitting(true);
    const { error } = await signIn(email, password); // checks the account in Supabase
    setIsSubmitting(false);
    if (error) {
      setFormError(error);
      return;
    }
    continueAfterSignIn();
  }

  function openForgotPassword() {
    // Pass along what's already typed, so they don't have to type it again
    const typed = email.trim();
    router.push({ pathname: '/forgot-password', params: typed ? { email: typed } : {} });
  }

  return (
    // Show a back arrow when Login was opened from the shop (e.g. from the cart)
    <AuthScreen showBack={router.canGoBack()}>
      <View style={styles.logo}>
        <SokoniLogo size={44} />
      </View>

      <AuthHeader title="Welcome back" subtitle="Sign in to your account to continue" />

      {/* "Continue with Google" comes back once Google sign-in is set up in Supabase */}
      <FormError message={formError} />

      <View style={styles.form}>
        <TextField
          label="Email"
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
          autoComplete="password"
          returnKeyType="go"
          onSubmitEditing={() => canSubmit && handleSignIn()}
        />
      </View>

      <View style={styles.action}>
        <PrimaryButton
          title="Sign in"
          onPress={handleSignIn}
          disabled={!canSubmit}
          loading={isSubmitting}
        />
      </View>

      <AuthFooter
        text="Don't have an account?"
        linkTitle="Sign up"
        onPress={() => router.push({ pathname: '/signup', params: returnTo ? { returnTo } : {} })}
      />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  logo: {
    alignSelf: 'flex-start',
    marginBottom: 28,
  },
  form: {
    gap: 16,
  },
  action: {
    marginTop: 24,
  },
});
