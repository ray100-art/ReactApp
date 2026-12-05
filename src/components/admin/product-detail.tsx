// Everything on one product's page. The screen (src/app/admin/product/[id].tsx)
// loads the product and its stock history and shows this.
//
//   Stock          On shelf / Owed / Waiting orders, explained in words
//   Restock        the main stock action: adds units that arrived
//   Count stock    replaces the count after counting the shelf (asks first)
//   Price and availability
//   Details        category, options, delivery, description; "Edit details"
//                  opens their form (src/app/admin/product/edit/[id].tsx)
//   Stock history  every change: how much, why, when and who
//
// Wide screens put the forms in a narrower right-hand column.
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AdminScreen } from '@/components/admin/admin-screen';
import { ConfirmDialog, type ConfirmRequest } from '@/components/admin/confirm-dialog';
import { DetailColumns, DetailHeader, FigureStrip, useDetailColumns } from '@/components/admin/detail';
import { useLeftMessage } from '@/components/admin/flash';
import { errorText, wholeNumber } from '@/components/admin/form-utils';
import { radius, space, useAdminLayout, useAdminStyles, type AdminPalette } from '@/components/admin/theme';
import {
  ActionButton, createAdminStyles, Detail, Divider, Field, Message, Panel, Section, Tag, TextButton, ToggleRow,
} from '@/components/admin/ui';
import { ProductImage } from '@/components/shop/product-image';
import { useAuth } from '@/context/auth';
import {
  countStock, LOW_STOCK_LIMIT, restockProduct, STOCK_REASON_LABELS, updateProduct, type AdminProduct, type ProductAbout,
  type StockMovement,
} from '@/data/admin-api';
import { formatDateTime, formatPrice } from '@/utils/format';

type Result = { tone: 'success' | 'error'; text: string } | null;

function units(count: number) {
  return `${count} ${count === 1 ? 'unit' : 'units'}`;
}

export function ProductDetail({ product, about, history, staleError = '', onChanged }: {
  product: AdminProduct; about: ProductAbout; history: StockMovement[]; staleError?: string; onChanged: () => void;
}) {
  const styles = useAdminStyles(createStyles);
  const twoColumns = useDetailColumns();
  // "Product added." or "Details saved.", left by the form that just closed
  const saved = useLeftMessage(`product:${product.id}`);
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
  const details = <Details product={product} about={about} />;
  const stock = <Stock product={product} />;
  const restock = <RestockForm product={product} onDone={onChanged} />;
  const count = <CountForm product={product} onDone={onChanged} />;
  const price = <PriceForm product={product} onDone={onChanged} />;
  const historyList = <StockHistory history={history} />;

  return (
    <AdminScreen title="Product details">
      {header}
      {!!saved && <Message tone="success" text={saved} />}
      {stale}
      {twoColumns ? (
        <DetailColumns main={<>{stock}{details}{historyList}</>} side={<>{restock}{count}{price}</>} />
      ) : (
        <>{stock}{restock}{count}{price}{details}{historyList}</>
      )}
    </AdminScreen>
  );
}

