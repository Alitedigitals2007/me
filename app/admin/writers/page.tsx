import Link from 'next/link';
import ActionButton from '@/components/admin/ActionButton';
import getPool from '@/lib/db';
import { formatDate } from '@/lib/utils';
import { PageHeader, Badge, EmptyState, ui } from '@/components/app/UiKit';

export const metadata = { title: 'Writers · ALITE' };

const FILTERS = ['pending', 'approved', 'rejected', 'all'];

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

export default async function WritersPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const { filter } = await searchParams;
  const status = FILTERS.includes(filter || '') ? filter! : 'pending';
  const where = status === 'all' ? 'TRUE' : `status = '${status}'`;
  const [writers, counts] = await Promise.all([
    safeQuery(`SELECT * FROM writer_users WHERE ${where} ORDER BY created_at DESC`),
    safeQuery('SELECT status, COUNT(*)::int AS c FROM writer_users GROUP BY status')
  ]);
  const countMap = Object.fromEntries(counts.map((r) => [r.status, r.c]));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="People"
        title="Writers"
        subtitle={`${writers.length} shown · ${countMap.pending ?? 0} pending review.`}
        actions={
          <Link href="/admin/notifications?type=writer" className={ui.btnGhost}>
            🔔 Notifications
          </Link>
        }
      />

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={`/admin/writers?filter=${f}`}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ring-1 transition-all ${
              status === f
                ? 'bg-accent text-white ring-accent shadow-[0_4px_12px_rgba(79,70,229,0.25)]'
                : 'bg-card ring-line text-muted hover:text-ink hover:ring-accent/40'
            }`}
          >
            {f} {f !== 'all' ? countMap[f] ?? 0 : ''}
          </Link>
        ))}
      </div>

      <div className="space-y-3">
        {writers.length ? (
          writers.map((w) => (
            <div key={w.id} className="rounded-2xl bg-card ring-1 ring-line shadow-card p-5 hover:ring-accent/40 transition-all">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-4 min-w-0">
                  {w.avatar_url ? (
                    <img src={w.avatar_url} alt={w.name} className="w-12 h-12 rounded-full ring-1 ring-line object-cover shrink-0" />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-paper ring-1 ring-line grid place-items-center font-display font-bold text-xl text-line shrink-0">✍</div>
                  )}
                  <div className="min-w-0">
                    <p className="font-display font-bold text-sm truncate">{w.name}</p>
                    <p className="text-xs text-muted truncate">{w.email}</p>
                    {w.bio && <p className="text-xs text-muted line-clamp-1 mt-1">{w.bio}</p>}
                    <p className="text-[11px] text-muted mt-1">Applied {formatDate(w.created_at)}</p>
                  </div>
                </div>
                <Badge tone={w.status === 'approved' ? 'success' : w.status === 'rejected' ? 'danger' : 'warning'}>
                  {w.status}
                </Badge>
              </div>
              <div className="flex gap-2 mt-4">
                {w.status === 'pending' && (
                  <>
                    <ActionButton url={`/api/admin/writers/approve/${w.id}`} label="Approve" tone="success" />
                    <ActionButton url={`/api/admin/writers/reject/${w.id}`} label="Reject" tone="danger" confirmText="Reject this writer?" />
                  </>
                )}
                {w.status === 'approved' && (
                  <ActionButton url={`/api/admin/writers/reject/${w.id}`} label="Revoke Approval" tone="danger" confirmText="Revoke this writer's approval?" />
                )}
                <ActionButton url={`/api/admin/writers/delete/${w.id}`} label="Delete" tone="danger" confirmText="Delete this writer and all their stories?" />
              </div>
            </div>
          ))
        ) : (
          <EmptyState icon="✍️" title="No writers in this filter" hint="New applications land here for review." />
        )}
      </div>
    </div>
  );
}
