import Link from 'next/link';
import ActionButton from '@/components/admin/ActionButton';
import AdForm from '@/components/admin/AdForm';
import SlotForm from '@/components/admin/SlotForm';
import PackageForm from '@/components/admin/PackageForm';
import getPool from '@/lib/db';
import { ensureAdsSchema } from '@/lib/ads-schema';
import { formatDate, formatMoney } from '@/lib/utils';
import { PageHeader, Panel, StatCard, Badge, EmptyState, ui } from '@/components/app/UiKit';

export const metadata = { title: 'Ads · ALITE' };

const FILTERS = ['pending', 'paid', 'approved', 'rejected', 'expired', 'all'];

export default async function AdsPage({ searchParams }: { searchParams: Promise<{ filter?: string; new?: string; edit?: string }> }) {
  const sp = await searchParams;
  const { filter } = sp;
  const status = FILTERS.includes(filter || '') ? filter! : 'pending';
  const statusValue = status === 'pending' ? 'pending_payment' : status;
  const where = statusValue === 'all' ? 'TRUE' : `a.status = '${statusValue}'`;
  await ensureAdsSchema();
  const editId = parseInt(sp.edit || '', 10);
  const [subs, counts, slots, packages, editing] = await Promise.all([
    getPool().query(
      `SELECT a.*, s.name AS slot_name, s.position, p.name AS package_name, p.mediums AS package_mediums
       FROM ad_submissions a
       LEFT JOIN ad_slots s ON s.id = a.slot_id
       LEFT JOIN ad_packages p ON p.id = a.package_id
       WHERE ${where} ORDER BY a.created_at DESC`
    ),
    getPool().query('SELECT status, COUNT(*)::int AS c FROM ad_submissions GROUP BY status'),
    getPool().query('SELECT * FROM ad_slots ORDER BY id ASC'),
    getPool().query('SELECT * FROM ad_packages ORDER BY id ASC'),
    Number.isFinite(editId)
      ? getPool().query('SELECT * FROM ad_submissions WHERE id=$1', [editId])
      : Promise.resolve({ rows: [] as unknown[], rowCount: 0 })
  ]);
  const countMap = Object.fromEntries(counts.rows.map((r) => [r.status, r.c]));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Business"
        title="Ads"
        subtitle={`${countMap.pending_payment ?? 0} awaiting payment · ${countMap.paid ?? 0} ready to go live · ${slots.rows.length} slots · ${packages.rows.length} packages`}
        actions={
          <Link href="/admin/ads?new=1" className={ui.btn}>
            + Add advert
          </Link>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Awaiting payment" value={countMap.pending_payment ?? 0} icon="⏳" hint="Not paid yet" />
        <StatCard label="Paid" value={countMap.paid ?? 0} icon="💰" hint="Approve to go live" alert={(countMap.paid ?? 0) > 0} />
        <StatCard label="Approved" value={countMap.approved ?? 0} icon="✅" hint="Live on site" />
        <StatCard label="Rejected" value={countMap.rejected ?? 0} icon="🚫" hint="Declined submissions" />
      </div>

      {sp.new && !sp.edit && (
        <Panel title="Create new advert" subtitle="Submit an advertisement for review">
          <AdForm slots={slots.rows} packages={packages.rows} />
        </Panel>
      )}

      {sp.edit && editing.rows.length > 0 && (
        <Panel
          title={`Editing advert #${editing.rows[0].id}`}
          subtitle="Update the details and save your changes"
          actions={
            <Link href="/admin/ads?filter=all" className={ui.iconBtn}>
              Close editor
            </Link>
          }
        >
          <AdForm slots={slots.rows} packages={packages.rows} editing={editing.rows[0]} />
        </Panel>
      )}

      {sp.edit && editing.rows.length === 0 && (
        <EmptyState
          icon="🔍"
          title="That advert no longer exists"
          hint="It may have been deleted."
          action={
            <Link href="/admin/ads?filter=all" className={ui.btnSoft}>
              Back to adverts
            </Link>
          }
        />
      )}

      <Panel
        title="Submissions"
        subtitle={`${subs.rows.length} in this view`}
        actions={
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((f) => {
              const n = f !== 'all' ? countMap[f === 'pending' ? 'pending_payment' : f] ?? 0 : null;
              return (
                <Link
                  key={f}
                  href={`/admin/ads?filter=${f}`}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold ring-1 transition-all ${
                    status === f ? 'bg-accent text-white ring-accent' : 'bg-paper ring-line text-muted hover:text-ink'
                  }`}
                >
                  {f}
                  {n !== null ? ` · ${n}` : ''}
                </Link>
              );
            })}
          </div>
        }
      >
        {subs.rows.length ? (
          <div className="space-y-3">
            {subs.rows.map((a) => (
              <div key={a.id} className="rounded-2xl bg-paper ring-1 ring-line p-5 hover:ring-accent/40 hover:shadow-lift transition-all">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-4 min-w-0">
                    {a.image_url && (
                      <img src={a.image_url} alt="" className="w-16 h-12 rounded-lg object-cover ring-1 ring-line shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm truncate">{a.advertiser_name}</p>
                      <p className="text-xs text-muted truncate">
                        {a.package_name || '—'} {a.slot_name ? `· ${a.slot_name}` : ''} · {a.duration_days} days · {formatMoney(a.amount_paid)} · {formatDate(a.start_date)} → {formatDate(a.end_date)}
                      </p>
                      {a.target_url && <p className="text-xs text-accent break-all">{a.target_url}</p>}
                      {a.caption && (
                        <p className="text-xs text-ink-soft mt-1">
                          <span className="font-semibold">Brief message:</span> {a.caption}
                        </p>
                      )}
                    </div>
                  </div>
                  <Badge
                    tone={a.status === 'approved' ? 'success' : a.status === 'rejected' ? 'danger' : a.status === 'paid' ? 'warning' : 'neutral'}
                    className="shrink-0"
                  >
                    {a.status}{a.paystack_ref ? ' · paid' : ''}
                  </Badge>
                </div>
                <p className="text-xs text-muted mt-2">Contact: {a.contact}</p>
                {a.mediums && !a.mediums.includes('website') && (
                  <p className="text-xs font-bold text-warning-strong mt-2 rounded-xl bg-warning/10 px-3 py-2 inline-block">
                    Off-site ad — post the image on your {a.mediums.split(',').join(' and ')} for {a.duration_days} day{a.duration_days > 1 ? 's' : ''} (download it above).
                  </p>
                )}
                <div className="flex flex-wrap gap-2 mt-4">
                  <Link href={`/admin/ads?edit=${a.id}&filter=${status}`} className={ui.iconBtn}>
                    Edit
                  </Link>
                  {(a.status === 'paid' || a.status === 'pending_payment') && (
                    <>
                      <ActionButton url={`/api/admin/ads/approve/${a.id}`} label="Approve & go live" tone="success" />
                      <ActionButton url={`/api/admin/ads/reject/${a.id}`} label="Reject" tone="danger" confirmText="Reject this ad?" />
                    </>
                  )}
                  <ActionButton url={`/api/admin/ads/delete/${a.id}`} label="Delete" tone="danger" confirmText="Delete this submission?" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon="📣" title="No submissions in this filter" hint="Try a different filter or create a new advert." />
        )}
      </Panel>

      <Panel title="Ad packages" subtitle="Manage ad pricing packages">
        <div className="grid md:grid-cols-[1fr_1.4fr] gap-6 items-start">
          <PackageForm />
          <div className="space-y-2">
            {packages.rows.length ? (
              packages.rows.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 rounded-xl bg-paper ring-1 ring-line px-4 py-3 text-sm">
                  <span className="text-ink-soft min-w-0">
                    {p.name} <span className="text-muted">· {p.mediums} · {formatMoney(p.daily_rate)}/day · {formatMoney(p.bundle_3_rate)}/3d</span>
                  </span>
                  <div className="flex gap-2 shrink-0">
                    <ActionButton url={`/api/admin/packages/toggle/${p.id}`} label={p.is_active ? 'Pause' : 'Activate'} />
                    <ActionButton url={`/api/admin/packages/delete/${p.id}`} label="Delete" tone="danger" confirmText="Delete this package?" />
                  </div>
                </div>
              ))
            ) : (
              <EmptyState icon="📦" title="No packages yet" hint="Create your first pricing package." />
            )}
          </div>
        </div>
      </Panel>

      <Panel title="Website placements" subtitle="Manage ad slots on the website">
        <div className="grid md:grid-cols-[1fr_1.4fr] gap-6 items-start">
          <SlotForm />
          <div className="space-y-2">
            {slots.rows.length ? (
              slots.rows.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 rounded-xl bg-paper ring-1 ring-line px-4 py-3 text-sm">
                  <span className="text-ink-soft min-w-0">
                    {s.name} <span className="text-muted">· {s.position} · max {s.max_active}</span>
                  </span>
                  <div className="flex gap-2 shrink-0">
                    <ActionButton url={`/api/admin/slots/toggle/${s.id}`} label={s.is_active ? 'Pause' : 'Activate'} />
                    <ActionButton url={`/api/admin/slots/delete/${s.id}`} label="Delete" tone="danger" confirmText="Delete this slot?" />
                  </div>
                </div>
              ))
            ) : (
              <EmptyState icon="▣" title="No slots yet" hint="Create your first placement slot." />
            )}
          </div>
        </div>
      </Panel>
    </div>
  );
}
