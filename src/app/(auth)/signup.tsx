import { useRef, useState } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';

import {
  AuthFooter,
  AuthHeader,
  AuthScreen,
  FormError,
  goBackToLogin,
  useReturnAfterSignIn,
} from '@/components/auth/auth-screen';
import { PrimaryButton } from '@/components/auth/buttons';
import { TextField } from '@/components/auth/text-field';
import { useAuth } from '@/context/auth';
import { getPasswordError, isValidEmail } from '@/utils/validation';

// One error message per field ('' or missing = no error)
type FieldErrors = {
  name?: string;
  email?: string;
  password?: string;
  confirm?: string;
};

export default function SignUpScreen() {
  const { signUp } = useAuth();
  const { continueAfterSignIn } = useReturnAfterSignIn();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState(''); // e.g. "An account with this email already exists"
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);

  // Handles so the keyboard's "Next" key can move from box to box
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  const canSubmit =
    name.length > 0 && email.length > 0 && password.length > 0 && confirm.length > 0;

  // Remove one field's error as soon as the user edits that field
  function clearError(field: keyof FieldErrors) {
    setErrors((current) => ({ ...current, [field]: '' }));
    setFormError('');
  }

  async function handleCreateAccount() {
    if (isSubmitting) return;
    // Check every field and collect all the problems at once,
    // so the user sees everything they need to fix in one go
    const newErrors: FieldErrors = {};

    if (name.trim().length < 2) {
      newErrors.name = 'Enter your full name';
    }
    if (!isValidEmail(email)) {
      newErrors.email = 'Enter a valid email address, like name@example.com';
    }
    const passwordError = getPasswordError(password);
    if (passwordError) {
      newErrors.password = passwordError;
    }
    if (confirm !== password) {
      newErrors.confirm = "Passwords don't match";
    }

    setErrors(newErrors);

    const hasErrors = Object.values(newErrors).some(Boolean);
    if (hasErrors) {
      return;
    }

    // Create the account in Supabase. The name is saved with it.
    setIsSubmitting(true);
    const result = await signUp(name, email, password);
    setIsSubmitting(false);
    if (result.error) {
      setFormError(result.error);
      return;
    }
    if (result.needsEmailConfirmation) {
      setConfirmationSent(true);
      return;
    }
    continueAfterSignIn();
  }

  // When "Confirm email" is switched on in Supabase, they must click the emailed link first
  if (confirmationSent) {
    return (
      <AuthScreen showBack>
        <AuthHeader
          title="Confirm your email"
          subtitle={`We sent a link to ${email.trim()}. Open it to finish creating your account, then sign in.`}
        />
        <PrimaryButton title="Back to sign in" onPress={goBackToLogin} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen showBack>
      <AuthHeader title="Create your account" subtitle="Sign up to get started. It only takes a minute." />

      {/* "Sign up with Google" comes back once Google sign-in is set up in Supabase */}
      <FormError message={formError} />

      <View style={styles.form}>
        <TextField
          label="Full name"
          placeholder="Jane Wanjiku"
          value={name}
          onChangeText={(text) => {
            setName(text);
            clearError('name');
          }}
          error={errors.name}
          autoCapitalize="words"
          autoComplete="name"
          returnKeyType="next"
          onSubmitEditing={() => emailRef.current?.focus()}
          submitBehavior="submit"
        />

        <TextField
          ref={emailRef}
          label="Email"
          placeholder="you@example.com"
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            clearError('email');
          }}
          error={errors.email}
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
          placeholder="Create a password"
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            clearError('password');
          }}
          error={errors.password}
          hint="At least 8 characters, with a letter and a number"
          isPassword
          autoComplete="new-password"
          returnKeyType="next"
          onSubmitEditing={() => confirmRef.current?.focus()}
          submitBehavior="submit"
        />

        <TextField
          ref={confirmRef}
          label="Confirm password"
          placeholder="Type it again"
          value={confirm}
          onChangeText={(text) => {
            setConfirm(text);
            clearError('confirm');
          }}
          error={errors.confirm}
          isPassword
          autoComplete="new-password"
          returnKeyType="go"
          onSubmitEditing={() => canSubmit && handleCreateAccount()}
        />
      </View>

      <View style={styles.action}>
        <PrimaryButton
          title="Create account"
          onPress={handleCreateAccount}
          disabled={!canSubmit}
          loading={isSubmitting}
        />
      </View>

      <AuthFooter text="Already have an account?" linkTitle="Sign in" onPress={goBackToLogin} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 16,
  },
  action: {
    marginTop: 24,
  },
});
