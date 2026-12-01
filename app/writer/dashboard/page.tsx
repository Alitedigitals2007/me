import Link from 'next/link';
import getPool from '@/lib/db';
import { getWriter } from '@/lib/writer-session';
import { ensureWriterSchema } from '@/lib/writer-schema';
import { redirect } from 'next/navigation';
import { formatDate } from '@/lib/utils';
import DeleteStoryButton from '@/components/writer/DeleteStoryButton';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

export const metadata = { title: 'Writer Dashboard · ALITE' };

const FILTERS = ['all', 'published', 'scheduled', 'draft'] as const;

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

const STAT_COLORS = {
  published: 'from-emerald-500 via-emerald-400 to-teal-500',
  views: 'from-accent via-accent-2 to-cyan-accent',
  likes: 'from-violet-500 via-violet-600 to-indigo-600',
};

interface WriterDashboardData {
  writer: { id: number; name: string };
  allStories: any[];
  stories: any[];
  statusCounts: Record<string, number>;
  totalViews: number;
  totalLikes: number;
  publishedCount: number;
  status: string;
}

async function fetchWriterData(writerId: number, filter: string): Promise<WriterDashboardData> {
  await ensureWriterSchema();
  const allStories = await safeQuery(
    `SELECT id, title, slug, status, cover_image, category, topic, tags, views, reading_minutes, like_count, created_at, published_at, updated_at
     FROM stories WHERE writer_id = $1 ORDER BY updated_at DESC`,
    [writerId]
  );
  const stories = filter === 'all' ? allStories : allStories.filter((s) => s.status === filter);
  const statusCounts = FILTERS.reduce<Record<string, number>>((acc, f) => {
    acc[f] = f === 'all' ? allStories.length : allStories.filter((s) => s.status === f).length;
    return acc;
  }, {});
  const totalViews = allStories.reduce((sum, s) => sum + (s.views || 0), 0);
  const totalLikes = allStories.reduce((sum, s) => sum + (s.like_count || 0), 0);
  const publishedCount = allStories.filter((s) => s.status === 'published').length;
  const writer = { id: writerId, name: 'Writer' };

  return { writer, allStories, stories, statusCounts, totalViews, totalLikes, publishedCount, status: filter };
}

