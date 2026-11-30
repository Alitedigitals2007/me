import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Reveal from '@/components/site/Reveal';
import EnrollButton from '@/components/academy/EnrollButton';
import AnimatedCourseText from '@/components/academy/AnimatedCourseText';
import LatexText from '@/components/academy/LatexText';
import getPool from '@/lib/db';
import { getStudent } from '@/lib/student-session';
import {
  getCourseBySlug,
  getCurriculum,
  getEnrollment,
  isEnrollmentActive,
  lessonUnlocked,
  coursePriceNumber,
  getCourseProgress,
  getLessonGates
} from '@/lib/academy';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  return { title: course ? `${course.title} · Academy` : 'Academy' };
}

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  if (!course) notFound();

  const student = await getStudent();
  const [curriculum, enrollment] = await Promise.all([
    getCurriculum(course.id),
    student ? getEnrollment(student.id, course.id) : Promise.resolve(null)
  ]);
  const enrolled = isEnrollmentActive(enrollment);
  const price = coursePriceNumber(course.price);
  const external = course.delivery === 'external';
  const fxText = (course.animation_text || '').trim();
  const textAnimation = course.text_animation || 'none';
  const animateTitle = !fxText && textAnimation !== 'none';

  const [{ rows: assignments }, { rows: quizzes }, { rows: sessions }] = await Promise.all([
    getPool().query(
      `SELECT a.id, a.title, a.due_at, a.max_score, a.is_scored, a.max_submissions, l.title AS lesson_title
       FROM assignments a LEFT JOIN lessons l ON l.id=a.lesson_id
       WHERE a.course_id=$1 ORDER BY a.id ASC`,
      [course.id]
    ),
    getPool().query(
       `SELECT q.id, q.title, q.pass_pct, q.is_final_exam, q.is_scored, q.max_attempts, l.title AS lesson_title
       FROM quizzes q LEFT JOIN lessons l ON l.id=q.lesson_id
       WHERE q.course_id=$1 ORDER BY q.is_final_exam DESC, q.id ASC`,
      [course.id]
    ),
    getPool().query('SELECT id, title, starts_at FROM class_sessions WHERE course_id=$1 AND starts_at >= now() ORDER BY starts_at ASC LIMIT 5', [course.id])
  ]);

  const lessonCount = curriculum.reduce((n, m) => n + m.lessons.length, 0);
  const progress = student && enrolled ? await getCourseProgress(student.id, course.id) : null;
  const gateInfo = student && enrolled ? await getLessonGates(student.id, course.id) : { blocked: new Set<number>(), gates: [] };
  const openGates = gateInfo.gates.filter((g) => !g.satisfied);

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 md:py-20">
      <Reveal>
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-accent/[0.08] via-card to-cyan-accent/[0.06] ring-1 ring-line p-7 md:p-9">
          <span className="absolute -top-20 -right-16 h-48 w-48 rounded-full bg-accent/15 blur-3xl" aria-hidden />
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-accent via-accent-2 to-cyan-accent" aria-hidden />
          <div className="relative">
            {course.image_url && (
              <img src={course.image_url} alt={course.title} className="w-full h-48 md:h-64 object-cover rounded-2xl ring-1 ring-line mb-5 bg-paper" />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-[11px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full ${price > 0 ? 'bg-accent/10 text-accent' : 'bg-emerald-500/10 text-emerald-600'}`}>
                {price > 0 ? `₦${price.toLocaleString()}` : 'Free'}
              </span>
              {course.level && <span className="text-[11px] font-semibold uppercase tracking-wider text-muted ring-1 ring-line px-2.5 py-1 rounded-full">{course.level}</span>}
              {course.duration && <span className="text-[11px] font-semibold text-muted ring-1 ring-line px-2.5 py-1 rounded-full">{course.duration}</span>}
              <span className="text-[11px] font-semibold text-muted ring-1 ring-line px-2.5 py-1 rounded-full">{lessonCount} lessons</span>
            </div>
            {fxText && (
              <p className="text-accent font-display font-bold uppercase tracking-[0.12em] text-sm md:text-base mt-4">
                <AnimatedCourseText text={fxText} animation={textAnimation} speed={course.animation_speed} />
              </p>
            )}
            <h1 className={`font-display font-extrabold uppercase text-3xl md:text-5xl ${fxText ? 'mt-2' : 'mt-4'} leading-[1.02] tracking-[-0.02em]`}>
              {animateTitle ? (
                <AnimatedCourseText text={course.title} animation={textAnimation} speed={course.animation_speed} />
              ) : (
                course.title
              )}
            </h1>
            <p className="text-muted mt-3 max-w-2xl whitespace-pre-wrap break-words"><LatexText text={course.description} /></p>
            <div className="mt-6">
              {external ? (
                <a href={course.link || '#'} target="_blank" rel="noopener noreferrer" className="inline-block bg-gradient-cta text-white font-semibold px-7 py-3.5 rounded-full shadow-[0_8px_24px_rgba(79,70,229,0.35)] hover:-translate-y-0.5 transition-all">
                  Take this course →
                </a>
              ) : enrolled ? (
                <div className="flex flex-wrap items-center gap-4">
                  <Link href="/dashboard" className="bg-gradient-cta text-white font-semibold px-7 py-3.5 rounded-full shadow-[0_8px_24px_rgba(79,70,229,0.35)] hover:-translate-y-0.5 transition-all">
                    {progress && progress.pct > 0 ? `Continue — ${progress.pct}% done` : 'Go to dashboard'}
                  </Link>
                  {progress && (
                    <div className="w-44">
                      <div className="h-2 rounded-full bg-ink/10 overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-accent to-cyan-accent" style={{ width: `${progress.pct}%` }} />
                      </div>
                      <p className="text-xs text-muted mt-1">{progress.done}/{progress.total} lessons complete</p>
                    </div>
                  )}
                </div>
              ) : (
                <EnrollButton courseId={course.id} loggedIn={!!student} price={price} loginNext={`/academy/${course.slug}`} />
              )}
            </div>
          </div>
        </div>
      </Reveal>

      <div className="mt-10 grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Reveal>
            <div className="rounded-3xl bg-card ring-1 ring-line shadow-card p-6">
              <h2 className="font-display font-bold uppercase text-lg mb-4">Curriculum</h2>
              {lessonCount === 0 ? (
                <p className="text-muted text-sm">Curriculum is being uploaded — check back soon.</p>
              ) : (
                <div className="space-y-5">
                  {curriculum.map((m) => (
                    <div key={m.id}>
                      <p className="text-xs font-black uppercase tracking-widest text-accent mb-2">{m.title}</p>
                      <div className="space-y-2">
                        {m.lessons.map((l) => {
                          const unlocked = lessonUnlocked(l, enrolled) && !gateInfo.blocked.has(l.id);
                          return unlocked ? (
                            <Link
                              key={l.id}
                              href={`/academy/${course.slug}/learn/${l.id}`}
                              className="flex items-center gap-3 rounded-xl bg-paper ring-1 ring-line px-4 py-3 hover:ring-accent/50 transition-all group"
                            >
                              <span className="w-6 h-6 rounded-full bg-accent/10 text-accent grid place-items-center text-xs font-bold shrink-0">▶</span>
                              <span className="text-sm font-semibold group-hover:text-accent transition-colors">{l.title}</span>
                              {l.is_free_preview && !enrolled && (
                                <span className="ml-auto text-[10px] font-black uppercase tracking-wider text-emerald-600 bg-emerald-500/10 px-2 py-0.5 rounded-full">Free preview</span>
                              )}
                            </Link>
                          ) : (
                            <div key={l.id} className="flex items-center gap-3 rounded-xl bg-paper/60 ring-1 ring-line px-4 py-3 opacity-70">
                              <span className="w-6 h-6 rounded-full bg-ink/10 text-muted grid place-items-center text-xs shrink-0">🔒</span>
                              <span className="text-sm font-semibold text-muted">{l.title}</span>
                              <span className="ml-auto text-[10px] font-black uppercase tracking-wider text-muted">
                                {enrolled && gateInfo.blocked.has(l.id) ? 'Assignment required' : 'Locked'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Reveal>

          {openGates.length > 0 && enrolled && (
            <Reveal>
              <div className="rounded-2xl bg-amber-500/10 ring-1 ring-amber-500/30 p-5">
                <p className="text-xs font-black uppercase tracking-widest text-amber-700">To unlock more lessons</p>
                <ul className="mt-2 space-y-1 text-sm text-amber-900">
                  {openGates.map((g) => (
                    <li key={g.assignmentId}>• Complete “{g.title}” — it needs to be {g.requirement}.</li>
                  ))}
                </ul>
              </div>
            </Reveal>
          )}

          {assignments.length > 0 && (
            <Reveal>
              <div className="rounded-3xl bg-card ring-1 ring-line shadow-card p-6">
                <h2 className="font-display font-bold uppercase text-lg mb-4">Assignments</h2>
                <div className="space-y-2">
                  {assignments.map((a) => (
                    <div key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-paper ring-1 ring-line px-4 py-3">
                      <span className="text-sm font-semibold">{a.title}</span>
                      {a.lesson_title && <span className="text-xs text-muted">· {a.lesson_title}</span>}
                      <span className="ml-auto text-xs text-muted">
                        {a.due_at ? `Due ${new Date(a.due_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}` : 'No deadline'} · {a.is_scored ? `max ${a.max_score}` : 'no score'}
                        {a.max_submissions ? ` · ${a.max_submissions} submission${a.max_submissions === 1 ? '' : 's'} max` : ''}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted mt-3">Submit assignments from your dashboard after enrolling.</p>
              </div>
            </Reveal>
          )}

          {quizzes.length > 0 && enrolled && (
            <Reveal>
              <div className="rounded-3xl bg-card ring-1 ring-line shadow-card p-6">
                <h2 className="font-display font-bold uppercase text-lg mb-4">Tests &amp; final exam</h2>
                <div className="space-y-2">
                  {quizzes.map((q) => (
                    <Link
                      key={q.id}
                      href={`/academy/${course.slug}/quiz/${q.id}`}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-paper ring-1 ring-line px-4 py-3 hover:ring-accent/50 transition-all"
                    >
                      <span className="text-sm font-semibold">{q.title}</span>
                      {q.is_final_exam && <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700 bg-emerald-500/10 px-2 py-0.5 rounded-full">Final exam</span>}
                      {q.lesson_title && <span className="text-xs text-muted">· {q.lesson_title}</span>}
                      <span className="ml-auto text-xs text-muted">
                        {q.is_scored ? `Pass mark ${q.pass_pct}%` : 'No score — complete it'}
                        {q.max_attempts ? ` · ${q.max_attempts} attempt${q.max_attempts === 1 ? '' : 's'} max` : ''}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </Reveal>
          )}
        </div>

        <div className="space-y-6">
          {sessions.length > 0 && (
            <Reveal>
              <div className="rounded-3xl bg-card ring-1 ring-line shadow-card p-6">
                <h3 className="font-display font-bold uppercase text-base mb-3">Upcoming live classes</h3>
                <div className="space-y-3">
                  {sessions.map((s) => (
                    <div key={s.id} className="rounded-xl bg-paper ring-1 ring-line px-4 py-3">
                      <p className="text-sm font-semibold">{s.title}</p>
                      <p className="text-xs text-muted mt-1">
                        {new Date(s.starts_at).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </p>
                      {!enrolled && <p className="text-[11px] text-accent mt-1 font-semibold">Join link after enrolling</p>}
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          )}

          {!external && !enrolled && (
            <Reveal>
              <div className="rounded-3xl bg-gradient-to-br from-accent to-accent-2 text-white p-6 shadow-lift">
                <p className="text-xs font-black uppercase tracking-widest text-white/70">{price > 0 ? 'Full access' : 'Free course'}</p>
                <p className="font-display font-extrabold text-3xl mt-1">{price > 0 ? `₦${price.toLocaleString()}` : 'Free'}</p>
                <ul className="text-sm text-white/85 space-y-1.5 mt-4">
                  <li>✓ All lessons + videos</li>
                  <li>✓ Assignments with grading</li>
                  <li>✓ Quizzes & live class links</li>
                  <li>✓ Certificate after passing the final exam</li>
                </ul>
              </div>
            </Reveal>
          )}
        </div>
      </div>
    </div>
  );
}
