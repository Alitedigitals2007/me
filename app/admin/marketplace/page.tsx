import ActionButton from '@/components/admin/ActionButton';
import ListingForm from '@/components/admin/ListingForm';
import getPool from '@/lib/db';
import { formatMoney } from '@/lib/utils';
import { PageHeader, Panel, StatCard, Badge, EmptyState } from '@/components/app/UiKit';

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

  const pending = rows.filter((l) => l.status === 'pending').length;
  const active = rows.filter((l) => l.status === 'active').length;
  const sold = rows.filter((l) => l.status === 'sold').length;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Business"
        title="Marketplace"
        subtitle={`${rows.length} listing${rows.length === 1 ? '' : 's'} · ${pending} awaiting review.`}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Pending" value={pending} icon="⏳" hint="Awaiting review" alert={pending > 0} />
        <StatCard label="Active" value={active} icon="🟢" hint="Live on site" />
        <StatCard label="Sold" value={sold} icon="🤝" hint="Completed sales" />
        <StatCard label="Total listings" value={rows.length} icon="📦" hint="All time" />
      </div>

      <div className="grid md:grid-cols-[1fr_1.6fr] gap-6 items-start">
        <Panel title="New listing" subtitle="Create a marketplace listing">
          <ListingForm />
        </Panel>
        <Panel title="Listings" subtitle={`${rows.length} total`}>
          {rows.length ? (
            <div className="space-y-3">
              {rows.map((l) => (
                <div key={l.id} className="rounded-2xl bg-paper ring-1 ring-line p-5 hover:ring-accent/40 hover:shadow-lift transition-all">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm truncate">
                        {l.title} <span className="text-muted font-normal">· {formatMoney(l.price)}</span>
                        {l.category && <span className="text-xs text-accent font-bold"> ({l.category})</span>}
                        {l.is_own && <span className="text-xs text-accent font-bold"> (mine)</span>}
                      </p>
                      <p className="text-xs text-muted mt-1 truncate">
                        {l.owner_name || l.owner_contact || 'you'}{l.paystack_ref ? ` · ref ${l.paystack_ref}` : ''}
                      </p>
                    </div>
                    <Badge
                      tone={l.status === 'active' ? 'success' : l.status === 'sold' ? 'neutral' : l.status === 'rejected' ? 'danger' : 'warning'}
                      className="shrink-0"
                    >
                      {l.status}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-4">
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
              ))}
            </div>
          ) : (
            <EmptyState icon="📦" title="No listings yet" hint="Create the first one with the form." />
          )}
        </Panel>
      </div>
    </div>
  );
}
