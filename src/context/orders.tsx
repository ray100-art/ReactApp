import { createContext, useContext, useState, type ReactNode } from 'react';

import type { CartItem } from '@/context/cart';
import type { DeliveryOptionId, PaymentMethodId } from '@/data/checkout';

export type DeliveryAddress = {
  fullName: string;
  phone: string;
  town: string;
  details: string; // street, building, house number, landmark
};

export type OrderStatus = 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';

export type Order = {
  id: string; // e.g. "SK-48213"
  createdAt: Date;
  items: CartItem[];
  address: DeliveryAddress;
  delivery: DeliveryOptionId;
  payment: PaymentMethodId;
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: OrderStatus;
};

export type NewOrder = Omit<Order, 'id' | 'createdAt' | 'status'>;

type OrdersContextValue = {
  orders: Order[]; // newest first
  placeOrder: (order: NewOrder) => Order;
  getOrder: (id: string) => Order | undefined;
};

const OrdersContext = createContext<OrdersContextValue | null>(null);

function makeOrderId() {
  return `SK-${Math.floor(10000 + Math.random() * 90000)}`;
}

// Wraps the whole app (see src/app/_layout.tsx).
// Demo only: orders live in memory. With a backend, placeOrder will send the
// order to the server and the server will hand back the real order number.
export function OrdersProvider({ children }: { children: ReactNode }) {
  const [orders, setOrders] = useState<Order[]>([]);

  function placeOrder(newOrder: NewOrder) {
    const order: Order = {
      ...newOrder,
      id: makeOrderId(),
      createdAt: new Date(),
      status: 'Processing',
    };
    setOrders((current) => [order, ...current]);
    return order;
  }

  const value: OrdersContextValue = {
    orders,
    placeOrder,
    getOrder: (id) => orders.find((order) => order.id === id),
  };

  return <OrdersContext value={value}>{children}</OrdersContext>;
}

export function useOrders() {
  const context = useContext(OrdersContext);
  if (!context) {
    throw new Error('useOrders must be used inside <OrdersProvider>');
  }
  return context;
}
