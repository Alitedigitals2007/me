import Link from 'next/link';
import getPool from '@/lib/db';
import { getWriter } from '@/lib/writer-session';
import { ensureWriterSchema } from '@/lib/writer-schema';
import { redirect } from 'next/navigation';
import { formatDate } from '@/lib/utils';
import { PageHeader, Panel, StatCard, Badge, EmptyState, ui } from '@/components/app/UiKit';

export const metadata = { title: 'Writer Stats · ALITE' };

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

export default async function WriterStatsPage() {
  const writer = await getWriter();
  if (!writer) return redirect('/login?next=/writer/stats');

  await ensureWriterSchema();
  const [stories, viewsByDay, commentsCount] = await Promise.all([
    getPool().query(
      `SELECT id, title, slug, status, views, like_count, reading_minutes, published_at, created_at
       FROM stories WHERE writer_id=$1 ORDER BY views DESC`,
      [writer.id]
    ),
    getPool().query(
      `SELECT TO_CHAR(sv.viewed_at::date, 'YYYY-MM-DD') AS day, COUNT(*)::int AS c
       FROM story_views sv
       JOIN stories s ON s.id = sv.story_id
       WHERE s.writer_id=$1 AND sv.viewed_at >= now() - interval '14 days'
       GROUP BY day ORDER BY day`,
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

  const storyIds = stories.rows.map((s) => s.id);
  const [likes, views] = await Promise.all([
    getPool().query(
      `SELECT COUNT(*)::int AS c FROM story_likes l JOIN stories s ON s.id=l.story_id WHERE s.writer_id=$1`,
      [writer.id]
    ),
    getPool().query(
      `SELECT COUNT(*)::int AS c FROM story_views v JOIN stories s ON s.id=v.story_id WHERE s.writer_id=$1`,
      [writer.id]
    )
  ]);

  const totalViews = stories.rows.reduce((sum, s) => sum + (s.views || 0), 0);
  const totalLikes = stories.rows.reduce((sum, s) => sum + (s.like_count || 0), 0);
  const published = stories.rows.filter((s) => s.status === 'published');
  const avgViews = published.length ? Math.round(totalViews / published.length) : 0;
  const engagement = totalViews ? Math.round((totalLikes / totalViews) * 1000) / 10 : 0;
  const uniqueViews = views.rows[0]?.c ?? 0;
  const uniqueLikes = likes.rows[0]?.c ?? 0;
  const totalComments = commentsCount.rows[0]?.c ?? 0;

  const days: string[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  const viewMap = Object.fromEntries(viewsByDay.rows.map((r) => [r.day, r.c]));
  const peak = Math.max(1, ...days.map((d) => viewMap[d] || 0));

  const statCards = [
    { label: 'Total views', value: totalViews.toLocaleString(), icon: '👁️' },
    { label: 'Total likes', value: totalLikes.toLocaleString(), icon: '❤️' },
    { label: 'Published', value: published.length, icon: '📝' },
    { label: 'Avg views / story', value: avgViews.toLocaleString(), icon: '📊' },
    { label: 'Like rate', value: `${engagement}%`, icon: '📈' },
    { label: 'Comments', value: totalComments.toLocaleString(), icon: '💬' }
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Story desk"
        title="Your stats"
        subtitle={`${uniqueViews.toLocaleString()} unique views · ${uniqueLikes.toLocaleString()} likes all time.`}
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {statCards.map((s) => (
          <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} />
        ))}
      </div>

      <Panel title="Views · last 14 days" subtitle={`${uniqueViews.toLocaleString()} unique view${uniqueViews === 1 ? '' : 's'} all time`}>
        {uniqueViews === 0 && Object.keys(viewMap).length === 0 ? (
          <EmptyState icon="📈" title="No views yet" hint="Views appear once readers start opening your stories." />
        ) : (
          <div className="rounded-2xl bg-paper ring-1 ring-line p-5">
            <div className="flex items-end gap-1.5 h-44">
              {days.map((d) => {
                const c = viewMap[d] || 0;
                const h = Math.max(2, Math.round((c / peak) * 100));
                return (
                  <div key={d} className="flex-1 flex flex-col items-center gap-1 group" title={`${d}: ${c} view${c === 1 ? '' : 's'}`}>
                    <span className="text-[10px] text-muted tabular-nums opacity-0 group-hover:opacity-100 transition-opacity">{c}</span>
                    <div
                      className="w-full rounded-t-md bg-gradient-to-t from-accent/50 to-accent group-hover:from-accent-2 group-hover:to-cyan-accent transition-all"
                      style={{ height: `${h}%` }}
                    />
                    <span className="text-[10px] text-muted">{d.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Panel>

      <Panel title="Stories" subtitle="Your published and draft stories, ranked by views">
        {stories.rows.length ? (
          <div className="rounded-2xl ring-1 ring-line overflow-hidden divide-y divide-line">
            {stories.rows.map((s, i) => (
              <div key={s.id} className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 ${i % 2 === 1 ? 'bg-paper/60' : ''}`}>
                <div className="min-w-0 flex items-center gap-3">
                  <span className="text-[10px] font-black text-muted w-6 tabular-nums shrink-0">{i + 1}</span>
                  <div className="min-w-0">
                    <Link href={`/writer/stories/${s.id}/edit`} className="font-display font-bold text-sm truncate hover:text-accent transition-colors block">
                      {s.title}
                    </Link>
                    <p className="text-[11px] text-muted">
                      {formatDate(s.published_at || s.created_at)} · {s.reading_minutes || 1} min read
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <Badge tone={s.status === 'published' ? 'success' : 'neutral'}>{s.status}</Badge>
                  <span className="text-xs tabular-nums">
                    <b className="text-accent">{s.views || 0}</b> <span className="text-muted">views</span>
                  </span>
                  <span className="text-xs tabular-nums">
                    <b className="text-cyan-accent">{s.like_count || 0}</b> <span className="text-muted">likes</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon="📖"
            title="No stories yet"
            hint="Publish your first story to start collecting views and likes."
            action={
              <Link href="/writer/stories/new" className={ui.btn}>
                + New story
              </Link>
            }
          />
        )}
      </Panel>
    </div>
  );
}
