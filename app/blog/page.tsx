import type { Metadata } from 'next';
import Link from 'next/link';
import Reveal from '@/components/site/Reveal';
import AdSlot from '@/components/site/AdSlot';
import AdInvite from '@/components/site/AdInvite';
import WriterInvite from '@/components/site/WriterInvite';
import BlogGrid from '@/components/site/BlogGrid';
import { SectionHead } from '@/components/site/Cards';
import { getPublishedPosts } from '@/lib/data';
import { loadAds } from '@/lib/ads';
import { cn, formatDate } from '@/lib/utils';
import CinematicImage from '@/components/site/CinematicImage';

export const metadata: Metadata = { title: 'Blog' };

export const dynamic = 'force-dynamic';

export default async function BlogPage({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  const { tag } = await searchParams;
  const posts = await getPublishedPosts(tag);
  const ads = await loadAds();

  const tagCounts = new Map<string, number>();
  for (const t of posts.flatMap((p) => (p.tags || '').split(',').map((t) => t.trim()).filter(Boolean))) {
    tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
  }
  const allTags = [...tagCounts.keys()];

  const featured = !tag && posts.length > 0 ? posts[0] : null;
  const gridPosts = featured ? posts.slice(1) : posts;

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 md:py-20">
      <Reveal>
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-accent/[0.08] via-card to-cyan-accent/[0.06] ring-1 ring-line p-7 md:p-9">
          <span className="absolute -top-20 -right-16 h-48 w-48 rounded-full bg-cyan-accent/15 blur-3xl" aria-hidden />
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-accent via-accent-2 to-cyan-accent" aria-hidden />
          <SectionHead asPage className="mb-0 relative" title="The blog" sub="Writing on technology, student leadership and building in public." />
        </div>
      </Reveal>

      {featured && (
        <Reveal className="mb-10 mt-10">
          <Link
            href={`/blog/${featured.slug}`}
            className="group grid overflow-hidden rounded-3xl bg-card shadow-card ring-1 ring-line transition-all duration-300 hover:-translate-y-1 hover:shadow-lift hover:ring-accent/40 lg:grid-cols-2"
          >
            <div className="relative aspect-[16/10] min-h-[260px] overflow-hidden bg-paper lg:aspect-auto lg:h-full">
              <CinematicImage
                src={featured.cover_image}
                alt={featured.title}
                parallax
                eager
                fallback={<span className="font-display text-5xl font-bold text-line">✎</span>}
              />
              <span className="absolute left-4 top-4 rounded-full bg-gradient-cta px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white shadow-card">
                Featured
              </span>
            </div>
            <div className="flex flex-col p-7 md:p-10">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted">{formatDate(featured.publish_at)}</p>
              <h2 className="mt-3 font-display text-2xl font-extrabold leading-tight tracking-tight transition-colors group-hover:text-accent md:text-[2rem]">
                {featured.title}
              </h2>
              <p className="mt-3 line-clamp-3 flex-1 leading-relaxed text-muted">
                {featured.excerpt || (featured.content || '').replace(/<[^>]+>/g, '').slice(0, 220)}
              </p>
              <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-accent transition-all duration-300 group-hover:gap-3 group-hover:text-accent-2">
                Read the post
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </div>
          </Link>
        </Reveal>
      )}

      {allTags.length > 0 && (
        <Reveal>
          <div className="flex flex-wrap gap-2 mb-8">
            <Link
              href="/blog"
              className={cn(
                  'px-4 py-3 rounded-full text-sm font-semibold ring-1 transition-all',
                !tag ? 'bg-accent text-white ring-accent' : 'bg-card ring-line text-muted hover:text-ink'
              )}
            >
              All
            </Link>
            {allTags.map((t) => (
              <Link
                key={t}
                href={`/blog?tag=${encodeURIComponent(t)}`}
                className={cn(
                'px-4 py-3 rounded-full text-sm font-semibold ring-1 transition-all',
                  tag === t ? 'bg-accent text-white ring-accent' : 'bg-card ring-line text-muted hover:text-ink'
                )}
              >
                #{t}
                <span className={cn('ml-1.5 rounded-full px-1.5 py-px text-[10px] font-bold tabular-nums', tag === t ? 'bg-white/25 text-white' : 'bg-accent/10 text-accent')}>
                  {tagCounts.get(t)}
                </span>
              </Link>
            ))}
          </div>
        </Reveal>
      )}

      {gridPosts.length > 0 && <BlogGrid posts={gridPosts} />}
      {!posts.length && (
        <p className="text-muted rounded-2xl bg-card ring-1 ring-line p-10 text-center">No posts here yet.</p>
      )}

      <div className="mt-14">
        <AdSlot ads={ads} position="sidebar" />
        <div className="mt-4 space-y-3">
          <AdInvite />
          <WriterInvite />
        </div>
      </div>
    </div>
  );
}
