import { createContext, useCallback, useContext, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';

import type { Photo, Product } from '@/data/shop-api';
import { getProductsByIds } from '@/data/shop-api';
import { maxOrderQuantity } from '@/constants/orders';
import { loadSavedCart, saveCart } from '@/lib/cart-storage';

// One line in the cart. We copy the product's details in, so the cart can show
// itself straight away; refresh() brings them up to date from the shop.
export type CartItem = {
  key: string; // product + chosen options, e.g. "s1|Colour:Black|Size:42"
  productId: string;
  title: string;
  price: number;
  image?: Photo;
  options: Record<string, string>; // e.g. { Colour: 'Black', Size: '42' }
  quantity: number;
  maxQuantity: number; // order limit, or stock when the product can't be backordered
  freeShipping: boolean; // this product promises free standard delivery
  stock: number; // on the shelf when last checked; below zero = units owed
  allowBackorder: boolean; // may be ordered beyond stock
};

type CartContextValue = {
  items: CartItem[];
  itemCount: number; // total pieces, for the badge on the Cart tab
  subtotal: number;
  allItemsShipFree: boolean; // every item promises free standard delivery
  hasBackorder: boolean; // some of the cart must wait for stock
  notice: string; // what changed at the last refresh, e.g. a price; '' when nothing
  dismissNotice: () => void;
  refresh: () => Promise<void>; // bring prices and availability up to date
  addItem: (product: Product, options: Record<string, string>, quantity: number) => void;
  setQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  restoreItem: (item: CartItem, index: number) => void; // for "Undo" after removing
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

// ---------------------------------------------------------------------------
// The cart's contents live outside React, saved on the device after every
// change. The web version is first drawn on a server, which can't see this
// device's cart, so it draws an empty cart and the saved one appears as soon
// as the page has loaded (that's what useSyncExternalStore's third argument does).
// ---------------------------------------------------------------------------

let cartItems: CartItem[] | undefined; // read from the device the first time it's needed
const listeners = new Set<() => void>();
const NO_ITEMS: CartItem[] = [];

function getItems() {
  cartItems ??= loadSavedCart();
  return cartItems;
}

function updateItems(change: (current: CartItem[]) => CartItem[]) {
  const next = change(getItems());
  if (next === cartItems) return;
  cartItems = next;
  saveCart(next);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// The same product in a different colour or size is a separate cart line
function makeKey(productId: string, options: Record<string, string>) {
  const parts = Object.keys(options)
    .sort()
    .map((name) => `${name}:${options[name]}`);
  return [productId, ...parts].join('|');
}

// Web photos are new objects each time they're looked up: compare their addresses
function samePhoto(a: Photo | undefined, b: Photo | undefined) {
  if (typeof a === 'object' && typeof b === 'object') return a.uri === b.uri;
  return a === b;
}

// Bring the cart up to date with the shop: new prices, photos and stock, and
// remove what can no longer be bought. Returns a note for the shopper, or ''.
async function refreshItems(): Promise<string> {
  const ids = [...new Set(getItems().map((item) => item.productId))];
  if (ids.length === 0) return '';
  const latest = new Map((await getProductsByIds(ids)).map((product) => [product.id, product]));

  const removed: string[] = [];
  let pricesChanged = false;
  let quantitiesLowered = false;
  updateItems((current) => {
    let changed = false;
    const next = current.flatMap((item) => {
      if (!ids.includes(item.productId)) return [item]; // added while we were checking
      const product = latest.get(item.productId);
      const maxQuantity = product ? maxOrderQuantity(product) : 0;
      if (!product || maxQuantity === 0) {
        removed.push(item.title);
        changed = true;
        return [];
      }
      const quantity = Math.min(item.quantity, maxQuantity);
      const updated: CartItem = {
        ...item,
        title: product.title,
        price: product.price,
        image: product.image,
        freeShipping: product.freeShipping,
        stock: product.stock,
        allowBackorder: product.allowBackorder === true,
        maxQuantity,
        quantity,
      };
      if (updated.price !== item.price) pricesChanged = true;
      if (quantity < item.quantity) quantitiesLowered = true;
      if ((Object.keys(updated) as (keyof CartItem)[]).some((field) =>
        field === 'image' ? !samePhoto(updated.image, item.image) : updated[field] !== item[field])) changed = true;
      return [updated];
    });
    return changed ? next : current;
  });

  const notes: string[] = [];
  if (removed.length === 1) notes.push(`“${removed[0]}” is no longer available and was removed.`);
  if (removed.length > 1) notes.push(`${removed.length} items are no longer available and were removed.`);
  if (pricesChanged) notes.push('Some prices have changed since you added them.');
  if (quantitiesLowered) notes.push('Some quantities were lowered to what is in stock.');
  return notes.join(' ');
}

// Wraps the whole app (see src/app/_layout.tsx)
export function CartProvider({ children }: { children: ReactNode }) {
  const items = useSyncExternalStore(subscribe, getItems, () => NO_ITEMS);
  const [notice, setNotice] = useState('');
  const refreshing = useRef<Promise<void> | null>(null);

  function addItem(product: Product, options: Record<string, string>, quantity: number) {
    const key = makeKey(product.id, options);
    const maxQuantity = maxOrderQuantity(product);
    if (maxQuantity === 0) return; // sold out and not available on backorder
    const latest = {
      title: product.title,
      price: product.price,
      image: product.image,
      freeShipping: product.freeShipping,
      stock: product.stock,
      allowBackorder: product.allowBackorder === true,
      maxQuantity,
    };
    updateItems((current) => {
      const existing = current.find((item) => item.key === key);
      if (existing) {
        // Already in the cart: add to its quantity, up to the line's limit,
        // and take the product page's newer details while we're at it
        return current.map((item) =>
          item.key === key
            ? { ...item, ...latest, quantity: Math.min(item.quantity + quantity, maxQuantity) }
            : item,
        );
      }
      if (current.length >= 50) return current; // place_order's limit of different items
      return [...current, {
        key,
        productId: product.id,
        options,
        quantity: Math.max(1, Math.min(Math.trunc(quantity), maxQuantity)),
        ...latest,
      }];
    });
  }

  function setQuantity(key: string, quantity: number) {
    updateItems((current) =>
      current.map((item) =>
        item.key === key
          ? { ...item, quantity: Math.max(1, Math.min(quantity, item.maxQuantity)) }
          : item,
      ),
    );
  }

  // One refresh at a time: the cart and checkout screens may both ask.
  // Stable between renders, so screens can refresh on focus without looping.
  const refresh = useCallback(() => {
    refreshing.current ??= refreshItems()
      .then((note) => {
        if (note) setNotice(note);
      })
      .catch(() => {
        // Offline or the shop didn't answer: keep the saved details for now.
        // Checkout still checks every price and limit when the order is placed.
      })
      .finally(() => {
        refreshing.current = null;
      });
    return refreshing.current;
  }, []);

  const value: CartContextValue = {
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    allItemsShipFree: items.length > 0 && items.every((item) => item.freeShipping),
    hasBackorder: items.some((item) => item.allowBackorder && item.quantity > Math.max(0, item.stock)),
    notice,
    dismissNotice: () => setNotice(''),
    refresh,
    addItem,
    setQuantity,
    removeItem: (key) => updateItems((current) => current.filter((item) => item.key !== key)),
    restoreItem: (item, index) =>
      updateItems((current) =>
        current.some((existing) => existing.key === item.key)
          ? current
          : [...current.slice(0, index), item, ...current.slice(index)],
      ),
    clear: () => {
      updateItems(() => []);
      setNotice('');
    },
  };

  return <CartContext value={value}>{children}</CartContext>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used inside <CartProvider>');
  }
  return context;
}
