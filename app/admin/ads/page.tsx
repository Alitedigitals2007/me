import Link from 'next/link';
import ActionButton from '@/components/admin/ActionButton';
import AdForm from '@/components/admin/AdForm';
import SlotForm from '@/components/admin/SlotForm';
import PackageForm from '@/components/admin/PackageForm';
import getPool from '@/lib/db';
import { ensureAdsSchema } from '@/lib/ads-schema';
import { formatDate, formatMoney } from '@/lib/utils';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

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

  const content = (
    <div className="space-y-8">
      <SectionHeader
        title="Ads"
        subtitle="Submissions, slots and packages."
        actions={
          <Link
            href="/admin/ads?new=1"
            className="rounded-full bg-gradient-cta text-white text-xs font-semibold px-5 py-2.5 shadow-[0_6px_16px_rgba(79,70,229,0.3)] hover:-translate-y-0.5 transition-all"
          >
            + Add advert
          </Link>
        }
      />

      {sp.new && !sp.edit && (
        <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
          <SectionHeader title="Create new advert" subtitle="Submit an advertisement for review" />
          <AdForm slots={slots.rows} packages={packages.rows} />
        </div>
      )}

      {sp.edit && editing.rows.length > 0 && (
        <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-accent">
              Editing advert #{editing.rows[0].id}
            </p>
            <Link href="/admin/ads?filter=all" className="text-xs font-semibold text-muted hover:text-ink">
              Close editor
            </Link>
          </div>
          <AdForm slots={slots.rows} packages={packages.rows} editing={editing.rows[0]} />
        </div>
      )}

      {sp.edit && editing.rows.length === 0 && (
        <div className="rounded-3xl bg-card ring-1 shadow-card p-12 text-center">
          <p className="text-sm text-muted">That advert no longer exists.</p>
          <Link href="/admin/ads?filter=all" className="font-semibold text-accent hover:underline">Back to adverts</Link>
        </div>
      )}

      <div className="flex flex-wrap gap-2 mb-4">
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={`/admin/ads?filter=${f}`}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold ring-1 transition-all ${
              status === f ? 'bg-accent text-white ring-accent' : 'bg-card ring-line text-muted hover:text-ink'
            }`}
          >
            {f} {f !== 'all' ? countMap[f === 'pending' ? 'pending_payment' : f] ?? 0 : ''}
          </Link>
        ))}
      </div>

      <div className="space-y-3">
        {subs.rows.length ? (
          subs.rows.map((a) => (
            <div key={a.id} className="rounded-3xl bg-card ring-1 shadow-card p-6 hover:shadow-lift transition-all">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4">
                  {a.image_url && (
                    <img src={a.image_url} alt="" className="w-16 h-12 rounded-lg object-cover ring-1 ring-line" />
                  )}
                  <div>
                    <p className="font-display font-bold text-sm">{a.advertiser_name}</p>
                    <p className="text-xs text-muted">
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
                <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  a.status === 'approved' ? 'bg-success/10 text-success' :
                  a.status === 'rejected' ? 'bg-danger/10 text-danger' :
                  a.status === 'paid' ? 'bg-warning/15 text-warning-strong' :
                  'bg-paper ring-1 ring-line text-muted'
                }`}>
                  {a.status}{a.paystack_ref ? ' · paid' : ''}
                </span>
              </div>
              <p className="text-xs text-muted mt-2">Contact: {a.contact}</p>
              {a.mediums && !a.mediums.includes('website') && (
                <p className="text-xs font-bold text-warning-strong mt-1.5 rounded-lg bg-warning/10 px-3 py-2 inline-block">
                  Off-site ad — post the image on your {a.mediums.split(',').join(' and ')} for {a.duration_days} day{a.duration_days > 1 ? 's' : ''} (download it above).
                </p>
              )}
              <div className="flex flex-wrap gap-2 mt-4">
                <Link
                  href={`/admin/ads?edit=${a.id}&filter=${status}`}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-paper ring-1 ring-line text-ink-soft hover:text-ink hover:ring-accent/50 transition-all"
                >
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
          ))
        ) : (
          <div className="rounded-3xl bg-card ring-1 shadow-card p-12 text-center">
            <p className="text-sm text-muted">No submissions in this filter.</p>
          </div>
        )}
      </div>

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6 mt-8">
        <SectionHeader title="Ad packages" subtitle="Manage ad pricing packages" />
        <div className="grid md:grid-cols-[1fr_1.4fr] gap-6 items-start">
          <PackageForm />
          <div className="space-y-2">
            {packages.rows.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-xl bg-card ring-1 ring-line px-4 py-3 text-sm">
                <span className="text-ink-soft">
                  {p.name} <span className="text-muted">· {p.mediums} · {formatMoney(p.daily_rate)}/day · {formatMoney(p.bundle_3_rate)}/3d</span>
                </span>
                <div className="flex gap-2">
                  <ActionButton url={`/api/admin/packages/toggle/${p.id}`} label={p.is_active ? 'Pause' : 'Activate'} />
                  <ActionButton url={`/api/admin/packages/delete/${p.id}`} label="Delete" tone="danger" confirmText="Delete this package?" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6 mt-8">
        <SectionHeader title="Website placements" subtitle="Manage ad slots on the website" />
        <div className="grid md:grid-cols-[1fr_1.4fr] gap-6 items-start">
          <SlotForm />
          <div className="space-y-2">
            {slots.rows.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-xl bg-card ring-1 ring-line px-4 py-3 text-sm">
                <span className="text-ink-soft">
                  {s.name} <span className="text-muted">· {s.position} · max {s.max_active}</span>
                </span>
                <div className="flex gap-2">
                  <ActionButton url={`/api/admin/slots/toggle/${s.id}`} label={s.is_active ? 'Pause' : 'Activate'} />
                  <ActionButton url={`/api/admin/slots/delete/${s.id}`} label="Delete" tone="danger" confirmText="Delete this slot?" />
                </div>
              </div>
            ))}
          </div>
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
