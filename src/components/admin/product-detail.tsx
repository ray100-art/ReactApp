// Everything on one product's page. The screen (src/app/admin/product/[id].tsx)
// loads the product and its stock history and shows this.
//
//   Stock          On shelf / Owed / Waiting orders, explained in words
//   Restock        the main stock action: adds units that arrived
//   Count stock    replaces the count after counting the shelf (asks first)
//   Price and availability
//   Stock history  every change: how much, why, when and who
//
// Wide screens put the forms in a narrower right-hand column.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AdminScreen } from '@/components/admin/admin-screen';
import { ConfirmDialog, type ConfirmRequest } from '@/components/admin/confirm-dialog';
import { DetailColumns, DetailHeader, FigureStrip, useDetailColumns } from '@/components/admin/detail';
import { radius, space, useAdminLayout, useAdminStyles, type AdminPalette } from '@/components/admin/theme';
import {
  ActionButton, createAdminStyles, Divider, Field, Message, Panel, Section, Tag, ToggleRow,
} from '@/components/admin/ui';
import { ProductImage } from '@/components/shop/product-image';
import { useAuth } from '@/context/auth';
import {
  countStock, LOW_STOCK_LIMIT, restockProduct, STOCK_REASON_LABELS, updateProduct, type AdminProduct, type StockMovement,
} from '@/data/admin-api';
import { formatDateTime, formatPrice } from '@/utils/format';

type Result = { tone: 'success' | 'error'; text: string } | null;

// Whole numbers only; '' or anything else -> null
function wholeNumber(text: string): number | null {
  const clean = text.replace(/[,\s]/g, '');
  return /^\d+$/.test(clean) ? Number(clean) : null;
}

