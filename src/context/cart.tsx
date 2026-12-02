import { createContext, useContext, useState, type ReactNode } from 'react';

import type { Product } from '@/data/shop-api';

// One line in the cart. We copy the product's title, price and picture in,
// so the cart can show itself without looking every product up again.
export type CartItem = {
  key: string; // product + chosen options, e.g. "s1|Colour:Black|Size:42"
  productId: string;
  title: string;
  price: number;
  emoji: string;
  color: string;
  options: Record<string, string>; // e.g. { Colour: 'Black', Size: '42' }
  quantity: number;
  maxQuantity: number; // how many are in stock
  freeShipping: boolean; // this product promises free standard delivery
};

type CartContextValue = {
  items: CartItem[];
  itemCount: number; // total pieces, for the badge on the Cart tab
  subtotal: number;
  allItemsShipFree: boolean; // every item promises free standard delivery
  addItem: (product: Product, options: Record<string, string>, quantity: number) => void;
  setQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  restoreItem: (item: CartItem, index: number) => void; // for "Undo" after removing
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

// The same product in a different colour or size is a separate cart line
function makeKey(productId: string, options: Record<string, string>) {
  const parts = Object.keys(options)
    .sort()
    .map((name) => `${name}:${options[name]}`);
  return [productId, ...parts].join('|');
}

// Wraps the whole app (see src/app/_layout.tsx).
// For now the cart lives in memory: closing the app empties it.
export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);

  function addItem(product: Product, options: Record<string, string>, quantity: number) {
    const key = makeKey(product.id, options);
    setItems((current) => {
      const existing = current.find((item) => item.key === key);
      if (existing) {
        // Already in the cart: add to its quantity, but never beyond what's in stock
        return current.map((item) =>
          item.key === key
            ? { ...item, quantity: Math.min(item.quantity + quantity, item.maxQuantity) }
            : item,
        );
      }
      const newItem: CartItem = {
        key,
        productId: product.id,
        title: product.title,
        price: product.price,
        emoji: product.emoji,
        color: product.color,
        options,
        quantity: Math.min(quantity, product.stock),
        maxQuantity: product.stock,
        freeShipping: product.freeShipping,
      };
      return [...current, newItem];
    });
  }

  function setQuantity(key: string, quantity: number) {
    setItems((current) =>
      current.map((item) =>
        item.key === key
          ? { ...item, quantity: Math.max(1, Math.min(quantity, item.maxQuantity)) }
          : item,
      ),
    );
  }

  function removeItem(key: string) {
    setItems((current) => current.filter((item) => item.key !== key));
  }

  const value: CartContextValue = {
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    allItemsShipFree: items.length > 0 && items.every((item) => item.freeShipping),
    addItem,
    setQuantity,
    removeItem,
    restoreItem: (item, index) =>
      setItems((current) =>
        current.some((existing) => existing.key === item.key)
          ? current
          : [...current.slice(0, index), item, ...current.slice(index)],
      ),
    clear: () => setItems([]),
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
