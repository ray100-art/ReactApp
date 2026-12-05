// Checks the shop's database rules without touching the real database:
// loads every migration (01-20) into a throwaway in-memory Postgres and tries
// the admin features as an admin, as customers, and as a signed-out visitor.
// Run with: node scripts/check-admin-sql.mjs
import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const MIGRATIONS = [
  '01_schema.sql', '02_seed.sql', '03_photo_collection.sql', '04_shopping_categories.sql',
  '05_burst_collection.sql', '06_saved_addresses.sql', '07_return_requests.sql', '08_product_reviews.sql',
  '09_wishlist.sql', '10_allow_backorders.sql', '11_restock_cancelled_orders.sql', '12_admin_role.sql',
  '13_stock_movements.sql', '14_order_admin.sql', '15_returns_admin.sql', '16_ship_lock.sql',
  '17_product_editor.sql', '18_search_and_sales.sql', '19_reports.sql',
  '20_reviews_and_tracking.sql',
];

const db = new PGlite();

// Just enough of Supabase: the auth schema, auth.uid(), storage and the two roles
await db.exec(`
  create role anon; create role authenticated;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  -- Uploaded files. In Supabase this table already exists with its security rules switched on.
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon, authenticated;
  grant select, insert on storage.objects to anon, authenticated;
`);
for (const file of MIGRATIONS) {
  try {
    await db.exec(readFileSync(new URL(`../supabase/${file}`, import.meta.url), 'utf8'));
  } catch (error) {
    throw new Error(`${file} failed: ${error.message}`);
  }
}

const ADMIN = '00000000-0000-0000-0000-00000000000a';
const ANN = '00000000-0000-0000-0000-00000000000b';  // a customer
const BEN = '00000000-0000-0000-0000-00000000000c';  // another customer
await db.exec(`
  insert into auth.users (id, email, raw_user_meta_data) values
    ('${ADMIN}', 'admin@test', '{"full_name":"Admin"}'),
    ('${ANN}', 'ann@test', '{"full_name":"Ann Wanjiru"}'),
    ('${BEN}', 'ben@test', '{"full_name":"Ben Otieno"}');
  insert into public.admins (user_id) values ('${ADMIN}');
`);

// Run a query as a signed-in user (or signed out with null), like the app does
async function as(uid, sql, params = []) {
  await db.exec(`set test.uid = '${uid ?? ''}'; set role ${uid ? 'authenticated' : 'anon'};`);
  try {
    return (await db.query(sql, params)).rows;
  } finally {
    await db.exec('reset role; reset test.uid;');
  }
}
const rows = async (sql, params = []) => (await db.query(sql, params)).rows;
const one = async (sql, params = []) => (await rows(sql, params))[0];

const order = async (uid, items) => (await as(uid,
  `select id, order_number from public.place_order($1::jsonb, 'standard', 'cash', 'Test Person', '0712345678', 'Nairobi', 'Moi Avenue 12')`,
  [JSON.stringify(items)]))[0];
const setStatus = (id, status, note = null) => as(ADMIN, 'select public.admin_set_order_status($1, $2, $3) as o', [id, status, note]);
const readiness = async () => new Map((await as(ADMIN, 'select * from public.admin_order_readiness()')).map((r) => [r.order_id, r]));
const productStock = async (id) => (await as(ADMIN, 'select * from public.admin_product_stock() where product_id = $1', [id]))[0];
const stockOf = async (id) => (await one('select stock from public.products where id = $1', [id])).stock;
const dashboard = async () => (await as(ADMIN, 'select public.admin_dashboard() as d'))[0].d;

// ---------------------------------------------------------------------------
// 1. Only admins can use admin features
// ---------------------------------------------------------------------------
assert.equal((await as(ADMIN, 'select public.is_admin() as yes'))[0].yes, true);
assert.equal((await as(ANN, 'select public.is_admin() as yes'))[0].yes, false);
await assert.rejects(as(ANN, 'select public.admin_dashboard()'), /Not allowed/);
await assert.rejects(as(ANN, `select public.admin_restock('p1', 5, null)`), /Not allowed/);
await assert.rejects(as(ANN, `select public.admin_update_product('p1', 1, null, true, true)`), /Not allowed/);
await assert.rejects(as(ANN, 'select public.require_admin()'), /permission denied/);
await assert.rejects(as(ANN, 'select * from public.admins'), /permission denied/);
await assert.rejects(as(null, 'select public.admin_dashboard()'), /permission denied/);
await assert.rejects(as(ANN, `select public.set_stock_context('restock', null, null)`), /permission denied/);
await assert.rejects(as(ANN, 'update public.products set stock = 999'), /permission denied/);

// ---------------------------------------------------------------------------
// 2. Which orders can ship: oldest first, line by line
// ---------------------------------------------------------------------------
assert.equal(await stockOf('p1'), 40);
const o1 = await order(ANN, [{ product_id: 'p1', quantity: 30 }]);
const o2 = await order(BEN, [{ product_id: 'p1', quantity: 15 }]);  // 5 short
assert.equal(await stockOf('p1'), -5);

let ready = await readiness();
assert.deepEqual([ready.get(o1.id).ready, ready.get(o1.id).units_short], [true, 0]);
assert.deepEqual([ready.get(o2.id).ready, ready.get(o2.id).units_short], [false, 5]);
assert.deepEqual(await productStock('p1'), { product_id: 'p1', unshipped_units: 45, owed: 5, orders_waiting: 1 });

