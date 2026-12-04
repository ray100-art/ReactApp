import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { Avatar } from '@/components/avatar';
import { Icon } from '@/components/icon';
import { AppColors } from '@/constants/colors';
import { orderStages } from '@/data/order-stages';
import { useAuth } from '@/context/auth';

// The Account tab. Signed out: an invitation to sign in.
// Signed in: who you are, your orders, and Sign out.
export default function AccountScreen() {
  const { user, signOut } = useAuth();

  if (!user) {
    return (
      <AppScreen inTabs>
        <Text style={styles.title} accessibilityRole="header">
          Account
        </Text>
        <View style={styles.signedOut}>
          <Icon name="person" size={56} color={AppColors.primary} />
          <Text style={styles.signedOutTitle}>Welcome to Sokoni</Text>
          <Text style={styles.signedOutBody}>
            Sign in to check out, follow your orders and save your details.
          </Text>
          <Pressable
            onPress={() => router.push('/login')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.primary, pressed && styles.primaryPressed]}>
            <Text style={styles.primaryText}>Sign in</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/signup')} hitSlop={8} accessibilityRole="link">
            <Text style={styles.link}>Create an account</Text>
          </Pressable>
        </View>
      </AppScreen>
    );
  }

  const openEdit = () => router.push('/edit-profile');

  return (
    <AppScreen inTabs>
      <Text style={styles.title} accessibilityRole="header">
        Account
      </Text>

      <Text style={styles.subtitle}>Your details and shopping activity, in one place.</Text>
      {/* Who's signed in */}
      <View style={styles.identity}>
        <Avatar name={user.name} size={64} />
        <View style={styles.identityText}>
          <Text style={[styles.name, !user.name && styles.missing]} numberOfLines={1}>
            {user.name || 'Your Sokoni account'}
          </Text>
          {!!user.email && (
            <Text style={styles.email} numberOfLines={1}>
              {user.email}
            </Text>
          )}
        </View>
        <Pressable
          onPress={openEdit}
          accessibilityRole="button"
          accessibilityLabel="Edit profile"
          style={({ pressed }) => [styles.editButton, pressed && styles.editButtonPressed]}>
          <Text style={styles.editButtonText}>Edit</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <Icon name="package" size={22} color={AppColors.primaryPressed} />
          <Text style={styles.sectionTitle}>Shopping activity</Text>
        </View>
        <MenuRow label="My orders" detail="Track and view your purchases" href="/orders" />
        <MenuRow label="Wishlist" detail="Your saved items, ready when you are" href="/wishlist" />
        <MenuRow label="To review" detail="Rate your delivered purchases" href="/reviews" />
        <MenuRow label="Returns and refunds" detail="View your requests and their status" href="/returns" />
        <View style={styles.orderShortcuts}>
          {orderStages.filter(stage => stage.id !== 'all' && stage.id !== 'cancelled').map(stage => (
            <Pressable key={stage.id} accessibilityRole="button" style={styles.orderShortcut}
              onPress={() => router.push({ pathname: '/orders', params: { status: stage.id } })}>
              <Text style={styles.orderShortcutText}>{stage.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <Icon name="person" size={22} color={AppColors.primaryPressed} />
          <Text style={styles.sectionTitle}>Your information</Text>
        </View>
        <MenuRow label="Saved addresses" detail="Delivery locations and your default address" href="/addresses" />
        <View style={styles.rowDivider} />
        <MenuRow label="Personal details" detail="Name, email and phone number" href="/edit-profile" />
        <View style={styles.contactDetails}>
          <Text style={styles.contactLabel}>Contact number</Text>
          <Text style={styles.contactValue}>{user.phone || 'Not added yet'}</Text>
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

// "My orders    2  ›"
function MenuRow({ label, detail, href }: { label: string; detail?: string; href: Href }) {
  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
      <View style={styles.menuCopy}>
        <Text style={styles.rowLabel}>{label}</Text>
        {detail && <Text style={styles.rowDetail}>{detail}</Text>}
      </View>
      <View style={styles.rowRight}>
        <Text style={styles.chevron}>›</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  orderShortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingBottom: 16 },
  orderShortcut: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: AppColors.primarySoft, borderRadius: 8 },
  orderShortcutText: { fontSize: 13, fontWeight: '500', color: AppColors.primaryPressed },
  subtitle: { fontSize: 14, lineHeight: 21, color: AppColors.textMuted, marginTop: -12 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 18, paddingBottom: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '600', color: AppColors.text },
  menuCopy: { flex: 1, gap: 5, paddingVertical: 18 },
  contactDetails: { marginHorizontal: 18, paddingVertical: 16, borderTopWidth: 1, borderTopColor: AppColors.border, gap: 6 },
  contactLabel: { fontSize: 12, color: AppColors.textMuted },
  contactValue: { fontSize: 15, color: AppColors.text },
  title: {
    fontSize: 28,
    fontWeight: '600',
    color: AppColors.text,
    letterSpacing: -0.5,
  },

  signedOut: {
    backgroundColor: AppColors.white,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  signedOutTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: AppColors.text,
  },
  signedOutBody: {
    fontSize: 15,
    lineHeight: 21,
    color: AppColors.textMuted,
    textAlign: 'center',
    marginBottom: 8,
  },
  primary: {
    alignSelf: 'stretch',
    height: 50,
    borderRadius: 12,
    backgroundColor: AppColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPressed: {
    backgroundColor: AppColors.primaryPressed,
  },
  primaryText: {
    fontSize: 16,
    fontWeight: '600',
    color: AppColors.white,
  },
  link: {
    marginTop: 8,
    fontSize: 15,
    fontWeight: '600',
    color: AppColors.primary,
  },

  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: AppColors.white,
    borderRadius: 16,
    padding: 16,
  },
  identityText: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 18,
    fontWeight: '600',
    color: AppColors.text,
  },
  missing: {
    color: AppColors.textMuted,
  },
  email: {
    fontSize: 14,
    color: AppColors.textMuted,
  },
  editButton: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: AppColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editButtonPressed: {
    backgroundColor: AppColors.inputBg,
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.text,
  },

  card: {
    backgroundColor: AppColors.white,
    borderRadius: 16,
    overflow: 'hidden',
  },
  row: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  rowPressed: {
    backgroundColor: AppColors.inputBg,
  },
  rowLabel: {
    fontSize: 16,
    color: AppColors.text,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowDetail: {
    fontSize: 13,
    lineHeight: 19,
    color: AppColors.textMuted,
  },
  chevron: {
    fontSize: 22,
    color: AppColors.placeholder,
  },
  rowDivider: {
    height: 1,
    marginLeft: 16,
    backgroundColor: AppColors.border,
  },

  signOut: {
    height: 52,
    borderRadius: 12,
    backgroundColor: AppColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutPressed: {
    backgroundColor: AppColors.dealSoft,
  },
  signOutText: {
    fontSize: 16,
    fontWeight: '600',
    color: AppColors.error,
  },
});
