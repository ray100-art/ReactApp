// Checks the shop's database rules without touching the real database:
// loads every migration (01-15) into a throwaway in-memory Postgres and tries
// the admin features as an admin, as customers, and as a signed-out visitor.
// Run with: node scripts/check-admin-sql.mjs
import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const MIGRATIONS = [
  '01_schema.sql', '02_seed.sql', '03_photo_collection.sql', '04_shopping_categories.sql',
  '05_burst_collection.sql', '06_saved_addresses.sql', '07_return_requests.sql', '08_product_reviews.sql',
  '09_wishlist.sql', '10_allow_backorders.sql', '11_restock_cancelled_orders.sql', '12_admin_role.sql',
  '13_stock_movements.sql', '14_order_admin.sql', '15_returns_admin.sql',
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

console.log('PASS: admin-only access, oldest-first readiness, status rules, stock counts, product edits, returns, stock history, dashboard (Nairobi time)');
