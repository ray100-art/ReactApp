// One return request: loads it, then shows it with ReturnDetail
// (src/components/admin/return-detail.tsx).
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { AdminScreen } from '@/components/admin/admin-screen';
import { ReturnDetail } from '@/components/admin/return-detail';
import { AdminEmpty, AdminError, AdminLoading } from '@/components/admin/states';
import { getAdminReturn } from '@/data/admin-api';
import { useAdminQuery } from '@/hooks/use-admin-query';

export default function AdminReturnScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: item, error, isLoading, reload } = useAdminQuery(useCallback(() => getAdminReturn(id), [id]));

  if (isLoading) return <AdminScreen title="Return details"><AdminLoading label="Loading return" /></AdminScreen>;
  if (item === undefined) return <AdminScreen title="Return details"><AdminError message={error} onRetry={reload} /></AdminScreen>;
  if (item === null) {
    return (
      <AdminScreen title="Return details">
        <AdminEmpty icon="help" title="Return not found" body="This return request doesn’t exist."
          actionLabel="Show all returns" onAction={() => router.replace('/admin/returns')} />
      </AdminScreen>
    );
  }
  return <ReturnDetail item={item} staleError={error} onChanged={reload} />;
}
