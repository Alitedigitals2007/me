import type { Metadata } from 'next';
import Link from 'next/link';
import Reveal from '@/components/site/Reveal';
import LogoutButton from '@/components/academy/LogoutButton';
import AnimatedCourseText from '@/components/academy/AnimatedCourseText';
import LatexText from '@/components/academy/LatexText';
import { SectionHead } from '@/components/site/Cards';
import { getPublishedCourses, coursePriceNumber } from '@/lib/academy';
import { getStudent } from '@/lib/student-session';
import { Badge, EmptyState, ui } from '@/components/app/UiKit';
import CinematicImage from '@/components/site/CinematicImage';

export const metadata: Metadata = { title: 'Academy' };
export const dynamic = 'force-dynamic';

async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch {
    return fallback;
  }
}

export default async function AcademyPage() {
  const [courses, student] = await Promise.all([
    safe(getPublishedCourses, [] as Awaited<ReturnType<typeof getPublishedCourses>>),
    safe(getStudent, null as Awaited<ReturnType<typeof getStudent>>)
  ]);

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 md:py-20">
      <Reveal>
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-accent/[0.08] via-card to-cyan-accent/[0.06] ring-1 ring-line p-7 md:p-9">
          <span className="absolute -top-20 -right-16 h-48 w-48 rounded-full bg-accent/15 blur-3xl" aria-hidden />
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-accent via-accent-2 to-cyan-accent" aria-hidden />
          <SectionHead
            asPage
            className="mb-0 relative"
            title="ALITE Academy"
            sub="Practical courses with lessons, assignments, live classes and certificates — free and paid."
          />
        </div>
      </Reveal>

      {student && (
        <Reveal>
          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl bg-card ring-1 ring-line shadow-card px-5 py-3.5">
            <span className="grid place-items-center w-9 h-9 rounded-full bg-gradient-to-br from-accent to-accent-2 text-white text-xs font-black uppercase shrink-0">
              {student.name.slice(0, 2)}
            </span>
            <span className="text-sm">
              <span className="font-semibold">Hi {student.name.split(' ')[0]}</span>
              <span className="text-muted"> — you are logged in</span>
            </span>
            <div className="ml-auto flex items-center gap-2">
              <Link href="/dashboard" className={ui.btn}>
                My dashboard →
              </Link>
              <LogoutButton />
            </div>
          </div>
        </Reveal>
      )}

      {courses.length === 0 ? (
        <Reveal>
          <div className="mt-14">
            <EmptyState icon="📚" title="Courses are being prepared" hint="Check back soon — new courses are on the way." />
          </div>
        </Reveal>
      ) : (
        <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {courses.map((c) => {
            const price = coursePriceNumber(c.price);
            const external = c.delivery === 'external';
            const CardInner = (
              <>
                {c.image_url && (
                  <div className="aspect-video overflow-hidden bg-paper">
                    <CinematicImage src={c.image_url} alt={c.title} hoverScaleClass="group-hover:scale-[1.04]" />
                  </div>
                )}
                <div className="p-5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge tone={price > 0 ? 'accent' : 'success'}>{price > 0 ? `₦${price.toLocaleString()}` : 'Free'}</Badge>
                    {c.level && <Badge tone="neutral">{c.level}</Badge>}
                    {c.duration && <Badge tone="neutral">{c.duration}</Badge>}
                  </div>
                  <h3 className="font-display font-bold text-lg mt-3 group-hover:text-accent transition-colors">
                    <AnimatedCourseText text={c.title} animation={c.text_animation} speed={c.animation_speed} />
                  </h3>
                  <p className="text-sm text-muted mt-2 line-clamp-2"><LatexText text={c.description} /></p>
                  <span className="inline-block mt-4 text-sm font-semibold text-accent">{external ? 'View course →' : 'View curriculum →'}</span>
                </div>
              </>
            );
            const base = 'group rounded-3xl bg-card ring-1 ring-line shadow-card overflow-hidden hover:ring-accent/40 hover:shadow-lift transition-all block';
            return (
              <Reveal key={c.id}>
                {external && c.link ? (
                  <a href={c.link} target="_blank" rel="noopener noreferrer" className={base}>
                    {CardInner}
                  </a>
                ) : (
                  <Link href={`/academy/${c.slug}`} className={base}>
                    {CardInner}
                  </Link>
                )}
              </Reveal>
            );
          })}
        </div>
      )}
    </div>
  );
}
