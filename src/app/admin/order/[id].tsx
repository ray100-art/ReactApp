// One order: loads it, then shows it with OrderDetail
// (src/components/admin/order-detail.tsx).
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { AdminScreen } from '@/components/admin/admin-screen';
import { OrderDetail } from '@/components/admin/order-detail';
import { AdminEmpty, AdminError, AdminLoading } from '@/components/admin/states';
import { getAdminOrder } from '@/data/admin-api';
import { useAdminQuery } from '@/hooks/use-admin-query';

export default function AdminOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: order, error, isLoading, reload } = useAdminQuery(useCallback(() => getAdminOrder(id), [id]));

  if (isLoading) return <AdminScreen title="Order details"><AdminLoading label="Loading order" /></AdminScreen>;
  if (order === undefined) return <AdminScreen title="Order details"><AdminError message={error} onRetry={reload} /></AdminScreen>;
  if (order === null) {
    return (
      <AdminScreen title="Order details">
        <AdminEmpty icon="help" title="Order not found" body={`There’s no order ${id}.`}
          actionLabel="Show all orders" onAction={() => router.replace({ pathname: '/admin/orders', params: { filter: 'all' } })} />
      </AdminScreen>
    );
  }
  return <OrderDetail order={order} staleError={error} onChanged={reload} />;
}
