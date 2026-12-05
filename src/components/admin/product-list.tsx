// The list of products on the Products tab. Each one shows its photo and
// three stock numbers, always with their names:
//   On shelf        units physically in the shop
//   Owed            units customers have paid for but we don't have (amber)
//   Waiting orders  orders held up by this product
// Phones get rows; wide screens get a table. Tap a product to restock it,
// count it, change its price or see its stock history.
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { TableCells, TableHead, useTableLayout, type Column } from '@/components/admin/lists';
import { space, radius, useAdminStyles, type AdminPalette } from '@/components/admin/theme';
import { createAdminStyles, Divider, Panel, PressRow, Tag, type Tone } from '@/components/admin/ui';
import { ProductImage } from '@/components/shop/product-image';
import { LOW_STOCK_LIMIT, type AdminProduct } from '@/data/admin-api';
import { formatPrice } from '@/utils/format';

const COLUMNS: Column[] = [
  { key: 'product', label: 'Product' },
  { key: 'price', label: 'Price', width: 112, align: 'right' },
  { key: 'onShelf', label: 'On shelf', width: 84, align: 'right' },
  { key: 'owed', label: 'Owed', width: 72, align: 'right' },
  { key: 'waiting', label: 'Waiting orders', width: 124, align: 'right' },
  { key: 'status', label: 'Status', width: 212 },
];
const TABLE_MIN_WIDTH = 960; // narrower than this, product names get cramped

// Short labels for anything unusual about a product. Words, not just colour.
function productTags(product: AdminProduct): { label: string; tone: Tone }[] {
  const tags: { label: string; tone: Tone }[] = [];
  if (!product.isActive) tags.push({ label: 'Off sale', tone: 'neutral' });
  if (product.isActive && product.stock <= 0 && !product.allowBackorder) tags.push({ label: 'Sold out', tone: 'warning' });
  if (product.isActive && product.stock > 0 && product.stock <= LOW_STOCK_LIMIT) {
    tags.push({ label: `${product.stock} left to sell`, tone: 'warning' });
  }
  if (!product.allowBackorder) tags.push({ label: 'Backorder off', tone: 'neutral' });
  return tags;
}

function onSale(product: AdminProduct) {
  return !!product.originalPrice && product.originalPrice > product.price;
}

function describe(product: AdminProduct) {
  const price = onSale(product)
    ? `${formatPrice(product.price)}, was ${formatPrice(product.originalPrice!)}`
    : formatPrice(product.price);
  const parts = [product.title, price, `${product.onShelf} on shelf`];
  if (product.owed > 0) {
    parts.push(`${product.owed} owed to ${product.ordersWaiting} ${product.ordersWaiting === 1 ? 'order' : 'orders'}`);
  }
  parts.push(...productTags(product).map((tag) => tag.label));
  return parts.join(', ');
}

export function ProductList({ products }: { products: AdminProduct[] }) {
  const table = useTableLayout(TABLE_MIN_WIDTH);
  return (
    <Panel>
      {table && <TableHead columns={COLUMNS} />}
      {products.map((product, index) => (
        <View key={product.id}>
          {index > 0 && <Divider />}
          <PressRow
            onPress={() => router.push({ pathname: '/admin/product/[id]', params: { id: product.id } })}
            accessibilityLabel={describe(product)}>
            {table ? <ProductCells product={product} /> : <ProductLines product={product} />}
          </PressRow>
        </View>
      ))}
    </Panel>
  );
}

// Phone layout: photo, name, price and code, then the three stock numbers
function ProductLines({ product }: { product: AdminProduct }) {
  const styles = useAdminStyles(createStyles);
  const tags = productTags(product);
  return (
    <View style={styles.row}>
      <ProductImage source={product.image} style={styles.thumb} />
      <View style={styles.lines}>
        <Text style={styles.strong} numberOfLines={2}>{product.title}</Text>
        <Text style={[styles.muted, styles.number]}>
          {formatPrice(product.price)}
          {onSale(product) && <>{' '}<Text style={styles.was}>{formatPrice(product.originalPrice!)}</Text></>}
          {' · '}{product.id}
        </Text>
        <View style={styles.figures}>
          <Figure label="On shelf" value={product.onShelf} />
          <Figure label="Owed" value={product.owed} warn={product.owed > 0} />
          <Figure label="Waiting orders" value={product.ordersWaiting} warn={product.ordersWaiting > 0} />
        </View>
        {tags.length > 0 && (
          <View style={styles.tags}>
            {tags.map((tag) => <Tag key={tag.label} label={tag.label} tone={tag.tone} />)}
          </View>
        )}
      </View>
    </View>
  );
}

// A small named number, e.g. "OWED / 3". Amber when something is owed.
function Figure({ label, value, warn = false }: { label: string; value: number; warn?: boolean }) {
  const styles = useAdminStyles(createStyles);
  return (
    <View style={styles.figure}>
      <Text style={[styles.figureLabel, warn && styles.warnText]}>{label}</Text>
      <Text style={[styles.figureValue, warn && styles.warnText]}>{value}</Text>
    </View>
  );
}

// Wide layout: one table row
function ProductCells({ product }: { product: AdminProduct }) {
  const styles = useAdminStyles(createStyles);
  const tags = productTags(product);
  return (
    <TableCells columns={COLUMNS} cells={{
      product: (
        <View style={styles.productCell}>
          <ProductImage source={product.image} style={styles.thumbSmall} />
          <View style={styles.flex}>
            <Text style={[styles.body, styles.semibold]} numberOfLines={2}>{product.title}</Text>
            <Text style={[styles.muted, styles.number]} numberOfLines={1}>{product.id}</Text>
          </View>
        </View>
      ),
      price: (
        <>
          <Text style={[styles.body, styles.number]}>{formatPrice(product.price)}</Text>
          {onSale(product) && <Text style={[styles.was, styles.number]}>{formatPrice(product.originalPrice!)}</Text>}
        </>
      ),
      onShelf: <Text style={[styles.body, styles.number]}>{product.onShelf}</Text>,
      owed: <Text style={[styles.body, styles.number, product.owed > 0 && styles.owed]}>{product.owed}</Text>,
      waiting: (
        <Text style={[styles.body, styles.number, product.ordersWaiting > 0 && styles.owed]}>{product.ordersWaiting}</Text>
      ),
      status: (
        <View style={styles.tags}>
          {product.isActive && tags.length === 0 && <Tag label="On sale" tone="success" />}
          {tags.map((tag) => <Tag key={tag.label} label={tag.label} tone={tag.tone} />)}
        </View>
      ),
    }} />
  );
}

const createStyles = (colors: AdminPalette) => StyleSheet.create({
  ...createAdminStyles(colors),
  flex: { flex: 1, minWidth: 0, gap: 2 },
  semibold: { fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  thumb: { width: 60, height: 60, borderRadius: radius.md },
  thumbSmall: { width: 44, height: 44, borderRadius: radius.sm },
  lines: { flex: 1, minWidth: 0, gap: 3 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, rowGap: space.sm, marginTop: 6 },
  figure: { gap: 1 },
  figureLabel: { fontSize: 13, lineHeight: 18, color: colors.textMuted },
  figureValue: { fontSize: 17, lineHeight: 22, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  warnText: { color: colors.amberText },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  productCell: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  was: { fontSize: 13, lineHeight: 18, color: colors.textMuted, textDecorationLine: 'line-through' },
  owed: { color: colors.amberText, fontWeight: '700' },
});
