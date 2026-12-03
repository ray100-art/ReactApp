import type { OrderStatus } from './orders-api';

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
export function getDeliverySteps(status: OrderStatus) {
  if (status === 'Cancelled' || status === 'Awaiting payment') return [];
  const current = status === 'Processing' ? 1 : status === 'Shipped' ? 2 : 3;
  return ['Order placed', 'Preparing to ship', 'On the way', 'Delivered'].map((label, index) => ({
    label, state: index < current ? 'complete' : index === current ? 'current' : 'upcoming',
  }));
}
