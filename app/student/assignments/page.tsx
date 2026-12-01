import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import AssignmentSubmit from '@/components/academy/AssignmentSubmit';
import QuizTaker from '@/components/academy/QuizTaker';
import LatexText from '@/components/academy/LatexText';
import LogoutButton from '@/components/academy/LogoutButton';
import getPool from '@/lib/db';
import { getStudent } from '@/lib/student-session';
import { ensureAcademySchema } from '@/lib/academy-schema';
import { formatDateTime } from '@/lib/utils';

export const metadata: Metadata = { title: 'Assignments & Tests · Student Dashboard' };
export const dynamic = 'force-dynamic';

async function fetchStudentData(studentId: number) {
  const { rows: enrollments } = await getPool().query(
    `SELECT c.id AS course_id, c.title, c.slug
     FROM enrollments e JOIN courses c ON c.id=e.course_id
     WHERE e.student_id=$1 AND e.status IN ('active','completed')
     ORDER BY e.enrolled_at DESC`,
    [studentId]
  );
  const courseIds = enrollments.map((e) => e.course_id);

  const [assignmentsRes, quizzesRes, questionsRes] = courseIds.length
    ? await Promise.all([
        getPool().query(
          `SELECT a.id, a.title, a.instructions, a.due_at, a.max_score, a.is_scored, a.max_submissions, a.lesson_id,
                  a.required_for_next_lesson,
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
          `SELECT q.id, q.title, q.pass_pct, q.is_final_exam, q.is_scored, q.max_attempts, q.lesson_id,
                  c.title AS course_title, c.slug AS course_slug,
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
          `SELECT qq.id, qq.quiz_id, qq.question, qq.options
           FROM quiz_questions qq
           JOIN quizzes q ON q.id=qq.quiz_id
           WHERE q.course_id = ANY($1::int[])
           ORDER BY qq.quiz_id ASC, qq.order_index ASC, qq.id ASC`,
          [courseIds]
        )
      ])
    : [{ rows: [] as any[] }, { rows: [] as any[] }, { rows: [] as any[] }];

  const questionsByQuiz = new Map<number, { id: number; question: string; options: string[] }[]>();
  for (const row of questionsRes.rows) {
    const list = questionsByQuiz.get(row.quiz_id) || [];
    list.push({ id: row.id, question: row.question, options: row.options });
    questionsByQuiz.set(row.quiz_id, list);
  }

  return {
    enrollments,
    assignments: assignmentsRes.rows,
    quizzes: quizzesRes.rows.map((q: any) => ({ ...q, questions: questionsByQuiz.get(q.id) || [] }))
  };
}

