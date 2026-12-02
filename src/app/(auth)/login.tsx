import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View, type TextInputInstance } from 'react-native';

import {
  AuthFooter,
  AuthHeader,
  AuthScreen,
  useSignInAndReturn,
} from '@/components/auth/auth-screen';
import { GoogleButton, OrDivider, PrimaryButton, TextLink } from '@/components/auth/buttons';
import { TextField } from '@/components/auth/text-field';
import { AppColors } from '@/constants/colors';
import { isValidEmail } from '@/utils/validation';

export default function LoginScreen() {
  const { signInAndReturn, returnTo } = useSignInAndReturn();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');

  // Lets the keyboard's "Next" key jump from email to password
  const passwordRef = useRef<TextInputInstance>(null);

  // The Sign in button only works once both fields have something in them
  const canSubmit = email.length > 0 && password.length > 0;

  function handleSignIn() {
    if (!isValidEmail(email)) {
      setEmailError('Enter a valid email address, like name@example.com');
      return;
    }
    // Demo only: any valid email and password signs you in.
    // We'll check real accounts once we connect a sign-in service.
    // A real service would also send back the person's name; for now
    // we leave it blank and Profile asks them to add it.
    signInAndReturn({ name: '', email: email.trim() });
  }

  function handleGoogle() {
    // Demo only: real Google sign-in comes in a later lesson
    signInAndReturn({ name: '', email: '' });
  }

  function openForgotPassword() {
    // Pass along what's already typed, so they don't have to type it again
    const typed = email.trim();
    router.push({ pathname: '/forgot-password', params: typed ? { email: typed } : {} });
  }

  return (
    // Show a back arrow when Login was opened from the shop (e.g. from the cart)
    <AuthScreen showBack={router.canGoBack()}>
      {/* Sokoni logo placeholder: swap for a real logo image later */}
      <View style={styles.logo}>
        <Text style={styles.logoText}>S</Text>
      </View>

      <AuthHeader title="Welcome back" subtitle="Sign in to your account to continue" />

      <GoogleButton label="Continue with Google" onPress={handleGoogle} />
      <OrDivider />

      <View style={styles.form}>
        <TextField
          label="Email"
          placeholder="you@example.com"
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            setEmailError(''); // clear the error as soon as they start fixing it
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
          onChangeText={setPassword}
          isPassword
          autoComplete="password"
          returnKeyType="go"
          onSubmitEditing={() => canSubmit && handleSignIn()}
        />
      </View>

      <View style={styles.action}>
        <PrimaryButton title="Sign in" onPress={handleSignIn} disabled={!canSubmit} />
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
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: AppColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  logoText: {
    color: AppColors.white,
    fontSize: 26,
    fontWeight: '800',
  },
  form: {
    gap: 16,
  },
  action: {
    marginTop: 24,
  },
});
