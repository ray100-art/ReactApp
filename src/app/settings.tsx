import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppScreen } from '@/components/app-screen';
import { useAppearance, useThemedStyles, type AppearanceMode } from '@/context/appearance';
import type { Palette } from '@/constants/colors';

const options: { mode: AppearanceMode; title: string; detail: string }[] = [
  { mode: 'system', title: 'Use device settings', detail: 'Switch automatically with your device’s appearance.' },
  { mode: 'light', title: 'Light', detail: 'Bright surfaces with Sokoni’s familiar green accents.' },
  { mode: 'dark', title: 'Dark', detail: 'Soft dark surfaces for comfortable evening browsing.' },
];
export default function SettingsScreen() {
  const { mode, setMode, storageError } = useAppearance();
  const styles = useThemedStyles(createStyles);
  return <AppScreen title="Settings">
    <View style={styles.heading}><Text style={styles.title}>Appearance</Text><Text style={styles.detail}>Make Sokoni feel right for you.</Text></View>
    <View style={styles.card} accessibilityRole="radiogroup">
      {options.map(option => <Pressable key={option.mode} accessibilityRole="radio" accessibilityState={{ checked: mode === option.mode }}
        onPress={() => setMode(option.mode)} style={({ pressed }) => [styles.option, mode === option.mode && styles.selected, pressed && styles.pressed]}>
        <View style={styles.copy}><Text style={styles.name}>{option.title}</Text><Text style={styles.detail}>{option.detail}</Text></View>
        <View style={[styles.radio, mode === option.mode && styles.radioSelected]}>{mode === option.mode && <View style={styles.dot} />}</View>
      </Pressable>)}
    </View>
    <Text style={styles.detail}>Your choice is saved on this device and applies across the app.</Text>
    {!!storageError && <Text accessibilityRole="alert" style={styles.error}>{storageError}</Text>}
  </AppScreen>;
}
const createStyles = (colors: Palette) => StyleSheet.create({
  heading: { gap: 8 }, title: { color: colors.text, fontSize: 24, fontWeight: '600' },
  detail: { color: colors.textMuted, fontSize: 14, lineHeight: 21 },
  card: { gap: 10 }, option: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 16 },
  selected: { borderColor: colors.link, backgroundColor: colors.primarySoft }, pressed: { opacity: 0.8 },
  copy: { flex: 1, gap: 6 }, name: { color: colors.text, fontSize: 16, fontWeight: '600' },
  radio: { width: 22, height: 22, borderWidth: 1.5, borderColor: colors.textMuted, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderColor: colors.link }, dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.link },
  error: { color: colors.error, fontSize: 14 },
});
