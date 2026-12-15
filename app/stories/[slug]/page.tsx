import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import AdSlot from '@/components/site/AdSlot';
import AdInvite from '@/components/site/AdInvite';
import WriterInvite from '@/components/site/WriterInvite';
import StoryCard from '@/components/site/StoryCard';
import StoryPostActions from '@/components/site/StoryPostActions';
import StoryViewTracker from '@/components/site/StoryViewTracker';
import { getStory, getRelatedStories } from '@/lib/data';
import { loadAds } from '@/lib/ads';
import { formatDate, parseTags } from '@/lib/utils';
import CinematicImage from '@/components/site/CinematicImage';
import ReadingProgress from '@/components/site/ReadingProgress';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const story = await getStory(slug);
  return {
    title: story?.title ?? 'Story',
    description: story?.excerpt || (story?.content || '').replace(/<[^>]+>/g, '').slice(0, 160),
    openGraph: {
      title: story?.title ?? 'Story',
      description: story?.excerpt || (story?.content || '').replace(/<[^>]+>/g, '').slice(0, 160),
      images: story?.cover_image ? [story.cover_image] : [],
      type: 'article',
      publishedTime: story?.published_at ?? undefined,
    }
  };
}

export default async function StoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const story = await getStory(slug);
  if (!story) notFound();
  const [ads, related] = await Promise.all([loadAds(), getRelatedStories(story, 3)]);
  const tags = parseTags(story.tags);

  return (
    <div className="mx-auto max-w-3xl px-5 py-14 md:py-20">
      <ReadingProgress />
      <StoryViewTracker slug={slug} />
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-accent/[0.08] via-card to-cyan-accent/[0.06] ring-1 ring-line p-7 md:p-9">
        <span className="absolute -top-20 -right-16 h-48 w-48 rounded-full bg-cyan-accent/15 blur-3xl" aria-hidden />
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-accent via-accent-2 to-cyan-accent" aria-hidden />
        <div className="relative">
          <Link href="/stories" className="text-sm font-semibold text-accent hover:text-accent-2 transition-colors inline-flex items-center gap-1.5">
            ← All stories
          </Link>
          <h1 className="mt-4 font-display font-extrabold uppercase tracking-tight text-[clamp(1.9rem,5vw,3rem)] leading-[1.05]">
            {story.title}
          </h1>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-muted">
            <span>{formatDate(story.published_at)}</span>
            <span aria-hidden>·</span>
            <span>{story.reading_minutes || 1} min read</span>
            {story.views > 0 && (
              <>
                <span aria-hidden>·</span>
                <span className="flex items-center gap-1">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                  {story.views}
                </span>
              </>
            )}
            <span className="flex items-center gap-1.5">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <Link href={`/writers/${story.writer_id}`} className="hover:text-accent transition-colors">{story.writer_name}</Link>
            </span>
            {story.category && (
              <Link
                href={`/stories?category=${encodeURIComponent(story.category)}`}
                className="font-semibold text-accent bg-accent/10 px-3 py-1 rounded-full hover:bg-accent/15 transition-colors"
              >
                {story.category}
              </Link>
            )}
            {story.topic && (
              <Link
                href={`/stories?topic=${encodeURIComponent(story.topic)}`}
                className="font-semibold text-accent-2 bg-accent-2/10 px-3 py-1 rounded-full hover:bg-accent-2/15 transition-colors"
              >
                {story.topic}
              </Link>
            )}
          </div>
          {tags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {tags.map((t) => (
                <Link
                  key={t}
                  href={`/stories?tag=${encodeURIComponent(t)}`}
                  className="text-xs font-semibold px-2.5 py-1 rounded-full bg-card ring-1 ring-line text-muted hover:text-accent hover:ring-accent/40 transition-all"
                >
                  #{t}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {story.cover_image && (
        <div className="group mt-8 overflow-hidden rounded-2xl ring-1 ring-line shadow-card">
          <CinematicImage src={story.cover_image} alt={story.title} mode="flow" eager />
        </div>
      )}

      <div className="mt-10 flex items-center gap-3" aria-hidden>
        <span className="h-px flex-1 bg-gradient-to-r from-transparent to-accent/50" />
        <span className="text-accent">✦ ✦ ✦</span>
        <span className="h-px flex-1 bg-gradient-to-l from-transparent to-accent/50" />
      </div>

      <article className="prose-alite drop-cap mt-8" dangerouslySetInnerHTML={{ __html: story.content }} />

      <StoryPostActions slug={slug} title={story.title} initialLikes={story.like_count} />

      <div className="mt-12">
        <AdSlot ads={ads} position="story_inline" />
        <div className="mt-4 space-y-3">
          <AdInvite />
          <WriterInvite />
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <div className="flex items-end justify-between gap-4 mb-5">
            <h2 className="font-display font-extrabold uppercase text-2xl tracking-tight">
              Related stories<span className="text-gradient">.</span>
            </h2>
            <Link href="/stories" className="text-sm font-semibold text-accent hover:text-accent-2 transition-colors shrink-0">
              View all →
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {related.map((r) => (
              <StoryCard key={r.id} s={r} />
            ))}
          </div>
        </section>
      )}

      {story.writer_name && (
        <div className="mt-16 border-t border-line pt-8">
          <div className="flex items-start gap-4">
            {story.writer_avatar ? (
              <img src={story.writer_avatar} alt={story.writer_name} className="w-12 h-12 rounded-full ring-1 ring-line object-cover transition-transform duration-300 hover:scale-105" />
            ) : (
              <div className="w-12 h-12 rounded-full bg-paper ring-1 ring-line grid place-items-center font-display font-bold text-xl text-line">✎</div>
            )}
            <div>
              <p className="font-semibold">{story.writer_name}</p>
              <p className="text-sm text-muted">Writer on ALITE</p>
              <div className="flex flex-wrap gap-4 mt-2">
                <Link
                  href={`/writers/${story.writer_id}`}
                  className="text-sm font-semibold text-accent hover:text-accent-2 transition-colors"
                >
                  View profile →
                </Link>
                <Link
                  href={`/stories?author=${encodeURIComponent(story.writer_name)}`}
                  className="text-sm font-semibold text-accent hover:text-accent-2 transition-colors"
                >
                  More from {story.writer_name} →
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="mt-8">
        <AdSlot ads={ads} position="story_bottom" />
      </div>
    </div>
  );
}