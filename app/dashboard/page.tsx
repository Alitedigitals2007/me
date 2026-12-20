import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import getPool from '@/lib/db';
import { getStudent } from '@/lib/student-session';
import { ensureAcademySchema } from '@/lib/academy-schema';
import { getCourseProgress, getNextLesson, getLessonGates, getModuleUnlockState } from '@/lib/academy';
import AppShell from '@/components/app/AppShell';
import { Panel, StatCard, Badge, EmptyState, AnimatedBar, ui } from '@/components/app/UiKit';
import CinematicImage from '@/components/site/CinematicImage';
import NotificationsPanel from '@/components/notifications/NotificationsPanel';

export const metadata: Metadata = { title: 'Dashboard · ALITE Academy' };
export const dynamic = 'force-dynamic';

interface ModuleInfo {
  id: number;
  title: string;
  locked: boolean;
  requirements: { key: string; title: string; kind: string; satisfied: boolean; detail: string }[];
}

interface DashboardData {
  student: { id: number; name: string; email: string };
  enrollments: any[];
  assignments: any[];
  quizzes: any[];
  certs: any[];
  classes: any[];
  courseInfo: Record<number, { progress: { done: number; total: number; pct: number }; next: any; gates: any[]; modules: ModuleInfo[] }>;
}

async function fetchStudentData(studentId: number): Promise<DashboardData> {
  const student = await getStudent();
  if (!student) throw new Error('Not authenticated');

  await ensureAcademySchema();

  const { rows: enrollments } = await getPool().query(
    `SELECT e.status, e.enrolled_at, e.completed_at, c.id AS course_id, c.title, c.slug, c.image_url, c.price
     FROM enrollments e JOIN courses c ON c.id=e.course_id
     WHERE e.student_id=$1 AND e.status IN ('active','completed')
     ORDER BY e.enrolled_at DESC`,
    [studentId]
  );

  const courseIds = enrollments.map((e) => e.course_id);
  const [assignmentsRes, quizzesRes, certsRes, classesRes] = courseIds.length
    ? await Promise.all([
        getPool().query(
          `SELECT a.id, a.title, a.instructions, a.due_at, a.max_score, a.is_scored, a.max_submissions, a.lesson_id,
                  c.title AS course_title, c.slug AS course_slug,
                  s.content AS sub_content, s.file_url AS sub_file, s.status AS sub_status, s.score, s.feedback, s.submitted_at,
                  (SELECT COUNT(*)::int FROM submission_history h WHERE h.submission_id=s.id) AS submissions_used
           FROM assignments a
           JOIN courses c ON c.id=a.course_id
           LEFT JOIN submissions s ON s.assignment_id=a.id AND s.student_id=$1
           WHERE a.course_id = ANY($2::int[])
           ORDER BY a.due_at ASC NULLS LAST, a.id ASC`,
          [studentId, courseIds]
        ),
        getPool().query(
          `SELECT q.id, q.title, q.pass_pct, q.is_final_exam, q.is_scored, q.max_attempts, c.title AS course_title, c.slug AS course_slug,
                  a.score, a.total, a.passed, a.attempted_at,
                  (SELECT COUNT(*)::int FROM quiz_attempts qa WHERE qa.quiz_id=q.id AND qa.student_id=$1) AS attempts_used
           FROM quizzes q
           JOIN courses c ON c.id=q.course_id
           LEFT JOIN LATERAL (
             SELECT score, total, passed, attempted_at FROM quiz_attempts
             WHERE quiz_id=q.id AND student_id=$1 ORDER BY id DESC LIMIT 1
           ) a ON true
           WHERE q.course_id = ANY($2::int[])
           ORDER BY q.is_final_exam DESC, q.id ASC`,
          [studentId, courseIds]
        ),
        getPool().query(
          `SELECT cert.code, cert.issued_at, c.title, c.slug
           FROM certificates cert JOIN courses c ON c.id=cert.course_id
           WHERE cert.student_id=$1 ORDER BY cert.issued_at DESC`,
          [studentId]
        ),
        getPool().query(
          `SELECT cs.id, cs.title, cs.starts_at, cs.join_url, cs.recording_url, c.title AS course_title
           FROM class_sessions cs JOIN courses c ON c.id=cs.course_id
           WHERE cs.course_id = ANY($1::int[]) AND cs.starts_at >= now()
           ORDER BY cs.starts_at ASC LIMIT 10`,
          [courseIds]
        )
      ])
    : [{ rows: [] }, { rows: [] }, { rows: [] }, { rows: [] }];

  const courseInfo: DashboardData['courseInfo'] = {};
  for (const e of enrollments) {
    const [progress, next, gates, moduleState] = await Promise.all([
      getCourseProgress(studentId, e.course_id),
      getNextLesson(studentId, e.course_id),
      getLessonGates(studentId, e.course_id),
      getModuleUnlockState(studentId, e.course_id)
    ]);
    courseInfo[e.course_id] = {
      progress,
      next,
      gates: gates.gates.filter((g: any) => !g.satisfied),
      modules: moduleState.modules.map((m) => ({
        id: m.id,
        title: m.title,
        locked: m.locked,
        requirements: m.requiredItems.map((r) => ({
          key: `${r.kind}-${r.id}`,
          title: r.title,
          kind: r.kind,
          satisfied: r.satisfied,
          detail: r.detail
        }))
      }))
    };
  }

  return {
    student,
    enrollments,
    assignments: assignmentsRes.rows,
    quizzes: quizzesRes.rows,
    certs: certsRes.rows,
    classes: classesRes.rows,
    courseInfo
  };
}

