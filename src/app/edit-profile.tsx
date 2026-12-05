import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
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
import type { Palette } from '@/constants/colors';
import { useAppearance, useThemedStyles } from '@/context/appearance';
import { useAuth } from '@/context/auth';

// Opened from the Account tab. Slides up over the tabs; Save or the close
// button takes you back. The name is saved to the profiles table in Supabase.
export default function EditProfileScreen() {
  const styles = useThemedStyles(createStyles);
  const { isDark } = useAppearance();

  const { user, updateProfile } = useAuth();

  // Start with what we already know, so they only change what they need to
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const phoneEdited = useRef(false);
  useEffect(() => {
    if (!phoneEdited.current) setPhone(user?.phone ?? '');
  }, [user?.phone]);
  const [nameError, setNameError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const hasChanges = name.trim() !== (user?.name ?? '') || phone.trim() !== (user?.phone ?? '');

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
    const { error } = await updateProfile(name, phone);
    setIsSaving(false);
    if (error) {
      setSaveError(error);
      return;
    }
    close();
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style={isDark ? "light" : "dark"} />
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
            Personal details
          </Text>
          {/* Empty box the same size as the close button keeps the title centred */}
          <View style={styles.closeButton} />
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.intro}>Keep your contact details up to date.</Text>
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
              maxLength={100}
              editable={!isSaving}
              autoCapitalize="words"
              autoComplete="name"
              returnKeyType="done"
              onSubmitEditing={() => hasChanges && handleSave()}
            />

            <TextField
              label="Phone number (optional)"
              placeholder="0712 345 678"
              value={phone}
              onChangeText={(text) => { phoneEdited.current = true; setPhone(text); setSaveError(''); }}
              keyboardType="phone-pad"
              autoComplete="tel"
              maxLength={20}
              editable={!isSaving}
            />
            <Text style={styles.readOnlyHint}>Use a number where you can be reached about your orders.</Text>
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

const createStyles = (AppColors: Palette) => StyleSheet.create({
  intro: { fontSize: 15, lineHeight: 22, color: AppColors.textMuted, marginBottom: 24 },
  safe: {
    flex: 1,
    backgroundColor: AppColors.surface,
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
