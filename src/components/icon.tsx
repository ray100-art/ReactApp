import { SymbolView } from 'expo-symbols';
import type { ColorValue } from 'react-native';

// The app's icons, by name. Each uses Apple's SF Symbols on iPhone and
// Google's Material Symbols on Android and the web, so they look native everywhere.
const icons = {
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  bolt: { ios: 'bolt.fill', android: 'bolt', web: 'bolt' },
  cart: { ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' },
  package: { ios: 'shippingbox', android: 'inventory_2', web: 'inventory_2' },
  help: { ios: 'questionmark.circle', android: 'help', web: 'help' },
  person: { ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' },
  check: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  truck: { ios: 'truck.box', android: 'local_shipping', web: 'local_shipping' },
  image: { ios: 'photo', android: 'image', web: 'image' },
} as const;

export type IconName = keyof typeof icons;

export function Icon({
  name,
  size = 20,
  color,
}: {
  name: IconName;
  size?: number;
  color: ColorValue;
}) {
  return <SymbolView name={icons[name]} size={size} tintColor={color} />;
}
