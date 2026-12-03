import { supabase } from '@/lib/supabase';
import { isValidKenyanPhone } from '@/utils/validation';
import type { DeliveryAddress } from './orders-api';

export type AddressDraft = DeliveryAddress & { label: string; isDefault: boolean };
export type SavedAddress = AddressDraft & { id: string };
export type AddressErrors = Partial<Record<keyof AddressDraft, string>>;

export function validateAddress(value: AddressDraft): AddressErrors {
  const errors: AddressErrors = {};
  if (!value.label.trim() || value.label.trim().length > 30) errors.label = 'Enter a label of up to 30 characters.';
  if (value.fullName.trim().length < 2 || value.fullName.trim().length > 100) errors.fullName = 'Enter the recipient’s full name (2–100 characters).';
  if (!isValidKenyanPhone(value.phone)) errors.phone = 'Enter a Kenyan mobile number, like 0712 345 678.';
  if (value.town.trim().length < 2 || value.town.trim().length > 100) errors.town = 'Enter your town or area (2–100 characters).';
  if (value.details.trim().length < 5 || value.details.trim().length > 300) errors.details = 'Add a street, building or landmark (5–300 characters).';
  return errors;
}
type Row = { id: string; label: string; recipient_name: string; phone: string; town: string; address_details: string; is_default: boolean };
function mapAddress(row: Row): SavedAddress {
  return { id: row.id, label: row.label, fullName: row.recipient_name, phone: row.phone, town: row.town, details: row.address_details, isDefault: row.is_default };
}
export async function getAddresses(userId: string): Promise<SavedAddress[]> {
  const { data, error } = await supabase.from('saved_addresses').select('*').eq('user_id', userId)
    .order('is_default', { ascending: false }).order('created_at').order('id');
  if (error) throw new Error('Could not load saved addresses. Please try again.');
  return (data as Row[]).map(mapAddress);
}
export async function saveAddress(value: AddressDraft, id?: string): Promise<void> {
  if (Object.keys(validateAddress(value)).length) throw new Error('Check your address details.');
  const { error } = await supabase.rpc('save_address', { p_id: id ?? null, p_label: value.label.trim(),
    p_name: value.fullName.trim(), p_phone: value.phone.replace(/[\s-]/g, ''), p_town: value.town.trim(),
    p_details: value.details.trim(), p_default: value.isDefault });
  if (error) throw new Error('Could not save this address. Please try again. You can save up to 20 addresses.');
}
export async function deleteAddress(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_address', { p_id: id });
  if (error) throw new Error('Could not remove this address. Please try again.');
}
