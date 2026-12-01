import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextInputInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/auth/buttons';
import { TextField } from '@/components/auth/text-field';
import { AuthColors } from '@/components/auth/theme';
import { useAuth } from '@/context/auth';
import { isValidEmail } from '@/utils/validation';

type FieldErrors = {
  name?: string;
  email?: string;
};

// Opened from Profile (and Home's "Add name" banner).
// Slides up over the tabs; Save or the close button takes you back.
export default function EditProfileScreen() {
  const { user, updateUser } = useAuth();

  // Start with what we already know, so they only change what they need to
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [errors, setErrors] = useState<FieldErrors>({});

  const emailRef = useRef<TextInputInstance>(null);

  const hasChanges = name.trim() !== (user?.name ?? '') || email.trim() !== (user?.email ?? '');

  function close() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/profile');
    }
  }

  function handleSave() {
    const newErrors: FieldErrors = {};
    if (name.trim().length < 2) {
      newErrors.name = 'Enter your full name';
    }
    // Email may stay empty (demo Google sign-in has none), but if typed it must be valid
    if (email.trim() && !isValidEmail(email)) {
      newErrors.email = 'Enter a valid email address, like name@example.com';
    }
    setErrors(newErrors);
    if (Object.values(newErrors).some(Boolean)) {
      return;
    }

    // Demo only: saved in memory. A real app would send this to the server.
    updateUser({ name: name.trim(), email: email.trim() });
    close();
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.topBar}>
          <Pressable
            onPress={close}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close without saving"
            style={({ pressed }) => [styles.closeButton, pressed && styles.closeButtonPressed]}>
            <Text style={styles.closeIcon}>✕</Text>
          </Pressable>
          <Text style={styles.title} accessibilityRole="header">
            Edit profile
          </Text>
          {/* Empty box the same size as the close button keeps the title centred */}
          <View style={styles.closeButton} />
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.form}>
            <TextField
              label="Full name"
              placeholder="Jane Wanjiku"
              value={name}
              onChangeText={(text) => {
                setName(text);
                setErrors((current) => ({ ...current, name: '' }));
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
                setErrors((current) => ({ ...current, email: '' }));
              }}
              error={errors.email}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              returnKeyType="done"
              onSubmitEditing={() => hasChanges && handleSave()}
            />
          </View>

          <View style={styles.action}>
            <PrimaryButton title="Save changes" onPress={handleSave} disabled={!hasChanges} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: AuthColors.white,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonPressed: {
    backgroundColor: AuthColors.inputBg,
  },
  closeIcon: {
    fontSize: 20,
    color: AuthColors.text,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: AuthColors.text,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 32,
  },
  form: {
    gap: 16,
  },
  action: {
    marginTop: 32,
  },
});
