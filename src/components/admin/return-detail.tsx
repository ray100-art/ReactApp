// Everything on one return request's page. The screen
// (src/app/admin/return/[id].tsx) loads the return and shows this.
//
// What the customer wrote and what staff wrote are kept apart: the
// customer's words sit in their own quoted block; staff notes only appear in
// the history, each labelled with what it is (reason, condition, reference).
//
// Approving, receiving and refunding are the main button (bottom bar on
// phones). Declining is a quiet red link that asks for a reason first.
// Recording a refund never moves money: the dialog and the page both say so.
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { AdminScreen } from '@/components/admin/admin-screen';
import { ConfirmDialog, type ConfirmRequest } from '@/components/admin/confirm-dialog';
import {
  ActionBar, Callout, CustomerQuote, DetailColumns, DetailHeader, Timeline, useDetailColumns, type TimelineEntry,
} from '@/components/admin/detail';
import { WaitingAge } from '@/components/admin/lists';
import { space, useAdminStyles, type AdminPalette } from '@/components/admin/theme';
import {
  ActionButton, createAdminStyles, Detail, Divider, Message, Panel, ReturnStatusPill, Section, Tag, TextButton, type Tone,
} from '@/components/admin/ui';
import type { IconName } from '@/components/icon';
import {
  RETURN_NEXT_STEPS, RETURN_STATUS_LABELS, setReturnStatus, type AdminReturn, type ReturnStatus,
} from '@/data/admin-api';
import { formatDateTime, formatPrice } from '@/utils/format';

const STEP_LABELS: Record<ReturnStatus, string> = {
  approved: 'Approve return',
  declined: 'Decline return',
  received: 'Mark as received',
  refunded: 'Record refund',
  requested: 'Requested',
};

const NO_MONEY = 'Recording a refund doesn’t move any money: payments aren’t connected to Sokoni.';

// Where the return stands and what to do next
function situation(item: AdminReturn): { tone: Tone; icon: IconName; title: string; body: string } {
  switch (item.status) {
    case 'requested':
      return { tone: 'warning', icon: 'returns', title: 'New request', body: 'Read what the customer said, then approve or decline it.' };
    case 'approved':
      return {
        tone: 'info', icon: 'truck', title: 'Waiting for the goods',
        body: 'Mark it as received when they’re back in the shop. You’ll choose then whether they go back into stock.',
      };
    case 'received':
      return { tone: 'warning', icon: 'wallet', title: 'Refund due', body: `Send the refund yourself, then record it here. ${NO_MONEY}` };
    case 'refunded':
      return { tone: 'success', icon: 'check', title: 'Finished', body: 'The refund was recorded. It was sent outside Sokoni.' };
    default:
      return { tone: 'neutral', icon: 'close', title: 'Declined', body: 'The customer can see that it was declined.' };
  }
}

// What each change is called in the history, and what its staff note means
const EVENT_TITLES: Record<ReturnStatus, string> = {
  requested: 'Requested',
  approved: 'Approved',
  declined: 'Declined',
  received: 'Goods received',
  refunded: 'Refund recorded',
};
const NOTE_LABELS: Partial<Record<ReturnStatus, string>> = {
  declined: 'Staff note · why it was declined',
  received: 'Staff note · condition of the goods',
  refunded: 'Staff note · refund reference',
};
const EVENT_TONES: Partial<Record<ReturnStatus, Tone>> = { approved: 'info', received: 'warning', refunded: 'success', declined: 'neutral' };

