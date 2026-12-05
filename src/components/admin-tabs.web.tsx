import { Tabs, TabList, TabSlot, TabTrigger } from 'expo-router/ui';

import { ADMIN_SECTIONS, AdminNav, AdminNavItem } from '@/components/admin/admin-nav';
import { useAdminLayout } from '@/components/admin/theme';

// The admin's web navigation: a forest-green sidebar on wide windows, a
// bottom bar on narrow ones (like the phone app). Only the layout direction
// changes between the two, so the open screen is kept when the window resizes.
// The phone version is in admin-tabs.tsx.
export default function AdminTabs() {
  const { hasSidebar } = useAdminLayout();
  const variant = hasSidebar ? 'side' : 'bottom';

  return (
    // The bar comes first: on the left as a sidebar, or at the bottom (column-reverse)
    <Tabs style={{ flex: 1, flexDirection: hasSidebar ? 'row' : 'column-reverse' }}>
      {/* The TabTriggers must be TabList's direct children (that's how it finds
          the tabs), so the bar's layout lives in AdminNav, which wraps them. */}
      <TabList asChild>
        <AdminNav variant={variant}>
          {ADMIN_SECTIONS.map((section) => (
            <TabTrigger key={section.name} name={section.name} href={section.href} asChild>
              <AdminNavItem label={section.label} icon={section.icon} variant={variant} />
            </TabTrigger>
          ))}
        </AdminNav>
      </TabList>
      <TabSlot style={{ flex: 1 }} />
    </Tabs>
  );
}