function ProgressRing({ pct, done, total }: { pct: number; done: number; total: number }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid h-32 w-32 shrink-0 place-items-center">
      <svg viewBox="0 0 100 100" className="h-32 w-32 -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="white"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * Math.min(100, Math.max(0, pct))) / 100}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute text-center">
        <p className="font-display text-2xl font-extrabold tabular-nums">{pct}%</p>
        <p className="text-[9px] font-black uppercase tracking-[0.18em] text-white/70">
          {done}/{total} lessons
        </p>
      </div>
    </div>
  );
}

function dueLabel(due: string | null): string {
  if (!due) return 'No deadline';
  const d = new Date(due);
  const late = d < new Date();
  return `${late ? 'Overdue · ' : 'Due '}${d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}`;
}

export default async function DashboardPage() {
  const student = await getStudent();
  if (!student) redirect('/login?role=student&mode=login&next=%2Fdashboard');

  const data = await fetchStudentData(student.id);
  const { enrollments, assignments, quizzes, certs, classes, courseInfo } = data;

  const toSubmit = assignments.filter((a) => !a.sub_status);
  const underReview = assignments.filter((a) => a.sub_status === 'pending' && a.submitted_at);
  const testsToTake = quizzes.filter((q) => !q.passed && (!q.max_attempts || (q.attempts_used || 0) < q.max_attempts));
  const lessonsDone = enrollments.reduce((n, e) => n + (courseInfo[e.course_id]?.progress.done || 0), 0);
  const totalLessons = enrollments.reduce((n, e) => n + (courseInfo[e.course_id]?.progress.total || 0), 0);
  const overallPct = totalLessons ? Math.round((lessonsDone / totalLessons) * 100) : 0;
  const todoCount = toSubmit.length + testsToTake.length;

  const firstName = student.name?.split(' ')[0] || 'Student';

  const activeEnrollment =
    enrollments.find((e) => e.status === 'active' && courseInfo[e.course_id]?.next) ??
    enrollments.find((e) => e.status === 'active') ??
    enrollments[0] ??
    null;
  const nextUp = activeEnrollment ? courseInfo[activeEnrollment.course_id]?.next : null;

  const modulesExist = enrollments.some((e) => (courseInfo[e.course_id]?.modules || []).length > 0);
  const nextClass = classes[0] ?? null;

  return (
    <AppShell user={{ name: student.name }}>
      <div className="space-y-6 sm:space-y-8">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-accent via-accent-2 to-[#5b21b6] p-5 text-white shadow-lift sm:p-8">
          <span className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/15 blur-3xl" aria-hidden />
          <span className="pointer-events-none absolute -bottom-24 -left-10 h-52 w-52 rounded-full bg-cyan-accent/25 blur-3xl" aria-hidden />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/70">Welcome back</p>
              <h1 className="mt-1.5 break-words font-display text-2xl font-extrabold tracking-tight sm:text-3xl md:text-4xl">
                Hi, {firstName} 👋
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85">
                {enrollments.length === 0
                  ? 'Pick a course and start building real skills — lessons, assignments, tests and a certificate at the end.'
                  : nextUp
                    ? `You are ${overallPct}% through your lessons. Next up: ${nextUp.title}.`
                    : 'All lessons complete — finish any outstanding work and your certificate is on the way. 🎉'}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                {nextUp && activeEnrollment ? (
                  <Link
                    href={`/academy/${activeEnrollment.slug}/learn/${nextUp.id}`}
                    className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-accent shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg"
                  >
                    ▶ Continue learning
                  </Link>
                ) : (
                  <Link
                    href="/academy"
                    className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-accent shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg"
                  >
                    Browse courses
                  </Link>
                )}
                <Link
                  href="/student/assignments"
                  className="rounded-full bg-white/15 px-5 py-2.5 text-sm font-semibold text-white ring-1 ring-white/25 transition-all hover:bg-white/20"
                >
                  My work{todoCount > 0 ? ` · ${todoCount}` : ''}
                </Link>
              </div>
            </div>
            <div className="mx-auto sm:mx-0">
              <ProgressRing pct={overallPct} done={lessonsDone} total={totalLessons} />
            </div>
          </div>
        </section>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard label="Enrolled courses" value={enrollments.length} icon="📚" href="/academy" />
          <StatCard label="Lessons completed" value={`${lessonsDone} / ${totalLessons}`} icon="✅" />
          <StatCard label="Assignments pending" value={toSubmit.length} icon="📝" href="/student/assignments" alert={toSubmit.length > 0} />
          <StatCard label="Tests to take" value={testsToTake.length} icon="🧪" href="/student/assignments" alert={testsToTake.length > 0} />
        </div>

        <Panel title="Notifications" subtitle="Tasks and messages from the ALITE team">
          <NotificationsPanel />
        </Panel>

        {enrollments.length === 0 ? (
          <Panel>
            <EmptyState
              icon="🧭"
              title="Your learning journey starts here"
              hint="Enroll in a course to see lessons, assignments and progress on this dashboard."
              action={
                <Link href="/academy" className={ui.btn}>
                  Explore the Academy →
                </Link>
              }
            />
          </Panel>
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Main column */}
            <div className="space-y-6 lg:col-span-2">
              <Panel title="Continue learning" subtitle="Pick up where you left off">
                <div className="space-y-3">
                  {enrollments.map((e) => {
                    const info = courseInfo[e.course_id];
                    const p = info?.progress || { done: 0, total: 0, pct: 0 };
                    const next = info?.next;
                    const href = next
                      ? `/academy/${e.slug}/learn/${next.id}`
                      : `/academy/${e.slug}`;
                    return (
                      <div
                        key={e.course_id}
                        className="group flex flex-col gap-3 rounded-2xl bg-paper p-3.5 ring-1 ring-line transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lift hover:ring-accent/40 sm:flex-row sm:items-center"
                      >
                        {e.image_url ? (
                          <div className="group h-24 w-full shrink-0 overflow-hidden rounded-xl ring-1 ring-line sm:h-14 sm:w-20">
                            <CinematicImage src={e.image_url} alt="" />
                          </div>
                        ) : (
                          <span className="hidden h-14 w-20 shrink-0 place-items-center rounded-xl bg-accent/10 text-xl sm:grid">
                            📘
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="min-w-0 truncate font-display text-sm font-bold sm:text-base">{e.title}</p>
                            <Badge tone={e.status === 'completed' ? 'success' : 'accent'}>
                              {e.status === 'completed' ? 'Completed' : 'Active'}
                            </Badge>
                          </div>
                          <AnimatedBar pct={p.pct} className="mt-2 h-1.5" />
                          <p className="mt-1.5 text-[11px] text-muted tabular-nums">
                            {p.done}/{p.total} lessons · {p.pct}%
                            {next ? ` · Next: ${next.title}` : ' · Curriculum complete'}
                          </p>
                        </div>
                        <Link
                          href={href}
                          className="shrink-0 rounded-full bg-card px-4 py-2 text-center text-xs font-bold text-accent ring-1 ring-line transition-all hover:bg-accent hover:text-white hover:ring-accent"
                        >
                          {next ? 'Continue' : 'Review'} →
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </Panel>

              <Panel
                title="To do now"
                subtitle="Assignments and tests that need your attention"
                actions={
                  todoCount > 0 ? (
                    <Link href="/student/assignments" className={ui.btnSoft}>
                      Open my work
                    </Link>
                  ) : undefined
                }
              >
                {todoCount === 0 && underReview.length === 0 ? (
                  <EmptyState icon="🎉" title="All caught up!" hint="No assignments to submit and no tests to take right now." />
                ) : (
                  <div className="space-y-5">
                    <div>
                      <p className="mb-1 text-[10px] font-black uppercase tracking-[0.18em] text-amber-700">
                        📝 Assignments to submit ({toSubmit.length})
                      </p>
                      {toSubmit.length === 0 ? (
                        <p className="py-3 text-sm text-muted">Nothing to submit.</p>
                      ) : (
                        <div className="divide-y divide-line/70">
                          {toSubmit.map((a) => (
                            <Link
                              key={a.id}
                              href={`/student/assignments#assignment-${a.id}`}
                              className="group flex items-start gap-3 py-3"
                            >
                              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-500/10 text-base">📝</span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold transition-colors group-hover:text-accent">{a.title}</p>
                                <p className="mt-0.5 truncate text-[11px] text-muted">
                                  {a.course_title} · {dueLabel(a.due_at)}
                                  {a.max_score ? ` · max ${a.max_score}` : ''}
                                </p>
                              </div>
                              <span className="shrink-0 pt-0.5 text-[11px] font-bold text-accent">Submit →</span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <p className="mb-1 text-[10px] font-black uppercase tracking-[0.18em] text-cyan-700">
                        🧪 Tests to take ({testsToTake.length})
                      </p>
                      {testsToTake.length === 0 ? (
                        <p className="py-3 text-sm text-muted">No tests waiting.</p>
                      ) : (
                        <div className="divide-y divide-line/70">
                          {testsToTake.map((q) => (
                            <Link
                              key={q.id}
                              href={`/academy/${q.course_slug}/quiz/${q.id}`}
                              className="group flex items-start gap-3 py-3"
                            >
                              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-cyan-500/10 text-base">🧪</span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold transition-colors group-hover:text-accent">
                                  {q.title}
                                  {q.is_final_exam ? ' · Final exam' : ''}
                                </p>
                                <p className="mt-0.5 truncate text-[11px] text-muted">
                                  {q.course_title} · {q.is_scored ? `pass mark ${q.pass_pct}%` : 'no score'}
                                  {q.max_attempts ? ` · ${q.max_attempts - (q.attempts_used || 0)} left` : ''}
                                </p>
                              </div>
                              <span className="shrink-0 pt-0.5 text-[11px] font-bold text-accent">
                                {q.attempted_at ? 'Retry →' : 'Take →'}
                              </span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>

                    {underReview.length > 0 && (
                      <div className="rounded-xl bg-amber-500/5 p-3 ring-1 ring-amber-500/20">
                        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-amber-700">
                          ⏳ Waiting for review ({underReview.length})
                        </p>
                        <div className="mt-1 space-y-1">
                          {underReview.map((a) => (
                            <div key={a.id} className="flex flex-wrap items-center gap-x-2 text-xs">
                              <span className="min-w-0 truncate font-semibold">{a.title}</span>
                              <span className="text-muted">· {a.course_title}</span>
                              {a.sub_file && (
                                <a
                                  href={a.sub_file}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-semibold text-accent underline"
                                >
                                  📎 file
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </Panel>
            </div>

            {/* Side column */}
            <div className="space-y-6">
              <Panel title="Next live class" subtitle="Join from anywhere">
                {nextClass ? (
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cyan-500/10 text-lg">🎥</span>
                      <div className="min-w-0">
                        <p className="break-words text-sm font-bold">{nextClass.title}</p>
                        <p className="mt-0.5 text-xs text-muted">
                          {nextClass.course_title}
                          <br />
                          {new Date(nextClass.starts_at).toLocaleString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {nextClass.join_url && (
                        <a href={nextClass.join_url} target="_blank" rel="noopener noreferrer" className={ui.btnSoft}>
                          Join class
                        </a>
                      )}
                      {nextClass.recording_url && (
                        <a href={nextClass.recording_url} target="_blank" rel="noopener noreferrer" className={ui.iconBtn}>
                          Recording
                        </a>
                      )}
                    </div>
                    {classes.length > 1 && (
                      <p className="text-[11px] text-muted">+{classes.length - 1} more upcoming</p>
                    )}
                  </div>
                ) : (
                  <p className="py-2 text-sm text-muted">No live classes scheduled.</p>
                )}
              </Panel>

              <div id="certificates" className="scroll-mt-24">
                <Panel title="Certificates" subtitle="Your achievements">
                  {certs.length === 0 ? (
                    <div className="py-2">
                      <p className="text-sm text-muted">No certificates yet.</p>
                      <p className="mt-1 text-[11px] text-muted">
                        Complete all lessons and pass the final exam to earn one.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {certs.map((c) => (
                        <a
                          key={c.code}
                          href={`/certificates/${c.code}`}
                          target="_blank"
                          className="group flex items-center gap-3 rounded-xl bg-gradient-to-br from-accent/[0.08] via-paper to-cyan-accent/[0.06] p-3 ring-1 ring-line transition-all hover:ring-accent/40"
                        >
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-amber-300 to-orange-400 text-lg text-white shadow-[0_6px_16px_rgba(217,180,60,0.45)] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">🏅</span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold group-hover:text-accent">{c.title}</p>
                            <p className="text-[10px] text-muted">
                              {new Date(c.issued_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </p>
                          </div>
                          <span className="text-xs text-accent">→</span>
                        </a>
                      ))}
                    </div>
                  )}
                </Panel>
              </div>

              {modulesExist && (
                <Panel title="Module unlocks" subtitle="What opens the next section">
                  <div className="space-y-4">
                    {enrollments.map((e) => {
                      const mods = courseInfo[e.course_id]?.modules || [];
                      if (!mods.length) return null;
                      return (
                        <div key={e.course_id}>
                          <div className="flex items-center justify-between gap-2">
                            <p className="min-w-0 truncate text-[10px] font-black uppercase tracking-[0.16em] text-accent">
                              {e.title}
                            </p>
                            <Link href={`/academy/${e.slug}#module-${mods[0].id}`} className="shrink-0 text-[11px] font-semibold text-accent hover:underline">
                              Open →
                            </Link>
                          </div>
                          <div className="mt-1.5 space-y-1.5">
                            {mods.map((m) => (
                              <div key={m.id} className="rounded-lg bg-paper px-3 py-2 ring-1 ring-line">
                                <div className="flex items-center gap-2">
                                  <span className="min-w-0 truncate text-xs font-semibold">{m.title}</span>
                                  <span
                                    className={`ml-auto shrink-0 text-[10px] font-black uppercase tracking-wider ${
                                      m.locked ? 'text-amber-600' : 'text-emerald-600'
                                    }`}
                                  >
                                    {m.locked ? '🔒 Locked' : '✓ Open'}
                                  </span>
                                </div>
                                {m.requirements.length > 0 && (
                                  <ul className="mt-1 space-y-0.5 text-[11px] text-muted">
                                    {m.requirements.map((r) => (
                                      <li key={r.key} className={r.satisfied ? 'text-emerald-600' : ''}>
                                        {r.satisfied ? '✓' : '•'} {r.kind === 'quiz' ? 'Pass' : 'Submit'} “{r.title}”
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Panel>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
