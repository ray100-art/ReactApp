// One product: loads it and its stock history, then shows them with
// ProductDetail (src/components/admin/product-detail.tsx).
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { AdminScreen } from '@/components/admin/admin-screen';
import { ProductDetail } from '@/components/admin/product-detail';
import { AdminEmpty, AdminError, AdminLoading } from '@/components/admin/states';
import { getAdminProduct } from '@/data/admin-api';
import { useAdminQuery } from '@/hooks/use-admin-query';

export default function AdminProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, isLoading, reload } = useAdminQuery(useCallback(() => getAdminProduct(id), [id]));

  if (isLoading) return <AdminScreen title="Product details"><AdminLoading label="Loading product" /></AdminScreen>;
  if (data === undefined) return <AdminScreen title="Product details"><AdminError message={error} onRetry={reload} /></AdminScreen>;
  if (data === null) {
    return (
      <AdminScreen title="Product details">
        <AdminEmpty icon="help" title="Product not found" body={`There’s no product ${id}.`}
          actionLabel="Show all products" onAction={() => router.replace('/admin/products')} />
      </AdminScreen>
    );
  }
  return <ProductDetail product={data.product} about={data.about} history={data.history} staleError={error} onChanged={reload} />;
}
