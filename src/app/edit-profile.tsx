import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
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

import { FormError } from '@/components/auth/auth-screen';
import { PrimaryButton } from '@/components/auth/buttons';
import { TextField } from '@/components/auth/text-field';
import { AppColors } from '@/constants/colors';
import { useAuth } from '@/context/auth';

// Opened from the Account tab. Slides up over the tabs; Save or the close
// button takes you back. The name is saved to the profiles table in Supabase.
export default function EditProfileScreen() {
  const { user, updateName } = useAuth();

  // Start with what we already know, so they only change what they need to
  const [name, setName] = useState(user?.name ?? '');
  const [nameError, setNameError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const hasChanges = name.trim() !== (user?.name ?? '');

  function close() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/profile');
    }
  }

  async function handleSave() {
    if (isSaving) return;
    if (name.trim().length < 2) {
      setNameError('Enter your full name');
      return;
    }
    setSaveError('');
    setIsSaving(true);
    const { error } = await updateName(name);
    setIsSaving(false);
    if (error) {
      setSaveError(error);
      return;
    }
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
          <FormError message={saveError} />
          <View style={styles.form}>
            <TextField
              label="Full name"
              placeholder="Jane Wanjiku"
              value={name}
              onChangeText={(text) => {
                setName(text);
                setNameError('');
                setSaveError('');
              }}
              error={nameError}
              autoCapitalize="words"
              autoComplete="name"
              returnKeyType="done"
              onSubmitEditing={() => hasChanges && handleSave()}
            />

            {/* Changing the sign-in email needs a confirmation email, which comes later */}
            <View>
              <Text style={styles.readOnlyLabel}>Email</Text>
              <Text style={styles.readOnlyValue}>{user?.email}</Text>
              <Text style={styles.readOnlyHint}>This is the email you sign in with.</Text>
            </View>
          </View>

          <View style={styles.action}>
            <PrimaryButton
              title="Save changes"
              onPress={handleSave}
              disabled={!hasChanges}
              loading={isSaving}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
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
    backgroundColor: AppColors.inputBg,
  },
  closeIcon: {
    fontSize: 20,
    color: AppColors.text,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: AppColors.text,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 32,
  },
  form: {
    gap: 16,
  },
  readOnlyLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.label,
    marginBottom: 8,
  },
  readOnlyValue: {
    fontSize: 16,
    color: AppColors.text,
  },
  readOnlyHint: {
    fontSize: 13,
    color: AppColors.textMuted,
    marginTop: 6,
  },
  action: {
    marginTop: 32,
  },
});
