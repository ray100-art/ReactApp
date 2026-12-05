import type { OrderEvent, OrderStatus } from './orders-api';

export const orderStages = [
  { id: 'all', label: 'All', status: undefined },
  { id: 'to-pay', label: 'To pay', status: 'Awaiting payment' },
  { id: 'to-ship', label: 'To ship', status: 'Processing' },
  { id: 'to-receive', label: 'To receive', status: 'Shipped' },
  { id: 'received', label: 'Received', status: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled', status: 'Cancelled' },
] as const;
export function getOrderStage(id: unknown) {
  return orderStages.find(stage => stage.id === id) ?? orderStages[0];
}
export const orderStatusDetail: Record<OrderStatus, string> = {
  'Awaiting payment': 'This order is awaiting payment confirmation.',
  Processing: 'Your order is being prepared for dispatch.',
  Shipped: 'Your order has been dispatched and is on its way.',
  Delivered: 'This order has been marked as delivered.',
  Cancelled: 'This order has been cancelled.',
};
export type StepState = 'complete' | 'current' | 'upcoming';
export type DeliveryStep = { label: string; state: StepState; at?: Date };

// The latest time the order moved to `status`, from its history
function lastTime(events: OrderEvent[], status: OrderStatus) {
  return events.filter((event) => event.status === status).at(-1)?.at;
}

// The four steps of a delivery, how far the order has got, and when each
// step happened (when known: orders changed before the history was kept,
// or a history that couldn't be loaded, simply show no date)
export function getDeliverySteps(status: OrderStatus, createdAt?: Date, events: OrderEvent[] = []): DeliveryStep[] {
  if (status === 'Cancelled' || status === 'Awaiting payment') return [];
  const current = status === 'Processing' ? 1 : status === 'Shipped' ? 2 : 3;
  const times = [
    createdAt,
    // Orders start being prepared as soon as they're placed (until payments
    // are connected), or when payment is confirmed
    lastTime(events, 'Processing') ?? createdAt,
    lastTime(events, 'Shipped'),
    lastTime(events, 'Delivered'),
  ];
  return ['Order placed', 'Preparing to ship', 'On the way', 'Delivered'].map((label, index) => ({
    label,
    state: index < current ? 'complete' : index === current ? 'current' : 'upcoming',
    at: index <= current ? times[index] : undefined,
  }));
}

// When a cancelled order was cancelled, if known
export function cancelledAt(events: OrderEvent[]) {
  return lastTime(events, 'Cancelled');
}