function units(count: number) {
  return `${count} ${count === 1 ? 'unit' : 'units'}`;
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Please try again.');

export function ProductDetail({ product, history, staleError = '', onChanged }: {
  product: AdminProduct; history: StockMovement[]; staleError?: string; onChanged: () => void;
}) {
  const styles = useAdminStyles(createStyles);
  const twoColumns = useDetailColumns();
  const onSale = !!product.originalPrice && product.originalPrice > product.price;

  const header = (
    <DetailHeader
      eyebrow={product.id}
      title={product.title}
      image={<ProductImage source={product.image} style={twoColumns ? styles.imageLarge : styles.image} />}
      meta={
        <Text style={styles.number}>
          <Text style={styles.price}>{formatPrice(product.price)}</Text>
          {onSale && <>{'  '}<Text style={styles.was}>{formatPrice(product.originalPrice!)}</Text></>}
          <Text style={styles.muted}>  ·  {product.sold} sold</Text>
        </Text>
      }
      badges={
        <>
          <Tag tone={product.isActive ? 'success' : 'neutral'} label={product.isActive ? 'On sale' : 'Off sale'} />
          {onSale && <Tag tone="info" label="Reduced price" />}
          <Tag label={product.allowBackorder ? 'Backorders on' : 'Backorders off'} />
        </>
      }
    />
  );
  const stale = !!staleError && <Message tone="error" text={`Showing the product as last loaded. ${staleError}`} />;
  const stock = <Stock product={product} />;
  const restock = <RestockForm product={product} onDone={onChanged} />;
  const count = <CountForm product={product} onDone={onChanged} />;
  const price = <PriceForm product={product} onDone={onChanged} />;
  const historyList = <StockHistory history={history} />;

  return (
    <AdminScreen title="Product details">
      {header}
      {stale}
      {twoColumns ? (
        <DetailColumns main={<>{stock}{historyList}</>} side={<>{restock}{count}{price}</>} />
      ) : (
        <>{stock}{restock}{count}{price}{historyList}</>
      )}
    </AdminScreen>
  );
}

// The three numbers that matter, then what they mean in words
function Stock({ product }: { product: AdminProduct }) {
  const styles = useAdminStyles(createStyles);
  const promised = product.unshippedUnits - product.owed; // on the shelf, but already sold
  const free = Math.max(0, product.stock);
  return (
    <Section title="Stock">
      <FigureStrip wrapBelow={300} figures={[
        { label: 'On shelf', value: String(product.onShelf) },
        { label: 'Owed', value: String(product.owed), warn: product.owed > 0 },
        { label: 'Waiting orders', value: String(product.ordersWaiting), warn: product.ordersWaiting > 0 },
      ]} />
      <View style={styles.explain}>
        {product.owed > 0 && (
          <Text style={styles.warning}>
            Customers have paid for {units(product.owed)} you don’t have, so {product.ordersWaiting}{' '}
            {product.ordersWaiting === 1 ? 'order is' : 'orders are'} waiting. Restock to send {product.ordersWaiting === 1 ? 'it' : 'them'}.
          </Text>
        )}
        <Text style={styles.muted}>
          {promised > 0 ? `${units(promised)} on the shelf ${promised === 1 ? 'is' : 'are'} already sold and waiting to be sent. ` : ''}
          {free} free to sell
          {product.isActive && free > 0 && free <= LOW_STOCK_LIMIT ? ', which is running low' : ''}.
        </Text>
      </View>
    </Section>
  );
}

function RestockForm({ product, onDone }: { product: AdminProduct; onDone: () => void }) {
  const styles = useAdminStyles(createStyles);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const [fieldError, setFieldError] = useState('');

  async function save() {
    const added = wholeNumber(amount);
    if (added === null || added < 1 || added > 10000) {
      setFieldError('Enter how many units arrived (1 to 10,000)');
      return;
    }
    setFieldError('');
    setBusy(true);
    setResult(null);
    try {
      await restockProduct(product.id, added, note);
      setAmount('');
      setNote('');
      const toOrders = Math.min(added, product.owed);
      setResult({
        tone: 'success',
        text: `Added ${units(added)}.` + (toOrders > 0 ? ` ${toOrders} went to waiting orders.` : ''),
      });
      onDone();
    } catch (e) {
      setResult({ tone: 'error', text: errorText(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="Restock" subtitle="A delivery arrived? Add the new units to what’s recorded.">
      <Panel padded>
        <View style={styles.form}>
          <Field label="Units that arrived" value={amount} onChangeText={setAmount} keyboardType="number-pad" maxLength={6}
            error={fieldError}
            hint={product.owed > 0
              ? `The first ${product.owed} go to the ${product.ordersWaiting === 1 ? 'order' : `${product.ordersWaiting} orders`} waiting for them.`
              : 'Added on top of the current count.'} />
          <Field label="Note (optional)" value={note} onChangeText={setNote} maxLength={300} placeholder="e.g. Supplier delivery" />
          <Message tone={result?.tone ?? 'success'} text={result?.text ?? ''} />
          <View style={styles.buttons}>
            <ActionButton label="Add to stock" icon="package" onPress={save} busy={busy} />
          </View>
        </View>
      </Panel>
    </Section>
  );
}

function CountForm({ product, onDone }: { product: AdminProduct; onDone: () => void }) {
  const styles = useAdminStyles(createStyles);
  const [counted, setCounted] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [result, setResult] = useState<Result>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  function review() {
    const amount = wholeNumber(counted);
    if (amount === null || amount > 1000000) {
      setFieldError('Enter how many units you counted on the shelf (0 or more)');
      return;
    }
    setFieldError('');
    setResult(null);
    const difference = amount - product.onShelf;
    const owedAfter = Math.max(0, product.unshippedUnits - amount);
    setConfirm({
      title: `Set the shelf count to ${amount}?`,
      message:
        (difference === 0 ? 'That matches the current count. ' : `That’s ${Math.abs(difference)} ${difference > 0 ? 'more' : 'fewer'} than recorded. `) +
        (owedAfter > 0 ? `${units(owedAfter)} will be owed to waiting orders.` : 'All unshipped orders stay covered.'),
      confirmLabel: 'Save count',
      danger: difference < 0,
      noteLabel: 'Why the count changed (e.g. "2 damaged")',
      noteRequired: true,
      run: async (note) => {
        await countStock(product.id, amount, note);
        setCounted('');
        setResult({ tone: 'success', text: `Shelf count saved: ${amount}.` });
        onDone();
      },
    });
  }

  return (
    <Section title="Count stock" subtitle="Counted the shelf, or found units damaged or lost? This replaces the recorded count.">
      <Panel padded>
        <View style={styles.form}>
          <Field label="Units on the shelf now" value={counted} onChangeText={setCounted} keyboardType="number-pad" maxLength={7}
            error={fieldError} placeholder={String(product.onShelf)}
            hint={`Recorded now: ${product.onShelf}. Include units waiting to be sent to customers.`} />
          <Message tone={result?.tone ?? 'success'} text={result?.text ?? ''} />
          <View style={styles.buttons}>
            <ActionButton label="Review count" variant="secondary" onPress={review} />
          </View>
        </View>
      </Panel>
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </Section>
  );
}

function PriceForm({ product, onDone }: { product: AdminProduct; onDone: () => void }) {
  const styles = useAdminStyles(createStyles);
  const [price, setPrice] = useState(String(product.price));
  const [was, setWas] = useState(product.originalPrice === null ? '' : String(product.originalPrice));
  const [isActive, setIsActive] = useState(product.isActive);
  const [allowBackorder, setAllowBackorder] = useState(product.allowBackorder);
  const [errors, setErrors] = useState<{ price?: string; was?: string }>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);

  const changed = price !== String(product.price) || was !== (product.originalPrice === null ? '' : String(product.originalPrice))
    || isActive !== product.isActive || allowBackorder !== product.allowBackorder;

  async function save() {
    const newPrice = wholeNumber(price);
    const newWas = was.trim() === '' ? null : wholeNumber(was);
    const nextErrors: typeof errors = {};
    if (newPrice === null || newPrice > 10000000) nextErrors.price = 'Enter the price in whole shillings';
    if (was.trim() !== '' && (newWas === null || (newPrice !== null && newWas <= newPrice))) {
      nextErrors.was = 'Must be higher than the price, or left empty';
    }
    setErrors(nextErrors);
    if (nextErrors.price || nextErrors.was || newPrice === null) return;

    setBusy(true);
    setResult(null);
    try {
      await updateProduct(product.id, { price: newPrice, originalPrice: newWas, isActive, allowBackorder });
      setResult({ tone: 'success', text: 'Saved. Existing orders keep the price they were placed at.' });
      onDone();
    } catch (e) {
      setResult({ tone: 'error', text: errorText(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="Price and availability">
      <Panel padded>
        <View style={styles.form}>
          <Field label="Price (KSh)" value={price} onChangeText={setPrice} keyboardType="number-pad" maxLength={9}
            error={errors.price} hint="New orders pay this. Existing orders keep their price." />
          <Field label="Was price (KSh, optional)" value={was} onChangeText={setWas} keyboardType="number-pad" maxLength={9}
            error={errors.was} hint="Shown crossed out next to the price, as a sale." />
          <View>
            <ToggleRow label="On sale" detail={isActive ? 'Customers can see and buy it' : 'Hidden from the shop'}
              value={isActive} onChange={setIsActive} />
            <Divider />
            <ToggleRow label="Allow backorders"
              detail={allowBackorder ? 'Can be ordered beyond stock; customers are told it ships when restocked' : 'Stops at the stock available'}
              value={allowBackorder} onChange={setAllowBackorder} />
          </View>
          <Message tone={result?.tone ?? 'success'} text={result?.text ?? ''} />
          <View style={styles.buttons}>
            <ActionButton label="Save changes" variant="secondary" onPress={save} busy={busy} disabled={!changed}
              accessibilityHint={changed ? undefined : 'Change something first'} />
          </View>
        </View>
      </Panel>
    </Section>
  );
}

// Who made a change, from the user id saved with it. Customers' own orders
// carry the customer's id; edits typed into Supabase's Table Editor have none.
function byWhom(move: StockMovement, myId: string | undefined) {
  if (!move.actor) return 'in the Table Editor';
  if (move.actor === myId) return 'by you';
  if (move.reason === 'order') return 'by the customer';
  return 'by another admin';
}

// Stock after the change, in words: a negative number means units are owed
function stockAfter(value: number) {
  return value >= 0 ? `then ${value} free to sell` : `then ${-value} owed`;
}

function StockHistory({ history }: { history: StockMovement[] }) {
  const styles = useAdminStyles(createStyles);
  const { user } = useAuth();
  const { isWide } = useAdminLayout(); // room for the "then …" column on the right
  return (
    <Section title="Stock history" subtitle={history.length >= 50 ? 'The latest 50 changes, newest first.' : 'Every change, newest first.'}>
      <Panel>
        {history.length === 0 && <Text style={[styles.muted, styles.emptyHistory]}>No stock changes recorded yet.</Text>}
        {history.map((move, index) => {
          const up = move.change > 0;
          const reason = STOCK_REASON_LABELS[move.reason] ?? move.reason;
          const when = `${formatDateTime(move.createdAt)} · ${byWhom(move, user?.id)}`;
          return (
            <View key={move.id}>
              {index > 0 && <Divider />}
              <View style={styles.move} accessible
                accessibilityLabel={[
                  `${up ? 'Added' : 'Removed'} ${Math.abs(move.change)}`, reason, move.orderNumber,
                  move.note && `note: ${move.note}`, when, stockAfter(move.stockAfter),
                ].filter(Boolean).join(', ')}>
                <View style={[styles.change, up ? styles.changeUp : styles.changeDown]}>
                  <Text style={[styles.changeText, up ? styles.changeUpText : styles.changeDownText]}>
                    {up ? `+${move.change}` : `−${Math.abs(move.change)}`}
                  </Text>
                </View>
                <View style={styles.moveText}>
                  <Text style={styles.moveTitle}>
                    {reason}{move.orderNumber ? <Text style={[styles.muted, styles.number]}>  {move.orderNumber}</Text> : null}
                  </Text>
                  {!!move.note && <Text style={styles.body}>“{move.note}”</Text>}
                  <Text style={[styles.muted, styles.number]}>{when}</Text>
                  {!isWide && <Text style={[styles.muted, styles.number, move.stockAfter < 0 && styles.afterOwed]}>{stockAfter(move.stockAfter)}</Text>}
                </View>
                {isWide && <Text style={[styles.after, styles.number, move.stockAfter < 0 && styles.afterOwed]}>{stockAfter(move.stockAfter)}</Text>}
              </View>
            </View>
          );
        })}
      </Panel>
    </Section>
  );
}

const createStyles = (colors: AdminPalette) => StyleSheet.create({
  ...createAdminStyles(colors),
  image: { width: 76, height: 76, borderRadius: radius.md, alignSelf: 'flex-start' },
  imageLarge: { width: 112, height: 112, borderRadius: radius.lg, alignSelf: 'flex-start' },
  price: { fontSize: 19, lineHeight: 26, fontWeight: '700', color: colors.text },
  was: { fontSize: 15, color: colors.textMuted, textDecorationLine: 'line-through' },
  explain: { gap: space.xs },
  form: { gap: space.lg },

  emptyHistory: { padding: space.lg },
  move: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg },
  change: { width: 56, paddingVertical: 4, borderRadius: radius.sm, alignItems: 'center' },
  changeUp: { backgroundColor: colors.successBg },
  changeDown: { backgroundColor: colors.dangerSoft },
  changeText: { fontSize: 16, lineHeight: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  changeUpText: { color: colors.successText },
  changeDownText: { color: colors.dangerText },
  moveText: { flex: 1, minWidth: 0, gap: 2 },
  moveTitle: { fontSize: 16, lineHeight: 22, fontWeight: '600', color: colors.text },
  after: { fontSize: 14, lineHeight: 22, color: colors.textMuted, textAlign: 'right', maxWidth: 120 },
  afterOwed: { color: colors.amberText, fontWeight: '600' },
});