// What customers see besides price and stock. Changed on its own form.
function Details({ product, about }: { product: AdminProduct; about: ProductAbout }) {
  const styles = useAdminStyles(createStyles);
  return (
    <Section title="Details"
      action={
        <View style={styles.sectionLinks}>
          {product.isActive && (
            <TextButton label="View in shop" icon="open" accessibilityLabel={`View ${product.title} in the shop`}
              onPress={() => router.push({ pathname: '/product/[id]', params: { id: product.id } })} />
          )}
          <TextButton label="Edit details" icon="edit" accessibilityLabel={`Edit the details of ${product.title}`}
            onPress={() => router.push({ pathname: '/admin/product/edit/[id]', params: { id: product.id } })} />
        </View>
      }>
      <Panel padded>
        <View style={styles.details}>
          <Detail label="Category" value={about.categoryName} />
          <Detail label="Delivery" value={about.freeShipping ? 'Free delivery' : 'Usual delivery fee'} />
          <Detail label="Flash deal" value={about.isFlashDeal ? 'Yes, listed in Flash deals' : 'No'} />
          <Divider />
          <View style={styles.aboutBlock}>
            <Text style={styles.aboutLabel}>Options</Text>
            {about.options.length === 0 ? <Text style={styles.muted}>None: customers buy it as it is.</Text>
              : about.options.map((option) => (
                <Text key={option.name} style={styles.body}>
                  <Text style={styles.optionName}>{option.name}: </Text>{option.values.join(', ')}
                </Text>
              ))}
          </View>
          <View style={styles.aboutBlock}>
            <Text style={styles.aboutLabel}>Description</Text>
            {about.description.trim()
              ? <Text style={styles.body} numberOfLines={6}>{about.description}</Text>
              : <Text style={styles.muted}>No description yet.</Text>}
          </View>
        </View>
      </Panel>
    </Section>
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

// The form's four values, as the database has them now
function savedValues(product: AdminProduct) {
  return {
    price: String(product.price),
    was: product.originalPrice === null ? '' : String(product.originalPrice),
    isActive: product.isActive,
    allowBackorder: product.allowBackorder,
  };
}

function PriceForm({ product, onDone }: { product: AdminProduct; onDone: () => void }) {
  const styles = useAdminStyles(createStyles);
  const saved = savedValues(product);
  const [price, setPrice] = useState(saved.price);
  const [was, setWas] = useState(saved.was);
  const [isActive, setIsActive] = useState(saved.isActive);
  const [allowBackorder, setAllowBackorder] = useState(saved.allowBackorder);
  const [errors, setErrors] = useState<{ price?: string; was?: string }>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);
  // Someone else changed a field that this admin has also edited
  const [conflict, setConflict] = useState(false);

  // When fresh data arrives (after a refresh, or another admin's change),
  // fields nobody touched here take the new values. Fields this admin edited
  // keep their edit; if the same field also changed in the database, we say
  // so, so saving can't quietly undo someone else's change.
  const [base, setBase] = useState(saved);
  if (saved.price !== base.price || saved.was !== base.was
    || saved.isActive !== base.isActive || saved.allowBackorder !== base.allowBackorder) {
    // Changes state while drawing, React's recommended way to follow new props
    const clash = (mine: unknown, before: unknown, now: unknown) => mine !== before && now !== before && mine !== now;
    if (clash(price, base.price, saved.price) || clash(was, base.was, saved.was)
      || clash(isActive, base.isActive, saved.isActive) || clash(allowBackorder, base.allowBackorder, saved.allowBackorder)) {
      setConflict(true);
    }
    if (price === base.price) setPrice(saved.price);
    if (was === base.was) setWas(saved.was);
    if (isActive === base.isActive) setIsActive(saved.isActive);
    if (allowBackorder === base.allowBackorder) setAllowBackorder(saved.allowBackorder);
    setBase(saved);
  }

  const changed = price !== saved.price || was !== saved.was
    || isActive !== saved.isActive || allowBackorder !== saved.allowBackorder;

  // Throw away this admin's edits and show what the database has
  function discard() {
    setPrice(saved.price);
    setWas(saved.was);
    setIsActive(saved.isActive);
    setAllowBackorder(saved.allowBackorder);
    setErrors({});
    setConflict(false);
  }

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
      setConflict(false);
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
          {conflict && changed && (
            <Message tone="warning"
              text="Someone else changed this product while you were editing. Fields you hadn’t touched now show the new values. Check yours before saving: saving replaces theirs." />
          )}
          <Message tone={result?.tone ?? 'success'} text={result?.text ?? ''} />
          <View style={styles.buttons}>
            <ActionButton label="Save changes" variant="secondary" onPress={save} busy={busy} disabled={!changed}
              accessibilityHint={changed ? undefined : 'Change something first'} />
            {changed && <TextButton label="Discard changes" onPress={discard} disabled={busy} />}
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
  sectionLinks: { flexDirection: 'row', flexWrap: 'wrap', marginRight: -10 },
  details: { gap: space.md },
  aboutBlock: { gap: 4 },
  aboutLabel: { fontSize: 15, lineHeight: 20, color: colors.textMuted },
  optionName: { fontWeight: '600' },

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
