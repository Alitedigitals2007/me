import Link from 'next/link';
import getPool from '@/lib/db';
import { getWriter } from '@/lib/writer-session';
import { ensureWriterSchema } from '@/lib/writer-schema';
import { redirect } from 'next/navigation';
import { formatDate } from '@/lib/utils';
import AppShell from '@/components/app/AppShell';
import { SectionHeader, SkeletonCard } from '@/components/app/UiKit';

export const metadata = { title: 'Writer Stats · ALITE' };

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

const STAT_COLORS = {
  views: 'from-accent via-accent-2 to-cyan-accent',
  likes: 'from-violet-500 via-violet-600 to-indigo-600',
  success: 'from-emerald-500 via-emerald-400 to-teal-500',
  warning: 'from-amber-400 via-amber-500 to-orange-500',
  cyan: 'from-cyan-400 via-cyan-500 to-blue-500',
};

interface StatCard {
  label: string;
  value: string | number;
  color: string;
  icon: string;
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

  const statCards: StatCard[] = [
    { label: 'Total views', value: totalViews.toLocaleString(), color: STAT_COLORS.views, icon: '👁️' },
    { label: 'Total likes', value: totalLikes.toLocaleString(), color: STAT_COLORS.likes, icon: '❤️' },
    { label: 'Published', value: published.length, color: STAT_COLORS.success, icon: '📝' },
    { label: 'Avg views / story', value: avgViews.toLocaleString(), color: STAT_COLORS.warning, icon: '📊' },
    { label: 'Like rate', value: `${engagement}%`, color: STAT_COLORS.views, icon: '📈' },
    { label: 'Comments', value: totalComments.toLocaleString(), color: STAT_COLORS.cyan, icon: '💬' },
  ];

  const content = (
    <div className="space-y-10">
      <SectionHeader
        title="Your Stats"
        subtitle="How your stories are performing."
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {statCards.map((s) => (
          <div
            key={s.label}
            className={`relative overflow-hidden rounded-3xl bg-card ring-1 shadow-card p-6 hover:-translate-y-1 hover:shadow-lift transition-all group`}
          >
            <span className={`absolute inset-x-0 top-0 h-1.5 ${s.color}`} aria-hidden />
            <div className="relative z-10 flex items-end justify-between mb-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted">{s.label}</span>
              <span className="text-xl font-bold text-ink">{s.icon}</span>
            </div>
            <p className="font-display font-extrabold text-2xl md:text-3xl mt-1">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <div className="flex items-end justify-between gap-3 mb-6">
          <div>
            <h2 className="font-display font-bold uppercase text-lg">Views · last 14 days</h2>
            <span className="text-xs text-muted">{uniqueViews.toLocaleString()} unique view{uniqueViews === 1 ? '' : 's'} all time</span>
          </div>
        </div>
        <div className="flex items-end gap-1 h-40">
          {days.map((d) => {
            const c = viewMap[d] || 0;
            const h = Math.max(4, Math.round((c / peak) * 100));
            return (
              <div key={d} className="flex-1 flex flex-col items-center gap-1" title={`${d}: ${c} view${c === 1 ? '' : 's'}`}>
                <div className="w-full rounded-t bg-gradient-to-t from-accent/40 to-accent" style={{ height: `${h}%` }} />
                <span className="text-[10px] text-muted">{d.slice(5)}</span>
              </div>
            );
          })}
        </div>
        <div className="flex justify-between mt-2 text-[10px] text-muted">
          <span>{days[0].slice(5)}</span>
          <span>today</span>
        </div>
      </div>

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <SectionHeader title="Stories" subtitle="Your published and draft stories" />

        <div className="rounded-2xl bg-card ring-1 ring-line overflow-hidden">
          {stories.rows.length ? (
            stories.rows.map((s) => (
              <div key={s.id} className="px-6 py-4 border-b border-line last:border-0 flex flex-wrap items-center justify-between gap-3 hover:bg-ink/[0.02] transition-all">
                <div className="min-w-0">
                  <Link href={`/writer/stories/${s.id}/edit`} className="font-display font-bold text-sm truncate group-hover:text-accent transition-colors block">
                    {s.title}
                  </Link>
                  <p className="text-[11px] text-muted">
                    <span className={`capitalize text-${s.status === 'published' ? 'emerald-600' : 'muted'}`}>{s.status}</span>
                    {s.published_at ? ` · published ${formatDate(s.published_at)}` : ''}
                    {` · ${s.reading_minutes || 1} min read`}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs shrink-0">
                  <span className="font-semibold text-accent">{s.views || 0} <span className="text-muted font-normal">views</span></span>
                  <span className="font-semibold text-cyan-accent">{s.like_count || 0} <span className="text-muted font-normal">likes</span></span>
                </div>
              </div>
            ))
          ) : (
            <div className="px-6 py-12 text-center">
              <p className="text-muted text-lg">No stories yet.</p>
              <p className="text-xs text-muted mt-2">Publish your first story to start collecting views and likes.</p>
            </div>
          )}
        </div>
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
