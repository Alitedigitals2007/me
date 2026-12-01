import ActionButton from '@/components/admin/ActionButton';
import ListingForm from '@/components/admin/ListingForm';
import getPool from '@/lib/db';
import { formatMoney } from '@/lib/utils';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

export const metadata = { title: 'Marketplace · ALITE' };

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

export default async function MarketplacePage() {
  const rows = await safeQuery('SELECT * FROM marketplace_listings ORDER BY created_at DESC');

  const content = (
    <div className="space-y-8">
      <SectionHeader title="Marketplace" subtitle="Listings awaiting review and live orders." />

      <div className="grid md:grid-cols-[1fr_1.6fr] gap-6 items-start">
        <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
          <SectionHeader title="New listing" subtitle="Create a marketplace listing" />
          <ListingForm />
        </div>
        <div className="space-y-3">
          {rows.length ? (
            rows.map((l) => (
              <div key={l.id} className="rounded-3xl bg-card ring-1 shadow-card p-6 hover:shadow-lift transition-all">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-display font-bold text-sm truncate">
                      {l.title} <span className="text-muted font-normal">· {formatMoney(l.price)}</span>
                      {l.category && <span className="text-xs text-accent font-bold"> ({l.category})</span>}
                      {l.is_own && <span className="text-xs text-accent font-bold"> (mine)</span>}
                    </p>
                    <p className="text-xs text-muted mt-1 truncate">
                      {l.owner_name || l.owner_contact || 'you'}{l.paystack_ref ? ` · ref ${l.paystack_ref}` : ''}
                    </p>
                  </div>
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${
                    l.status === 'active' ? 'bg-success/10 text-success' :
                    l.status === 'sold' ? 'bg-paper ring-1 ring-line text-muted' :
                    l.status === 'rejected' ? 'bg-danger/10 text-danger' :
                    'bg-warning/15 text-warning-strong'
                  }`}>
                    {l.status}
                  </span>
                </div>
                <div className="flex gap-2 mt-4">
                  {(l.status === 'pending' || l.status === 'rejected') && (
                    <>
                      <ActionButton url={`/api/admin/listings/approve/${l.id}`} label="Approve" tone="success" />
                      <ActionButton url={`/api/admin/listings/reject/${l.id}`} label="Reject" tone="danger" />
                    </>
                  )}
                  {l.status === 'active' && (
                    <ActionButton url={`/api/admin/listings/sold/${l.id}`} label="Mark sold" />
                  )}
                  <ActionButton url={`/api/admin/listings/delete/${l.id}`} label="Delete" tone="danger" confirmText="Delete this listing?" />
                </div>
              </div>
            ))
          ) : (
            <div className="rounded-3xl bg-card ring-1 shadow-card p-12 text-center">
              <p className="text-sm text-muted">No listings yet.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const adminNavItems = [
    { href: '/admin', label: 'Dashboard', icon: '🏠' },
    { href: '/admin/academy', label: 'Academy', icon: '📚' },
    { href: '/admin/students', label: 'Students', icon: '🎓' },
    { href: '/admin/submissions', label: 'Submissions', icon: '📝' }
  ];

  return <AppShell navItems={adminNavItems}>{content}</AppShell>;
}
