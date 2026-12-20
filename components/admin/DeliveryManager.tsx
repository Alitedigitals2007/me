'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export interface AdminDeliveryRow {
  id: number;
  order_id: number;
  tracking_id: string;
  customer_email: string;
  listing_title: string;
  delivery_type: string;
  access_token: string;
  access_url: string;
  expires_at: string | null;
  max_downloads: number | null;
  download_count: number;
  revoked: boolean;
  revoked_at: string | null;
  created_at: string;
}

export interface DeliveryConfigRow {
  id: number;
  title: string;
  status: string;
  delivery_method: string;
  config: Record<string, unknown>;
  instructions: string;
}

function DeliveryRow({ row }: { row: AdminDeliveryRow }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const expired = row.expires_at ? new Date(row.expires_at).getTime() < Date.now() : false;

  const setRevoked = async (revoked: boolean) => {
    if (revoked && !window.confirm('Revoke this customer access link? The customer will no longer be able to download or open it.')) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/deliveries/${row.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revoked }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      router.refresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Update failed');
    } finally {
      setBusy(false);
    }
  };

  const mask = row.access_token.length > 10 ? `${row.access_token.slice(0, 6)}…${row.access_token.slice(-4)}` : row.access_token;

  return (
    <tr className={`border-t border-line ${row.revoked ? 'opacity-60' : ''}`}>
      <td className="py-2.5 pr-3">
        <Link href={`/marketplace/order/${row.tracking_id}`} target="_blank" className="font-mono text-xs font-semibold text-accent hover:underline">{row.tracking_id}</Link>
        <p className="text-xs text-muted">{row.customer_email}</p>
        <p className="text-[11px] text-muted">{new Date(row.created_at).toLocaleString()}</p>
      </td>
      <td className="py-2.5 pr-3">
        <p className="font-medium">{row.listing_title}</p>
        <span className="inline-block rounded bg-paper px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-line">{row.delivery_type}</span>
      </td>
      <td className="py-2.5 pr-3">
        <p className="font-mono text-xs">{mask}</p>
        <p className="text-xs text-muted">{row.download_count}{row.max_downloads != null ? ` / ${row.max_downloads}` : ''} downloads</p>
        <p className="text-[11px] text-muted">{row.expires_at ? `${expired ? 'Expired' : 'Expires'} ${new Date(row.expires_at).toLocaleDateString()}` : 'No expiry'}</p>
      </td>
      <td className="py-2.5 pr-3">
        {row.revoked ? (
          <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-800">Revoked</span>
        ) : expired ? (
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-bold text-gray-700">Expired</span>
        ) : (
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">Active</span>
        )}
      </td>
      <td className="py-2.5 text-right whitespace-nowrap">
        {row.revoked ? (
          <button onClick={() => setRevoked(false)} disabled={busy} className="rounded-lg bg-paper px-3 py-1.5 text-xs font-bold ring-1 ring-line hover:ring-accent/50 disabled:opacity-50">Restore</button>
        ) : (
          <button onClick={() => setRevoked(true)} disabled={busy} className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 ring-1 ring-red-200 hover:bg-red-100 disabled:opacity-50">Revoke</button>
        )}
        {msg && <p className="text-[11px] text-red-600 mt-1">{msg}</p>}
      </td>
    </tr>
  );
}

export default function DeliveryManager({ deliveries, configs }: { deliveries: AdminDeliveryRow[]; configs: DeliveryConfigRow[] }) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-card ring-1 ring-line p-5 space-y-4">
        <div>
          <h2 className="font-display font-bold text-lg">Customer delivery access</h2>
          <p className="text-xs text-muted">Every delivered digital item with its access token (masked), download counter, expiry and revocation state. Revoking immediately blocks customer access; restoring re-enables the same link.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="py-2 pr-3">Order / Customer</th>
                <th className="py-2 pr-3">Listing</th>
                <th className="py-2 pr-3">Access</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {deliveries.map((d) => <DeliveryRow key={d.id} row={d} />)}
              {!deliveries.length && <tr><td colSpan={5} className="py-8 text-center text-muted">No digital deliveries have been issued yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl bg-card ring-1 ring-line p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg">Listing delivery configuration</h2>
            <p className="text-xs text-muted">How each listing fulfils after payment. Edit configuration in the Marketplace manager.</p>
          </div>
          <Link href="/admin/marketplace" className="rounded-lg bg-paper px-4 py-2 text-xs font-bold ring-1 ring-line hover:ring-accent/50">Open Marketplace manager →</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="py-2 pr-3">Listing</th>
                <th className="py-2 pr-3">Method</th>
                <th className="py-2 pr-3">Configuration</th>
                <th className="py-2 pr-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {configs.map((c) => {
                const link = typeof c.config.link === 'string' ? c.config.link : '';
                const fileId = c.config.file_id != null ? String(c.config.file_id) : '';
                const expiry = c.config.expiry_days != null ? `${c.config.expiry_days} day expiry` : '';
                const maxDl = c.config.max_downloads != null ? `${c.config.max_downloads} max downloads` : '';
                const parts = [
                  link ? `Link: ${link}` : '',
                  fileId ? `File ID: ${fileId}` : '',
                  expiry, maxDl,
                  typeof c.config.instructions === 'string' && c.config.instructions ? `Instructions set` : '',
                ].filter(Boolean);
                return (
                  <tr key={c.id} className="border-t border-line">
                    <td className="py-2.5 pr-3 font-medium">{c.title}</td>
                    <td className="py-2.5 pr-3"><span className="rounded bg-paper px-2 py-0.5 text-xs font-bold ring-1 ring-line">{c.delivery_method}</span></td>
                    <td className="py-2.5 pr-3 text-xs text-muted">
                      {parts.length ? parts.join(' · ') : <span className="text-amber-700 font-semibold">No configuration {c.delivery_method === 'file' || c.delivery_method === 'link' ? '— customers cannot receive automatic access' : ''}</span>}
                    </td>
                    <td className="py-2.5 pr-3 text-xs capitalize">{c.status}</td>
                  </tr>
                );
              })}
              {!configs.length && <tr><td colSpan={4} className="py-8 text-center text-muted">No listings configured yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
