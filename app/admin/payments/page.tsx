import Link from 'next/link';
import { PageHeader, Panel, StatCard } from '@/components/app/UiKit';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { ensureAffiliateSchema } from '@/lib/affiliate-schema';
import { formatMoney } from '@/lib/utils';

export const metadata = { title: 'Payments & Transactions · ALITE' };
export const dynamic = 'force-dynamic';

export default async function AdminPaymentsPage() {
  await ensureMarketplaceSchema();
  await ensureAffiliateSchema();
  const pool = getPool();

  const [ordersRes, transfersRes] = await Promise.all([
    pool.query(
      `SELECT id, tracking_id, customer_email, customer_name, total, payment_status, payment_method, payment_ref,
              coupon_code, affiliate_code, processing_status, created_at,
              CASE WHEN COALESCE(payment_data->>'fees','') ~ '^[0-9]+$' THEN (payment_data->>'fees')::numeric / 100 ELSE NULL END AS fee,
              COALESCE(refund_amount, CASE WHEN payment_status='refunded' THEN total ELSE NULL END) AS refund_amount
       FROM marketplace_orders ORDER BY created_at DESC LIMIT 300`
    ),
    pool.query(
      `SELECT t.*, a.name AS affiliate_name, a.email AS affiliate_email
       FROM affiliate_transfers t JOIN affiliates a ON a.id = t.affiliate_id
       ORDER BY t.created_at DESC LIMIT 200`
    ),
  ]);

  const orders = ordersRes.rows.map((o) => ({
    id: Number(o.id),
    trackingId: String(o.tracking_id),
    customer: String(o.customer_name || ''),
    email: String(o.customer_email),
    total: Number(o.total) || 0,
    status: String(o.payment_status),
    method: String(o.payment_method || 'paystack'),
    ref: String(o.payment_ref || ''),
    coupon: o.coupon_code ? String(o.coupon_code) : '',
    affiliate: o.affiliate_code ? String(o.affiliate_code) : '',
    fee: o.fee != null ? Number(o.fee) : null,
    refund: o.refund_amount != null ? Number(o.refund_amount) : null,
    createdAt: new Date(o.created_at).toISOString(),
  }));

  const transfers = transfersRes.rows.map((t) => ({
    id: Number(t.id),
    affiliate: String(t.affiliate_name),
    email: String(t.affiliate_email),
    amount: Number(t.amount) || 0,
    reference: String(t.reference),
    status: String(t.status),
    reason: t.reason ? String(t.reason) : '',
    createdAt: new Date(t.created_at).toISOString(),
  }));

  const completed = orders.filter((o) => o.status === 'completed');
  const refunded = orders.filter((o) => o.status === 'refunded');
  const pending = orders.filter((o) => o.status === 'pending');
  const collected = completed.reduce((s, o) => s + o.total, 0);
  const refundedTotal = refunded.reduce((s, o) => s + (o.refund ?? o.total), 0);
  const fees = orders.reduce((s, o) => s + (o.fee ?? 0), 0);

  const badge = (status: string) => {
    const cls = status === 'completed' || status === 'success' ? 'bg-emerald-100 text-emerald-800'
      : status === 'pending' || status === 'processing' ? 'bg-amber-100 text-amber-800'
      : status === 'refunded' || status === 'failed' || status === 'reversed' ? 'bg-red-100 text-red-800'
      : 'bg-gray-100 text-gray-700';
    return <span className={`rounded-full px-2 py-0.5 text-xs font-bold capitalize ${cls}`}>{status}</span>;
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Finance"
        title="Payments & Transactions"
        subtitle="Marketplace Paystack payments, refunds, and affiliate transfer records"
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard label="Completed payments" value={completed.length} icon="✅" hint={formatMoney(collected)} />
        <StatCard label="Refunded" value={refunded.length} icon="↩️" hint={formatMoney(refundedTotal)} />
        <StatCard label="Awaiting payment" value={pending.length} icon="⏳" hint="Unpaid pending orders" />
        <StatCard label="Recorded fees" value={formatMoney(fees)} icon="🏦" hint="From Paystack transaction data" />
        <StatCard label="Affiliate transfers" value={transfers.length} icon="💸" hint={`${transfers.filter((t) => t.status === 'success').length} successful`} />
      </div>

      <Panel title="Customer payments" subtitle="Most recent 300 marketplace orders" actions={<Link href="/admin/reports" className="text-xs font-bold text-accent hover:underline">Financial report →</Link>}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Order / Reference</th>
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3 text-right">Amount</th>
                <th className="py-2 pr-3 text-right">Fee</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-t border-line">
                  <td className="py-2.5 pr-3 text-muted whitespace-nowrap">{new Date(o.createdAt).toLocaleDateString()}</td>
                  <td className="py-2.5 pr-3">
                    <Link href={`/marketplace/order/${o.trackingId}`} className="font-mono text-xs font-semibold text-accent hover:underline" target="_blank">{o.trackingId}</Link>
                    <p className="text-[11px] text-muted font-mono truncate max-w-[220px]">{o.ref || '—'}</p>
                  </td>
                  <td className="py-2.5 pr-3">
                    <p className="font-medium">{o.customer || '—'}</p>
                    <p className="text-xs text-muted">{o.email}</p>
                  </td>
                  <td className="py-2.5 pr-3 text-right font-semibold whitespace-nowrap">{formatMoney(o.total)}</td>
                  <td className="py-2.5 pr-3 text-right text-muted whitespace-nowrap">{o.fee != null ? formatMoney(o.fee) : '—'}</td>
                  <td className="py-2.5 pr-3">{badge(o.status)}</td>
                  <td className="py-2.5 text-xs text-muted">
                    {o.coupon && <span className="mr-2">Coupon: <strong>{o.coupon}</strong></span>}
                    {o.affiliate && <span className="mr-2">Ref: <strong>{o.affiliate}</strong></span>}
                    {o.refund != null && <span className="text-red-600">Refunded {formatMoney(o.refund)}</span>}
                  </td>
                </tr>
              ))}
              {!orders.length && <tr><td colSpan={7} className="py-8 text-center text-muted">No payment records yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Affiliate transfers" subtitle="Payout requests and their Paystack transfer status" actions={<Link href="/admin/affiliates" className="text-xs font-bold text-accent hover:underline">Manage affiliates →</Link>}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Affiliate</th>
                <th className="py-2 pr-3">Reference</th>
                <th className="py-2 pr-3 text-right">Amount</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Reason / note</th>
              </tr>
            </thead>
            <tbody>
              {transfers.map((t) => (
                <tr key={t.id} className="border-t border-line">
                  <td className="py-2.5 pr-3 text-muted whitespace-nowrap">{new Date(t.createdAt).toLocaleDateString()}</td>
                  <td className="py-2.5 pr-3">
                    <p className="font-medium">{t.affiliate}</p>
                    <p className="text-xs text-muted">{t.email}</p>
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-xs">{t.reference}</td>
                  <td className="py-2.5 pr-3 text-right font-semibold">{formatMoney(t.amount)}</td>
                  <td className="py-2.5 pr-3">{badge(t.status)}</td>
                  <td className="py-2.5 text-xs text-muted">{t.reason || '—'}</td>
                </tr>
              ))}
              {!transfers.length && <tr><td colSpan={6} className="py-8 text-center text-muted">No affiliate transfers yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
