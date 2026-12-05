// Adding a product: loads the categories, then shows the form
// (src/components/admin/product-editor.tsx). Once added, the product's own
// page opens in its place, saying it was added.
import { router } from 'expo-router';
import { useCallback } from 'react';

import { AdminScreen } from '@/components/admin/admin-screen';
import { leaveMessage } from '@/components/admin/flash';
import { ProductEditor } from '@/components/admin/product-editor';
import { AdminError, AdminLoading } from '@/components/admin/states';
import { getCategories } from '@/data/shop-api';
import { useAdminQuery } from '@/hooks/use-admin-query';

export default function AdminNewProductScreen() {
  const { data: categories, error, isLoading, reload } = useAdminQuery(useCallback(() => getCategories(), []));

  const onSaved = useCallback((id: string) => {
    leaveMessage(`product:${id}`, 'Product added. Use Restock on this page when more units arrive.');
    router.replace({ pathname: '/admin/product/[id]', params: { id } });
  }, []);

  if (isLoading) return <AdminScreen title="Add product"><AdminLoading label="Loading categories" /></AdminScreen>;
  if (!categories) return <AdminScreen title="Add product"><AdminError message={error} onRetry={reload} /></AdminScreen>;
  return <ProductEditor categories={categories} onSaved={onSaved} />;
}
