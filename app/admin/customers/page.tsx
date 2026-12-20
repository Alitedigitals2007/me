import { PageHeader, Panel, StatCard } from '@/components/app/UiKit';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { formatMoney } from '@/lib/utils';
import Link from 'next/link';

export const metadata = { title: 'Customers · ALITE' };
export const dynamic = 'force-dynamic';

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await ensureMarketplaceSchema();
  const { q } = await searchParams;
  const term = (q || '').trim();

  const params: string[] = [];
  let where = '';
  if (term) {
    params.push(`%${term}%`);
    where = `WHERE customer_email ILIKE $1 OR COALESCE(customer_name,'') ILIKE $1`;
  }

  const { rows } = await getPool().query(
    `SELECT customer_email,
            MAX(COALESCE(customer_name,'')) AS customer_name,
            COUNT(*)::int AS orders,
            COUNT(*) FILTER (WHERE payment_status = 'completed')::int AS paid_orders,
            COUNT(*) FILTER (WHERE payment_status = 'refunded')::int AS refunded_orders,
            COALESCE(SUM(total) FILTER (WHERE payment_status = 'completed'), 0) AS spent,
            MAX(COALESCE(customer_phone,'')) AS customer_phone,
            MIN(created_at) AS first_order,
            MAX(created_at) AS last_order
     FROM marketplace_orders ${where}
     GROUP BY customer_email
     ORDER BY spent DESC, last_order DESC
     LIMIT 200`,
    params
  );

  const customers = rows.map((c) => ({
    email: String(c.customer_email),
    name: String(c.customer_name || ''),
    phone: String(c.customer_phone || ''),
    orders: Number(c.orders) || 0,
    paidOrders: Number(c.paid_orders) || 0,
    refundedOrders: Number(c.refunded_orders) || 0,
    spent: Number(c.spent) || 0,
    firstOrder: c.first_order ? new Date(c.first_order).toISOString() : '',
    lastOrder: c.last_order ? new Date(c.last_order).toISOString() : '',
  }));

  const { rows: totals } = await getPool().query(
    `SELECT COUNT(DISTINCT customer_email)::int AS total_customers,
            COUNT(DISTINCT customer_email) FILTER (WHERE created_at >= now() - interval '30 days')::int AS recent_customers
     FROM marketplace_orders`
  );
  const totalCustomers = Number(totals[0]?.total_customers) || 0;
  const recentCustomers = Number(totals[0]?.recent_customers) || 0;
  const repeat = customers.filter((c) => c.paidOrders > 1).length;
  const lifetime = customers.reduce((s, c) => s + c.spent, 0);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Business"
        title="Customers"
        subtitle={`${totalCustomers} marketplace customer${totalCustomers === 1 ? '' : 's'} derived from order history`}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Customers" value={totalCustomers} icon="👥" hint={`${recentCustomers} active in last 30 days`} />
        <StatCard label="Repeat buyers" value={repeat} icon="🔁" hint="Shown list: more than 1 paid order" />
        <StatCard label="Lifetime value (shown)" value={formatMoney(lifetime)} icon="💎" hint="Paid orders only" />
        <StatCard label="Showing" value={customers.length} icon="📋" hint={term ? `Search: "${term}"` : 'Top 200 by spend'} />
      </div>

      <Panel title="Customer list" subtitle="Aggregated by email across all marketplace orders">
        <form className="flex flex-wrap gap-2 mb-4">
          <input
            name="q"
            defaultValue={term}
            placeholder="Search name or email…"
            className="flex-1 min-w-[220px] rounded-xl bg-paper ring-1 ring-line px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent"
          />
          <button type="submit" className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white">Search</button>
          {term && (
            <Link href="/admin/customers" className="rounded-xl bg-card px-4 py-2.5 text-sm font-semibold ring-1 ring-line">Clear</Link>
          )}
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3">Phone</th>
                <th className="py-2 pr-3 text-right">Orders</th>
                <th className="py-2 pr-3 text-right">Paid</th>
                <th className="py-2 pr-3 text-right">Refunded</th>
                <th className="py-2 pr-3 text-right">Total spent</th>
                <th className="py-2 pr-3">First order</th>
                <th className="py-2">Last order</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.email} className="border-t border-line">
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold">{c.name || '—'}</p>
                    <a href={`mailto:${c.email}`} className="text-xs text-accent hover:underline">{c.email}</a>
                  </td>
                  <td className="py-2.5 pr-3 text-muted whitespace-nowrap">{c.phone || '—'}</td>
                  <td className="py-2.5 pr-3 text-right">{c.orders}</td>
                  <td className="py-2.5 pr-3 text-right text-emerald-700 font-semibold">{c.paidOrders}</td>
                  <td className="py-2.5 pr-3 text-right text-red-600">{c.refundedOrders || '—'}</td>
                  <td className="py-2.5 pr-3 text-right font-semibold whitespace-nowrap">{formatMoney(c.spent)}</td>
                  <td className="py-2.5 pr-3 text-muted text-xs whitespace-nowrap">{c.firstOrder ? new Date(c.firstOrder).toLocaleDateString() : '—'}</td>
                  <td className="py-2.5 text-muted text-xs whitespace-nowrap">{c.lastOrder ? new Date(c.lastOrder).toLocaleDateString() : '—'}</td>
                </tr>
              ))}
              {!customers.length && <tr><td colSpan={8} className="py-8 text-center text-muted">No customers found.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
