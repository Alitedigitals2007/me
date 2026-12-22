import { Metadata } from 'next';
import { getAdmin } from '@/lib/admin-auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { formatMoney } from '@/lib/utils';
import NegotiationActions from '@/components/admin/NegotiationActions';

export const metadata: Metadata = { title: 'Negotiations | ALITE Admin' };
export const dynamic = 'force-dynamic';

async function getNegotiations() {
  await ensureMarketplaceSchema();
  const { rows } = await getPool().query(`
    SELECT n.*, l.title as listing_title
    FROM marketplace_negotiations n
    LEFT JOIN marketplace_listings l ON l.id = n.listing_id
    ORDER BY n.created_at DESC
    LIMIT 100
  `);
  return rows;
}

export default async function NegotiationsPage() {
  const admin = await getAdmin();
  if (!admin) redirect('/login');

  const negotiations = await getNegotiations();

  const statusLabels: Record<string, { label: string; color: string }> = {
    pending: { label: 'Pending', color: 'bg-amber-100 text-amber-800' },
    accepted: { label: 'Accepted', color: 'bg-emerald-100 text-emerald-800' },
    declined: { label: 'Declined', color: 'bg-red-100 text-red-800' },
    closed: { label: 'Closed', color: 'bg-gray-100 text-gray-700' },
    expired: { label: 'Expired', color: 'bg-orange-100 text-orange-800' },
  };

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 md:py-16">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.25em] text-accent">Negotiations</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight">Price Negotiations</h1>
          <p className="mt-2 text-sm text-muted">Manage customer price proposals. Accept, decline, or close negotiations.</p>
        </div>
        <Link href="/admin/marketplace" className="text-sm font-bold text-accent hover:underline">← Back to Marketplace</Link>
      </div>

      {negotiations.length === 0 && (
        <div className="rounded-3xl bg-card p-12 text-center ring-1 ring-line shadow-card">
          <h3 className="font-display font-bold text-lg mb-2">No negotiations yet</h3>
          <p className="text-muted text-sm">Customers will propose prices here when they negotiate on enabled listings.</p>
        </div>
      )}

      {negotiations.length > 0 && (
        <div className="rounded-3xl bg-card ring-1 ring-line overflow-hidden shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-paper">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-wide text-muted">Customer</th>
                  <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-wide text-muted">Listing</th>
                  <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-wide text-muted">Proposed Price</th>
                  <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-wide text-muted">Message</th>
                  <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-wide text-muted">Status</th>
                  <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-wide text-muted">Created</th>
                  <th className="px-5 py-3 text-right text-xs font-bold uppercase tracking-wide text-muted">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {negotiations.map((n: any) => {
                  const status = statusLabels[n.status] ?? { label: n.status, color: 'bg-gray-100 text-gray-700' };
                  const canRespond = n.status === 'pending' && !n.admin_closed;
                  return (
                    <tr key={n.id} className="hover:bg-paper/50 transition-colors">
                      <td className="px-5 py-4">
                        <div className="font-semibold text-ink">{n.customer_name || '—'}</div>
                        <div className="text-xs text-muted">{n.customer_email}</div>
                        {n.customer_phone && <div className="text-xs text-muted">{n.customer_phone}</div>}
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-semibold text-ink">{n.listing_title || `Listing #${n.listing_id}`}</div>
                        <div className="text-xs text-muted">Listing #{n.listing_id}</div>
                        {n.package_id && <div className="text-xs text-muted">Package: {n.package_id}</div>}
                        {n.ad_type_id && (
                          <div className="text-xs text-muted">
                            Ad: {n.ad_type_id}{n.ad_days ? ` · ${n.ad_days} day${Number(n.ad_days) === 1 ? '' : 's'}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <div className="font-display font-bold text-accent">{formatMoney(Number(n.proposed_price || 0))}</div>
                        <div className="text-xs text-muted">Qty {n.proposed_quantity}</div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="text-muted text-sm max-w-xs truncate">{n.customer_message || '—'}</div>
                        {n.admin_response && (
                          <div className="mt-1 text-xs font-semibold text-emerald-700 bg-emerald-50/50 px-2 py-1 rounded inline-block">Admin: {n.admin_response}</div>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${status.color}`}>
                          {status.label}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-muted">
                        {new Date(n.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {canRespond ? (
                          <NegotiationActions id={String(n.id)} status={String(n.status)} />
                        ) : (
                          <span className="text-xs text-muted">{n.admin_closed ? 'Closed by admin' : `Resolved: ${n.status}`}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="mt-6 rounded-2xl bg-card p-6 ring-1 ring-line shadow-card">
        <h3 className="font-display font-bold text-lg mb-3">How Negotiation Works</h3>
        <ul className="space-y-2 text-sm text-muted">
          <li>Enable &quot;Allow Negotiation&quot; on a listing in the marketplace editor.</li>
          <li>Customers see a &quot;Negotiate Price&quot; section in the purchase flow.</li>
          <li>They propose a price and message; it appears here as pending.</li>
          <li>Accept, decline, or close the negotiation from this page.</li>
          <li>Accepted negotiations let the customer pay at the agreed price (matched by email, package, ad type/duration, and quantity).</li>
          <li>Checkout is blocked until negotiation is accepted (for negotiation-enabled items). Customers are directed to WhatsApp 09154681851 before payment.</li>
        </ul>
      </div>
    </div>
  );
}
