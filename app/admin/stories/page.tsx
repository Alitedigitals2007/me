import Link from 'next/link';
import ActionButton from '@/components/admin/ActionButton';
import getPool from '@/lib/db';
import { formatDate } from '@/lib/utils';
import { PageHeader, Panel, Badge, EmptyState } from '@/components/app/UiKit';

export const metadata = { title: 'Stories' };

const FILTERS = ['published', 'scheduled', 'draft', 'all'];

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

export default async function StoriesPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const { filter } = await searchParams;
  const status = FILTERS.includes(filter || '') ? filter! : 'all';
  const where = status === 'all' ? 'TRUE' : `s.status = '${status}'`;
  const [stories, counts, activity, comments] = await Promise.all([
    safeQuery(
      `SELECT s.*, w.name as writer_name, w.email as writer_email
       FROM stories s
       JOIN writer_users w ON w.id = s.writer_id
       WHERE ${where} ORDER BY s.updated_at DESC`
    ),
    safeQuery('SELECT status, COUNT(*)::int AS c FROM stories GROUP BY status'),
    safeQuery(
      `SELECT sa.*, s.title as story_title, w.name as writer_name
       FROM story_activity sa
       JOIN stories s ON s.id = sa.story_id
       JOIN writer_users w ON w.id = sa.writer_id
       ORDER BY sa.created_at DESC LIMIT 50`
    ),
    safeQuery(
      `SELECT c.id, c.name, c.content, c.created_at, s.title as story_title, s.slug as story_slug, s.status as story_status
       FROM story_comments c
       JOIN stories s ON s.id = c.story_id
       ORDER BY c.created_at DESC LIMIT 50`
    )
  ]);
  const countMap = Object.fromEntries(counts.map((r) => [r.status, r.c]));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Content"
        title="Stories"
        subtitle={`${stories.length} stor${stories.length === 1 ? 'y' : 'ies'} shown · activity log and reader comments below.`}
      />

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={`/admin/stories?filter=${f}`}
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
        {stories.length ? (
          stories.map((s) => (
            <div key={s.id} className="rounded-2xl bg-card ring-1 ring-line shadow-card p-5 hover:ring-accent/40 transition-all">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-4 min-w-0">
                  {s.cover_image && (
                    <img src={s.cover_image} alt="" className="w-16 h-12 rounded-lg object-cover ring-1 ring-line bg-paper shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="font-display font-bold text-sm truncate">{s.title}</p>
                    <p className="text-xs text-muted truncate">
                      by {s.writer_name} ({s.writer_email}) · {formatDate(s.updated_at)}
                    </p>
                    {(s.category || s.topic || s.tags) && (
                      <p className="text-xs mt-1 truncate">
                        {s.category && <span className="font-semibold text-accent">{s.category}</span>}
                        {s.category && (s.topic || s.tags) ? ' · ' : ''}
                        {s.topic && <span className="font-semibold text-accent-2">{s.topic}</span>}
                        {s.topic && s.tags ? ' · ' : ''}
                        {s.tags && <span className="text-muted">#{s.tags.split(',').map((t: string) => t.trim()).filter(Boolean).join(' #')}</span>}
                      </p>
                    )}
                    {s.status === 'published' && (
                      <p className="text-[11px] text-muted mt-1 tabular-nums">{s.views || 0} views · {s.like_count || 0} likes · {s.reading_minutes || 1} min read</p>
                    )}
                  </div>
                </div>
                <Badge tone={s.status === 'published' ? 'success' : s.status === 'scheduled' ? 'warning' : 'neutral'}>
                  {s.status}
                </Badge>
              </div>
              <div className="flex gap-2 mt-3">
                {s.status === 'draft' && (
                  <ActionButton url={`/api/admin/stories/publish/${s.id}`} label="Publish" tone="success" />
                )}
                {s.status === 'published' && (
                  <ActionButton url={`/api/admin/stories/unpublish/${s.id}`} label="Unpublish" tone="normal" />
                )}
                <ActionButton url={`/api/admin/stories/delete/${s.id}`} label="Delete" tone="danger" confirmText="Delete this story?" />
              </div>
            </div>
          ))
        ) : (
          <EmptyState icon="📖" title="No stories in this filter" hint="Try another filter, or ask writers to submit their stories." />
        )}
      </div>

      <Panel title="Activity log" subtitle="Latest writer actions across all stories">
        {activity.length ? (
          <div className="rounded-2xl ring-1 ring-line overflow-hidden divide-y divide-line">
            {activity.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm">
                <span className="flex items-center gap-3 min-w-0">
                  <Badge tone={a.action === 'published' ? 'success' : a.action === 'deleted' ? 'danger' : 'neutral'}>
                    {a.action}
                  </Badge>
                  <span className="font-semibold truncate">{a.story_title}</span>
                  <span className="text-xs text-muted shrink-0">by {a.writer_name}</span>
                </span>
                <span className="text-xs text-muted shrink-0">{formatDate(a.created_at)}</span>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon="🕒" title="No activity yet" hint="Publish, edit and delete actions will appear here." />
        )}
      </Panel>

      <Panel title="Recent comments" subtitle="Latest reader comments on stories">
        {comments.length ? (
          <div className="space-y-3">
            {comments.map((c) => (
              <div key={c.id} className="rounded-xl bg-paper ring-1 ring-line px-5 py-4 hover:ring-accent/40 transition-all">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm">
                      <span className="font-semibold">{c.name}</span>{' '}
                      <span className="text-muted">on</span>{' '}
                      {c.story_status === 'published' ? (
                        <a href={`/stories/${c.story_slug}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent hover:text-accent-2">
                          {c.story_title}
                        </a>
                      ) : (
                        <span className="font-semibold">{c.story_title} <span className="text-xs text-muted">({c.story_status})</span></span>
                      )}
                    </p>
                    <p className="text-sm text-ink-soft mt-1 break-words whitespace-pre-wrap">{c.content}</p>
                  </div>
                  <span className="text-xs text-muted shrink-0">{formatDate(c.created_at)}</span>
                </div>
                <div className="mt-3">
                  <ActionButton url={`/api/admin/story-comments/${c.id}`} label="Delete" tone="danger" confirmText="Delete this comment?" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon="💬" title="No comments yet" hint="Reader comments on published stories will land here." />
        )}
      </Panel>
    </div>
  );
}
