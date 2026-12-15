import type { Metadata } from 'next';
import Link from 'next/link';
import Reveal from '@/components/site/Reveal';
import AdSlot from '@/components/site/AdSlot';
import AdInvite from '@/components/site/AdInvite';
import WriterInvite from '@/components/site/WriterInvite';
import StoryCard from '@/components/site/StoryCard';
import { SectionHead } from '@/components/site/Cards';
import { searchPublishedStories, getStoryCategories, getStoryTopics, getStoryTags } from '@/lib/data';
import { loadAds } from '@/lib/ads';
import { formatDate } from '@/lib/utils';
import CinematicImage from '@/components/site/CinematicImage';

export const metadata: Metadata = { title: 'Stories' };

export const dynamic = 'force-dynamic';

interface SearchParams {
  q?: string;
  category?: string;
  topic?: string;
  tag?: string;
  author?: string;
}

export default async function StoriesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const filters = {
    q: String(sp.q || '').trim(),
    category: String(sp.category || '').trim(),
    topic: String(sp.topic || '').trim(),
    tag: String(sp.tag || '').trim(),
    author: String(sp.author || '').trim()
  };
  const hasFilters = Object.values(filters).some(Boolean);

  const [stories, categories, topics, tags, ads] = await Promise.all([
    searchPublishedStories(filters),
    getStoryCategories(),
    getStoryTopics(),
    getStoryTags(),
    loadAds()
  ]);

  const featured = !hasFilters && stories.length > 1 ? stories[0] : null;
  const gridStories = featured ? stories.slice(1) : stories;

  const buildQuery = (patch: Partial<typeof filters>) => {
    const merged = { ...filters, ...patch };
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) if (v) params.set(k, v);
    const qs = params.toString();
    return qs ? `/stories?${qs}` : '/stories';
  };

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 md:py-20">
      <Reveal>
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-accent/[0.08] via-card to-cyan-accent/[0.06] ring-1 ring-line p-7 md:p-9">
          <span className="absolute -top-20 -right-16 h-48 w-48 rounded-full bg-cyan-accent/15 blur-3xl" aria-hidden />
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-accent via-accent-2 to-cyan-accent" aria-hidden />
          <SectionHead asPage className="mb-0 relative" title="Stories" sub="Fiction, personal essays, and creative writing from our community." />

          <form method="GET" action="/stories" className="relative mt-7 flex flex-col sm:flex-row gap-2">
            {filters.category && <input type="hidden" name="category" value={filters.category} />}
            {filters.topic && <input type="hidden" name="topic" value={filters.topic} />}
            {filters.author && <input type="hidden" name="author" value={filters.author} />}
            {filters.tag && <input type="hidden" name="tag" value={filters.tag} />}
            <label className="relative flex-1">
              <span className="sr-only">Search stories</span>
              <svg
                className="absolute left-4 top-1/2 -translate-y-1/2 text-muted"
                width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                aria-hidden
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                name="q"
                defaultValue={filters.q}
                placeholder="Search by title, author, category, topic or tag…"
                className="w-full rounded-full bg-card ring-1 ring-line pl-11 pr-4 py-3 text-sm outline-none focus:ring-2 focus:ring-accent transition-shadow"
              />
            </label>
            <button type="submit" className="rounded-full bg-gradient-cta text-white text-sm font-semibold px-6 py-3 shadow-[0_8px_24px_rgba(79,70,229,0.3)] hover:-translate-y-0.5 transition-all">
              Search
            </button>
          </form>
        </div>
      </Reveal>

      {featured && (
        <Reveal className="mb-10 mt-10">
          <Link
            href={`/stories/${featured.slug}`}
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
                Editor&apos;s pick
              </span>
            </div>
            <div className="flex flex-col p-7 md:p-10">
              <p className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted">
                <span>{formatDate(featured.published_at)}</span>
                {featured.reading_minutes ? <span>· {featured.reading_minutes} min read</span> : null}
                {featured.category && <span className="rounded-full bg-accent/10 px-2.5 py-0.5 text-accent">{featured.category}</span>}
              </p>
              <h2 className="mt-3 font-display text-2xl font-extrabold leading-tight tracking-tight transition-colors group-hover:text-accent md:text-[2rem]">
                {featured.title}
              </h2>
              <p className="mt-3 line-clamp-3 flex-1 leading-relaxed text-muted">
                {(featured.excerpt || featured.content || '').replace(/<[^>]+>/g, '').slice(0, 220)}
              </p>
              <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-accent transition-all duration-300 group-hover:gap-3 group-hover:text-accent-2">
                Read the story
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </div>
          </Link>
        </Reveal>
      )}

      <div className="mt-8 lg:sticky lg:top-20 lg:z-30 lg:rounded-2xl lg:bg-paper/85 lg:p-4 lg:shadow-card lg:ring-1 lg:ring-line lg:backdrop-blur">
      {categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-widest text-muted mr-1">Categories</span>
          <Link
            href={buildQuery({ category: '' })}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ring-1 transition-all ${
              !filters.category ? 'bg-accent text-white ring-accent' : 'bg-card ring-line text-muted hover:text-ink hover:ring-accent/40'
            }`}
          >
            All
          </Link>
          {categories.map((c) => (
            <Link
              key={c}
              href={buildQuery({ category: c })}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ring-1 transition-all ${
                filters.category.toLowerCase() === c.toLowerCase()
                  ? 'bg-accent text-white ring-accent'
                  : 'bg-card ring-line text-muted hover:text-ink hover:ring-accent/40'
              }`}
            >
              {c}
            </Link>
          ))}
        </div>
      )}

      {topics.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-widest text-muted mr-1">Topics</span>
          <Link
            href={buildQuery({ topic: '' })}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ring-1 transition-all ${
              !filters.topic ? 'bg-accent-2 text-white ring-accent-2' : 'bg-card ring-line text-muted hover:text-ink hover:ring-accent-2/40'
            }`}
          >
            All
          </Link>
          {topics.map((t) => (
            <Link
              key={t}
              href={buildQuery({ topic: t })}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ring-1 transition-all ${
                filters.topic.toLowerCase() === t.toLowerCase()
                  ? 'bg-accent-2 text-white ring-accent-2'
                  : 'bg-card ring-line text-muted hover:text-ink hover:ring-accent-2/40'
              }`}
            >
              {t}
            </Link>
          ))}
        </div>
      )}

      {tags.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-widest text-muted mr-1">Tags</span>
          <Link
            href={buildQuery({ tag: '' })}
            className={`px-3 py-1 rounded-full text-[11px] font-semibold ring-1 transition-all ${
              !filters.tag ? 'bg-ink text-white ring-ink' : 'bg-card ring-line text-muted hover:text-ink hover:ring-ink/30'
            }`}
          >
            All
          </Link>
          {tags.map((t) => (
            <Link
              key={t}
              href={buildQuery({ tag: t })}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold ring-1 transition-all ${
                filters.tag.toLowerCase() === t.toLowerCase()
                  ? 'bg-ink text-white ring-ink'
                  : 'bg-card ring-line text-muted hover:text-ink hover:ring-ink/30'
              }`}
            >
              #{t}
            </Link>
          ))}
        </div>
      )}
      </div>

      {hasFilters && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">
            {stories.length} {stories.length === 1 ? 'story' : 'stories'} found
          </span>
          {filters.q && <FilterPill label={`“${filters.q}”`} clearHref={buildQuery({ q: '' })} />}
          {filters.category && <FilterPill label={`Category: ${filters.category}`} clearHref={buildQuery({ category: '' })} />}
          {filters.topic && <FilterPill label={`Topic: ${filters.topic}`} clearHref={buildQuery({ topic: '' })} />}
          {filters.author && <FilterPill label={`Author: ${filters.author}`} clearHref={buildQuery({ author: '' })} />}
          {filters.tag && <FilterPill label={`#${filters.tag}`} clearHref={buildQuery({ tag: '' })} />}
          <Link href="/stories" className="text-accent font-semibold hover:text-accent-2 transition-colors">
            Clear all
          </Link>
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-8">
        {gridStories.map((s, i) => (
          <Reveal key={s.id} delay={(i % 3) * 0.08}>
            <StoryCard s={s} />
          </Reveal>
        ))}
      </div>
      {!stories.length && (
        <div className="rounded-2xl bg-card ring-1 ring-line p-10 text-center mt-8">
          <p className="text-muted">
            {hasFilters ? 'No stories match your search.' : 'No stories published yet.'}
          </p>
          {hasFilters && (
            <Link href="/stories" className="inline-block mt-3 text-sm font-semibold text-accent hover:text-accent-2 transition-colors">
              Browse all stories →
            </Link>
          )}
        </div>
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

function FilterPill({ label, clearHref }: { label: string; clearHref: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent/10 text-accent text-xs font-semibold ring-1 ring-accent/20">
      {label}
      <Link href={clearHref} aria-label={`Clear ${label}`} className="hover:text-accent-2 transition-colors">
        ✕
      </Link>
    </span>
  );
}
