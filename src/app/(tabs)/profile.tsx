import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { AuthColors } from '@/components/auth/theme';
import { Avatar } from '@/components/avatar';
import { useAuth } from '@/context/auth';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const name = user?.name ?? '';
  const email = user?.email ?? '';

  function openEdit() {
    router.push('/edit-profile');
  }

  return (
    <AppScreen>
      <Text style={styles.title} accessibilityRole="header">
        Profile
      </Text>

      {/* Who's signed in */}
      <View style={styles.identity}>
        <Avatar name={name} size={88} />
        <View style={styles.identityText}>
          <Text style={[styles.name, !name && styles.missing]}>{name || 'No name yet'}</Text>
          {!!email && <Text style={styles.email}>{email}</Text>}
        </View>
        <Pressable
          onPress={openEdit}
          accessibilityRole="button"
          style={({ pressed }) => [styles.editButton, pressed && styles.editButtonPressed]}>
          <Text style={styles.editButtonText}>Edit profile</Text>
        </Pressable>
      </View>

      {/* The details, one per row. Empty ones invite the user to fill them in. */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account details</Text>
        <View style={styles.card}>
          <DetailRow label="Full name" value={name} onAdd={openEdit} />
          <View style={styles.rowDivider} />
          <DetailRow label="Email" value={email} onAdd={openEdit} />
        </View>
      </View>

      <Pressable
        onPress={signOut}
        accessibilityRole="button"
        style={({ pressed }) => [styles.signOut, pressed && styles.signOutPressed]}>
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </AppScreen>
  );
}

// "Full name    Jane Wanjiku", or "Full name    Add" when it's empty
function DetailRow({
  label,
  value,
  onAdd,
}: {
  label: string;
  value: string;
  onAdd: () => void;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      {value ? (
        <Text style={styles.rowValue} numberOfLines={1}>
          {value}
        </Text>
      ) : (
        <Pressable
          onPress={onAdd}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Add ${label.toLowerCase()}`}>
          <Text style={styles.rowAdd}>Add</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: AuthColors.text,
    letterSpacing: -0.5,
  },

  identity: {
    alignItems: 'center',
    gap: 16,
  },
  identityText: {
    alignItems: 'center',
    gap: 4,
  },
  name: {
    fontSize: 22,
    fontWeight: '700',
    color: AuthColors.text,
  },
  missing: {
    color: AuthColors.textMuted,
  },
  email: {
    fontSize: 15,
    color: AuthColors.textMuted,
  },
  editButton: {
    height: 40,
    paddingHorizontal: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: AuthColors.border,
    backgroundColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editButtonPressed: {
    backgroundColor: AuthColors.inputBg,
  },
  editButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: AuthColors.text,
  },

  section: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: AuthColors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  card: {
    backgroundColor: AuthColors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: AuthColors.border,
    paddingHorizontal: 16,
  },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  rowDivider: {
    height: 1,
    backgroundColor: AuthColors.border,
  },
  rowLabel: {
    fontSize: 15,
    color: AuthColors.label,
  },
  rowValue: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '500',
    color: AuthColors.text,
  },
  rowAdd: {
    fontSize: 15,
    fontWeight: '600',
    color: AuthColors.primary,
  },

  signOut: {
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: AuthColors.border,
    backgroundColor: AuthColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutPressed: {
    backgroundColor: '#FEF2F2',
  },
  signOutText: {
    fontSize: 16,
    fontWeight: '600',
    color: AuthColors.error,
  },
});
