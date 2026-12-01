import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { AuthColors } from '@/components/auth/theme';
import { Avatar } from '@/components/avatar';
import { useAuth } from '@/context/auth';
import { getFirstName, getGreeting } from '@/utils/user';

export default function HomeScreen() {
  const { user } = useAuth();
  const name = user?.name ?? '';
  const firstName = getFirstName(name);

  const today = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <AppScreen>
      {/* Greeting + avatar. Tapping the avatar opens Profile. */}
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.date}>{today}</Text>
          <Text style={styles.greeting} accessibilityRole="header">
            {firstName ? `${getGreeting()}, ${firstName}` : getGreeting()}
          </Text>
        </View>
        <Pressable
          onPress={() => router.navigate('/profile')}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Open your profile">
          <Avatar name={name} size={48} />
        </Pressable>
      </View>

      {/* Only shown until they've told us their name */}
      {!name && (
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>What should we call you?</Text>
          <Text style={styles.bannerBody}>
            Tell us your name and we&apos;ll greet you properly. It only takes a few seconds.
          </Text>
          <Pressable
            onPress={() => router.push('/edit-profile')}
            hitSlop={8}
            accessibilityRole="button"
            style={styles.bannerAction}>
            <Text style={styles.bannerLink}>Add name</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick links</Text>
        <ActionCard
          title="Your profile"
          description="See and edit your name and email"
          href="/profile"
        />
        <ActionCard
          title="Explore"
          description="Learn what this app is built with"
          href="/explore"
        />
      </View>
    </AppScreen>
  );
}

// A tappable white card that switches to another tab
function ActionCard({
  title,
  description,
  href,
}: {
  title: string;
  description: string;
  href: Href;
}) {
  return (
    <Pressable
      onPress={() => router.navigate(href)}
      accessibilityRole="button"
      accessibilityHint={description}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
      <View style={styles.cardText}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.cardDescription}>{description}</Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  headerText: {
    flex: 1,
    gap: 4,
  },
  date: {
    fontSize: 14,
    color: AuthColors.textMuted,
  },
  greeting: {
    fontSize: 28,
    fontWeight: '700',
    color: AuthColors.text,
    letterSpacing: -0.5,
  },

  banner: {
    backgroundColor: '#EFF6FF',
    borderRadius: 16,
    padding: 16,
    gap: 4,
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: AuthColors.text,
  },
  bannerBody: {
    fontSize: 14,
    lineHeight: 20,
    color: AuthColors.label,
  },
  bannerAction: {
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  bannerLink: {
    fontSize: 14,
    fontWeight: '600',
    color: AuthColors.primary,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: AuthColors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: AuthColors.border,
    padding: 16,
  },
  cardPressed: {
    backgroundColor: AuthColors.inputBg,
  },
  cardText: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: AuthColors.text,
  },
  cardDescription: {
    fontSize: 14,
    color: AuthColors.textMuted,
  },
  chevron: {
    fontSize: 24,
    color: AuthColors.placeholder,
  },
});