// staleError: the last refresh failed, so this is the return as last loaded
export function ReturnDetail({ item, staleError = '', onChanged }: { item: AdminReturn; staleError?: string; onChanged: () => void }) {
  const styles = useAdminStyles(createStyles);
  const twoColumns = useDetailColumns();
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  async function apply(to: ReturnStatus, note: string, restock: boolean) {
    await setReturnStatus(item.id, to, note, restock);
    setResult({
      tone: 'success',
      text: `Return ${RETURN_STATUS_LABELS[to].toLowerCase()}.` + (restock ? ' The units are back in stock.' : ''),
    });
    onChanged();
  }

  function act(to: ReturnStatus) {
    setResult(null);
    if (to === 'approved') {
      setBusy(true);
      apply(to, '', false)
        .catch((e: unknown) => setResult({ tone: 'error', text: e instanceof Error ? e.message : 'Something went wrong.' }))
        .finally(() => setBusy(false));
      return;
    }
    if (to === 'received') {
      setConfirm({
        title: `Received the return for ${item.orderNumber}?`,
        message: 'Confirm the goods are back in the shop.',
        confirmLabel: 'Mark as received',
        noteLabel: 'Condition of the goods',
        // Off at first: returned goods are often damaged
        toggle: {
          label: 'Put the units back into stock',
          onDetail: 'They can be sold again',
          offDetail: 'Leave off if the goods are damaged',
        },
        run: (note, restock) => apply('received', note, restock),
      });
      return;
    }
    setConfirm({
      title: to === 'declined' ? 'Decline this return?' : `Record the refund for ${item.orderNumber}?`,
      message: to === 'declined'
        ? 'The customer sees that it was declined. Tell them why, too.'
        : `Only once you’ve sent the refund. ${NO_MONEY}`,
      confirmLabel: STEP_LABELS[to],
      danger: to === 'declined',
      noteLabel: to === 'declined' ? 'Why it is declined' : 'Refund reference',
      noteRequired: to === 'declined',
      run: (note) => apply(to, note, false),
    });
  }

  const steps = RETURN_NEXT_STEPS[item.status];
  const mainSteps = steps.filter((to) => to !== 'declined');
  const canDecline = steps.includes('declined');
  const open = item.status === 'requested' || item.status === 'approved' || item.status === 'received';

  const buttons = mainSteps.map((to) => (
    <ActionButton key={to} label={STEP_LABELS[to]} grow onPress={() => act(to)}
      busy={busy && to === 'approved'} disabled={busy} />
  ));
  const hasActions = buttons.length > 0 || !!result;
  const actionBar = hasActions && <ActionBar message={result}>{buttons.length > 0 ? buttons : undefined}</ActionBar>;
  const declineLink = canDecline && (
    <View style={styles.dangerRow}>
      <TextButton label={STEP_LABELS.declined} icon="close" tone="danger" onPress={() => act('declined')} disabled={busy} />
    </View>
  );

  const now = situation(item);
  const header = (
    <DetailHeader
      eyebrow="Return request"
      title={`Order ${item.orderNumber}`}
      meta={
        <>
          <Text style={styles.muted}>Requested {formatDateTime(item.createdAt)}</Text>
          {open && <WaitingAge date={item.createdAt} prefix="Waiting " />}
        </>
      }
      badges={
        <>
          <ReturnStatusPill status={item.status} />
          {item.restocked && <Tag tone="success" label="Back in stock" />}
        </>
      }
    />
  );
  const stale = !!staleError && <Message tone="error" text={`Showing the return as last loaded. ${staleError}`} />;
  const callout = <Callout tone={now.tone} icon={now.icon} title={now.title} body={now.body} />;
  const said = (
    <Section title="What the customer said">
      <Panel padded>
        <View style={styles.said}>
          <Detail label="Reason" value={<Text style={styles.strong}>{item.reason}</Text>} />
          <CustomerQuote text={item.notes} />
        </View>
      </Panel>
    </Section>
  );
  const order = <OrderSummary item={item} />;
  const history = <History item={item} />;

  return (
    <AdminScreen title="Return details" footer={!twoColumns && actionBar ? actionBar : undefined}>
      {header}
      {stale}
      {twoColumns ? (
        <DetailColumns
          main={<>{said}{history}</>}
          side={
            <>
              <View style={styles.statusGroup}>
                {callout}
                {(hasActions || declineLink) && (
                  <Panel padded>
                    <View style={styles.sideActions}>
                      {actionBar}
                      {hasActions && declineLink && <Divider />}
                      {declineLink}
                    </View>
                  </Panel>
                )}
              </View>
              {order}
            </>
          }
        />
      ) : (
        <>
          <View style={styles.statusGroup}>
            {callout}
            {declineLink}
          </View>
          {said}
          {order}
          {history}
        </>
      )}
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </AdminScreen>
  );
}

function OrderSummary({ item }: { item: AdminReturn }) {
  const styles = useAdminStyles(createStyles);
  return (
    <Section title="The order"
      action={
        <TextButton label="Open order" icon="open"
          onPress={() => router.push({ pathname: '/admin/order/[id]', params: { id: item.orderNumber } })}
          accessibilityLabel={`Open order ${item.orderNumber}`} />
      }>
      <Panel padded>
        <View style={styles.orderBody}>
          {item.items.map((line, index) => (
            <Text key={index} style={styles.body}>
              <Text style={[styles.strong, styles.number]}>{line.quantity} ×</Text> {line.title}
            </Text>
          ))}
        </View>
        <Divider />
        <View style={styles.orderFacts}>
          <Detail label="Order total" value={formatPrice(item.total)} />
          <Detail label="Customer" value={item.customer} />
          <View style={styles.phoneRow}>
            <Text style={styles.detailLabel}>Phone</Text>
            <Pressable onPress={() => Linking.openURL(`tel:${item.phone.replace(/[^\d+]/g, '')}`)}
              accessibilityRole="link" accessibilityLabel={`Call ${item.customer} on ${item.phone}`}
              style={({ pressed }) => [styles.callLink, pressed && styles.pressed]}>
              <Text style={[styles.link, styles.number]}>{item.phone}</Text>
            </Pressable>
          </View>
        </View>
      </Panel>
    </Section>
  );
}

function History({ item }: { item: AdminReturn }) {
  const entries: TimelineEntry[] = [
    { key: 'requested', title: 'Requested by the customer', time: item.createdAt, tone: 'warning' },
    ...item.events.map((event) => ({
      key: event.id,
      title: EVENT_TITLES[event.to],
      time: event.createdAt,
      tone: EVENT_TONES[event.to],
      detail: event.to === 'received' ? (event.restocked ? 'Units put back into stock' : 'Not put back into stock') : undefined,
      note: event.note ? { label: NOTE_LABELS[event.to] ?? 'Staff note', text: event.note } : undefined,
    })),
  ];
  return (
    <Section title="History">
      <Timeline entries={entries} />
    </Section>
  );
}

const createStyles = (colors: AdminPalette) => StyleSheet.create({
  ...createAdminStyles(colors),
  pressed: { opacity: 0.7 },
  statusGroup: { gap: space.sm },
  sideActions: { gap: space.md },
  dangerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginLeft: -10 },
  said: { gap: space.lg },
  orderBody: { gap: space.xs, marginBottom: space.md },
  orderFacts: { gap: space.sm, marginTop: space.md },
  phoneRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  detailLabel: { fontSize: 15, color: colors.textMuted },
  callLink: { minHeight: 44, justifyContent: 'center' },
});