// Customers only see their own orders; admins see all
assert.deepEqual((await as(ANN, 'select id from public.orders')).map((r) => r.id), [o1.id]);
assert.equal((await as(ADMIN, 'select count(*)::int as n from public.orders'))[0].n, 2);
assert.equal((await as(ANN, 'select count(*)::int as n from public.order_items'))[0].n, 1);

// Shipping a short order is refused, naming what's missing
await assert.rejects(setStatus(o2.id, 'shipped'), /SK-\d+ can't ship yet\. Still waiting for stock: 5 × /);

// Restock 3: still 2 short; restock 2 more: ready
await as(ADMIN, `select public.admin_restock('p1', 3, 'Delivery from supplier')`);
assert.equal((await readiness()).get(o2.id).units_short, 2);
await assert.rejects(as(ADMIN, `select public.admin_restock('p1', 0, null)`), /between 1 and 10,000/);
await as(ADMIN, `select public.admin_restock('p1', 2, null)`);
assert.equal((await readiness()).get(o2.id).ready, true);

// The same product in two lines of one order (two colours)
await as(ADMIN, `select public.admin_adjust_stock('e1', 5, 'Stock count')`);
assert.equal(await stockOf('e1'), 5);
const o3 = await order(ANN, [
  { product_id: 'e1', quantity: 2, options: { Colour: 'Black' } },
  { product_id: 'e1', quantity: 4, options: { Colour: 'White' } },
]);
const lines = await as(ADMIN, 'select * from public.admin_order_lines($1) order by order_item_id', [o3.id]);
assert.deepEqual(lines.map((l) => l.short), [0, 1]);

// An older unpaid order keeps its share but is never ready
assert.equal(await stockOf('sp3'), 20);
const o5 = await order(ANN, [{ product_id: 'sp3', quantity: 15 }]);
await rows(`update public.orders set status = 'pending_payment' where id = $1`, [o5.id]); // as the M-Pesa step will
const o6 = await order(BEN, [{ product_id: 'sp3', quantity: 10 }]);
ready = await readiness();
assert.deepEqual([ready.get(o5.id).ready, ready.get(o5.id).units_short], [false, 0]);
assert.deepEqual([ready.get(o6.id).ready, ready.get(o6.id).units_short], [false, 5]);

// ---------------------------------------------------------------------------
// 3. Status changes: only the allowed ones
// ---------------------------------------------------------------------------
await setStatus(o1.id, 'shipped');
await setStatus(o1.id, 'delivered');
await assert.rejects(setStatus(o1.id, 'processing'), /delivered can't be changed to processing/);
await assert.rejects(setStatus(o1.id, 'cancelled'), /can't be changed/);
await assert.rejects(setStatus(o5.id, 'shipped'), /awaiting payment can't be changed to shipped/);
await assert.rejects(setStatus(o6.id, 'bogus'), /can't be changed/);
await assert.rejects(setStatus(o6.id, 'delivered'), /processing can't be changed to delivered/);

// Cancel gives units back (with the note in the stock history); un-cancel takes them again
const sp3Before = await stockOf('sp3');
await setStatus(o6.id, 'cancelled', 'Customer changed their mind');
assert.equal(await stockOf('sp3'), sp3Before + 10);
const cancelMove = await one(`select * from public.stock_movements where order_id = $1 and reason = 'cancel'`, [o6.id]);
assert.equal(cancelMove.note, 'Customer changed their mind');
await setStatus(o6.id, 'processing');
assert.equal(await stockOf('sp3'), sp3Before);

// Mark paid, then a shipped parcel that came back
await setStatus(o5.id, 'processing', 'Paid by M-Pesa');
await setStatus(o2.id, 'shipped');
const p1Before = await stockOf('p1');
await setStatus(o2.id, 'cancelled', 'Parcel returned to shop');
assert.equal(await stockOf('p1'), p1Before + 15);

const events = await as(ADMIN, 'select from_status, to_status from public.order_events where order_id = $1 order by id', [o6.id]);
assert.deepEqual(events.map((e) => `${e.from_status}>${e.to_status}`), ['processing>cancelled', 'cancelled>processing']);
assert.equal((await as(ANN, 'select count(*)::int as n from public.order_events'))[0].n, 0, 'customers cannot read order history');

// ---------------------------------------------------------------------------
// 4. Stock counts keep owed units correct
// ---------------------------------------------------------------------------
// sp3: stock -5, unshipped 25 (o5 15 + o6 10) -> 20 on the shelf. Count finds 18 (2 damaged).
assert.equal(await stockOf('sp3'), -5);
await assert.rejects(as(ADMIN, `select public.admin_adjust_stock('sp3', 18, '')`), /Add a short note/);
await as(ADMIN, `select public.admin_adjust_stock('sp3', 18, '2 damaged')`);
assert.equal(await stockOf('sp3'), -7);
assert.equal((await productStock('sp3')).owed, 7);

// ---------------------------------------------------------------------------
// 5. Product edits
// ---------------------------------------------------------------------------
await assert.rejects(as(ADMIN, `select public.admin_update_product('k1', 1000, 900, true, true)`), /"was" price must be higher/);
await assert.rejects(as(ADMIN, `select public.admin_update_product('k1', -1, null, true, true)`), /Enter a price/);
await as(ADMIN, `select public.admin_update_product('k1', 1500, 2000, false, true)`);
assert.equal((await as(ANN, `select count(*)::int as n from public.products where id = 'k1'`))[0].n, 0, 'off-sale products hidden from customers');
assert.equal((await as(ADMIN, `select count(*)::int as n from public.products where id = 'k1'`))[0].n, 1, 'admins still see them');
await assert.rejects(order(ANN, [{ product_id: 'k1', quantity: 1 }]), /no longer available/);

// ---------------------------------------------------------------------------
// 6. Returns
// ---------------------------------------------------------------------------
const ret = (await as(ANN, `select public.request_return($1, 'damaged', 'The screen arrived cracked.') as id`, [o1.order_number]))[0].id;
const setReturn = (status, note = null, restock = false) =>
  as(ADMIN, 'select public.admin_set_return_status($1, $2, $3, $4)', [ret, status, note, restock]);
await assert.rejects(as(ANN, `select public.admin_set_return_status($1, 'approved', null, false)`, [ret]), /Not allowed/);
await assert.rejects(setReturn('received'), /requested can't be changed to received/);
await assert.rejects(setReturn('declined'), /saying why/);
await assert.rejects(setReturn('approved', null, true), /only go back into stock when the return is received/);
await setReturn('approved', 'Photo confirms damage');
const p1BeforeReturn = await stockOf('p1');
await setReturn('received', 'Unit is resellable', true);
assert.equal(await stockOf('p1'), p1BeforeReturn + 30);
await assert.rejects(setReturn('received', null, true), /received can't be changed to received/);
await setReturn('refunded');
assert.equal((await as(ANN, 'select status from public.return_requests'))[0].status, 'refunded', 'customer sees the outcome');
assert.equal((await as(ANN, 'select count(*)::int as n from public.return_events'))[0].n, 0, 'staff notes stay private');
assert.equal((await as(ADMIN, 'select count(*)::int as n from public.return_events'))[0].n, 3);

// ---------------------------------------------------------------------------
// 7. Stock history: every change recorded, nothing leaks between changes
// ---------------------------------------------------------------------------
await rows(`update public.products set stock = stock + 1 where id = 'h1'`);  // a Table Editor edit
await db.transaction(async (tx) => {  // a reason must not carry over to the next change
  await tx.exec(`set local test.uid = '${ADMIN}'`);
  await tx.query(`select public.admin_restock('h2', 4, 'Morning delivery')`);
  await tx.query(`update public.products set stock = stock - 1 where id = 'h2'`);
});
const o7 = await order(BEN, [{ product_id: 'b2', quantity: 2 }]);
await rows('delete from public.orders where id = $1', [o7.id]);

const reasons = new Set((await rows('select distinct reason from public.stock_movements')).map((r) => r.reason));
for (const reason of ['order', 'cancel', 'uncancel', 'order_deleted', 'restock', 'adjustment', 'return', 'manual_edit']) {
  assert.ok(reasons.has(reason), `stock history has a '${reason}' change`);
}
const h2 = await rows(`select reason, note from public.stock_movements where product_id = 'h2' order by id`);
assert.deepEqual(h2.map((m) => m.reason), ['restock', 'manual_edit']);
assert.equal(h2[1].note, null);
assert.equal((await one(`select actor from public.stock_movements where product_id = 'h2' and reason = 'restock'`)).actor, ADMIN);
assert.equal((await one(`select count(*)::int as n from public.stock_movements where order_id = $1 and reason = 'order'`, [o3.id])).n, 2);

// Each product's history adds up to its current stock
const chains = await rows(`
  select product_id, array_agg(change order by id) as changes, array_agg(stock_after order by id) as after
  from public.stock_movements group by product_id`);
for (const { product_id, changes, after } of chains) {
  for (let i = 1; i < changes.length; i++) {
    assert.equal(after[i] - changes[i], after[i - 1], `${product_id} history is continuous`);
  }
  assert.equal(after.at(-1), await stockOf(product_id), `${product_id} history ends at current stock`);
}
assert.equal((await as(ANN, 'select count(*)::int as n from public.stock_movements'))[0].n, 0, 'customers cannot read stock history');

// ---------------------------------------------------------------------------
// 8. Dashboard numbers match, and "today" means today in Nairobi
// ---------------------------------------------------------------------------
await rows(`update public.products set stock = 3 where id = 'sp1'`);  // low stock
// Started 1 minute into today in Nairobi (21:01 UTC the day before): counts as today
const early = await order(BEN, [{ product_id: 'sp2', quantity: 1 }]);
await rows(`update public.orders set created_at = (date_trunc('day', now() at time zone 'Africa/Nairobi') + interval '1 minute') at time zone 'Africa/Nairobi' where id = $1`, [early.id]);
// 1 minute before today began in Nairobi: yesterday
const late = await order(BEN, [{ product_id: 'sp2', quantity: 1 }]);
await rows(`update public.orders set created_at = (date_trunc('day', now() at time zone 'Africa/Nairobi') - interval '1 minute') at time zone 'Africa/Nairobi' where id = $1`, [late.id]);

const d = await dashboard();
ready = await readiness();
const unshipped = await rows(`select id, status from public.orders where status in ('pending_payment', 'processing')`);
assert.equal(d.ready_to_ship, [...ready.values()].filter((r) => r.ready).length);
assert.equal(d.waiting_for_stock, unshipped.filter((o) => o.status === 'processing' && ready.get(o.id).units_short > 0).length);
assert.equal(d.awaiting_payment, 0);
assert.equal(d.restock_needed_count, (await as(ADMIN, 'select count(*)::int as n from public.admin_product_stock() where owed > 0'))[0].n);
assert.ok(d.restock_needed.some((r) => r.product_id === 'sp3' && r.owed === 7 && r.orders_waiting === 1));
assert.equal(d.return_requests, 0);
assert.ok(d.low_stock.some((p) => p.product_id === 'sp1' && p.stock === 3));
assert.ok(!d.low_stock.some((p) => p.product_id.startsWith('burst-')), 'never-stocked samples stay off the watch list');
const placedNow = (await rows(`select count(*)::int as n, coalesce(sum(total), 0)::int as v from public.orders
  where status <> 'cancelled' and id <> all($1::uuid[])`, [[early.id, late.id]]))[0];
const earlyTotal = (await one('select total from public.orders where id = $1', [early.id])).total;
assert.deepEqual(d.today, { orders: placedNow.n + 1, ordered_value: placedNow.v + earlyTotal });
assert.equal(d.oldest[0].id, late.id, 'oldest awaiting dispatch comes first');
assert.equal(d.oldest[0].customer, 'Test');
assert.ok(d.oldest.every((o) => ['ready', 'waiting_for_stock', 'awaiting_payment'].includes(o.state)));

// ---------------------------------------------------------------------------
// 16. Shipping locks the order's products before checking stock
// ---------------------------------------------------------------------------
// This test database has one connection, so two admins at once can't be
// acted out here. Instead: the lock is in place, and shipping an order with
// several different products still works.
const shipSource = (await one(`select pg_get_functiondef('public.admin_set_order_status(uuid, text, text)'::regprocedure) as src`)).src;
assert.match(shipSource, /order by p\.id\s+for update of p/, 'shipping locks the products, in id order');
assert.ok(shipSource.indexOf('for update of p') < shipSource.indexOf('order_line_shortages'), 'the lock comes before the stock check');
await as(ADMIN, `select public.admin_restock('sp1', 5, null)`);
await as(ADMIN, `select public.admin_restock('sp2', 5, null)`);
const mixed = await order(ANN, [{ product_id: 'sp2', quantity: 1 }, { product_id: 'sp1', quantity: 1 }]);
await setStatus(mixed.id, 'shipped');
assert.equal((await one('select status from public.orders where id = $1', [mixed.id])).status, 'shipped');

// The Products "Low or sold out" filter (admin-api.ts) picks the same
// products as the Overview's watch list
const lowFilter = (await as(ADMIN, `select count(*)::int as n from public.products where is_active
  and ((stock >= 1 and stock <= 5) or (stock <= 0 and allow_backorder is false and sold > 0))`))[0].n;
assert.equal(lowFilter, (await dashboard()).low_stock_count, 'Low or sold out filter matches the watch list');

// Admins can read off-sale products (so the shop's own queries must ask for
// is_active, see shop-api.ts); customers can't
await rows(`update public.products set is_active = false where id = 'p1'`);
assert.equal((await as(ADMIN, `select count(*)::int as n from public.products where id = 'p1'`))[0].n, 1);
assert.equal((await as(ADMIN, `select count(*)::int as n from public.products where id = 'p1' and is_active`))[0].n, 0);
assert.equal((await as(ANN, `select count(*)::int as n from public.products where id = 'p1'`))[0].n, 0);
await rows(`update public.products set is_active = true where id = 'p1'`);

// ---------------------------------------------------------------------------
// 17. Adding products and editing their details
// ---------------------------------------------------------------------------
const createArgs = (overrides = {}) => {
  const a = {
    category: 'kitchen', title: 'Kikoy beach towel', description: 'Handwoven cotton.', options: [], image: null,
    price: 2400, was: null, opening: 0, active: true, backorder: true, free: false, flash: false, ...overrides,
  };
  return [a.category, a.title, a.description, JSON.stringify(a.options), a.image, a.price, a.was, a.opening,
    a.active, a.backorder, a.free, a.flash];
};
const create = (uid, overrides) => as(uid,
  'select * from public.admin_create_product($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9, $10, $11, $12)', createArgs(overrides));

await assert.rejects(create(ANN), /Not allowed/);
await assert.rejects(create(null), /permission denied/);

// Opening stock goes into the history as a restock, by this admin
const towel = (await create(ADMIN, {
  title: '  Kikoy beach towel  ', opening: 7, was: 3000, image: 'uploads/3f2a9c1e-77.jpg',
  options: [{ name: ' Colour ', values: ['Ocean blue', ' Ocean blue', '', 'Sand'] }, { name: 'Size', values: ['Large'] }],
}))[0];
assert.equal(towel.title, 'Kikoy beach towel');
assert.equal(towel.stock, 7);
assert.equal(towel.sold, 0);
assert.deepEqual(towel.options, [{ name: 'Colour', values: ['Ocean blue', 'Sand'] }, { name: 'Size', values: ['Large'] }]);
assert.ok(towel.id.startsWith('prd_'));
assert.equal((await one(`select count(*)::int as n from public.products where title = 'Kikoy beach towel'`)).n, 1, 'created once');
const opening = await rows('select change, stock_after, reason, note, actor from public.stock_movements where product_id = $1', [towel.id]);
assert.deepEqual(opening, [{ change: 7, stock_after: 7, reason: 'restock', note: 'Opening stock', actor: ADMIN }]);
// On sale straight away: customers and visitors see it
assert.equal((await as(null, 'select count(*)::int as n from public.products where id = $1', [towel.id]))[0].n, 1);

// No opening stock: no history row. Off sale: customers don't see it
const hidden = (await create(ADMIN, { title: 'Draft product', active: false }))[0];
assert.equal(hidden.stock, 0);
assert.equal((await rows('select count(*)::int as n from public.stock_movements where product_id = $1', [hidden.id]))[0].n, 0);
assert.equal((await as(ANN, 'select count(*)::int as n from public.products where id = $1', [hidden.id]))[0].n, 0);

// What's refused, with a message an admin can act on
await assert.rejects(create(ADMIN, { title: 'ab' }), /between 3 and 140/);
await assert.rejects(create(ADMIN, { category: 'nope' }), /Choose a category/);
await assert.rejects(create(ADMIN, { price: 0 }), /between KSh 1/);
await assert.rejects(create(ADMIN, { was: 2400 }), /must be higher/);
await assert.rejects(create(ADMIN, { opening: -1 }), /between 0 and 10,000/);
await assert.rejects(create(ADMIN, { image: '../k3.jpg' }), /photo can't be used/);
await assert.rejects(create(ADMIN, { image: 'k3.jpg' }), /photo can't be used/);
await assert.rejects(create(ADMIN, { options: [1, 2, 3, 4].map((n) => ({ name: `O${n}`, values: ['x'] })) }), /at most 3 options/);
await assert.rejects(create(ADMIN, { options: [{ name: 'Colour', values: ['x'] }, { name: 'colour', values: ['y'] }] }), /both called/);
await assert.rejects(create(ADMIN, { options: [{ name: 'Colour', values: ['', ' '] }] }), /between 1 and 20 choices/);
await assert.rejects(create(ADMIN, { options: [{ name: '', values: ['x'] }] }), /needs a name/);

// Editing details: the app sends the details as it loaded them
const detailsOf = async (id) => (await one(
  `select category_id, title, description, options, image_path, free_shipping, is_flash_deal from public.products where id = $1`, [id]));
const edit = (uid, id, expected, changes = {}) => {
  const d = { ...expected, ...changes };
  return as(uid, 'select * from public.admin_update_product_details($1, $2::jsonb, $3, $4, $5, $6::jsonb, $7, $8, $9)', [
    id, JSON.stringify(expected), d.category_id, d.title, d.description, JSON.stringify(d.options), d.image_path,
    d.free_shipping, d.is_flash_deal]);
};
const loaded = await detailsOf(towel.id);
await assert.rejects(edit(ANN, towel.id, loaded, { title: 'Hacked' }), /Not allowed/);

// A restock in between isn't a clash: stock isn't one of the details
await as(ADMIN, `select public.admin_restock($1, 3, null)`, [towel.id]);
const edited = (await edit(ADMIN, towel.id, loaded, { title: 'Kikoy towel, large', is_flash_deal: true, free_shipping: true }))[0];
assert.equal(edited.title, 'Kikoy towel, large');
assert.equal(edited.stock, 10);
assert.equal(edited.price, 2400, 'price is left alone');

// Saving from the old copy again would undo that change: refused
await assert.rejects(edit(ADMIN, towel.id, loaded, { description: 'Other text' }), /Someone else changed this product/);
assert.equal((await detailsOf(towel.id)).title, 'Kikoy towel, large');

// Photos: keep the current one, switch to a new upload, or remove it; never point at some other file
const seedPhoto = await detailsOf('k3');
assert.equal((await edit(ADMIN, 'k3', seedPhoto, { description: 'Airtight lids.' }))[0].image_path, 'k3.jpg');
const k3 = await detailsOf('k3');
await assert.rejects(edit(ADMIN, 'k3', k3, { image_path: 'p1.jpg' }), /photo can't be used/);
assert.equal((await edit(ADMIN, 'k3', k3, { image_path: 'uploads/a1b2c3d4e5.webp' }))[0].image_path, 'uploads/a1b2c3d4e5.webp');
assert.equal((await edit(ADMIN, 'k3', await detailsOf('k3'), { image_path: null }))[0].image_path, null);
await assert.rejects(edit(ADMIN, 'nope', k3), /Product not found/);

// Uploading photos: admins only, as new files under uploads/ in the product photo bucket
const upload = (uid, bucket, name) => as(uid, 'insert into storage.objects (bucket_id, name) values ($1, $2)', [bucket, name]);
await upload(ADMIN, 'product-images', 'uploads/0a1b2c3d4e5f.jpg');
await assert.rejects(upload(ANN, 'product-images', 'uploads/0a1b2c3d4e60.jpg'), /row-level security/);
await assert.rejects(upload(null, 'product-images', 'uploads/0a1b2c3d4e61.jpg'), /row-level security/);
await assert.rejects(upload(ADMIN, 'product-images', 'k3.jpg'), /row-level security/);
await assert.rejects(upload(ADMIN, 'product-images', 'uploads/../k3.jpg'), /row-level security/);
await assert.rejects(upload(ADMIN, 'avatars', 'uploads/0a1b2c3d4e62.jpg'), /row-level security/);

// ---------------------------------------------------------------------------
// 18. Phone search and the sales report
// ---------------------------------------------------------------------------
// However the number was typed, the phone key is its last 9 digits
const placeWithPhone = async (phone, items) => (await as(BEN,
  `select id from public.place_order($1::jsonb, 'standard', 'cash', 'Ben Otieno', $2, 'Kisumu', 'Oginga Odinga St 4')`,
  [JSON.stringify(items), phone]))[0];
const phoneOrder = await placeWithPhone('+254 798-765 432', [{ product_id: 'p2', quantity: 2 }]);
assert.equal((await one('select phone_key from public.orders where id = $1', [phoneOrder.id])).phone_key, '798765432');
assert.equal((await one(`select phone_key from public.orders where phone = '0712345678' limit 1`)).phone_key, '712345678');
// An admin search for "0798 765432" looks for phone_key containing 798765432
assert.ok((await as(ADMIN, `select id from public.orders where phone_key like '%798765432%'`)).some((r) => r.id === phoneOrder.id));
// Customers still only see their own orders
assert.equal((await as(ANN, 'select count(*)::int as n from public.orders where id = $1', [phoneOrder.id]))[0].n, 0);

const report = async (period) => (await as(ADMIN, 'select public.admin_sales_report($1) as r', [period]))[0].r;
await assert.rejects(as(ANN, `select public.admin_sales_report('7d')`), /Not allowed/);
await assert.rejects(as(null, `select public.admin_sales_report('7d')`), /permission denied/);
await assert.rejects(report('1y'), /Choose a period/);

// One order 8 days ago (the 7 days before), one cancelled today
const lastWeek = await placeWithPhone('0700000001', [{ product_id: 'p3', quantity: 4 }]);
await rows(`update public.orders set created_at = now() - interval '8 days' where id = $1`, [lastWeek.id]);
const cancelledToday = await placeWithPhone('0700000002', [{ product_id: 'p3', quantity: 1 }]);
await setStatus(cancelledToday.id, 'cancelled', 'Changed my mind');

// The same numbers worked out another way, straight from the orders
const nairobiToday = (await one(`select (now() at time zone 'Africa/Nairobi')::date::text as d`)).d;
const expected = async (fromDays, toDays) => (await one(`
  select count(*)::int as orders, coalesce(sum(total), 0)::int as value from public.orders
  where status <> 'cancelled'
    and (created_at at time zone 'Africa/Nairobi')::date between $1::date - $2::int and $1::date - $3::int`,
  [nairobiToday, fromDays, toDays]));

const week = await report('7d');
assert.equal(week.step, 'day');
assert.equal(week.to, nairobiToday);
assert.equal(week.buckets.length, 7, 'every day is listed, also days without orders');
assert.equal(week.buckets.at(-1).start, nairobiToday);
const thisWeek = await expected(6, 0);
assert.deepEqual({ orders: week.totals.orders, value: week.totals.value }, thisWeek);
assert.equal(week.buckets.reduce((sum, b) => sum + b.value, 0), thisWeek.value, 'the days add up to the total');
assert.equal(week.buckets.reduce((sum, b) => sum + b.orders, 0), thisWeek.orders);
assert.deepEqual({ orders: week.previous.orders, value: week.previous.value }, await expected(13, 7));
assert.ok(week.previous.orders >= 1, 'the order from 8 days ago is in the period before');
// The order placed 1 minute before today began in Nairobi (section 8) is yesterday's
const yesterday = week.buckets.at(-2);
assert.ok(yesterday.orders >= 1);
const cancelledTotal = (await one('select total from public.orders where id = $1', [cancelledToday.id])).total;
assert.ok(week.cancelled.orders >= 1 && week.cancelled.value >= cancelledTotal);

// Best sellers: units from this period's orders only, most first
const units = await one(`
  select coalesce(sum(oi.quantity), 0)::int as n from public.order_items oi join public.orders o on o.id = oi.order_id
  where o.status <> 'cancelled' and (o.created_at at time zone 'Africa/Nairobi')::date >= $1::date - 6`, [nairobiToday]);
assert.equal(week.totals.units, units.n);
assert.ok(week.best_sellers.length > 0 && week.best_sellers.length <= 10);
for (let i = 1; i < week.best_sellers.length; i++) assert.ok(week.best_sellers[i - 1].units >= week.best_sellers[i].units);
const p2 = week.best_sellers.find((b) => b.product_id === 'p2');
assert.ok(p2 && p2.units >= 2 && p2.value === p2.units * 899);

const month = await report('30d');
assert.equal(month.buckets.length, 30);
assert.deepEqual({ orders: month.totals.orders, value: month.totals.value }, await expected(29, 0));
assert.ok(month.totals.orders > week.totals.orders, 'the order from 8 days ago is in the last 30 days');

const quarter = await report('12w');
assert.equal(quarter.step, 'week');
assert.equal(quarter.buckets.length, 12);
assert.equal(new Date(`${quarter.buckets[0].start}T00:00:00Z`).getUTCDay(), 1, 'weeks start on Monday');
assert.equal(quarter.buckets.at(-1).finish, nairobiToday, 'this week so far');
assert.equal(quarter.buckets.reduce((sum, b) => sum + b.value, 0), quarter.totals.value);

// ---------------------------------------------------------------------------
// 19. Reports: orders by status, best sellers by value, what's owed
// ---------------------------------------------------------------------------
// Orders by status: every status, in a fixed order, adding up to every order
// placed in the period (cancelled ones included)
const STATUS_ORDER = ['pending_payment', 'processing', 'shipped', 'delivered', 'cancelled'];
for (const r of [week, month, quarter]) {
  assert.deepEqual(r.statuses.map((s) => s.status), STATUS_ORDER, 'every status is listed, in order');
}
const placedThisWeek = await one(`
  select count(*)::int as orders, coalesce(sum(total), 0)::int as value from public.orders
  where (created_at at time zone 'Africa/Nairobi')::date >= $1::date - 6`, [nairobiToday]);
assert.equal(week.statuses.reduce((sum, s) => sum + s.orders, 0), placedThisWeek.orders);
assert.equal(week.statuses.reduce((sum, s) => sum + s.value, 0), placedThisWeek.value);
const cancelledRow = week.statuses.find((s) => s.status === 'cancelled');
assert.deepEqual({ orders: cancelledRow.orders, value: cancelledRow.value }, week.cancelled, 'same cancelled numbers as the summary');
// Without cancelled ones, the statuses are the sales figures
const notCancelled = week.statuses.filter((s) => s.status !== 'cancelled');
assert.equal(notCancelled.reduce((sum, s) => sum + s.orders, 0), week.totals.orders);
assert.equal(notCancelled.reduce((sum, s) => sum + s.value, 0), week.totals.value);

// Best by value is its own ranking: most value first, and a product with few
// pieces but a high price can lead it. p1 (8,499 each) beats p3 (cheap, many).
const pricey = await placeWithPhone('0700000003', [{ product_id: 'p1', quantity: 3 }]);
const ranked = await report('7d');
assert.ok(ranked.best_by_value.length > 0 && ranked.best_by_value.length <= 10);
for (let i = 1; i < ranked.best_by_value.length; i++) {
  assert.ok(ranked.best_by_value[i - 1].value >= ranked.best_by_value[i].value, 'most value first');
}
const topByValue = await one(`
  select oi.product_id, sum(oi.quantity * oi.price)::int as value
  from public.order_items oi join public.orders o on o.id = oi.order_id
  where o.status <> 'cancelled' and (o.created_at at time zone 'Africa/Nairobi')::date >= $1::date - 6
  group by oi.product_id order by value desc limit 1`, [nairobiToday]);
assert.equal(ranked.best_by_value[0].product_id, topByValue.product_id);
assert.equal(ranked.best_by_value[0].value, topByValue.value);
// Both lists hold the same products' numbers, whichever way they're sorted
for (const item of ranked.best_by_value) {
  const same = ranked.best_sellers.find((b) => b.product_id === item.product_id);
  if (same) assert.deepEqual(same, item);
}

// Owed matches the Products screen's number (admin_product_stock)
for (const item of [...ranked.best_sellers, ...ranked.best_by_value]) {
  assert.equal(item.owed, (await productStock(item.product_id))?.owed ?? 0, `owed for ${item.product_id}`);
}
// Selling out a best seller makes it owed
await rows(`update public.products set stock = 0, allow_backorder = true where id = 'p1'`);
const backordered = await placeWithPhone('0700000004', [{ product_id: 'p1', quantity: 2 }]);
const owedNow = (await report('7d')).best_by_value.find((b) => b.product_id === 'p1');
assert.ok(owedNow.owed >= 2, 'units ordered beyond stock are owed');
assert.equal(owedNow.owed, (await productStock('p1')).owed);
assert.ok(pricey.id && backordered.id);

// ---------------------------------------------------------------------------
// 20. Shoppers: order timeline, editing reviews, review pages, wishlist prices
// ---------------------------------------------------------------------------
await rows(`update public.products set stock = 50, is_active = true where id = 'p4'`);
const annOrder = await order(ANN, [{ product_id: 'p4', quantity: 1 }]);
await setStatus(annOrder.id, 'shipped');
await setStatus(annOrder.id, 'delivered');

// The timeline: only the shopper's own order, status and time only
const timeline = (uid) => as(uid, 'select * from public.get_my_order_timeline($1)', [annOrder.order_number]);
const annTimeline = await timeline(ANN);
assert.deepEqual(annTimeline.map((e) => e.status), ['shipped', 'delivered']);
assert.deepEqual(Object.keys(annTimeline[0]).sort(), ['changed_at', 'status'], 'no staff notes or names');
assert.equal((await timeline(BEN)).length, 0, "another shopper sees nothing");
await assert.rejects(as(null, `select * from public.get_my_order_timeline('x')`), /permission denied/);

// Review, then edit it: only its writer can, and the product's totals follow
const annItem = (await one('select id from public.order_items where order_id = $1', [annOrder.id])).id;
const reviewId = (await as(ANN, 'select public.submit_review($1, 2, $2) as id', [annItem, 'Stopped charging after a week.']))[0].id;
const p4 = async () => one('select rating::float as rating, review_count from public.products where id = $1', ['p4']);
assert.deepEqual(await p4(), { rating: 2, review_count: 1 });
await assert.rejects(as(BEN, 'select public.update_review($1, 5, $2)', [reviewId, 'Not my review to change']), /could not be found/);
await assert.rejects(as(ANN, 'select public.update_review($1, 6, $2)', [reviewId, 'Six stars is too many']), /rating from 1 to 5/);
await assert.rejects(as(ANN, 'select public.update_review($1, 4, $2)', [reviewId, 'Short']), /10 to 1,000/);
await as(ANN, 'select public.update_review($1, 4, $2)', [reviewId, '  The seller replaced it. Works well now.  ']);
const changed = await one('select rating, body, updated_at from public.product_reviews where id = $1', [reviewId]);
assert.equal(changed.rating, 4);
assert.equal(changed.body, 'The seller replaced it. Works well now.', 'spaces trimmed');
assert.ok(changed.updated_at);
assert.deepEqual(await p4(), { rating: 4, review_count: 1 });
await assert.rejects(as(null, 'select public.update_review($1, 4, $2)', [reviewId, 'Signed out visitors cannot']), /permission denied/);

// The public review page: summary, 10 at a time, and "edited"
const reviewPage = async (product, offset = 0) => (await as(null, 'select public.product_reviews_page($1, $2) as r', [product, offset]))[0].r;
let page = await reviewPage('p4');
assert.equal(page.summary.count, 1);
assert.equal(Number(page.summary.average), 4);
assert.deepEqual(page.summary.ratings, [0, 0, 0, 1, 0], 'counts of 1 to 5 stars');
assert.equal(page.reviews[0].edited, true);
assert.equal(page.has_more, false);
assert.deepEqual(Object.keys(page.reviews[0]).sort(), ['body', 'created_at', 'edited', 'id', 'rating'], 'nothing about who wrote it');
// 11 more reviews of p4 (straight into the table, from other purchases)
await rows(`
  insert into public.product_reviews (order_item_id, product_id, user_id, rating, body, created_at)
  select oi.id, 'p4', o.user_id, 1 + (row_number() over (order by oi.id))::int % 5, 'A review for paging tests',
         now() - (row_number() over (order by oi.id)) * interval '1 hour'
  from public.order_items oi join public.orders o on o.id = oi.order_id
  where oi.id <> $1 and not exists (select 1 from public.product_reviews r where r.order_item_id = oi.id)
  order by oi.id limit 11`, [annItem]);
page = await reviewPage('p4');
assert.equal(page.summary.count, 12);
assert.equal(page.summary.ratings.reduce((a, b) => a + b, 0), 12);
assert.equal(page.reviews.length, 10);
assert.equal(page.has_more, true);
assert.equal(page.reviews[0].id, reviewId, 'newest first');
const second = await reviewPage('p4', 10);
assert.equal(second.reviews.length, 2);
assert.equal(second.has_more, false);
assert.equal(new Set([...page.reviews, ...second.reviews].map((r) => r.id)).size, 12, 'no review twice');
// Off-sale products show no reviews
await rows(`update public.products set is_active = false where id = 'p4'`);
assert.equal((await reviewPage('p4')).summary.count, 0);
await rows(`update public.products set is_active = true where id = 'p4'`);

// Removing a review: only its writer; the purchase can then be reviewed again
await assert.rejects(as(BEN, 'select public.delete_review($1)', [reviewId]), /could not be found/);
await as(ANN, 'select public.delete_review($1)', [reviewId]);
assert.equal((await one('select count(*)::int as n from public.product_reviews where id = $1', [reviewId])).n, 0);
assert.equal((await p4()).review_count, 11);
await as(ANN, 'select public.submit_review($1, 5, $2)', [annItem, 'Reviewed again after removing it.']);
await rows(`delete from public.product_reviews where product_id = 'p4'`);
await rows(`select public.refresh_product_rating('p4')`);
assert.deepEqual(await p4(), { rating: 0, review_count: 0 }, 'no reviews: no rating');

// Wishlist remembers the price when saved, and keeps the first one
await as(ANN, `select public.set_wishlist('p4', true)`);
const savedPrice = async () => (await one(`select saved_price from public.wishlist where user_id = $1 and product_id = 'p4'`, [ANN])).saved_price;
const p4Price = (await one(`select price from public.products where id = 'p4'`)).price;
assert.equal(await savedPrice(), p4Price);
await rows(`update public.products set price = price - 200 where id = 'p4'`);
await as(ANN, `select public.set_wishlist('p4', true)`);
assert.equal(await savedPrice(), p4Price, 'saving again keeps the first price');
assert.equal((await as(ANN, `select w.saved_price - p.price as drop from public.wishlist w join public.products p on p.id = w.product_id where w.product_id = 'p4'`))[0].drop, 200);
await assert.rejects(as(ANN, `update public.wishlist set saved_price = 1`), /permission denied/);

console.log('PASS: admin-only access, oldest-first readiness, status rules, stock counts, product edits, returns, stock history, dashboard (Nairobi time), shipping lock, adding and editing products, photo uploads, phone search, sales report, orders by status, best sellers by value, order timeline, editing reviews, review pages, wishlist prices');
