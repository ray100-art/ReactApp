import { supabase } from '@/lib/supabase';
export const returnReasons = [
  { id: 'damaged', label: 'Damaged or faulty item' },
  { id: 'wrong_item', label: 'Wrong item delivered' },
  { id: 'missing_items', label: 'Items missing from the order' },
  { id: 'not_as_described', label: 'Item does not match the description' },
  { id: 'other', label: 'Another reason' },
] as const;
export const returnStatuses = {
  requested: 'Awaiting review', approved: 'Approved', declined: 'Declined',
  received: 'Return received', refunded: 'Refund recorded',
} as const;
export type ReturnRequest = {
  id: string; reason: string; notes: string; status: keyof typeof returnStatuses;
  created_at: string; orders: { order_number: string } | null;
};
export function validateReturn(reason: string, notes: string) {
  if (!returnReasons.some(item => item.id === reason)) return 'Choose a reason for your request.';
  if (notes.trim().length < 10 || notes.trim().length > 1000) return 'Describe the issue in 10 to 1,000 characters.';
  return '';
}
export async function getReturns(userId: string): Promise<ReturnRequest[]> {
  const { data, error } = await supabase.from('return_requests')
    .select('id, reason, notes, status, created_at, orders(order_number)')
    .eq('user_id', userId).order('created_at', { ascending: false });
  if (error) throw new Error('Could not load return requests. Please try again.');
  return data as unknown as ReturnRequest[];
}
export async function requestReturn(orderNumber: string, reason: string, notes: string) {
  const message = validateReturn(reason, notes);
  if (message) throw new Error(message);
  const { error } = await supabase.rpc('request_return', {
    p_order_number: orderNumber, p_reason: reason, p_notes: notes.trim(),
  });
  if (error) {
    if (error.message.includes('already exists')) throw new Error('A request already exists for this order. View your returns for its status.');
    throw new Error('Could not submit your request. Check that the order is delivered, then try again.');
  }
}
