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
  getLessonGates,
  getModuleUnlockState
} from '@/lib/academy';
import { Badge, Panel, EmptyState, ui } from '@/components/app/UiKit';
import CinematicImage from '@/components/site/CinematicImage';

export const dynamic = 'force-dynamic';

async function safeRows(sql: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(sql, params);
    return rows;
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const course = await getCourseBySlug(slug);
  return { title: course ? `${course.title} · Academy` : 'Academy' };
}

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let course: Awaited<ReturnType<typeof getCourseBySlug>> = null;
  try {
    course = await getCourseBySlug(slug);
  } catch {
    course = null;
  }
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

  const [assignments, quizzes, sessions] = await Promise.all([
    safeRows(
      `SELECT a.id, a.title, a.due_at, a.max_score, a.is_scored, a.max_submissions, l.title AS lesson_title
       FROM assignments a LEFT JOIN lessons l ON l.id=a.lesson_id
       WHERE a.course_id=$1 ORDER BY a.id ASC`,
      [course.id]
    ),
    safeRows(
       `SELECT q.id, q.title, q.pass_pct, q.is_final_exam, q.is_scored, q.max_attempts, l.title AS lesson_title
       FROM quizzes q LEFT JOIN lessons l ON l.id=q.lesson_id
       WHERE q.course_id=$1 ORDER BY q.is_final_exam DESC, q.id ASC`,
      [course.id]
    ),
    safeRows('SELECT id, title, starts_at FROM class_sessions WHERE course_id=$1 AND starts_at >= now() ORDER BY starts_at ASC LIMIT 5', [course.id])
  ]);

  const lessonCount = curriculum.reduce((n, m) => n + m.lessons.length, 0);
  const progress = student && enrolled ? await getCourseProgress(student.id, course.id) : null;
  const gateInfo = student && enrolled ? await getLessonGates(student.id, course.id) : { blocked: new Set<number>(), gates: [] };
  const openGates = gateInfo.gates.filter((g) => !g.satisfied);
  const moduleState = student && enrolled
    ? await getModuleUnlockState(student.id, course.id)
    : { modules: [], blocked: new Set<number>(), gates: [] };

  const doneRows = student && enrolled
    ? await safeRows(
        'SELECT lesson_id FROM lesson_progress WHERE student_id=$1 AND course_id=$2',
        [student.id, course.id]
      )
    : [];
  const doneSet = new Set(doneRows.map((r) => r.lesson_id));

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 md:py-20">
      <Reveal>
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-accent/[0.08] via-card to-cyan-accent/[0.06] ring-1 ring-line p-7 md:p-9">
          <span className="absolute -top-20 -right-16 h-48 w-48 rounded-full bg-accent/15 blur-3xl" aria-hidden />
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-accent via-accent-2 to-cyan-accent" aria-hidden />
          <div className="relative">
            {course.image_url && (
              <div className="group relative mb-5 h-48 overflow-hidden rounded-2xl bg-paper ring-1 ring-line md:h-64">
                <CinematicImage src={course.image_url} alt={course.title} parallax eager />
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={price > 0 ? 'accent' : 'success'}>{price > 0 ? `₦${price.toLocaleString()}` : 'Free'}</Badge>
              {course.level && <Badge tone="neutral">{course.level}</Badge>}
              {course.duration && <Badge tone="neutral">{course.duration}</Badge>}
              <Badge tone="cyan">{lessonCount} lessons</Badge>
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
                course.link ? (
                  <a href={course.link} target="_blank" rel="noopener noreferrer" className="inline-block bg-gradient-cta text-white font-semibold px-7 py-3.5 rounded-full shadow-[0_8px_24px_rgba(79,70,229,0.35)] hover:-translate-y-0.5 transition-all">
                    Take this course →
                  </a>
                ) : (
                  <span className="inline-block rounded-full bg-paper px-7 py-3.5 font-semibold text-muted ring-1 ring-line">
                    Link coming soon
                  </span>
                )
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
            <Panel title="Curriculum" subtitle={`${lessonCount} lesson${lessonCount === 1 ? '' : 's'} across ${curriculum.length} module${curriculum.length === 1 ? '' : 's'}`}>
              {lessonCount === 0 ? (
                <EmptyState icon="🚧" title="Curriculum is being uploaded" hint="Check back soon — lessons are on the way." />
              ) : (
                <div className="space-y-5">
                  {curriculum.map((m, mi) => {
                    const state = moduleState.modules.find((s) => s.id === m.id);
                    const moduleLocked = state?.locked ?? false;
                    const nextModule = curriculum[mi + 1];
                    const nextState = nextModule ? moduleState.modules.find((s) => s.id === nextModule.id) : null;
                    const nextLocked = nextState?.locked ?? false;
                    const gate = moduleState.gates.find((g) => g.moduleId === m.id);
                    const unmet = (gate?.requirements ?? []).filter((r) => !r.satisfied);
                    const moduleLessonsDone = m.lessons.every((l) => doneSet.has(l.id));

                    return (
                      <div key={m.id} className="space-y-3">
                        <div id={`module-${m.id}`} className="rounded-2xl bg-paper ring-1 ring-line p-4 scroll-mt-24">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-2xl font-extrabold leading-none tabular-nums text-line" aria-hidden>
                              {String(mi + 1).padStart(2, '0')}
                            </span>
                            <p className="text-xs font-black uppercase tracking-widest text-accent">{m.title}</p>
                            {enrolled && (
                              <Badge tone={moduleLocked ? 'warning' : 'success'} className="ml-auto">
                                {moduleLocked ? '🔒' : 'Open'}
                              </Badge>
                            )}
                            {state && state.requiredItems.length > 0 && <Badge tone="cyan">Prereqs</Badge>}
                          </div>

                          <div className="mt-3 space-y-2">
                            {m.lessons.map((l) => {
                              const unlocked = lessonUnlocked(l, enrolled) && !gateInfo.blocked.has(l.id) && !moduleLocked;
                              return unlocked ? (
                                <Link
                                  key={l.id}
                                  href={`/academy/${course.slug}/learn/${l.id}`}
                                  className="flex items-center gap-3 rounded-xl bg-card ring-1 ring-line px-4 py-3 hover:ring-accent/50 transition-all group"
                                >
                                  <span className="w-6 h-6 rounded-full bg-accent/10 text-accent grid place-items-center text-xs font-bold shrink-0">▶</span>
                                  <span className="text-sm font-semibold group-hover:text-accent transition-colors">{l.title}</span>
                                  {l.is_free_preview && !enrolled && <Badge tone="success" className="ml-auto">Free preview</Badge>}
                                </Link>
                              ) : (
                                <div key={l.id} className="flex items-center gap-3 rounded-xl bg-card/60 ring-1 ring-line px-4 py-3 opacity-70">
                                  <span className="w-6 h-6 rounded-full bg-ink/10 text-muted grid place-items-center text-xs shrink-0">🔒</span>
                                  <span className="text-sm font-semibold text-muted">{l.title}</span>
                                  <span className="ml-auto text-[10px] font-black uppercase tracking-wider text-muted">
                                    {!enrolled
                                      ? 'Locked'
                                      : moduleLocked
                                        ? 'Next module locked'
                                        : gateInfo.blocked.has(l.id)
                                          ? 'Assignment required'
                                          : 'Locked'}
                                  </span>
                                </div>
                              );
                            })}
                            {m.lessons.length === 0 && <p className="text-xs text-muted">No lessons in this module yet.</p>}
                          </div>

                          {state && state.items.length > 0 && (
                            <div className="mt-4 pt-3 border-t border-line/40 space-y-2">
                              {state.items.map((item) => {
                                const href = item.kind === 'quiz'
                                  ? `/academy/${course.slug}/quiz/${item.id}`
                                  : `/student/assignments#assignment-${item.id}`;
                                const ready = item.satisfied || moduleLessonsDone;
                                return ready ? (
                                  <Link
                                    key={`${item.kind}-${item.id}`}
                                    href={href}
                                    className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl ring-1 px-4 py-3 transition-all ${
                                      item.satisfied
                                        ? 'bg-emerald-500/5 ring-emerald-500/25 hover:ring-emerald-500/50'
                                        : 'bg-card ring-line hover:ring-accent/50'
                                    }`}
                                  >
                                    <span className="text-sm font-semibold">{item.kind === 'quiz' ? '🧪' : '📝'} {item.title}</span>
                                    {item.required && <Badge tone="warning">Required</Badge>}
                                    <span className="ml-auto text-xs text-muted">{item.detail}</span>
                                  </Link>
                                ) : (
                                  <div key={`${item.kind}-${item.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-card/60 ring-1 ring-line px-4 py-3 opacity-70">
                                    <span className="text-sm font-semibold text-muted">{item.kind === 'quiz' ? '🧪' : '📝'} {item.title}</span>
                                    {item.required && <Badge tone="warning">Required</Badge>}
                                    <span className="ml-auto text-xs text-muted">Complete all lessons in this module first</span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {enrolled && nextModule && (
                          nextLocked ? (
                            <div className="rounded-xl bg-amber-500/10 ring-1 ring-amber-500/25 px-4 py-2 flex flex-wrap items-center gap-3 text-sm">
                              <span className="text-amber-700">🔒 {nextModule.title} locked</span>
                              <span className="text-amber-600 ml-auto text-xs">
                                {unmet.map((u) => `${u.kind === 'quiz' ? 'Pass' : 'Submit'} “${u.title}”`).join(' · ') || 'Finish requirements'}
                              </span>
                            </div>
                          ) : (
                            <div className="rounded-xl bg-emerald-500/5 ring-1 ring-emerald-500/20 px-4 py-2 flex flex-wrap items-center gap-3 text-sm">
                              <span className="text-emerald-700">✅ {nextModule.title} unlocked</span>
                              <a href={`#module-${nextModule.id}`} className="ml-auto px-4 py-1.5 rounded-full text-xs font-semibold bg-gradient-cta text-white hover:shadow-lift transition-all">
                                Open {nextModule.title} →
                              </a>
                            </div>
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>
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
              <Panel title="Assignments" subtitle="What you will submit during this course">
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
              </Panel>
            </Reveal>
          )}

          {quizzes.length > 0 && enrolled && (
            <Reveal>
              <Panel title="Tests & final exam" subtitle="Scored checks along the way">
                <div className="space-y-2">
                  {quizzes.map((q) => (
                    <Link
                      key={q.id}
                      href={`/academy/${course.slug}/quiz/${q.id}`}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-paper ring-1 ring-line px-4 py-3 hover:ring-accent/50 transition-all"
                    >
                      <span className="text-sm font-semibold">{q.title}</span>
                      {q.is_final_exam && <Badge tone="success">Final exam</Badge>}
                      {q.lesson_title && <span className="text-xs text-muted">· {q.lesson_title}</span>}
                      <span className="ml-auto text-xs text-muted">
                        {q.is_scored ? `Pass mark ${q.pass_pct}%` : 'No score — complete it'}
                        {q.max_attempts ? ` · ${q.max_attempts} attempt${q.max_attempts === 1 ? '' : 's'} max` : ''}
                      </span>
                    </Link>
                  ))}
                </div>
              </Panel>
            </Reveal>
          )}
        </div>

        <div className="space-y-6">
          {sessions.length > 0 && (
            <Reveal>
              <Panel title="Upcoming live classes">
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
              </Panel>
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
