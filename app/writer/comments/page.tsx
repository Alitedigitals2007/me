import Link from 'next/link';
import getPool from '@/lib/db';
import { getWriter } from '@/lib/writer-session';
import { ensureWriterSchema } from '@/lib/writer-schema';
import { redirect } from 'next/navigation';
import { formatDate } from '@/lib/utils';
import DeleteCommentButton from '@/components/writer/DeleteCommentButton';
import { PageHeader, Panel, Badge, EmptyState } from '@/components/app/UiKit';

export const metadata = { title: 'Reader Comments · ALITE' };

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

export default async function WriterCommentsPage() {
  const writer = await getWriter();
  if (!writer) return redirect('/login?next=/writer/comments');

  await ensureWriterSchema();
  const [comments, counts] = await Promise.all([
    safeQuery(
      `SELECT c.id, c.name, c.content, c.created_at,
              s.title AS story_title, s.slug AS story_slug, s.id AS story_id, s.status AS story_status
       FROM story_comments c
       JOIN stories s ON s.id = c.story_id
       WHERE s.writer_id=$1
       ORDER BY c.created_at DESC LIMIT 200`,
      [writer.id]
    ),
    safeQuery(
      `SELECT COUNT(*)::int AS c
       FROM story_comments c
       JOIN stories s ON s.id = c.story_id
       WHERE s.writer_id=$1`,
      [writer.id]
    )
  ]);
  const total = counts[0]?.c ?? 0;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Story desk"
        title="Reader comments"
        subtitle={`${total.toLocaleString()} comment${total === 1 ? '' : 's'} across your stories.`}
        actions={total > 0 ? <Badge tone="accent">{total.toLocaleString()}</Badge> : undefined}
      />

      {comments.length ? (
        <div className="space-y-3">
          {comments.map((c) => (
            <div key={c.id} className="rounded-2xl bg-card ring-1 ring-line shadow-card p-5 hover:shadow-lift transition-all">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="grid place-items-center w-10 h-10 rounded-full bg-gradient-to-br from-accent/15 to-cyan-accent/15 text-xs font-black uppercase text-accent shrink-0">
                    {(c.name || '?').slice(0, 2)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm">
                      <span className="font-semibold">{c.name}</span>{' '}
                      <span className="text-muted">on</span>{' '}
                      {c.story_status === 'published' ? (
                        <Link href={`/stories/${c.story_slug}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent hover:text-accent-2">
                          {c.story_title}
                        </Link>
                      ) : (
                        <span className="font-semibold">{c.story_title} <span className="text-xs text-muted">({c.story_status})</span></span>
                      )}
                    </p>
                    <p className="text-sm text-ink-soft mt-1 break-words whitespace-pre-wrap">{c.content}</p>
                  </div>
                </div>
                <span className="text-xs text-muted shrink-0">{formatDate(c.created_at)}</span>
              </div>
              <div className="mt-4 flex justify-end">
                <DeleteCommentButton id={c.id} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Panel>
          <EmptyState icon="💬" title="No comments yet" hint="Reader comments on your stories will land here." />
        </Panel>
      )}
    </div>
  );
}
