import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import AdSlot from '@/components/site/AdSlot';
import AdInvite from '@/components/site/AdInvite';
import ProjectGallery from '@/components/site/ProjectGallery';
import { getAllProjects, getProject } from '@/lib/data';
import { loadAds } from '@/lib/ads';
import { excerpt, formatDate, parseGallery, parseTags } from '@/lib/utils';
import CinematicImage from '@/components/site/CinematicImage';
import Reveal from '@/components/site/Reveal';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project) return { title: 'Project not found' };
  return {
    title: project.title,
    description: excerpt(project.description, 160),
    openGraph: {
      title: project.title,
      description: excerpt(project.description, 160),
      images: project.image_url ? [project.image_url] : undefined
    }
  };
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project) notFound();

  const [ads, all] = await Promise.all([loadAds(), getAllProjects()]);

  const gallery = parseGallery(project.gallery_images);
  // the cover is usually also the first gallery shot — don't show it twice
  const images = [...new Set([project.image_url, ...gallery].filter(Boolean))];
  const tags = parseTags(project.stack);

  const index = all.findIndex((p) => p.id === project.id);
  const prev = index > 0 ? all[index - 1] : null;
  const next = index >= 0 && index < all.length - 1 ? all[index + 1] : null;

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 md:py-20">
      <Link
        href="/portfolio"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent transition-colors hover:text-accent-2"
      >
        ← All work
      </Link>

      <header className="relative mt-5 overflow-hidden rounded-3xl bg-gradient-to-br from-accent/[0.08] via-card to-cyan-accent/[0.06] p-7 ring-1 ring-line md:p-9">
        <span className="absolute -top-20 -right-16 h-48 w-48 rounded-full bg-accent/15 blur-3xl" aria-hidden />
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-accent via-accent-2 to-cyan-accent" aria-hidden />

        <div className="relative">
          <h1 className="font-display text-[clamp(2rem,5vw,3.2rem)] font-extrabold uppercase leading-none tracking-tight">
            {project.title}
          </h1>

          {excerpt(project.description, 190) && (
            <p className="text-ink-soft mt-4 max-w-2xl leading-relaxed">
              {excerpt(project.description, 190)}
            </p>
          )}

          {tags.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <li key={t} className="rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
                  {t}
                </li>
              ))}
            </ul>
          )}

        </div>
      </header>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_330px]">
        <div className="min-w-0">
          {images.length > 0 && <ProjectGallery images={images} alt={project.title} />}

          {project.description && (
            <div className="prose-alite mt-10" dangerouslySetInnerHTML={{ __html: project.description }} />
          )}
        </div>

        <Reveal className="lg:sticky lg:top-24">
          <aside className="overflow-hidden rounded-3xl bg-card shadow-card ring-1 ring-line">
            <span className="block h-1 bg-gradient-to-r from-accent via-accent-2 to-cyan-accent" aria-hidden />
            <div className="space-y-5 p-6">
              <dl className="space-y-4">
                {project.created_at && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-[10px] font-bold uppercase tracking-widest text-muted">Shipped</dt>
                    <dd className="text-sm font-semibold text-ink">{formatDate(project.created_at)}</dd>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3 border-t border-line/70 pt-4">
                  <dt className="text-[10px] font-bold uppercase tracking-widest text-muted">Stack</dt>
                  <dd className="text-sm font-semibold text-ink">{tags.length} tools</dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-line/70 pt-4">
                  <dt className="text-[10px] font-bold uppercase tracking-widest text-muted">Gallery</dt>
                  <dd className="text-sm font-semibold text-ink">{images.length} screenshot{images.length === 1 ? '' : 's'}</dd>
                </div>
                {project.featured && (
                  <div className="flex items-center justify-between gap-3 border-t border-line/70 pt-4">
                    <dt className="text-[10px] font-bold uppercase tracking-widest text-muted">Status</dt>
                    <dd className="rounded-full bg-gradient-cta px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-white">Featured</dd>
                  </div>
                )}
              </dl>

              {(project.live_url || project.repo_url) && (
                <div className="space-y-2.5 border-t border-line/70 pt-5">
                  {project.live_url && (
                    <a
                      href={project.live_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-gradient-cta inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 font-semibold text-white shadow-[0_8px_24px_rgba(79,70,229,0.35)] transition-all hover:-translate-y-0.5"
                    >
                      Visit live site
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M7 17 17 7M9 7h8v8" />
                      </svg>
                    </a>
                  )}
                  {project.repo_url && (
                    <a
                      href={project.repo_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-3 font-semibold text-ink ring-1 ring-line transition-all hover:-translate-y-0.5 hover:ring-accent"
                    >
                      View source
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M7 17 17 7M9 7h8v8" />
                      </svg>
                    </a>
                  )}
                </div>
              )}

              {tags.length > 0 && (
                <div className="border-t border-line/70 pt-5">
                  <p className="mb-2.5 text-[10px] font-bold uppercase tracking-widest text-muted">Built with</p>
                  <ul className="flex flex-wrap gap-1.5">
                    {tags.map((t) => (
                      <li key={t} className="rounded-full bg-accent/10 px-3 py-1 text-xs font-semibold text-accent transition-colors hover:bg-accent/20">
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </aside>
        </Reveal>
      </div>

      {(prev || next) && (
        <nav className="mt-16 grid gap-4 border-t border-line pt-8 sm:grid-cols-2" aria-label="More projects">
          {prev ? (
            <Link
              href={`/portfolio/${prev.slug}`}
              className="group relative block h-36 overflow-hidden rounded-2xl shadow-card ring-1 ring-line transition-all duration-300 hover:-translate-y-1 hover:shadow-lift hover:ring-accent/50"
            >
              <div className="absolute inset-0">
                <CinematicImage
                  src={prev.image_url}
                  alt=""
                  fallback={<span className="block h-full w-full bg-gradient-to-br from-accent to-accent-2" />}
                />
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/35 to-transparent" aria-hidden />
              <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                <span className="text-[10px] font-bold uppercase tracking-widest text-white/70">← Previous project</span>
                <p className="font-display mt-1 text-lg font-bold leading-snug transition-transform duration-300 group-hover:-translate-y-0.5">
                  {prev.title}
                </p>
              </div>
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link
              href={`/portfolio/${next.slug}`}
              className="group relative block h-36 overflow-hidden rounded-2xl shadow-card ring-1 ring-line transition-all duration-300 hover:-translate-y-1 hover:shadow-lift hover:ring-accent/50 sm:col-start-2"
            >
              <div className="absolute inset-0">
                <CinematicImage
                  src={next.image_url}
                  alt=""
                  fallback={<span className="block h-full w-full bg-gradient-to-br from-accent-2 to-cyan-accent" />}
                />
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/35 to-transparent" aria-hidden />
              <div className="absolute inset-x-0 bottom-0 p-5 text-right text-white">
                <span className="text-[10px] font-bold uppercase tracking-widest text-white/70">Next project →</span>
                <p className="font-display mt-1 text-lg font-bold leading-snug transition-transform duration-300 group-hover:-translate-y-0.5">
                  {next.title}
                </p>
              </div>
            </Link>
          )}
        </nav>
      )}

      <div className="mt-16">
        <AdSlot ads={ads} position="sidebar" />
        <div className="mt-4">
          <AdInvite />
        </div>
      </div>
    </div>
  );
}
