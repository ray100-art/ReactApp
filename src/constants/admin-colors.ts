// Colours for the admin screens only. The shop keeps its own colours
// (colors.ts); these start from them and add a forest-green frame and a few
// "status" colours, each with one job:
//
//   nav*      forest green: the sidebar, bottom bar and Overview header
//   primary   emerald: the main button on a screen and the selected tab
//   chart     emerald bars in the sales report
//   amber*    stock shortages and anything that is waiting
//   info*     shipping and plain information
//   danger*   destructive actions and errors
//   success*  done, in stock, ready
//   neutral*  quiet labels such as "Off sale"
//
// Every text colour here has at least 4.5:1 contrast on the background it is
// used on, in both light and dark mode.
import { DarkColors, LightColors, type Palette } from '@/constants/colors';

const light = {
  ...LightColors,
  pageBg: '#F3F5EF', // warm pale sage behind everything
  surface: '#FFFFFF', // panels you work in
  surfaceMuted: '#ECF0E8', // quieter panels (Watch list), zero-count tiles
  inputBg: '#FFFFFF',
  border: '#DDE3DA',
  borderStrong: '#C2CCC1',
  text: '#15201B',
  textMuted: '#56635C',
  label: '#36433C',
  link: '#047857',
  primary: '#059669',
  primaryPressed: '#047857', // filled button background
  onPrimary: '#FFFFFF',
  primarySoft: '#E3F3EA',
  chart: '#059669', // bars in the sales chart (at least 3:1 on surface)

  nav: '#0F3B2C',
  navBorder: '#1C4D3B',
  navText: '#FFFFFF',
  navMuted: '#B9D2C5',
  navActive: 'rgba(255,255,255,0.12)',
  navAccent: '#6EE7B7',
  navIndicator: '#24604A', // behind the selected phone tab icon
  chipSelected: '#0F3B2C', // the chosen filter chip
  onChipSelected: '#FFFFFF',

  amber: '#B45309',
  amberSoft: '#FCF0D6',
  amberText: '#8A4500',
  info: '#2F6DB5',
  infoSoft: '#E4EDF8',
  infoText: '#1D4F8F',
  danger: '#C0392B',
  dangerSoft: '#FDECEA',
  dangerText: '#B42318',
  success: '#15803D',
  successBg: '#DCF5E3',
  successText: '#166534',
  neutralSoft: '#EAEEE8',
  neutralText: '#3E4A43',
  warningBg: '#FCF0D6',
  warningText: '#8A4500',
  error: '#B42318',

  focus: '#2563EB', // keyboard focus ring on the web
};

export type AdminPalette = Palette & { [K in Exclude<keyof typeof light, keyof Palette>]: string };

export const AdminLightColors: AdminPalette = light;

export const AdminDarkColors: AdminPalette = {
  ...DarkColors,
  pageBg: '#0D1511', // deep green-charcoal
  surface: '#15201B',
  surfaceMuted: '#18251F',
  inputBg: '#111B16',
  border: '#2A3A32',
  borderStrong: '#3A4C43',
  text: '#EDF3EF',
  textMuted: '#A6B5AD',
  label: '#CBD7D0',
  link: '#6EE7B7',
  primary: '#34D399',
  primaryPressed: '#167A58',
  onPrimary: '#FFFFFF',
  primarySoft: '#173A2D',
  chart: '#10B981',

  nav: '#12372A',
  navBorder: '#20493A',
  navText: '#F1F6F3',
  navMuted: '#A3BFB1',
  navActive: 'rgba(255,255,255,0.10)',
  navAccent: '#6EE7B7',
  navIndicator: '#24604A',
  chipSelected: '#24604A',
  onChipSelected: '#FFFFFF',

  amber: '#E0A43A',
  amberSoft: '#3A2D14',
  amberText: '#F5D28A',
  info: '#6FA0DD',
  infoSoft: '#152638',
  infoText: '#A9C8EE',
  danger: '#F4A9A2',
  dangerSoft: '#3A1E1C',
  dangerText: '#F4A9A2',
  success: '#86EFAC',
  successBg: '#16301F',
  successText: '#9BE0B2',
  neutralSoft: '#202C26',
  neutralText: '#C6D2CB',
  warningBg: '#3A2D14',
  warningText: '#F5D28A',
  error: '#F4A9A2',

  focus: '#7FB0EE',
};
