import Link from 'next/link';
import getPool from '@/lib/db';
import { getWriter } from '@/lib/writer-session';
import { ensureWriterSchema } from '@/lib/writer-schema';
import { redirect } from 'next/navigation';
import { formatDate } from '@/lib/utils';
import DeleteCommentButton from '@/components/writer/DeleteCommentButton';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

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
    getPool().query(
      `SELECT c.id, c.name, c.content, c.created_at,
              s.title AS story_title, s.slug AS story_slug, s.id AS story_id
       FROM story_comments c
       JOIN stories s ON s.id = c.story_id
       WHERE s.writer_id=$1
       ORDER BY c.created_at DESC LIMIT 200`,
      [writer.id]
    ),
    getPool().query(
      `SELECT COUNT(*)::int AS c
       FROM story_comments c
       JOIN stories s ON s.id = c.story_id
       WHERE s.writer_id=$1`,
      [writer.id]
    )
  ]);
  const total = counts.rows[0]?.c ?? 0;

  const content = (
    <div className="space-y-8">
      <SectionHeader
        title="Reader Comments"
        subtitle={`${total.toLocaleString()} comment${total === 1 ? '' : 's'} across your stories.`}
      />

      <div className="space-y-3">
        {comments.rows.length ? (
          comments.rows.map((c) => (
            <div key={c.id} className="rounded-3xl bg-card ring-1 shadow-card p-6 hover:shadow-lift transition-all">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm">
                    <span className="font-semibold">{c.name}</span>{' '}
                    <span className="text-muted">on</span>{' '}
                    <Link href={`/stories/${c.story_slug}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent hover:text-accent-2">
                      {c.story_title}
                    </Link>
                  </p>
                  <p className="text-sm text-ink-soft mt-1 break-words whitespace-pre-wrap">{c.content}</p>
                </div>
                <span className="text-xs text-muted shrink-0">{formatDate(c.created_at)}</span>
              </div>
              <div className="mt-4 flex justify-end">
                <DeleteCommentButton id={c.id} />
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-3xl bg-card ring-1 shadow-card p-16 text-center">
            <p className="text-muted text-lg">No comments yet.</p>
          </div>
        )}
      </div>
    </div>
  );

  const writerNavItems = [
    { href: '/writer/dashboard', label: 'Dashboard', icon: '🏠' },
    { href: '/writer/stories/new', label: 'New Story', icon: '✍️' },
    { href: '/writer/stats', label: 'Stats', icon: '📊' },
    { href: '/writer/profile', label: 'Profile', icon: '👤' }
  ];

  return <AppShell navItems={writerNavItems}>{content}</AppShell>;
}
