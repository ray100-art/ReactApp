// Sokoni's colours, shared by every screen so the whole app looks like one shop.
export const LightColors = {
  primary: '#059669', // Sokoni green: main buttons and links
  primaryPressed: '#047857',
  primarySoft: '#ECFDF5', // pale green background for highlights
  text: '#111827',
  textMuted: '#6B7280',
  label: '#374151',
  border: '#E5E7EB',
  inputBg: '#F9FAFB',
  pageBg: '#F3F4F6', // grey behind the white cards
  placeholder: '#9CA3AF',
  error: '#DC2626',
  success: '#16A34A',
  successBg: '#DCFCE7',
  deal: '#DC2626', // sale prices and discount badges
  onDeal: '#FFFFFF', // text on solid deal backgrounds
  dealSoft: '#FEF2F2',
  star: '#F59E0B', // rating stars
  white: '#FFFFFF',
  surface: '#FFFFFF',
  link: '#047857',
  brandedBg: '#F5F7F2',
  warningBg: '#FFFBEB',
  warningText: '#92400E',
};

export type Palette = { [K in keyof typeof LightColors]: string };
export const DarkColors: Palette = {
  ...LightColors, primarySoft: '#133C30', text: '#F3F4F6', textMuted: '#A9B4B0',
  label: '#D3DDD8', border: '#35443E', inputBg: '#202D27', pageBg: '#101914',
  placeholder: '#9CAFA5', error: '#FCA5A5', success: '#86EFAC', successBg: '#163824',
  deal: '#FCA5A5', onDeal: '#422424', dealSoft: '#422424', surface: '#19251F', link: '#6EE7B7',
  brandedBg: '#101914', warningBg: '#392D18', warningText: '#FDE68A',
};
