import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import AssignmentSubmit from '@/components/academy/AssignmentSubmit';
import LatexText from '@/components/academy/LatexText';
import LogoutButton from '@/components/academy/LogoutButton';
import getPool from '@/lib/db';
import { getStudent } from '@/lib/student-session';
import { ensureAcademySchema } from '@/lib/academy-schema';
import { getCourseProgress, getNextLesson, getLessonGates } from '@/lib/academy';
import { formatDateTime } from '@/lib/utils';
import AppShell from '@/components/app/AppShell';
import { SectionHeader, SkeletonCard, SkeletonStat, SkeletonText } from '@/components/app/UiKit';

export const metadata: Metadata = { title: 'Dashboard · ALITE Academy' };
export const dynamic = 'force-dynamic';

const STAT_COLORS = {
  courses: 'bg-gradient-to-r from-accent via-accent-2 to-cyan-accent',
  lessons: 'bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-500',
  assignments: 'bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500',
  tests: 'bg-gradient-to-r from-violet-500 via-violet-600 to-indigo-600',
};

interface DashboardData {
  student: { id: number; name: string; email: string };
  enrollments: any[];
  assignments: any[];
  quizzes: any[];
  certs: any[];
  classes: any[];
  courseInfo: Record<number, { progress: { done: number; total: number; pct: number }; next: any; gates: any[] }>;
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

