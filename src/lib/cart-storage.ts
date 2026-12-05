// Keeps the cart on the device, so it's still there after the app is closed.
// Uses the same small key-value store as the sign-in (localStorage on the web,
// expo-sqlite's localStorage on phones; memory if the browser blocks storage).
// The cart belongs to the device, not the account, so guests keep theirs too.

import type { CartItem } from '@/context/cart';
import { authStorage } from '@/lib/auth-storage';

// Bump the version if CartItem changes shape: older saved carts are then ignored
const KEY = 'sokoni.cart.v1';
const MAX_LINES = 50; // place_order accepts at most 50 different items

const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0;
const isWhole = (value: unknown): value is number => Number.isInteger(value);

// Saved data could be from an old version or edited by hand: keep only lines
// that are complete and sensible, and drop the rest
function toCartItem(value: unknown): CartItem | null {
  if (!value || typeof value !== 'object') return null;
  const line = value as Record<string, unknown>;
  const options = line.options;
  if (!isText(line.key) || !isText(line.productId) || !isText(line.title)) return null;
  if (!isWhole(line.price) || line.price < 0) return null;
  if (!isWhole(line.maxQuantity) || line.maxQuantity < 1) return null;
  if (!isWhole(line.quantity) || line.quantity < 1 || line.quantity > line.maxQuantity) return null;
  if (!isWhole(line.stock) || typeof line.allowBackorder !== 'boolean' || typeof line.freeShipping !== 'boolean') return null;
  if (!options || typeof options !== 'object' || Array.isArray(options)
    || !Object.values(options).every((choice) => typeof choice === 'string')) return null;
  const image = line.image as { uri?: unknown } | undefined;
  return {
    key: line.key,
    productId: line.productId,
    title: line.title,
    price: line.price,
    // Only web addresses are kept: photos bundled in the app are numbers that can
    // change between app versions. The cart refreshes photos from the shop anyway.
    image: image && isText(image.uri) ? { uri: image.uri } : undefined,
    options: options as Record<string, string>,
    quantity: line.quantity,
    maxQuantity: line.maxQuantity,
    freeShipping: line.freeShipping,
    stock: line.stock,
    allowBackorder: line.allowBackorder,
  };
}

export function loadSavedCart(): CartItem[] {
  try {
    const saved = authStorage.getItem(KEY);
    if (!saved) return [];
    const lines: unknown = JSON.parse(saved);
    if (!Array.isArray(lines)) return [];
    const items = lines.map(toCartItem).filter((item): item is CartItem => item !== null);
    // The same line twice would show twice: keep the first
    return items.filter((item, index) => items.findIndex((other) => other.key === item.key) === index).slice(0, MAX_LINES);
  } catch {
    return []; // unreadable: start with an empty cart rather than crash
  }
}

// Returns false when the cart couldn't be saved (it still works until the app closes)
export function saveCart(items: CartItem[]): boolean {
  try {
    if (items.length === 0) authStorage.removeItem(KEY);
    else authStorage.setItem(KEY, JSON.stringify(items.map((item) => ({ ...item, image: typeof item.image === 'object' ? item.image : undefined }))));
    return true;
  } catch {
    return false;
  }
}