export default async function StudentAssignmentsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const activeTab = tab === 'submissions' || tab === 'tests' ? tab : 'all';
  const student = await getStudent();
  if (!student) redirect('/login?role=student&mode=login&next=%2Fstudent%2Fassignments');
  await ensureAcademySchema();

  const { enrollments, assignments, quizzes } = await fetchStudentData(student.id);

  const toSubmit = assignments.filter((a) => !a.sub_status);
  const underReview = assignments.filter((a) => a.sub_status === 'pending' && a.submitted_at);
  const graded = assignments.filter((a) => a.sub_status === 'graded');
  const testsToTake = quizzes.filter((q) => !q.passed && (!q.max_attempts || (q.attempts_used || 0) < q.max_attempts));
  const completedTests = quizzes.filter((q) => q.passed);

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 md:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
        <div className="flex flex-col gap-1">
          <p className="text-xs font-black uppercase tracking-widest text-accent">ALITE Academy</p>
          <h1 className="font-display font-extrabold uppercase text-3xl md:text-5xl mt-0 tracking-[-0.03em] leading-tight">
            My work
          </h1>
          <p className="text-sm text-muted mt-1">
            {formatDateTime(new Date().toISOString())} · {toSubmit.length} to submit · {testsToTake.length} to take
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard" className="rounded-full ring-1 ring-line px-5 py-2.5 text-xs font-semibold text-muted hover:text-ink hover:ring-accent/50 transition-all">
            Dashboard
          </Link>
          <LogoutButton />
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
        <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
          <span className="text-[10px] font-black uppercase tracking-widest text-accent bg-accent/10 px-3 py-1 rounded-full">To submit</span>
          <p className="font-display font-extrabold text-3xl mt-2 text-amber-700">{toSubmit.length}</p>
          <p className="text-xs text-muted mt-1">Assignments awaiting your answer</p>
        </div>
        <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
          <span className="text-[10px] font-black uppercase tracking-widest text-cyan-700 bg-cyan-500/10 px-3 py-1 rounded-full">Waiting review</span>
          <p className="font-display font-extrabold text-3xl mt-2 text-cyan-700">{underReview.length}</p>
          <p className="text-xs text-muted mt-1">Submitted, being graded</p>
        </div>
        <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
          <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700 bg-emerald-500/10 px-3 py-1 rounded-full">Graded</span>
          <p className="font-display font-extrabold text-3xl mt-2 text-emerald-700">{graded.length}</p>
          <p className="text-xs text-muted mt-1">Assignments with scores</p>
        </div>
        <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
          <span className="text-[10px] font-black uppercase tracking-widest text-violet-700 bg-violet-500/10 px-3 py-1 rounded-full">Tests done</span>
          <p className="font-display font-extrabold text-3xl mt-2 text-violet-700">{completedTests.length}</p>
          <p className="text-xs text-muted mt-1">Quizzes completed</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 mb-8 rounded-xl bg-paper ring-1 ring-line">
        <Link
          href="/student/assignments"
          className={`px-5 py-2.5 rounded-full text-xs font-semibold transition-all ${
            activeTab === 'all' ? 'bg-card shadow-sm text-ink' : 'text-muted hover:text-ink hover:bg-accent/10'
          }`}
        >
          All ({assignments.length + quizzes.length})
        </Link>
        <Link
          href="/student/assignments?tab=submissions"
          className={`px-5 py-2.5 rounded-full text-xs font-semibold transition-all ${
            activeTab === 'submissions' ? 'bg-card shadow-sm text-ink' : 'text-muted hover:text-ink hover:bg-accent/10'
          }`}
        >
          Assignments ({assignments.length})
        </Link>
        <Link
          href="/student/assignments?tab=tests"
          className={`px-5 py-2.5 rounded-full text-xs font-semibold transition-all ${
            activeTab === 'tests' ? 'bg-card shadow-sm text-ink' : 'text-muted hover:text-ink hover:bg-accent/10'
          }`}
        >
          Tests ({quizzes.length})
        </Link>
      </div>

      {/* Assignments section */}
      {activeTab !== 'tests' && (
      <section id="assignments" className="mb-12">
        <div className="flex items-end justify-between gap-3 mb-6">
          <div>
            <h2 className="font-display font-bold uppercase text-xl">Assignments</h2>
            <p className="text-sm text-muted mt-1">Submit your answers and attach files.</p>
          </div>
        </div>

        {assignments.length === 0 ? (
          <div className="rounded-3xl bg-card ring-1 ring-line p-12 text-center">
            <p className="text-muted text-lg">No assignments yet.</p>
            <p className="text-xs text-muted mt-2">Enroll in a course to see assignments here.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {assignments.map((a) => (
              <div key={a.id} id={`assignment-${a.id}`} className="rounded-3xl bg-card ring-1 shadow-card p-6 hover:shadow-lift transition-all scroll-mt-24">
                <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full ${a.course_title ? 'bg-accent/10 text-accent' : 'bg-ink/5 text-muted'}`}>
                      {a.course_title}
                    </span>
                    {!a.sub_status && (
                      <span className="text-[10px] font-black uppercase tracking-widest bg-amber-500/10 text-amber-700 px-2.5 py-1 rounded-full">To submit</span>
                    )}
                    {a.sub_status === 'pending' && (
                      <span className="text-[10px] font-black uppercase tracking-widest bg-amber-500/10 text-amber-600 px-2.5 py-1 rounded-full">Submitted</span>
                    )}
                    {a.sub_status === 'graded' && (
                      <span className="text-[10px] font-black uppercase tracking-widest bg-emerald-500/10 text-emerald-600 px-2.5 py-1 rounded-full">Graded</span>
                    )}
                    {a.required_for_next_lesson && (
                      <span className="text-[10px] font-black uppercase tracking-widest text-violet-700 bg-violet-500/10 px-2.5 py-1 rounded-full">Gates next</span>
                    )}
                  </div>
                  <div className="ml-auto text-right">
                    {a.due_at && (
                      <p className={`text-xs font-bold ${new Date(a.due_at) < new Date() ? 'text-danger' : 'text-muted'}`}>
                        {new Date(a.due_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </p>
                    )}
                    <p className="text-[11px] text-muted">{a.is_scored ? `max ${a.max_score}` : 'no score'} · {a.max_submissions ? `${a.max_submissions} max` : 'unlimited'} submissions</p>
                  </div>
                </div>
                <h3 className="font-display font-bold text-lg mb-2">{a.title}</h3>
                {a.instructions && (
                  <div className="rounded-xl bg-paper ring-1 ring-line p-4 mb-4">
                    <p className="text-xs font-black uppercase tracking-widest text-accent mb-2">Instructions</p>
                    <p className="text-sm text-ink-soft whitespace-pre-wrap break-words"><LatexText text={a.instructions} /></p>
                  </div>
                )}

                {!a.sub_status && (
                  <AssignmentSubmit assignmentId={a.id} />
                )}

                {a.sub_status === 'pending' && (
                  <div className="rounded-2xl bg-amber-50/5 ring-1 ring-amber-500/20 p-4 mt-4">
                    <p className="text-xs font-black uppercase tracking-widest text-amber-700 mb-2">Submitted — waiting for review</p>
                    {a.submitted_at && <p className="text-sm text-muted">Submitted {new Date(a.submitted_at).toLocaleDateString('en-GB')}</p>}
                    {a.sub_file && (
                      <a href={a.sub_file} target="_blank" rel="noopener noreferrer" className="text-sm text-accent font-semibold underline inline-block mt-2">📎 View attached file</a>
                    )}
                    {(!a.max_submissions || (a.submissions_used || 0) < a.max_submissions) && (
                      <AssignmentSubmit
                        assignmentId={a.id}
                        initialContent={a.sub_content || ''}
                        initialFileUrl={a.sub_file || ''}
                      />
                    )}
                    {(a.max_submissions && (a.submissions_used || 0) >= a.max_submissions) && (
                      <p className="text-[11px] text-muted mt-2">All {a.max_submissions} submissions used.</p>
                    )}
                  </div>
                )}

                {a.sub_status === 'graded' && (
                  <div className="rounded-2xl bg-emerald-50/5 ring-1 ring-emerald-500/20 p-4 mt-4">
                    <p className="text-xs font-black uppercase tracking-widest text-emerald-700 mb-2">Graded ✓</p>
                    {a.score !== null && (
                      <p className="text-sm font-semibold">{a.score}/{a.max_score} ({(a.score / Number(a.max_score || 1)) * 100}%)</p>
                    )}
                    {a.feedback && (
                      <div className="mt-2">
                        <p className="text-xs font-black uppercase tracking-widest text-emerald-700 mb-1">Feedback</p>
                        <p className="text-sm text-ink-soft whitespace-pre-wrap break-words">{a.feedback}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
      )}

      {/* Tests section */}
      {activeTab !== 'submissions' && (
      <section id="tests">
        <div className="flex items-end justify-between gap-3 mb-6">
          <div>
            <h2 className="font-display font-bold uppercase text-xl">Tests &amp; Quizzes</h2>
            <p className="text-sm text-muted mt-1">Take tests and check your scores.</p>
          </div>
        </div>

        {quizzes.length === 0 ? (
          <div className="rounded-3xl bg-card ring-1 ring-line p-12 text-center">
            <p className="text-muted text-lg">No tests available yet.</p>
            <p className="text-xs text-muted mt-2">Tests will appear here once your teacher adds them.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {quizzes.map((q) => {
              const alreadyTaken = q.passed || q.attempted_at;
              const canTake = testsToTake.some((t) => t.id === q.id);
              return (
                <div key={q.id} className="rounded-3xl bg-card ring-1 shadow-card p-6 hover:shadow-lift transition-all">
                  <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full ${q.course_title ? 'bg-accent/10 text-accent' : 'bg-ink/5 text-muted'}`}>
                        {q.course_title}
                      </span>
                      {q.is_final_exam && (
                        <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700 bg-emerald-500/10 px-2.5 py-1 rounded-full">Final exam</span>
                      )}
                      {q.passed && (
                        <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-500/10 px-2.5 py-1 rounded-full">Passed</span>
                      )}
                      {!q.passed && q.attempted_at && (
                        <span className="text-[10px] font-black uppercase tracking-widest text-amber-700 bg-amber-500/10 px-2.5 py-1 rounded-full">Attempted</span>
                      )}
                    </div>
                    <div className="ml-auto text-right">
                      <p className="text-[11px] text-muted">
                        {q.is_scored ? `Pass mark ${q.pass_pct}%` : 'No score'}
                        {q.max_attempts ? ` · ${q.max_attempts - (q.attempts_used || 0)} attempt${q.max_attempts - (q.attempts_used || 0) === 1 ? '' : 's'} left` : ''}
                      </p>
                    </div>
                  </div>
                  <h3 className="font-display font-bold text-lg mb-2">{q.title}</h3>
                  <p className="text-sm text-muted mb-4">
                    {q.questions?.length ? `${q.questions.length} questions` : 'No questions yet'} ·
                    {q.lesson_id ? `Lesson: ${q.lesson_id}` : 'Course-wide'}
                  </p>

                  {alreadyTaken && q.passed && q.score !== null && (
                    <div className="rounded-2xl bg-emerald-50/5 ring-1 ring-emerald-500/20 p-4 mb-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-black uppercase tracking-widest text-emerald-700">Result</span>
                        <span className="font-display font-extrabold text-2xl text-emerald-700">{q.score}/{q.total}</span>
                      </div>
                      <p className="text-xs text-muted">{Math.round((q.score / q.total) * 100)}% — pass mark {q.pass_pct}%</p>
                      {q.passed && (
                        <Link href="/dashboard#certificates" className="inline-block mt-3 text-xs font-semibold text-emerald-600 underline">Check certificate →</Link>
                      )}
                    </div>
                  )}

                  {alreadyTaken && !q.passed && q.is_scored && (
                    <div className="rounded-2xl bg-amber-50/5 ring-1 ring-amber-500/20 p-4 mb-4">
                      <p className="text-xs font-black uppercase tracking-widest text-amber-700 mb-2">Not passed yet</p>
                      {q.score !== null && (
                        <p className="text-sm text-muted">{q.score}/{q.total} — need {q.pass_pct}% to pass</p>
                      )}
                      {q.max_attempts && (q.max_attempts - (q.attempts_used || 0)) > 0 && (
                        <Link href={`/academy/${q.course_slug}/quiz/${q.id}`} className="inline-block mt-3 text-xs font-semibold text-amber-700 underline">Try again →</Link>
                      )}
                    </div>
                  )}

                  {canTake && !alreadyTaken && q.questions?.length > 0 && (
                    <QuizTaker
                      quizId={q.id}
                      questions={q.questions}
                      passPct={q.pass_pct}
                      scored={q.is_scored}
                      attemptsLeft={q.max_attempts ? q.max_attempts - (q.attempts_used || 0) : null}
                    />
                  )}

                  {!canTake && !alreadyTaken && (
                    <div className="rounded-2xl bg-ink/5 ring-1 ring-line p-4 mb-4">
                      <p className="text-[11px] text-muted">Complete the previous lessons to unlock this test.</p>
                    </div>
                  )}

                  {canTake && !alreadyTaken && !q.questions?.length && (
                    <div className="rounded-2xl bg-ink/5 ring-1 ring-line p-4 mb-4">
                      <p className="text-[11px] text-muted">This test has no questions yet — your teacher has not added them.</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
      )}
    </div>
  );
}