  const courseInfo: Record<number, { progress: { done: number; total: number; pct: number }; next: any; gates: any[] }> = {};
  for (const e of enrollments) {
    const [progress, next, gates] = await Promise.all([
      getCourseProgress(studentId, e.course_id),
      getNextLesson(studentId, e.course_id),
      getLessonGates(studentId, e.course_id)
    ]);
    courseInfo[e.course_id] = { progress, next, gates: gates.gates.filter((g: any) => !g.satisfied) };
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

  const statCards = [
    { label: 'Courses enrolled', value: enrollments.length, color: STAT_COLORS.courses, icon: '📚', href: '/academy' },
    { label: 'Lessons completed', value: `${lessonsDone} / ${totalLessons}`, color: STAT_COLORS.lessons, icon: '✅' },
    { label: 'Assignments pending', value: toSubmit.length, color: STAT_COLORS.assignments, icon: '📝', href: '/student/assignments' },
    { label: 'Tests to take', value: testsToTake.length, color: STAT_COLORS.tests, icon: '🧪', href: '/student/assignments' },
  ];

  const content = (
    <div className="space-y-10">
      {/* Header */}
      <SectionHeader
        title="Hi, {data.student.name.split(' ')[0]}"
        subtitle={`${formatDateTime(new Date().toISOString())} · ${enrollments.length} course enrolled`}
        actions={
          <div className="flex gap-2">
            <Link href="/academy" className="rounded-full ring-1 ring-line px-5 py-2.5 text-xs font-semibold text-muted hover:text-ink hover:ring-accent/50 transition-all">
              Browse courses
            </Link>
            <Link href="/student/assignments" className="rounded-full bg-gradient-cta text-white text-xs font-semibold px-5 py-2.5 shadow-[0_6px_16px_rgba(79,70,229,0.3)] hover:-translate-y-0.5 transition-all">
              To do →
            </Link>
            <LogoutButton />
          </div>
        }
      />

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statCards.map((s) => {
          const card = (
            <div className={`relative overflow-hidden rounded-3xl bg-card ring-1 shadow-card p-6 hover:-translate-y-1 hover:shadow-lift transition-all${s.href ? ' cursor-pointer' : ''}`}>
              <span className={`absolute inset-x-0 top-0 h-1.5 ${s.color}`} aria-hidden />
              <div className="relative z-10 flex items-end justify-between mb-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-muted">{s.label}</span>
                <span className="text-xl font-bold text-ink">{s.icon}</span>
              </div>
              <p className="font-display font-extrabold text-2xl md:text-3xl mt-1">{s.value}</p>
            </div>
          );
          return s.href ? (
            <Link key={s.label} href={s.href} className="block">
              {card}
            </Link>
          ) : (
            <div key={s.label}>{card}</div>
          );
        })}
      </div>

      {/* Quick actions */}
      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <div className="flex items-end justify-between gap-3 mb-6">
          <div>
            <h2 className="font-display font-bold uppercase text-xl">Quick start</h2>
            <p className="text-sm text-muted mt-1">Pick up where you left off.</p>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {enrollments.length === 0 ? (
            <div className="col-span-full rounded-2xl bg-paper ring-1 ring-line p-8 text-center">
              <p className="text-muted">Not enrolled in any course yet.</p>
              <Link href="/academy" className="inline-block mt-4 text-accent font-semibold underline">Browse the Academy →</Link>
            </div>
          ) : (
            enrollments.map((e) => {
              const info = courseInfo[e.course_id];
              const p = info?.progress || { done: 0, total: 0, pct: 0 };
              return (
                <Link key={e.course_id} href={`/academy/${e.slug}`} className="rounded-2xl bg-paper ring-1 ring-line p-5 hover:ring-accent/50 transition-all group">
                  <div className="flex items-center justify-between mb-4">
                    <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${e.status === 'completed' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-accent/10 text-accent'}`}>
                      {e.status === 'completed' ? 'Completed' : 'Active'}
                    </span>
                    {e.image_url && <img src={e.image_url} alt="" className="w-8 h-8 rounded-xl object-cover ring-1 ring-line shrink-0" />}
                  </div>
                  <h3 className="font-display font-bold text-base group-hover:text-accent transition-colors">{e.title}</h3>
                  <div className="mt-3 h-1.5 rounded-full bg-ink/10 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-accent to-cyan-accent" style={{ width: `${p.pct}%` }} />
                  </div>
                  <p className="text-[11px] text-muted mt-1">{p.done}/{p.total} lessons · {p.pct}%</p>
                  {info?.next && (
                    <Link href={`/academy/${e.slug}/learn/${info.next.id}`} className="inline-block mt-3 text-xs font-semibold text-accent hover:underline">
                      Continue: {info.next.title} →
                    </Link>
                  )}
                </Link>
              );
            })
          )}
        </div>
      </div>

      {/* To do */}
      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <SectionHeader title="To do now" subtitle="Assignments and tests that need your attention" />

        <div className="grid sm:grid-cols-2 gap-4 mb-8">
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
                      <span className="text-[10px] font-black uppercase tracking-widest text-accent bg-accent/10 px-2 py-0.5 rounded-full">{a.course_title}</span>
                      <span className="text-[10px] font-black uppercase tracking-widest bg-amber-500/10 text-amber-700 px-2 py-0.5 rounded-full">To submit</span>
                      <span className="text-xs text-muted ml-auto">{a.due_at ? `Due ${new Date(a.due_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}` : 'No deadline'}</span>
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
                      <span className="text-[10px] font-black uppercase tracking-widest text-accent bg-accent/10 px-2 py-0.5 rounded-full">{q.course_title}</span>
                      {q.is_final_exam && <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700 bg-emerald-500/10 px-2 py-0.5 rounded-full">Final exam</span>}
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
        </div>

        {underReview.length > 0 && (
          <div className="rounded-2xl bg-amber-50/5 ring-1 ring-amber-500/20 p-6">
            <h3 className="text-xs font-black uppercase tracking-widest text-amber-700 mb-4">Waiting for review ({underReview.length})</h3>
            <div className="space-y-3">
              {underReview.map((a) => (
                <div key={a.id} className="rounded-xl bg-card ring-1 ring-line p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-accent bg-accent/10 px-2 py-0.5 rounded-full">{a.course_title}</span>
                    <span className="text-[10px] font-black uppercase tracking-widest bg-amber-500/10 text-amber-600 px-2 py-0.5 rounded-full">Submitted</span>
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

      {/* My courses */}
      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <SectionHeader title="My courses" subtitle="Your enrolled courses" />

        {enrollments.length === 0 ? (
          <p className="text-muted rounded-2xl bg-card ring-1 ring-line p-10 text-center">
            No courses yet. <Link href="/academy" className="text-accent font-semibold">Browse the Academy →</Link>
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {enrollments.map((e) => {
              const p = courseInfo[e.course_id]?.progress || { done: 0, total: 0, pct: 0 };
              return (
                <Link key={e.course_id} href={`/academy/${e.slug}`} className="group rounded-3xl bg-card ring-1 shadow-card overflow-hidden hover:shadow-lift transition-all block">
                  {e.image_url && (
                    <div className="aspect-video bg-paper overflow-hidden">
                      <img src={e.image_url} alt={e.title} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500" />
                    </div>
                  )}
                  <div className="p-5">
                    <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${e.status === 'completed' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-accent/10 text-accent'}`}>
                      {e.status === 'completed' ? 'Completed' : 'Enrolled'}
                    </span>
                    <h3 className="font-display font-bold mt-2 group-hover:text-accent transition-colors">{e.title}</h3>
                    <div className="mt-3 h-2 rounded-full bg-ink/10 overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-accent to-cyan-accent" style={{ width: `${p.pct}%` }} />
                    </div>
                    <p className="text-xs text-muted mt-1.5">{p.done}/{p.total} lessons · {p.pct}%</p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Certificates */}
      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <SectionHeader title="Certificates" subtitle="Your issued certificates" />

        {certs.length === 0 ? (
          <p className="text-muted rounded-2xl bg-card ring-1 ring-line p-10 text-center">
            Finish all lessons, complete your assignments, and pass the final exam — then your certificate appears here.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-5">
            {certs.map((c) => (
              <a key={c.code} href={`/certificates/${c.code}`} target="_blank" className="group rounded-3xl bg-gradient-to-br from-accent/[0.08] via-card to-cyan-accent/[0.06] ring-1 ring-line p-6 hover:ring-accent/40 transition-all block">
                <p className="text-xs font-black uppercase tracking-widest text-accent">Certificate of completion</p>
                <h3 className="font-display font-bold text-lg mt-1 group-hover:text-accent transition-colors">{c.title}</h3>
                <p className="text-xs text-muted mt-2">Issued {new Date(c.issued_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })} · {c.code}</p>
                <span className="inline-block text-sm font-semibold text-accent mt-3">View & print →</span>
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Classes */}
      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <SectionHeader title="Upcoming live classes" subtitle="Join scheduled sessions" />

        {classes.length === 0 ? (
          <p className="text-muted rounded-2xl bg-card ring-1 ring-line p-10 text-center">No live classes scheduled for your courses.</p>
        ) : (
          <div className="space-y-3">
            {classes.map((s) => (
              <div key={s.id} className="rounded-3xl bg-card ring-1 shadow-card p-5 flex flex-wrap items-center gap-4">
                <div className="min-w-0">
                  <p className="font-display font-bold text-sm">{s.title}</p>
                  <p className="text-xs text-muted mt-0.5">{s.course_title} · {new Date(s.starts_at).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
                </div>
                <div className="ml-auto flex gap-2">
                  {s.join_url && (
                    <a href={s.join_url} target="_blank" rel="noopener noreferrer" className="bg-gradient-cta text-white text-sm font-semibold px-5 py-2.5 rounded-full hover:-translate-y-0.5 transition-all">
                      Join class
                    </a>
                  )}
                  {s.recording_url && (
                    <a href={s.recording_url} target="_blank" rel="noopener noreferrer" className="ring-1 ring-line text-sm font-semibold px-5 py-2.5 rounded-full hover:ring-accent/50 transition-all">
                      Recording
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return <AppShell>{content}</AppShell>;
}
