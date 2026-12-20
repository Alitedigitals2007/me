import { Metadata } from 'next';
import { getAdmin } from '@/lib/admin-auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { formatMoney } from '@/lib/utils';

export const metadata: Metadata = { title: 'Negotiations | ALITE Admin' };

async function getNegotiations() {
  const res = await fetch(`${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/api/marketplace/negotiations`, { cache: 'no-store' });
  if (!res.ok) return [];
  const data = await res.json();
  return data.negotiations ?? [];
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

  async function respond(id: string, action: 'accept' | 'decline' | 'close', response: string) {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/api/marketplace/negotiations/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, adminResponse: response }),
    });
    if (!res.ok) {
      alert('Failed to respond to negotiation');
      return;
    }
    // Refresh page
    window.location.reload();
  }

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

      <div className="rounded-3xl bg-card ring-1 ring-line overflow-hidden shadow-card">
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
                    <div className="font-semibold text-ink">{n.listing_title}</div>
                    <div className="text-xs text-muted">Listing #{n.listing_id}</div>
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
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            const resp = prompt('Acceptance message (optional):', 'Accepted your price proposal.');
                            if (resp !== null) respond(n.id, 'accept', resp);
                          }}
                          className="rounded-md px-3 py-1.5 text-xs font-bold bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                        >
                          Accept
                        </button>
                        <button
                          onClick={() => {
                            const resp = prompt('Decline message (optional):', 'Unable to accept your proposed price.');
                            if (resp !== null) respond(n.id, 'decline', resp);
                          }}
                          className="rounded-md px-3 py-1.5 text-xs font-bold bg-red-50 text-red-700 ring-1 ring-red-200 hover:bg-red-100"
                        >
                          Decline
                        </button>
                        <button
                          onClick={() => {
                            const resp = prompt('Close message (optional):', 'This negotiation is closed.');
                            if (resp !== null) respond(n.id, 'close', resp);
                          }}
                          className="rounded-md px-3 py-1.5 text-xs font-bold bg-gray-50 text-gray-700 ring-1 ring-gray-200 hover:bg-gray-100"
                        >
                          Close
                        </button>
                      </div>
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

      <div className="mt-6 rounded-2xl bg-card p-6 ring-1 ring-line shadow-card">
        <h3 className="font-display font-bold text-lg mb-3">How Negotiation Works</h3>
        <ul className="space-y-2 text-sm text-muted">
          <li>Enable "Allow Negotiation" on a listing in the marketplace editor.</li>
          <li>Customers see a "Negotiate Price" button on the listing page.</li>
          <li>They propose a price and message; you get notified here.</li>
          <li>Accept, decline, or close the negotiation from this page.</li>
          <li>Accepted negotiations let the customer add the item to cart at the agreed price.</li>
          <li>Checkout is blocked until negotiation is accepted (for negotiation-enabled items).</li>
        </ul>
      </div>
    </div>
  );
}
