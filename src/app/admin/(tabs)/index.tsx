import { useCallback } from 'react';

import { AdminScreen } from '@/components/admin/admin-screen';
import { OverviewBody, OverviewHeader, OverviewTitle } from '@/components/admin/overview';
import { AdminError, AdminLoading } from '@/components/admin/states';
import { useAdminLayout } from '@/components/admin/theme';
import { getDashboard } from '@/data/admin-api';
import { useAdminQuery } from '@/hooks/use-admin-query';

// The admin's home: what needs doing, today's orders, the oldest unsent
// orders and products running low. The drawing is in components/admin/overview.tsx.
export default function AdminOverview() {
  const { hasSidebar } = useAdminLayout();
  const { data, error, isLoading, isRefreshing, reload } = useAdminQuery(useCallback(() => getDashboard(), []));

  // Phones get the green header; wide web windows already have the green sidebar
  const header = hasSidebar ? undefined : <OverviewHeader />;

  return (
    <AdminScreen inTabs header={header}>
      {hasSidebar && <OverviewTitle />}
      {isLoading && <AdminLoading label="Loading overview" />}
      {!isLoading && !data && <AdminError message={error} onRetry={reload} />}
      {data && <OverviewBody data={data} error={error} isRefreshing={isRefreshing} onRefresh={reload} />}
    </AdminScreen>
  );
}
