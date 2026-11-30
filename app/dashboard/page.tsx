import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import AssignmentSubmit from '@/components/academy/AssignmentSubmit';
import LatexText from '@/components/academy/LatexText';
import LogoutButton from '@/components/academy/LogoutButton';
import getPool from '@/lib/db';
import { getStudent } from '@/lib/student-session';
import { ensureAcademySchema } from '@/lib/academy-schema';
import { getCourseProgress, getNextLesson, getLessonGates } from '@/lib/academy';

export const metadata: Metadata = { title: 'My dashboard · Academy' };
export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const student = await getStudent();
  if (!student) redirect('/login?role=student&mode=login&next=%2Fdashboard');
  await ensureAcademySchema();

  const { rows: enrollments } = await getPool().query(
    `SELECT e.status, e.enrolled_at, e.completed_at, c.id AS course_id, c.title, c.slug, c.image_url, c.price
     FROM enrollments e JOIN courses c ON c.id=e.course_id
     WHERE e.student_id=$1 AND e.status IN ('active','completed')
     ORDER BY e.enrolled_at DESC`,
    [student.id]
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
          [student.id, courseIds]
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
          [student.id, courseIds]
        ),
        getPool().query(
          `SELECT cert.code, cert.issued_at, c.title, c.slug
           FROM certificates cert JOIN courses c ON c.id=cert.course_id
           WHERE cert.student_id=$1 ORDER BY cert.issued_at DESC`,
          [student.id]
        ),
        getPool().query(
          `SELECT cs.id, cs.title, cs.starts_at, cs.join_url, cs.recording_url, c.title AS course_title
           FROM class_sessions cs JOIN courses c ON c.id=cs.course_id
           WHERE cs.course_id = ANY($1::int[]) AND cs.starts_at >= now()
           ORDER BY cs.starts_at ASC LIMIT 10`,
          [courseIds]
        )
      ])
    : [
        { rows: [] as any[] },
        { rows: [] as any[] },
        { rows: [] as any[] },
        { rows: [] as any[] }
      ];

  const courseInfo: Record<number, { progress: { done: number; total: number; pct: number }; next: any; gates: any[] }> = {};
  for (const e of enrollments) {
    const [progress, next, gates] = await Promise.all([
      getCourseProgress(student.id, e.course_id),
      getNextLesson(student.id, e.course_id),
      getLessonGates(student.id, e.course_id)
    ]);
    courseInfo[e.course_id] = { progress, next, gates: gates.gates.filter((g) => !g.satisfied) };
  }

  const toSubmit = assignmentsRes.rows.filter((a) => !a.sub_status);
  const underReview = assignmentsRes.rows.filter((a) => a.sub_status === 'pending' && a.submitted_at);
  const testsToTake = quizzesRes.rows.filter((q) => !q.passed && (!q.max_attempts || (q.attempts_used || 0) < q.max_attempts));
  const lessonsDone = enrollments.reduce((n, e) => n + (courseInfo[e.course_id]?.progress.done || 0), 0);

  function assignmentLabel(a: any) {
    return a.is_scored ? `max ${a.max_score}` : 'no score';
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-widest text-accent">ALITE Academy</p>
          <h1 className="font-display font-extrabold uppercase text-3xl md:text-4xl mt-1 tracking-[-0.02em]">Hi, {student.name.split(' ')[0]}</h1>
          <p className="text-sm text-muted mt-1">{student.email}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/academy" className="rounded-full ring-1 ring-line px-4 py-2 text-xs font-semibold text-muted hover:text-ink hover:ring-accent/50 transition-all">Browse courses</Link>
          <LogoutButton />
        </div>
      </div>

      <div className="mt-8 flex flex-wrap gap-2 text-xs font-semibold">
        <a href="#overview" className="rounded-full bg-accent/10 text-accent px-4 py-2.5">Overview</a>
        <a href="#continue" className="rounded-full bg-card ring-1 ring-line px-4 py-2.5">Continue learning</a>
        <a href="#todo" className="rounded-full bg-card ring-1 ring-line px-4 py-2.5">To do ({toSubmit.length + testsToTake.length})</a>
        <a href="#courses" className="rounded-full bg-card ring-1 ring-line px-4 py-2.5">My courses ({enrollments.length})</a>
        <a href="#certificates" className="rounded-full bg-card ring-1 ring-line px-4 py-2.5">Certificates ({certsRes.rows.length})</a>
        <a href="#classes" className="rounded-full bg-card ring-1 ring-line px-4 py-2.5">Classes ({classesRes.rows.length})</a>
      </div>

      <section id="overview" className="mt-8">
        <h2 className="font-display font-bold uppercase text-xl mb-4">Your progress at a glance</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            ['Courses', enrollments.length, 'enrolled'],
            ['Lessons done', lessonsDone, 'completed'],
            ['Assignments to do', toSubmit.length, 'awaiting your submission'],
            ['Tests to take', testsToTake.length, 'not passed yet']
          ].map(([label, value, sub]) => (
            <div key={label as string} className="rounded-2xl bg-card ring-1 ring-line p-5">
              <p className="text-[11px] font-black uppercase tracking-widest text-muted">{label as string}</p>
              <p className="font-display font-extrabold text-3xl mt-1">{value as number}</p>
              <p className="text-[11px] text-muted mt-0.5">{sub as string}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="continue" className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display font-bold uppercase text-xl">Continue learning</h2>
            <p className="text-sm text-muted mt-1">Jump straight back into your next lesson.</p>
          </div>
        </div>
        {enrollments.length === 0 ? (
          <p className="text-muted rounded-2xl bg-card ring-1 ring-line p-8 text-center mt-4">
            You are not enrolled in any course yet. <Link href="/academy" className="text-accent font-semibold">Browse the Academy →</Link>
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4 mt-4">
            {enrollments.map((e) => {
              const info = courseInfo[e.course_id];
              const p = info?.progress || { done: 0, total: 0, pct: 0 };
              return (
                <div key={e.course_id} className="rounded-2xl bg-card ring-1 ring-line p-5">
                  <div className="flex items-center gap-3">
                    {e.image_url && <img src={e.image_url} alt="" className="w-14 h-14 rounded-xl object-cover ring-1 ring-line bg-paper shrink-0" />}
                    <div className="min-w-0">
                      <p className="text-xs font-black uppercase tracking-widest text-accent truncate">{e.title}</p>
                      <p className="text-xs text-muted mt-0.5">{p.done}/{p.total} lessons · {p.pct}%</p>
                    </div>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-ink/10 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-accent to-cyan-accent" style={{ width: `${p.pct}%` }} />
                  </div>
                  {info?.next ? (
                    <Link href={`/academy/${e.slug}/learn/${info.next.id}`} className="inline-block mt-4 bg-gradient-cta text-white text-sm font-semibold px-5 py-2.5 rounded-full hover:-translate-y-0.5 transition-all">
                      Continue: {info.next.title} →
                    </Link>
                  ) : info?.gates?.length ? (
                    <div className="mt-4 text-xs text-amber-800 bg-amber-500/10 ring-1 ring-amber-500/30 rounded-xl p-3">
                      Finish the required assignment first: {info.gates.map((g: any) => g.title).join(', ')}.
                    </div>
                  ) : (
                    <Link href={`/academy/${e.slug}`} className="inline-block mt-4 text-sm font-semibold text-accent hover:underline">View course →</Link>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section id="todo" className="mt-12">
        <h2 className="font-display font-bold uppercase text-xl">To do now</h2>
        <p className="text-sm text-muted mt-1">Assignments and tests that need your attention.</p>

        <h3 className="text-xs font-black uppercase tracking-widest text-amber-700 mt-6 mb-2">Submit these assignments ({toSubmit.length})</h3>
        {toSubmit.length === 0 ? (
          <p className="text-sm text-muted rounded-2xl bg-card ring-1 ring-line p-5">Nothing to submit — you are all caught up.</p>
        ) : (
          <div className="space-y-4">
            {toSubmit.map((a) => (
              <div key={a.id} className="rounded-2xl bg-card ring-1 ring-line p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-accent bg-accent/10 px-2 py-0.5 rounded-full">{a.course_title}</span>
                  <span className="text-[10px] font-black uppercase tracking-widest bg-amber-500/10 text-amber-700 px-2 py-0.5 rounded-full">To submit</span>
                  <span className="text-xs text-muted ml-auto">
                    {a.due_at ? `Due ${new Date(a.due_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}` : 'No deadline'} · {assignmentLabel(a)}
                    {a.max_submissions ? ` · ${a.max_submissions} submission${a.max_submissions === 1 ? '' : 's'} allowed` : ''}
                  </span>
                </div>
                <h4 className="font-display font-bold text-base mt-2">{a.title}</h4>
                {a.instructions && <p className="text-sm text-muted mt-1 whitespace-pre-wrap break-words"><LatexText text={a.instructions} /></p>}
                <AssignmentSubmit assignmentId={a.id} />
              </div>
            ))}
          </div>
        )}

        {underReview.length > 0 && (
          <>
            <h3 className="text-xs font-black uppercase tracking-widest text-accent mt-8 mb-2">Waiting for your admin to review ({underReview.length})</h3>
            <div className="space-y-3">
              {underReview.map((a) => (
                <div key={a.id} className="rounded-2xl bg-card ring-1 ring-line p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-accent bg-accent/10 px-2 py-0.5 rounded-full">{a.course_title}</span>
                    <span className="text-[10px] font-black uppercase tracking-widest bg-amber-500/10 text-amber-600 px-2 py-0.5 rounded-full">Submitted</span>
                    <span className="text-xs text-muted ml-auto">{new Date(a.submitted_at).toLocaleDateString('en-GB')}</span>
                  </div>
                  <h4 className="font-display font-bold text-base mt-2">{a.title}</h4>
                  {a.sub_content && <p className="text-sm text-ink-soft mt-1 whitespace-pre-wrap break-words">{a.sub_content}</p>}
                  {a.sub_file && (
                    <a href={a.sub_file} target="_blank" rel="noopener noreferrer" className="text-sm text-accent font-semibold underline mt-1 inline-block">📎 Attached file</a>
                  )}
                  {(!a.max_submissions || (a.submissions_used || 0) < a.max_submissions) && (
                    <AssignmentSubmit assignmentId={a.id} initialContent={a.sub_content || ''} initialFileUrl={a.sub_file || ''} />
                  )}
                  <p className="text-[11px] text-muted mt-2">
                    {a.max_submissions && (a.submissions_used || 0) >= a.max_submissions
                      ? `All ${a.max_submissions} submissions used.`
                      : 'You can update your answer until it is graded. Every version is saved.'}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}

        <h3 className="text-xs font-black uppercase tracking-widest text-cyan-700 mt-8 mb-2">Tests to take ({testsToTake.length})</h3>
        {testsToTake.length === 0 ? (
          <p className="text-sm text-muted rounded-2xl bg-card ring-1 ring-line p-5">No tests left to take right now.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {testsToTake.map((q) => (
              <div key={q.id} className="rounded-2xl bg-card ring-1 ring-line p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-accent bg-accent/10 px-2 py-0.5 rounded-full">{q.course_title}</span>
                  {q.is_final_exam && <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700 bg-emerald-500/10 px-2 py-0.5 rounded-full">Final exam</span>}
                </div>
                <h4 className="font-display font-bold text-base mt-2">{q.title}</h4>
                <p className="text-xs text-muted mt-1">
                  {q.is_scored ? `Pass mark ${q.pass_pct}%` : 'No score — complete it'}
                  {q.attempted_at && ` · last attempt ${q.score}/${q.total}`}
                  {q.max_attempts ? ` · ${q.max_attempts - (q.attempts_used || 0)} attempt${q.max_attempts - (q.attempts_used || 0) === 1 ? '' : 's'} left` : ''}
                </p>
                <Link href={`/academy/${q.course_slug}/quiz/${q.id}`} className="inline-block mt-4 bg-gradient-cta text-white text-sm font-semibold px-5 py-2.5 rounded-full hover:-translate-y-0.5 transition-all">
                  {q.attempted_at ? 'Try again' : 'Take test'} →
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      <section id="courses" className="mt-12">
        <h2 className="font-display font-bold uppercase text-xl mb-4">My courses</h2>
        {enrollments.length === 0 ? (
          <p className="text-muted rounded-2xl bg-card ring-1 ring-line p-8 text-center">No courses yet. <Link href="/academy" className="text-accent font-semibold">Browse the Academy →</Link></p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {enrollments.map((e) => {
              const p = courseInfo[e.course_id]?.progress || { done: 0, total: 0, pct: 0 };
              return (
                <Link key={e.course_id} href={`/academy/${e.slug}`} className="group rounded-3xl bg-card ring-1 ring-line shadow-card overflow-hidden hover:ring-accent/40 transition-all">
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
      </section>

      <section id="certificates" className="mt-12">
        <h2 className="font-display font-bold uppercase text-xl mb-4">Certificates</h2>
        {certsRes.rows.length === 0 ? (
          <p className="text-muted rounded-2xl bg-card ring-1 ring-line p-8 text-center">
            Finish all lessons, complete your assignments, and pass the final exam — then your certificate appears here.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-5">
            {certsRes.rows.map((c) => (
              <a key={c.code} href={`/certificates/${c.code}`} target="_blank" className="group rounded-3xl bg-gradient-to-br from-accent/[0.08] via-card to-cyan-accent/[0.06] ring-1 ring-line p-6 hover:ring-accent/40 transition-all block">
                <p className="text-xs font-black uppercase tracking-widest text-accent">Certificate of completion</p>
                <h3 className="font-display font-bold text-lg mt-1 group-hover:text-accent transition-colors">{c.title}</h3>
                <p className="text-xs text-muted mt-2">Issued {new Date(c.issued_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })} · {c.code}</p>
                <span className="inline-block text-sm font-semibold text-accent mt-3">View &amp; print →</span>
              </a>
            ))}
          </div>
        )}
      </section>

      <section id="classes" className="mt-12">
        <h2 className="font-display font-bold uppercase text-xl mb-4">Upcoming live classes</h2>
        {classesRes.rows.length === 0 ? (
          <p className="text-muted rounded-2xl bg-card ring-1 ring-line p-8 text-center">No live classes scheduled for your courses.</p>
        ) : (
          <div className="space-y-3">
            {classesRes.rows.map((s) => (
              <div key={s.id} className="rounded-2xl bg-card ring-1 ring-line p-5 flex flex-wrap items-center gap-3">
                <div>
                  <p className="font-semibold">{s.title}</p>
                  <p className="text-xs text-muted mt-0.5">{s.course_title} · {new Date(s.starts_at).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
                </div>
                <div className="ml-auto flex gap-2">
                  {s.join_url && (
                    <a href={s.join_url} target="_blank" rel="noopener noreferrer" className="bg-gradient-cta text-white text-sm font-semibold px-5 py-2.5 rounded-full">Join class</a>
                  )}
                  {s.recording_url && (
                    <a href={s.recording_url} target="_blank" rel="noopener noreferrer" className="ring-1 ring-line text-sm font-semibold px-5 py-2.5 rounded-full hover:ring-accent/50 transition-all">Recording</a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