export default async function WriterDashboard({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const writer = await getWriter();
  if (!writer) return redirect('/login?next=/writer/dashboard');

  const { filter } = await searchParams;
  const status = (FILTERS as readonly string[]).includes(filter || '') ? filter! : 'all';

  const data = await fetchWriterData(writer.id, status);

  const statCards = [
    { label: 'Published stories', value: data.publishedCount, color: STAT_COLORS.published, icon: '📝', href: '/writer/dashboard?filter=published' },
    { label: 'Total views', value: data.totalViews.toLocaleString(), color: STAT_COLORS.views, icon: '👁️', href: '/writer/dashboard?filter=published' },
    { label: 'Likes', value: data.totalLikes.toLocaleString(), color: STAT_COLORS.likes, icon: '❤️', href: '/writer/dashboard?filter=published' },
  ];

  const content = (
    <div className="space-y-10">
      {/* Header */}
      <SectionHeader
        title={`Dashboard, {data.writer.name}`}
        subtitle="Manage your stories"
        actions={
          <Link
            href="/writer/stories/new"
            className="rounded-full bg-gradient-cta text-white text-xs font-semibold px-6 py-3 shadow-[0_6px_16px_rgba(79,70,229,0.3)] hover:-translate-y-0.5 transition-all"
          >
            + New Story
          </Link>
        }
      />

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statCards.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className={`relative overflow-hidden rounded-3xl bg-card ring-1 shadow-card p-6 hover:-translate-y-1 hover:shadow-lift transition-all group`}
          >
            <span className={`absolute inset-x-0 top-0 h-1.5 ${s.color}`} aria-hidden />
            <div className="relative z-10 flex items-end justify-between mb-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted">{s.label}</span>
              <span className="text-xl font-bold text-ink">{s.icon}</span>
            </div>
            <p className="font-display font-extrabold text-2xl md:text-3xl mt-1">{s.value}</p>
          </Link>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-1 rounded-xl bg-paper ring-1 ring-line">
        <Link
          href="/writer/dashboard"
          className={`px-5 py-2.5 rounded-full text-xs font-semibold transition-all ${
            data.status === 'all' ? 'bg-card shadow-sm text-ink' : 'text-muted hover:text-ink hover:bg-accent/10'
          }`}
        >
          All ({data.allStories.length})
        </Link>
        {FILTERS.filter((f) => f !== 'all').map((f) => (
          <Link
            key={f}
            href={`/writer/dashboard?filter=${f}`}
            className={`px-5 py-2.5 rounded-full text-xs font-semibold transition-all ${
              data.status === f ? 'bg-accent text-white ring-accent' : 'text-muted hover:text-ink hover:bg-accent/10'
            }`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)} ({data.statusCounts[f]})
          </Link>
        ))}
      </div>

      {/* Stories list */}
      <div className="space-y-4">
        {data.stories.length ? (
          data.stories.map((s) => (
            <div key={s.id} className="rounded-3xl bg-card ring-1 shadow-card p-6 hover:shadow-lift transition-all">
              <Link
                href={`/writer/stories/${s.id}/edit`}
                className="flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4 min-w-0">
                  {s.cover_image && (
                    <img src={s.cover_image} alt="" className="w-20 h-16 rounded-2xl object-cover ring-1 ring-line shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="font-display font-bold text-sm truncate group-hover:text-accent transition-colors">{s.title}</p>
                    <p className="text-xs text-muted truncate">
                      {s.category ? <span className="text-accent font-semibold">{s.category}</span> : null}
                      {s.category ? ' · ' : ''}
                      {s.topic ? `${s.topic} · ` : ''}
                      {formatDate(s.updated_at)}
                    </p>
                    <p className="text-[11px] text-muted mt-0.5">
                      {s.status === 'published' ? `${s.views || 0} views · ${s.like_count || 0} likes · ` : ''}
                      {s.reading_minutes || 1} min read
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                    s.status === 'published' ? 'bg-success/10 text-success' :
                    s.status === 'scheduled' ? 'bg-warning/15 text-warning-strong' :
                    'bg-paper ring-1 ring-line text-muted'
                  }`}>
                    {s.status}
                  </span>
                </div>
              </Link>
              <div className="flex items-center justify-end gap-4 mt-4 pt-4 border-t border-line">
                {s.status === 'published' && (
                  <a
                    href={`/stories/${s.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-accent hover:text-accent-2"
                  >
                    View
                  </a>
                )}
                <Link href={`/writer/stories/${s.id}/edit`} className="text-xs font-semibold text-ink-soft hover:text-ink">
                  Edit
                </Link>
                <DeleteStoryButton id={s.id} title={s.title} compact />
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-3xl bg-card ring-1 shadow-card p-16 text-center">
            <p className="text-muted text-lg mb-2">{data.status === 'all' ? 'No stories yet.' : `No ${data.status} stories.`}</p>
            <Link
              href="/writer/stories/new"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold bg-gradient-cta text-white shadow-[0_6px_16px_rgba(79,70,229,0.3)] hover:-translate-y-0.5 transition-all"
            >
              + Create your first story
            </Link>
          </div>
        )}
      </div>

      {/* Quick actions */}
      <div className="rounded-3xl bg-card ring-1 shadow-card p-8">
        <h2 className="font-display font-bold uppercase text-xl mb-6">Quick actions</h2>
        <div className="flex flex-wrap gap-3">
          <Link href="/writer/stories/new" className="px-5 py-3 rounded-xl text-sm font-semibold bg-paper ring-1 ring-line hover:ring-accent/50 transition-all">
            New Story
          </Link>
          <a href="/stories" target="_blank" className="px-5 py-3 rounded-xl text-sm font-semibold bg-paper ring-1 ring-line hover:ring-accent/50 transition-all">
            View All Stories
          </a>
          <Link href="/writer/logout" className="px-5 py-3 rounded-xl text-sm font-semibold bg-paper ring-1 ring-line hover:ring-danger/50 text-danger transition-all">
            Logout
          </Link>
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
