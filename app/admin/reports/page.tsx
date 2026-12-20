import { PageHeader } from '@/components/app/UiKit';
import ReportsClient from '@/components/admin/ReportsClient';
import { getFinancialReport, listExpenses } from '@/lib/reports';

export const metadata = { title: 'Reports & Reconciliation · ALITE' };
export const dynamic = 'force-dynamic';

export default async function ReportsPage() {
  const [report, expenses] = await Promise.all([getFinancialReport(), listExpenses()]);
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Finance"
        title="Reports & Reconciliation"
        subtitle="Gross sales, discounts, refunds, Paystack fees, commission liabilities and profit — from live ledgers."
      />
      <ReportsClient report={report} expenses={expenses} />
    </div>
  );
}
