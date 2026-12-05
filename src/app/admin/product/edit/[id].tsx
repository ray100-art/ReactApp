// Editing a product's details: loads them and the categories, then shows the
// form (src/components/admin/product-editor.tsx). Once saved, goes back to
// the product's page, which says the details were saved.
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { AdminScreen } from '@/components/admin/admin-screen';
import { leaveMessage } from '@/components/admin/flash';
import { ProductEditor } from '@/components/admin/product-editor';
import { AdminEmpty, AdminError, AdminLoading } from '@/components/admin/states';
import { getEditableProduct } from '@/data/admin-api';
import { getCategories } from '@/data/shop-api';
import { useAdminQuery } from '@/hooks/use-admin-query';

export default function AdminEditProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, isLoading, isRefreshing, reload } = useAdminQuery(useCallback(
    () => Promise.all([getEditableProduct(id), getCategories()]), [id]));

  // The form keeps the copy it started from, even when this screen refreshes
  // in the background: saving sends that copy, so the database can tell if
  // someone else changed the product meanwhile. "Load their changes" asks
  // for a fresh copy and starts the form again from it.
  const [pinned, setPinned] = useState<{ data: NonNullable<typeof data>; version: number } | null>(null);
  const [wantFresh, setWantFresh] = useState(false);
  if (data && !pinned) setPinned({ data, version: 1 });
  if (data && pinned && wantFresh && !isRefreshing && data !== pinned.data) {
    setPinned({ data, version: pinned.version + 1 });
    setWantFresh(false);
  }

  const onSaved = useCallback((savedId: string) => {
    leaveMessage(`product:${savedId}`, 'Details saved.');
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/admin/product/[id]', params: { id: savedId } });
  }, []);

  if (isLoading || (data && !pinned)) return <AdminScreen title="Edit details"><AdminLoading label="Loading product" /></AdminScreen>;
  if (!pinned) return <AdminScreen title="Edit details"><AdminError message={error} onRetry={reload} /></AdminScreen>;

  const [product, categories] = pinned.data;
  if (!product) {
    return (
      <AdminScreen title="Edit details">
        <AdminEmpty icon="help" title="Product not found" body={`There’s no product ${id}.`}
          actionLabel="Show all products" onAction={() => router.replace('/admin/products')} />
      </AdminScreen>
    );
  }
  return (
    <ProductEditor key={pinned.version} product={product} categories={categories} onSaved={onSaved}
      onReload={() => { setWantFresh(true); reload(); }} />
  );
}
