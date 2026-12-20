'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatMoney } from '@/lib/utils';
import { Panel, StatCard, Badge } from '@/components/app/UiKit';
import type { ExpenseRow } from '@/lib/reports';

type Report = Awaited<ReturnType<typeof import('@/lib/reports').getFinancialReport>>;

const inputCls = 'w-full rounded-lg bg-paper ring-1 ring-line px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-accent';
const labelCls = 'block text-xs font-semibold text-ink-soft mb-1';

function Row({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: 'good' | 'bad' }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 border-b border-line last:border-0">
      <span className={`text-sm ${strong ? 'font-bold' : 'text-ink-soft'}`}>{label}</span>
      <span className={`text-sm tabular-nums ${strong ? 'font-bold' : 'font-semibold'} ${tone === 'good' ? 'text-emerald-600' : tone === 'bad' ? 'text-red-600' : ''}`}>{value}</span>
    </div>
  );
}

export default function ReportsClient({ report, expenses }: { report: Report; expenses: ExpenseRow[] }) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('general');
  const [amount, setAmount] = useState('');
  const [incurredOn, setIncurredOn] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, category, amount: Number(amount), incurred_on: incurredOn || undefined, notes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add expense');
      setTitle(''); setAmount(''); setIncurredOn(''); setNotes('');
      setMsg({ type: 'success', text: 'Expense recorded.' });
      router.refresh();
    } catch (err) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Failed to add expense' });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: number) => {
    if (!confirm('Delete this expense?')) return;
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/expenses/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      router.refresh();
    } catch (err) {
      setMsg({ type: 'error', text: err instanceof Error ? err.message : 'Delete failed' });
    }
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Gross sales" value={formatMoney(report.revenue.grossSales)} icon="📈" hint={`${report.orders.completed + report.orders.refunded} paid/refunded orders`} />
        <StatCard label="Net collections" value={formatMoney(report.revenue.netCollections)} icon="🏦" hint="Gross − discounts − refunds" />
        <StatCard label="Realised profit" value={formatMoney(report.profit.realised)} icon="✅" hint="Excludes unpaid commissions" />
        <StatCard label="Estimated profit" value={formatMoney(report.profit.estimated)} icon="🔮" hint="After pending + payable commissions" />
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <Panel title="Revenue & collections">
          <div>
            <Row label="Gross sales (subtotal)" value={formatMoney(report.revenue.grossSales)} />
            <Row label="Discounts / coupons" value={`− ${formatMoney(report.revenue.discounts)}`} tone="bad" />
            <Row label="Refunds" value={`− ${formatMoney(report.revenue.refunds)}`} tone="bad" />
            <Row label="Net collections" value={formatMoney(report.revenue.netCollections)} strong />
            <Row label="Paystack fees" value={formatMoney(report.revenue.paystackFees)} />
          </div>
          <p className="mt-3 text-xs text-muted">
            {report.orders.completed} completed · {report.orders.refunded} refunded · {report.orders.pendingPayment} awaiting payment.
            Paystack fees are read from stored transaction data where available.
          </p>
        </Panel>

        <Panel title="Costs & affiliate commissions">
          <div>
            <Row label="Hosting / domain costs" value={formatMoney(report.costs.hostingDomainCost)} />
            <Row label="Other listing / product costs" value={formatMoney(report.costs.otherListingCost)} />
            <Row label="Other recorded expenses" value={formatMoney(report.costs.expensesTotal)} />
            <Row label="Commissions pending" value={formatMoney(report.affiliates.commissionsPending)} />
            <Row label="Commissions payable" value={formatMoney(report.affiliates.commissionsPayable)} />
            <Row label="Commissions paid" value={formatMoney(report.affiliates.commissionsPaid)} />
            <Row label="Commissions reversed" value={formatMoney(report.affiliates.commissionsReversed)} />
            <Row label="Transfers completed" value={formatMoney(report.affiliates.transfersCompleted)} />
            <Row label="Transfers in progress" value={formatMoney(report.affiliates.transfersPending)} />
            <Row label="Failed transfers" value={String(report.affiliates.transfersFailed)} />
          </div>
        </Panel>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <Panel title="Monthly collections" subtitle="Last 6 months">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th className="py-2 pr-3">Month</th>
                  <th className="py-2 pr-3 text-right">Orders</th>
                  <th className="py-2 pr-3 text-right">Collected</th>
                  <th className="py-2 pr-3 text-right">Discounts</th>
                  <th className="py-2 text-right">Refunds</th>
                </tr>
              </thead>
              <tbody>
                {report.monthly.map((m) => (
                  <tr key={m.month} className="border-t border-line">
                    <td className="py-2 pr-3 font-medium">{m.month}</td>
                    <td className="py-2 pr-3 text-right">{m.orders}</td>
                    <td className="py-2 pr-3 text-right font-semibold">{formatMoney(m.collected)}</td>
                    <td className="py-2 pr-3 text-right text-muted">{formatMoney(m.discounts)}</td>
                    <td className="py-2 text-right text-red-600">{formatMoney(m.refunds)}</td>
                  </tr>
                ))}
                {!report.monthly.length && <tr><td colSpan={5} className="py-6 text-center text-muted">No orders yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Profit summary">
          <div>
            <Row label="Net collections" value={formatMoney(report.revenue.netCollections)} />
            <Row label="Less Paystack fees" value={`− ${formatMoney(report.revenue.paystackFees)}`} />
            <Row label="Less hosting / domain costs" value={`− ${formatMoney(report.costs.hostingDomainCost)}`} />
            <Row label="Less recorded expenses" value={`− ${formatMoney(report.costs.expensesTotal)}`} />
            <Row label="Less commissions paid (realised)" value={`− ${formatMoney(report.affiliates.commissionsPaid)}`} />
            <Row label="Realised profit" value={formatMoney(report.profit.realised)} strong tone={report.profit.realised >= 0 ? 'good' : 'bad'} />
            <Row
              label="Less pending + payable commissions (estimated)"
              value={`− ${formatMoney(report.affiliates.commissionsPending + report.affiliates.commissionsPayable)}`}
            />
            <Row label="Estimated profit" value={formatMoney(report.profit.estimated)} strong tone={report.profit.estimated >= 0 ? 'good' : 'bad'} />
          </div>
          <p className="mt-3 text-xs text-muted">
            Commission rates are snapshotted on each order, so changing rates later never rewrites historical commission records.
          </p>
        </Panel>
      </div>

      <Panel title="Other business expenses" subtitle="Hosting bills, tools, contractors and any cost outside marketplace listings">
        <form onSubmit={add} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div className="lg:col-span-2">
            <label className={labelCls}>Title *</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} required className={inputCls} placeholder="e.g. Vercel subscription" />
          </div>
          <div>
            <label className={labelCls}>Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
              {['general', 'hosting', 'domain', 'software', 'marketing', 'contractor', 'other'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Amount (₦) *</label>
            <input type="number" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Date</label>
            <input type="date" value={incurredOn} onChange={(e) => setIncurredOn(e.target.value)} className={inputCls} />
          </div>
          <div className="lg:col-span-4">
            <label className={labelCls}>Notes</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
          </div>
          <div>
            <button type="submit" disabled={busy} className="w-full rounded-lg bg-accent px-5 py-2 text-sm font-bold text-white disabled:opacity-50">
              {busy ? 'Saving…' : 'Add expense'}
            </button>
          </div>
        </form>
        {msg && (
          <p className={`mt-3 rounded-lg p-3 text-sm ring-1 ${msg.type === 'error' ? 'bg-red-50 text-red-700 ring-red-200' : 'bg-emerald-50 text-emerald-700 ring-emerald-200'}`}>{msg.text}</p>
        )}

        {report.costs.expensesByCategory.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {report.costs.expensesByCategory.map((c) => (
              <Badge key={c.category} tone="neutral">{c.category}: {formatMoney(c.total)}</Badge>
            ))}
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Title</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">Notes</th>
                <th className="py-2 pr-3 text-right">Amount</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {expenses.map((x) => (
                <tr key={x.id} className="border-t border-line">
                  <td className="py-2.5 pr-3 text-muted whitespace-nowrap">{x.incurred_on}</td>
                  <td className="py-2.5 pr-3 font-medium">{x.title}</td>
                  <td className="py-2.5 pr-3 capitalize text-muted">{x.category}</td>
                  <td className="py-2.5 pr-3 text-muted text-xs">{x.notes}</td>
                  <td className="py-2.5 pr-3 text-right font-semibold">{formatMoney(x.amount)}</td>
                  <td className="py-2.5 text-right">
                    <button onClick={() => remove(x.id)} className="rounded-lg bg-red-50 px-3 py-1 text-xs font-bold text-red-700 ring-1 ring-red-200">Delete</button>
                  </td>
                </tr>
              ))}
              {!expenses.length && <tr><td colSpan={6} className="py-6 text-center text-muted">No expenses recorded.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
