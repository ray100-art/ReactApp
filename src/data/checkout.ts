// Delivery and payment choices shown at checkout, and the delivery-fee rules.
// Kept in one place so Cart and Checkout always agree on the numbers.

export type DeliveryOptionId = 'standard' | 'express';
export type PaymentMethodId = 'mpesa' | 'card' | 'cash';

export const FREE_DELIVERY_FROM = 2000; // standard delivery is free from this subtotal

export const deliveryOptions: {
  id: DeliveryOptionId;
  name: string;
  days: string;
  fee: number;
}[] = [
  { id: 'standard', name: 'Standard delivery', days: '3–7 days', fee: 250 },
  { id: 'express', name: 'Express delivery', days: '1–2 days', fee: 600 },
];

export const paymentMethods: { id: PaymentMethodId; name: string; detail: string }[] = [
  { id: 'mpesa', name: 'M-Pesa', detail: 'Pay with a prompt on your phone' },
  { id: 'card', name: 'Debit or credit card', detail: 'Visa or Mastercard' },
  { id: 'cash', name: 'Cash on delivery', detail: 'Pay the rider when it arrives' },
];

// Standard delivery is free when the order is big enough, or when every
// item in it comes with free delivery (as promised on its product page).
export function getDeliveryFee(option: DeliveryOptionId, subtotal: number, allItemsShipFree = false) {
  if (option === 'standard' && (allItemsShipFree || subtotal >= FREE_DELIVERY_FROM)) {
    return 0;
  }
  return deliveryOptions.find((d) => d.id === option)?.fee ?? 0;
}
