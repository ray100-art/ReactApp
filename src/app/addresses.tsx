import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { AppScreen } from '@/components/app-screen';
import { PrimaryButton } from '@/components/auth/buttons';
import { TextField } from '@/components/auth/text-field';
import type { Palette } from '@/constants/colors';
import { useAppearance, useThemedStyles } from '@/context/appearance';
import { useAuth } from '@/context/auth';
import { deleteAddress, getAddresses, saveAddress, validateAddress, type AddressDraft, type AddressErrors, type SavedAddress } from '@/data/addresses-api';

export default function AddressesScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors: AppColors } = useAppearance();

  const { user } = useAuth();
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [draft, setDraft] = useState<AddressDraft | null>(null);
  const [editingId, setEditingId] = useState<string>();
  const [errors, setErrors] = useState<AddressErrors>({});
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [removing, setRemoving] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    setError('');
    setAddresses([]);
    if (user) getAddresses(user.id).then(rows => { if (active) setAddresses(rows); })
      .catch(() => { if (active) setError('Could not load your addresses. Check your connection and try again.'); })
      .finally(() => { if (active) setLoading(false); });
    else setLoading(false);
    return () => { active = false; };
  }, [user?.id, attempt])); // eslint-disable-line react-hooks/exhaustive-deps

  function edit(address?: SavedAddress) {
    setEditingId(address?.id);
    setDraft(address ?? { label: 'Home', fullName: user?.name ?? '', phone: user?.phone ?? '', town: '', details: '', isDefault: addresses.length === 0 });
    setErrors({}); setError(''); setNotice(''); setRemoving(undefined);
  }
  async function mutate(action: () => Promise<void>, message: string) {
    if (busyRef.current || !user) return;
    busyRef.current = true; setBusy(true); setError(''); setNotice('');
    try {
      await action();
      setDraft(null); setRemoving(undefined); setNotice(message);
      setAddresses(await getAddresses(user.id));
    } catch (e) { setError(e instanceof Error ? e.message : 'Please try again.'); }
    finally { busyRef.current = false; setBusy(false); }
  }
  function submit() {
    if (!draft) return;
    const next = validateAddress(draft); setErrors(next);
    if (Object.keys(next).length) return;
    void mutate(() => saveAddress(draft, editingId), 'Address saved.');
  }
  if (!user) return <AppScreen title="Saved addresses"><Text>Sign in to manage your delivery addresses.</Text></AppScreen>;

  return (
    <AppScreen title={draft ? (editingId ? 'Edit address' : 'Add address') : 'Saved addresses'}>
      <Text style={styles.intro}>Save the places you order to for a quicker checkout.</Text>
      {!!notice && <Text style={styles.success} accessibilityLiveRegion="polite">{notice}</Text>}
      {!!error && <View style={styles.card}>
        <Text style={styles.error} accessibilityRole="alert">{error}</Text>
        {!draft && <Pressable disabled={busy} onPress={() => setAttempt(a => a + 1)} style={styles.action} accessibilityRole="button"><Text style={styles.link}>Try again</Text></Pressable>}
      </View>}
      {draft ? <View style={styles.card}>
        <Text style={styles.heading}>Delivery details</Text>
        <TextField label="Address label" placeholder="Home, Work or another name" value={draft.label} maxLength={30}
          editable={!busy} error={errors.label} onChangeText={label => setDraft({ ...draft, label })} />
        <TextField label="Recipient’s full name" value={draft.fullName} autoComplete="name" autoCapitalize="words" maxLength={100}
          editable={!busy} error={errors.fullName} onChangeText={fullName => setDraft({ ...draft, fullName })} />
        <TextField label="Phone number" placeholder="0712 345 678" value={draft.phone} keyboardType="phone-pad" autoComplete="tel" maxLength={20}
          editable={!busy} error={errors.phone} onChangeText={phone => setDraft({ ...draft, phone })} />
        <TextField label="Town or area" placeholder="e.g. Westlands, Nairobi" value={draft.town} autoCapitalize="words" maxLength={100}
          editable={!busy} error={errors.town} onChangeText={town => setDraft({ ...draft, town })} />
        <TextField label="Street, building and landmark" placeholder="Building, floor, house number or nearby landmark" value={draft.details} autoComplete="street-address" maxLength={300}
          editable={!busy} error={errors.details} onChangeText={details => setDraft({ ...draft, details })} />
        <View style={styles.row}><View style={styles.copy}>
          <Text style={styles.heading}>Default delivery address</Text>
          <Text style={styles.secondary}>Selected automatically at checkout.</Text>
        </View><Switch value={draft.isDefault} disabled={busy || addresses.length === 0 || addresses.some(a => a.id === editingId && a.isDefault)}
          accessibilityLabel="Use as default delivery address" onValueChange={isDefault => setDraft({ ...draft, isDefault })} trackColor={{ true: AppColors.primary }} /></View>
        <PrimaryButton title="Save address" onPress={submit} loading={busy} />
        <Pressable disabled={busy} onPress={() => { setDraft(null); setError(''); }} accessibilityRole="button" style={styles.action}><Text style={styles.link}>Cancel</Text></Pressable>
      </View> : <>
        {loading ? <ActivityIndicator color={AppColors.link} accessibilityLabel="Loading saved addresses" /> :
          !error && addresses.length === 0 ? <View style={styles.card}>
            <Text style={styles.heading}>Where should we deliver?</Text>
            <Text style={styles.secondary}>Add your first address. You can save more than one and choose at checkout.</Text>
          </View> : null}
        {!loading && addresses.map(address => <View style={styles.card} key={address.id}>
          <View style={styles.row}><Text style={styles.heading}>{address.label}</Text>{address.isDefault && <Text style={styles.badge}>Default</Text>}</View>
          <Text style={styles.name}>{address.fullName}</Text>
          <Text style={styles.secondary}>{address.phone}</Text>
          <Text style={styles.address}>{address.details}</Text>
          <Text style={styles.address}>{address.town}, Kenya</Text>
          {removing === address.id ? <View style={styles.confirm}>
            <Text style={styles.address}>Remove this saved address? Existing orders will keep their delivery details.</Text>
            <View style={styles.row}>
              <Pressable disabled={busy} style={styles.action} accessibilityRole="button" onPress={() => void mutate(() => deleteAddress(address.id), 'Address removed.')}><Text style={styles.error}>Remove address</Text></Pressable>
              <Pressable disabled={busy} style={styles.action} accessibilityRole="button" onPress={() => setRemoving(undefined)}><Text style={styles.link}>Keep it</Text></Pressable>
            </View>
          </View> : <View style={styles.actions}>
            <Pressable disabled={busy} accessibilityRole="button" accessibilityLabel={'Edit ' + address.label} style={styles.action} onPress={() => edit(address)}><Text style={styles.link}>Edit</Text></Pressable>
            {!address.isDefault && <Pressable disabled={busy} accessibilityRole="button" style={styles.action} onPress={() => void mutate(() => saveAddress({ ...address, isDefault: true }, address.id), 'Default address updated.')}><Text style={styles.link}>Make default</Text></Pressable>}
            <Pressable disabled={busy} accessibilityRole="button" accessibilityLabel={'Remove ' + address.label} style={styles.action} onPress={() => setRemoving(address.id)}><Text style={styles.secondary}>Remove</Text></Pressable>
          </View>}
        </View>)}
        {busy && <ActivityIndicator color={AppColors.link} />}
        <PrimaryButton title="Add a new address" onPress={() => edit()} disabled={loading || busy || !!error || addresses.length >= 20} />
        {addresses.length >= 20 && <Text style={styles.secondary}>You have 20 saved addresses. Remove one to add another.</Text>}
      </>}
    </AppScreen>
  );
}
const createStyles = (AppColors: Palette) => StyleSheet.create({
  intro: { fontSize: 15, lineHeight: 22, color: AppColors.textMuted },
  card: { backgroundColor: AppColors.surface, borderRadius: 16, padding: 20, gap: 12, borderWidth: 1, borderColor: AppColors.border },
  heading: { fontSize: 16, fontWeight: '600', color: AppColors.text, flexShrink: 1 },
  name: { fontSize: 15, fontWeight: '500', color: AppColors.text },
  secondary: { fontSize: 13, lineHeight: 20, color: AppColors.textMuted },
  address: { fontSize: 14, lineHeight: 21, color: AppColors.label },
  badge: { fontSize: 12, fontWeight: '600', color: AppColors.link, backgroundColor: AppColors.primarySoft, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  copy: { flex: 1, gap: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 20, borderTopWidth: 1, borderTopColor: AppColors.border, paddingTop: 4 },
  action: { minHeight: 44, justifyContent: 'center' },
  link: { fontSize: 14, fontWeight: '500', color: AppColors.link },
  error: { color: AppColors.error, fontSize: 14, lineHeight: 20 },
  success: { color: AppColors.link, fontSize: 14 },
  confirm: { backgroundColor: AppColors.inputBg, padding: 12, borderRadius: 10, gap: 8 },
});
