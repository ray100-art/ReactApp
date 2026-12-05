import type { Product } from '@/data/catalog';

// Matches the place_order RPC limit, independent of inventory.
export const MAX_ORDER_QUANTITY = 99;

// How many of a product one cart line may hold. Products that allow backorders
// go up to the order limit; the rest (sample listings, or every product before
// 10_allow_backorders.sql has run) stop at what's in stock. 0 means sold out.
export function maxOrderQuantity(product: Pick<Product, 'stock' | 'allowBackorder'>) {
  if (product.allowBackorder) return MAX_ORDER_QUANTITY;
  return Math.max(0, Math.min(product.stock, MAX_ORDER_QUANTITY));
}

// What to tell a shopper about backorder for this quantity, or null when it
// all ships from stock. Used on the product page, in the cart and at checkout.
export function backorderNote(stock: number, allowBackorder: boolean | undefined, quantity: number): string | null {
  const onShelf = Math.max(0, stock);
  if (!allowBackorder || quantity <= onShelf) return null;
  if (onShelf === 0) return 'On backorder: ships when restocked';
  return `${onShelf} in stock, ${quantity - onShelf} on backorder`;
}

export const BACKORDER_DELIVERY_NOTE = 'Items on backorder ship when restocked, so delivery takes longer than usual.';
