import { useCallback, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppScreen } from '@/components/app-screen';
import { PrimaryButton } from '@/components/auth/buttons';
import { EmptyState, ErrorState, LoadingState } from '@/components/shop/states';
import type { Palette } from '@/constants/colors';
import { useAppearance, useThemedStyles } from '@/context/appearance';
import { useAuth } from '@/context/auth';
import { getOrder } from '@/data/orders-api';
import { getReturns, requestReturn, returnReasons, returnStatuses, validateReturn } from '@/data/returns-api';
import { useFocusedQuery } from '@/hooks/use-focused-query';
import { formatDate } from '@/utils/format';

export default function ReturnsScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors: AppColors } = useAppearance();

  const { order: orderNumber } = useLocalSearchParams<{ order?: string }>();
  const { user } = useAuth();
  const userId = user?.id;
  const { data, isLoading, error, retry } = useFocusedQuery(useCallback(async () => {
    if (!userId) return { requests: [], order: null };
    const [requests, order] = await Promise.all([getReturns(userId), orderNumber ? getOrder(orderNumber) : Promise.resolve(null)]);
    return { requests, order };
  }, [userId, orderNumber]));
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [saveError, setSaveError] = useState('');
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  async function submit() {
    if (locked.current || !orderNumber) return;
    const validation = validateReturn(reason, notes);
    setSaveError(validation);
    if (validation) return;
    locked.current = true; setBusy(true);
    try {
      await requestReturn(orderNumber, reason, notes);
      router.replace('/returns');
    } catch (e) { setSaveError(e instanceof Error ? e.message : 'Please try again.'); }
    finally { locked.current = false; setBusy(false); }
  }
  if (isLoading) return <AppScreen title="Returns"><LoadingState label="Loading returns" /></AppScreen>;
  if (error) return <AppScreen title="Returns"><ErrorState message="Could not load returns. Please try again." onRetry={retry} /></AppScreen>;
  const existing = data?.requests.find(item => item.orders?.order_number === orderNumber);
  return <AppScreen title={orderNumber ? 'Request a return' : 'Returns and refunds'}>
    <Text style={styles.intro}>Follow your requests and their review status here.</Text>
    {orderNumber ? existing ? <View style={styles.card}>
      <Text style={styles.title}>You already have a request for this order</Text>
      <Text style={styles.status}>{returnStatuses[existing.status] ?? 'Under review'}</Text>
      <PrimaryButton title="View my returns" onPress={() => router.replace('/returns')} />
    </View> : data?.order?.status === 'Delivered' ? <View style={styles.card}>
      <Text style={styles.title}>Order {orderNumber}</Text>
      <Text style={styles.body}>This request covers the order. Tell us which items have an issue. Submitting a request does not approve a return or issue a refund.</Text>
      <Text style={styles.title}>What went wrong?</Text>
      {returnReasons.map(item => <Pressable key={item.id} disabled={busy} accessibilityRole="radio" accessibilityState={{ selected: reason === item.id, disabled: busy }}
        onPress={() => { setReason(item.id); setSaveError(''); }} style={[styles.option, reason === item.id && styles.selected]}>
        <Text style={styles.body}>{item.label}</Text>
      </Pressable>)}
      <Text style={styles.title}>Tell us more</Text>
      <TextInput value={notes} onChangeText={value => { setNotes(value); setSaveError(''); }} multiline maxLength={1000} editable={!busy}
        accessibilityLabel="Return request details" placeholder="Item name and what happened" placeholderTextColor={AppColors.textMuted} style={styles.input} />
      <Text style={styles.caption}>{notes.length}/1,000 characters</Text>
      {!!saveError && <Text accessibilityRole="alert" style={styles.error}>{saveError}</Text>}
      <PrimaryButton title="Submit request" onPress={submit} loading={busy} />
    </View> : <EmptyState icon="package" title="This order is not eligible yet" body="You can request a return review once an order is marked as delivered."
      actionLabel="View my orders" onAction={() => router.replace('/orders')} /> :
      data?.requests.length ? data.requests.map(item => <View key={item.id} style={styles.card}>
        <Text style={styles.title}>Order {item.orders?.order_number ?? 'unavailable'}</Text>
        <Text style={styles.caption}>{formatDate(new Date(item.created_at))}</Text>
        <Text style={styles.status}>{returnStatuses[item.status] ?? 'Under review'}</Text>
        <Text style={styles.body}>{returnReasons.find(reason => reason.id === item.reason)?.label ?? item.reason}</Text>
        <Text style={styles.body}>{item.notes}</Text>
        {item.status === 'requested' && <Text style={styles.caption}>Your request is awaiting review. A refund has not been issued.</Text>}
        {item.orders && <Pressable accessibilityRole="button" style={styles.linkButton}
          onPress={() => router.push({ pathname: '/order/[id]', params: { id: item.orders!.order_number } })}><Text style={styles.status}>View order</Text></Pressable>}
      </View>) : <EmptyState icon="package" title="No return requests" body="Open a delivered order to request a return review."
        actionLabel="View my orders" onAction={() => router.push({ pathname: '/orders', params: { status: 'received' } })} />}
    {!orderNumber && <Pressable accessibilityRole="button" style={styles.linkButton} onPress={retry}><Text style={styles.status}>Refresh requests</Text></Pressable>}
  </AppScreen>;
}
const createStyles = (AppColors: Palette) => StyleSheet.create({
  intro: { fontSize: 15, lineHeight: 22, color: AppColors.textMuted },
  card: { padding: 20, gap: 14, borderRadius: 16, backgroundColor: AppColors.surface },
  title: { fontSize: 16, fontWeight: '600', color: AppColors.text },
  body: { fontSize: 14, lineHeight: 21, color: AppColors.label },
  caption: { fontSize: 12, lineHeight: 18, color: AppColors.textMuted },
  status: { fontSize: 14, fontWeight: '600', color: AppColors.link },
  option: { minHeight: 48, padding: 14, borderWidth: 1, borderColor: AppColors.border, borderRadius: 10 },
  selected: { borderColor: AppColors.primary, backgroundColor: AppColors.primarySoft },
  input: { minHeight: 120, textAlignVertical: 'top', borderWidth: 1, borderColor: AppColors.border, borderRadius: 10, padding: 14, fontSize: 16, color: AppColors.text },
  error: { fontSize: 14, color: AppColors.error },
  linkButton: { minHeight: 44, justifyContent: 'center' },
});
