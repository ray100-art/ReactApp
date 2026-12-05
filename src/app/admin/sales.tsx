// Reports: ordered value per day or week, compared with the period before,
// orders by status, and the best sellers. The period lives in the address
// (/admin/sales?period=30d). The drawing is in components/admin/sales-report.tsx.
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';

import { AdminScreen } from '@/components/admin/admin-screen';
import { SalesReportBody } from '@/components/admin/sales-report';
import { AdminError, AdminLoading } from '@/components/admin/states';
import { FilterChips } from '@/components/admin/ui';
import { getSalesReport, SALES_PERIODS, type SalesPeriod } from '@/data/admin-api';
import { useAdminQuery } from '@/hooks/use-admin-query';

export default function AdminSales() {
  const params = useLocalSearchParams<{ period?: string }>();
  const period: SalesPeriod = SALES_PERIODS.some((p) => p.id === params.period) ? (params.period as SalesPeriod) : '7d';
  const { data, error, isLoading, isRefreshing, reload } = useAdminQuery(useCallback(() => getSalesReport(period), [period]));

  return (
    <AdminScreen title="Reports">
      <FilterChips label="Show reports for" options={SALES_PERIODS} value={period}
        onChange={(next) => router.setParams({ period: next })} />
      {isLoading && <AdminLoading label="Loading reports" />}
      {!isLoading && !data && <AdminError message={error} onRetry={reload} />}
      {data && <SalesReportBody report={data} error={error} isRefreshing={isRefreshing} />}
    </AdminScreen>
  );
}
