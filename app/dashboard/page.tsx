import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import LatexText from '@/components/academy/LatexText';
import getPool from '@/lib/db';
import { getStudent } from '@/lib/student-session';
import { ensureAcademySchema } from '@/lib/academy-schema';
import { getCourseProgress, getNextLesson, getLessonGates, getModuleUnlockState } from '@/lib/academy';
import { formatDateTime } from '@/lib/utils';
import AppShell from '@/components/app/AppShell';
import { PageHeader, Panel, StatCard, Badge, EmptyState, ui } from '@/components/app/UiKit';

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

  const courseInfo: Record<number, { progress: { done: number; total: number; pct: number }; next: any; gates: any[]; modules: ModuleInfo[] }> = {};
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

  function assignmentLabel(a: any) {
    return a.is_scored ? `max ${a.max_score}` : 'no score';
  }

  const firstName = student.name?.split(' ')[0] || 'Student';
  const todoCount = toSubmit.length + testsToTake.length;

  return (
    <AppShell user={{ name: student.name }}>
      <div className="space-y-8">
        <PageHeader
          eyebrow="ALITE Academy"
          title={`Hi, ${firstName}`}
          subtitle={`${formatDateTime(new Date().toISOString())} · ${enrollments.length} course${enrollments.length === 1 ? '' : 's'} enrolled`}
          actions={
            <>
              <Link href="/academy" className={ui.btnGhost}>
                Browse courses
              </Link>
              <Link href="/student/assignments" className={ui.btn}>
                To do{todoCount > 0 ? ` (${todoCount})` : ''} →
              </Link>
            </>
          }
        />

        {/* Stat cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Courses enrolled" value={enrollments.length} icon="📚" href="/academy" />
          <StatCard label="Lessons completed" value={`${lessonsDone} / ${totalLessons}`} icon="✅" />
          <StatCard label="Assignments pending" value={toSubmit.length} icon="📝" href="/student/assignments" alert={toSubmit.length > 0} />
          <StatCard label="Tests to take" value={testsToTake.length} icon="🧪" href="/student/assignments" alert={testsToTake.length > 0} />
        </div>

        {/* Quick start — continue where you left off */}
        <Panel title="Quick start" subtitle="Pick up where you left off">
          {enrollments.length === 0 ? (
            <EmptyState
              icon="📚"
              title="Not enrolled in any course yet"
              hint="Browse the academy and enroll to start learning."
              action={
                <Link href="/academy" className={ui.btn}>
                  Browse the Academy →
                </Link>
              }
            />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {enrollments.map((e) => {
                const info = courseInfo[e.course_id];
                const p = info?.progress || { done: 0, total: 0, pct: 0 };
                return (
                  <Link
                    key={e.course_id}
                    href={`/academy/${e.slug}`}
                    className="rounded-2xl bg-paper ring-1 ring-line p-5 hover:ring-accent/40 hover:shadow-card transition-all group"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <Badge tone={e.status === 'completed' ? 'success' : 'accent'}>
                        {e.status === 'completed' ? 'Completed' : 'Active'}
                      </Badge>
                      {e.image_url && <img src={e.image_url} alt="" className="w-9 h-9 rounded-lg object-cover ring-1 ring-line shrink-0" />}
                    </div>
                    <h3 className="font-display font-bold text-base group-hover:text-accent transition-colors">{e.title}</h3>
                    <div className="mt-3 h-1.5 rounded-full bg-ink/10 overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-accent to-cyan-accent transition-all" style={{ width: `${p.pct}%` }} />
                    </div>
                    <p className="text-[11px] text-muted mt-1.5 tabular-nums">{p.done}/{p.total} lessons · {p.pct}%</p>
                    {info?.next && (
                      <span className="inline-block mt-3 text-xs font-semibold text-accent">
                        Continue: {info.next.title} →
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </Panel>

        {/* To do now */}
        <Panel title="To do now" subtitle="Assignments and tests that need your attention">
          {toSubmit.length === 0 && testsToTake.length === 0 && underReview.length === 0 ? (
            <EmptyState icon="🎉" title="All caught up!" hint="No assignments to submit and no tests to take right now." />
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-paper ring-1 ring-line p-4">
                <h3 className="text-xs font-black uppercase tracking-widest text-amber-700 mb-4 flex items-center gap-2">
                  <span>📝</span> Submit assignments ({toSubmit.length})
                </h3>
                {toSubmit.length === 0 ? (
                  <p className="text-sm text-muted text-center py-8">Nothing to submit — you are all caught up.</p>
                ) : (
                  <div className="space-y-3">
                    {toSubmit.map((a) => (
                      <div key={a.id} className="rounded-xl bg-card ring-1 ring-line p-3 hover:ring-accent/50 transition-all group">
                        <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                          <Badge tone="accent">{a.course_title}</Badge>
                          <span className="text-xs text-muted">{a.due_at ? `Due ${new Date(a.due_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}` : 'No deadline'}</span>
                        </div>
                        <h4 className="font-display font-bold text-sm group-hover:text-accent transition-colors">{a.title}</h4>
                        {a.instructions && <p className="text-[11px] text-muted mt-1 whitespace-pre-wrap break-words line-clamp-2"><LatexText text={a.instructions} /></p>}
                        <p className="text-[11px] text-muted mt-2">{a.max_submissions ? `${a.max_submissions} submission${a.max_submissions === 1 ? '' : 's'} allowed` : 'Unlimited'} · {assignmentLabel(a)}</p>
                        <Link href={`/student/assignments#assignment-${a.id}`} className="inline-block mt-3 bg-gradient-cta text-white text-[11px] font-bold px-4 py-2 rounded-full hover:-translate-y-0.5 transition-all">
                          Submit →
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-paper ring-1 ring-line p-4">
                <h3 className="text-xs font-black uppercase tracking-widest text-cyan-700 mb-4 flex items-center gap-2">
                  <span>🧪</span> Tests to take ({testsToTake.length})
                </h3>
                {testsToTake.length === 0 ? (
                  <p className="text-sm text-muted text-center py-8">No tests left to take right now.</p>
                ) : (
                  <div className="space-y-3">
                    {testsToTake.map((q) => (
                      <div key={q.id} className="rounded-xl bg-card ring-1 ring-line p-3 hover:ring-accent/50 transition-all group">
                        <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                          <Badge tone="accent">{q.course_title}</Badge>
                          {q.is_final_exam && <Badge tone="success">Final exam</Badge>}
                        </div>
                        <h4 className="font-display font-bold text-sm group-hover:text-accent transition-colors">{q.title}</h4>
                        <p className="text-xs text-muted mt-1">
                          {q.is_scored ? `Pass mark ${q.pass_pct}%` : 'No score — complete it'}
                          {q.attempted_at && ` · last ${q.score}/${q.total}`}
                          {q.max_attempts ? ` · ${q.max_attempts - (q.attempts_used || 0)} left` : ''}
                        </p>
                        <Link href={`/academy/${q.course_slug}/quiz/${q.id}`} className="inline-block mt-3 bg-gradient-cta text-white text-[11px] font-bold px-4 py-2 rounded-full hover:-translate-y-0.5 transition-all">
                          {q.attempted_at ? 'Try again' : 'Take test'} →
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {underReview.length > 0 && (
                <div className="sm:col-span-2 rounded-2xl bg-amber-500/5 ring-1 ring-amber-500/25 p-5">
                  <h3 className="text-xs font-black uppercase tracking-widest text-amber-700 mb-3">Waiting for review ({underReview.length})</h3>
                  <div className="space-y-3">
                    {underReview.map((a) => (
                      <div key={a.id} className="rounded-xl bg-card ring-1 ring-line p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2 mb-1.5">
                          <Badge tone="accent">{a.course_title}</Badge>
                          <Badge tone="warning">Submitted</Badge>
                          <span className="text-xs text-muted ml-auto">{new Date(a.submitted_at).toLocaleDateString('en-GB')}</span>
                        </div>
                        <h4 className="font-display font-bold text-sm">{a.title}</h4>
                        {a.sub_content && <p className="text-[11px] text-muted mt-1 whitespace-pre-wrap break-words line-clamp-2">{a.sub_content}</p>}
                        {a.sub_file && (
                          <a href={a.sub_file} target="_blank" rel="noopener noreferrer" className="text-[11px] text-accent font-semibold underline mt-1 inline-block">📎 Attached file</a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Panel>

        {/* Module unlocks */}
        <Panel title="Module unlocks" subtitle="Pass a module's test and submit its assignment to open the next module">
          {enrollments.length === 0 || enrollments.every((e) => !(courseInfo[e.course_id]?.modules || []).length) ? (
            <EmptyState icon="🔓" title="No modules yet" hint="Modules show up here once your course is split into sections." />
          ) : (
            <div className="space-y-5">
              {enrollments.map((e) => {
                const mods = courseInfo[e.course_id]?.modules || [];
                if (!mods.length) return null;
                return (
                  <div key={e.course_id}>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-black uppercase tracking-widest text-accent">{e.title}</p>
                      <Link href={`/academy/${e.slug}#module-${mods[0].id}`} className="text-[11px] font-semibold text-accent hover:underline">
                        Open course →
                      </Link>
                    </div>
                    <div className="mt-2 space-y-2">
                      {mods.map((m, i) => (
                        <div key={m.id} className="rounded-xl bg-paper ring-1 ring-line px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold">{m.title}</span>
                            <Badge tone={m.locked ? 'warning' : 'success'} className="ml-auto">
                              {m.locked ? '🔒 Locked' : 'Open'}
                            </Badge>
                          </div>
                          {m.requirements.length > 0 ? (
                            <ul className="mt-1.5 space-y-0.5 text-xs text-muted">
                              {m.requirements.map((r) => (
                                <li key={r.key} className={r.satisfied ? 'text-emerald-600' : ''}>
                                  {r.satisfied ? '✓' : '•'} {r.kind === 'quiz' ? 'Pass' : 'Submit'} “{r.title}” — {r.detail}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-xs text-muted mt-1">
                              {i === mods.length - 1 ? 'Last module — nothing to unlock after it.' : 'No prerequisites — always open.'}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        {/* My courses */}
        <Panel title="My courses" subtitle="Your enrolled courses">
          {enrollments.length === 0 ? (
            <EmptyState
              icon="📚"
              title="No courses yet"
              hint="Enroll in a course and it appears here with your progress."
              action={
                <Link href="/academy" className={ui.btn}>
                  Browse the Academy →
                </Link>
              }
            />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {enrollments.map((e) => {
                const p = courseInfo[e.course_id]?.progress || { done: 0, total: 0, pct: 0 };
                return (
                  <Link key={e.course_id} href={`/academy/${e.slug}`} className="group rounded-2xl bg-card ring-1 shadow-card overflow-hidden hover:shadow-lift transition-all block">
                    {e.image_url && (
                      <div className="aspect-video bg-paper overflow-hidden">
                        <img src={e.image_url} alt={e.title} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500" />
                      </div>
                    )}
                    <div className="p-5">
                      <Badge tone={e.status === 'completed' ? 'success' : 'accent'}>
                        {e.status === 'completed' ? 'Completed' : 'Enrolled'}
                      </Badge>
                      <h3 className="font-display font-bold mt-2.5 group-hover:text-accent transition-colors">{e.title}</h3>
                      <div className="mt-3 h-2 rounded-full bg-ink/10 overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-accent to-cyan-accent transition-all" style={{ width: `${p.pct}%` }} />
                      </div>
                      <p className="text-xs text-muted mt-1.5 tabular-nums">{p.done}/{p.total} lessons · {p.pct}%</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </Panel>

        {/* Certificates */}
        <Panel title="Certificates" subtitle="Your issued certificates">
          {certs.length === 0 ? (
            <EmptyState icon="🏅" title="No certificates yet" hint="Finish all lessons, complete your assignments, and pass the final exam — then your certificate appears here." />
          ) : (
            <div className="grid sm:grid-cols-2 gap-5">
              {certs.map((c) => (
                <a key={c.code} href={`/certificates/${c.code}`} target="_blank" className="group rounded-2xl bg-gradient-to-br from-accent/[0.08] via-card to-cyan-accent/[0.06] ring-1 ring-line p-6 hover:ring-accent/40 hover:shadow-lift transition-all block">
                  <p className="text-xs font-black uppercase tracking-widest text-accent">Certificate of completion</p>
                  <h3 className="font-display font-bold text-lg mt-1 group-hover:text-accent transition-colors">{c.title}</h3>
                  <p className="text-xs text-muted mt-2">Issued {new Date(c.issued_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })} · {c.code}</p>
                  <span className="inline-block text-sm font-semibold text-accent mt-3">View & print →</span>
                </a>
              ))}
            </div>
          )}
        </Panel>

        {/* Live classes */}
        <Panel title="Upcoming live classes" subtitle="Join scheduled sessions">
          {classes.length === 0 ? (
            <EmptyState icon="🎥" title="No live classes scheduled" hint="Sessions for your courses will show up here with join links." />
          ) : (
            <div className="space-y-3">
              {classes.map((s) => (
                <div key={s.id} className="rounded-2xl bg-paper ring-1 ring-line p-4 flex flex-wrap items-center gap-4 hover:ring-accent/40 transition-all">
                  <span className="grid place-items-center w-10 h-10 rounded-xl bg-card ring-1 ring-line text-lg shrink-0">🎥</span>
                  <div className="min-w-0">
                    <p className="font-display font-bold text-sm">{s.title}</p>
                    <p className="text-xs text-muted mt-0.5">{s.course_title} · {new Date(s.starts_at).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                  <div className="ml-auto flex gap-2">
                    {s.join_url && (
                      <a href={s.join_url} target="_blank" rel="noopener noreferrer" className={ui.btn}>
                        Join class
                      </a>
                    )}
                    {s.recording_url && (
                      <a href={s.recording_url} target="_blank" rel="noopener noreferrer" className={ui.btnGhost}>
                        Recording
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </AppShell>
  );
}
