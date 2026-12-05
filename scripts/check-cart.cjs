// Checks the cart without starting the app: limits, backorders, saving it on
// the device, reloading it, and refreshing it from the shop.
// Run with: node scripts/check-cart.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const load = (file, modules) => {
  const context = { exports: {}, require: (name) => {
    if (name in modules) return modules[name];
    throw Error(`unexpected import ${name} in ${file}`);
  } };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, context);
  return context.exports;
};

// A fake device: key-value storage that outlives "closing the app"
const device = new Map();
const authStorage = {
  getItem: (key) => device.get(key) ?? null,
  setItem: (key, value) => device.set(key, value),
  removeItem: (key) => device.delete(key),
};

// The shop, as getProductsByIds sees it
const shop = new Map();
let shopOffline = false;
const shopApi = {
  getProductsByIds: async (ids) => {
    if (shopOffline) throw Error('offline');
    return ids.map((id) => shop.get(id)).filter(Boolean);
  },
};

// Just enough React to call CartProvider like a component
const fakeReact = () => {
  let state; const ref = { current: null };
  return {
    createContext: () => ({}),
    useContext: () => null,
    useSyncExternalStore: (_subscribe, getSnapshot) => getSnapshot(),
    useState: (initial) => { state ??= { value: initial }; return [state.value, (next) => { state.value = next; }]; },
    useRef: () => ref,
    useCallback: (fn) => fn,
  };
};

// Objects from the VM have their own prototypes: compare plain copies
const plain = (value) => JSON.parse(JSON.stringify(value ?? null));

const orders = load('src/constants/orders.ts', {});
// "Open the app": a fresh copy of the cart module reading the same device storage
const openApp = () => {
  const cartStorage = load('src/lib/cart-storage.ts', { '@/lib/auth-storage': { authStorage } });
  const cartModule = load('src/context/cart.tsx', {
    react: fakeReact(), 'react/jsx-runtime': { jsx: (_, props) => props.value },
    '@/data/shop-api': shopApi, '@/constants/orders': orders, '@/lib/cart-storage': cartStorage,
  });
  return () => cartModule.CartProvider({});
};

let cart = openApp();
const laptop = { id: 'laptop', title: 'Laptop', price: 45000, stock: 0, allowBackorder: true, freeShipping: false, image: { uri: 'https://x/laptop.jpg' } };
const limited = { ...laptop, id: 'limited', title: 'Limited', stock: 3, allowBackorder: false, image: 7 };
shop.set('laptop', laptop); shop.set('limited', limited);

// Limits and backorders
cart().addItem(laptop, {}, 2);
assert.equal(cart().items[0].quantity, 2);
assert.equal(cart().subtotal, 90000);
assert.equal(cart().hasBackorder, true);
cart().addItem(laptop, {}, 3);
assert.equal(cart().items[0].quantity, 5);
cart().setQuantity(cart().items[0].key, 100);
assert.equal(cart().items[0].quantity, 99);
cart().setQuantity(cart().items[0].key, 0);
assert.equal(cart().items[0].quantity, 1);
cart().addItem(limited, { Colour: 'Black' }, 5);
assert.equal(cart().items[1].quantity, 3);
cart().addItem({ ...laptop, id: 'sample', stock: 0, allowBackorder: false }, {}, 1);
assert.equal(cart().items.length, 2, 'sold-out sample must not be added');
assert.equal(orders.backorderNote(2, true, 5), '2 in stock, 3 on backorder');
assert.equal(orders.backorderNote(-4, true, 1), 'On backorder: ships when restocked');
assert.equal(orders.backorderNote(3, false, 5), null);

// Closing and reopening the app keeps the cart; bundled photos (numbers) aren't saved
cart = openApp();
assert.deepEqual(plain(cart().items.map((item) => [item.productId, item.quantity, item.options])), [['laptop', 1, {}], ['limited', 3, { Colour: 'Black' }]]);
assert.deepEqual(plain(cart().items[0].image), { uri: 'https://x/laptop.jpg' });
assert.equal(cart().items[1].image, undefined);

// Refresh: new price, lower stock, a product that's gone
(async () => {
  shop.set('laptop', { ...laptop, price: 43000 });
  shop.set('limited', { ...limited, stock: 2 });
  await cart().refresh();
  assert.equal(cart().items[0].price, 43000);
  assert.equal(cart().items[1].quantity, 2);
  assert.equal(cart().items[1].image, 7, 'photo restored from the shop');
  assert.match(cart().notice, /prices have changed/);
  assert.match(cart().notice, /quantities were lowered/);

  shop.delete('limited');
  await cart().refresh();
  assert.equal(cart().items.length, 1);
  assert.match(cart().notice, /“Limited” is no longer available/);

  // Nothing changed: the saved cart isn't rewritten
  const saved = device.get('sokoni.cart.v1');
  await cart().refresh();
  assert.equal(device.get('sokoni.cart.v1'), saved);

  // Offline: the cart keeps its saved details
  shopOffline = true;
  await cart().refresh();
  assert.equal(cart().items.length, 1);
  shopOffline = false;

  // Damaged or foreign saved data never crashes the cart
  device.set('sokoni.cart.v1', '{not json');
  assert.deepEqual(plain(openApp()().items), []);
  device.set('sokoni.cart.v1', JSON.stringify([{ key: 'x', productId: 'x', title: 'X', price: -1 }, 'junk', null]));
  assert.deepEqual(plain(openApp()().items), []);

  // Checking out empties the saved cart too
  cart = openApp();
  cart().addItem(laptop, {}, 1);
  cart().clear();
  assert.equal(device.has('sokoni.cart.v1'), false);
  assert.deepEqual(plain(openApp()().items), []);

  console.log('PASS: limits, backorder notes, saved across app restarts, refresh (prices, stock, removed items, offline), damaged data, clear');
})().catch((error) => { console.error(error); process.exit(1); });
