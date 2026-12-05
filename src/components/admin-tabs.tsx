import { NativeTabs } from 'expo-router/native-tabs';

import { useAdminTheme } from '@/components/admin/theme';

// The admin's phone tab bar, in forest green: Overview, Orders, Products and
// More. The selected tab gets white text and a highlight behind its icon.
// The web version is in admin-tabs.web.tsx.
export default function AdminTabs() {
  const { colors } = useAdminTheme();

  return (
    <NativeTabs
      backgroundColor={colors.nav}
      indicatorColor={colors.navIndicator}
      iconColor={{ default: colors.navMuted, selected: colors.navText }}
      labelStyle={{ default: { color: colors.navMuted }, selected: { color: colors.navText, fontWeight: '700' } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Overview</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'square.grid.2x2', selected: 'square.grid.2x2.fill' }} md="dashboard" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="orders">
        <NativeTabs.Trigger.Label>Orders</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'doc.text', selected: 'doc.text.fill' }} md="receipt_long" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="products">
        <NativeTabs.Trigger.Label>Products</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'tag', selected: 'tag.fill' }} md="sell" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="more">
        <NativeTabs.Trigger.Label>More</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'ellipsis.circle', selected: 'ellipsis.circle.fill' }} md="more_horiz" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
