import Link from 'next/link';
import getPool from '@/lib/db';
import { getWriter } from '@/lib/writer-session';
import { ensureWriterSchema } from '@/lib/writer-schema';
import { redirect } from 'next/navigation';
import { formatDate } from '@/lib/utils';
import { getSettings } from '@/lib/settings';
import DeleteStoryButton from '@/components/writer/DeleteStoryButton';
import PageShell from '@/components/site/PageShell';
import { PageHeader, Panel, StatCard, Badge, EmptyState, ui } from '@/components/app/UiKit';
import CinematicImage from '@/components/site/CinematicImage';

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
  const [writer, settings] = await Promise.all([getWriter(), getSettings()]);
  if (!writer) return redirect('/login?next=/writer/dashboard');

  const { filter } = await searchParams;
  const status = (FILTERS as readonly string[]).includes(filter || '') ? filter! : 'all';

  const data = await fetchWriterData(writer.id, status);

  const statCards = [
    { label: 'Published stories', value: data.publishedCount, icon: '📝', href: '/writer/dashboard?filter=published' },
    { label: 'Total views', value: data.totalViews.toLocaleString(), icon: '👁️', href: '/writer/dashboard?filter=published' },
    { label: 'Likes', value: data.totalLikes.toLocaleString(), icon: '❤️', href: '/writer/dashboard?filter=published' }
  ];

  const firstName = writer.name?.split(' ')[0] || 'Writer';

  return (
    <PageShell settings={settings} title="Writer Dashboard" showTray={false}>
      <PageHeader
        eyebrow="Story desk"
        title={`Hi, ${firstName}`}
        subtitle={`${data.allStories.length} storie${data.allStories.length === 1 ? 's' : ''} · ${data.publishedCount} published · ${data.totalViews.toLocaleString()} total views.`}
        actions={
          <Link href="/writer/stories/new" className={ui.btn}>
            + New Story
          </Link>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {statCards.map((s) => (
          <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} href={s.href} />
        ))}
      </div>

      <Panel title="Your stories" subtitle="Manage, edit and publish">
        <div className="flex flex-wrap gap-1.5 rounded-xl bg-paper ring-1 ring-line p-1 mb-5">
          <Link
            href="/writer/dashboard"
            className={`px-4 py-2 rounded-full text-xs font-semibold transition-all ${
              data.status === 'all' ? 'bg-card shadow-sm text-ink' : 'text-muted hover:text-ink'
            }`}
          >
            All ({data.allStories.length})
          </Link>
          {FILTERS.filter((f) => f !== 'all').map((f) => (
            <Link
              key={f}
              href={`/writer/dashboard?filter=${f}`}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-all ${
                data.status === f ? 'bg-accent text-white shadow-[0_4px_12px_rgba(79,70,229,0.25)]' : 'text-muted hover:text-ink'
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)} ({data.statusCounts[f]})
            </Link>
          ))}
        </div>

        {data.stories.length ? (
          <div className="space-y-3">
            {data.stories.map((s) => (
              <div key={s.id} className="group rounded-2xl bg-paper ring-1 ring-line p-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lift hover:ring-accent/40">
                <Link href={`/writer/stories/${s.id}/edit`} className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    {s.cover_image ? (
                      <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl ring-1 ring-line">
                        <CinematicImage src={s.cover_image} alt="" hoverScaleClass="group-hover:scale-110" />
                      </div>
                    ) : (
                      <span className="hidden h-16 w-20 shrink-0 place-items-center rounded-xl bg-accent/10 text-xl ring-1 ring-line sm:grid" aria-hidden>
                        📖
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm truncate">{s.title}</p>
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
                  <Badge tone={s.status === 'published' ? 'success' : s.status === 'scheduled' ? 'warning' : 'neutral'}>
                    {s.status}
                  </Badge>
                </Link>
                <div className="flex items-center justify-end gap-4 mt-3 pt-3 border-t border-line/70">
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
            ))}
          </div>
        ) : (
          <EmptyState
            icon="📖"
            title={data.status === 'all' ? 'No stories yet' : `No ${data.status} stories`}
            hint="Your drafts and published work live here."
            action={
              <Link href="/writer/stories/new" className={ui.btn}>
                + Create your first story
              </Link>
            }
          />
        )}
      </Panel>
    </PageShell>
  );
}
