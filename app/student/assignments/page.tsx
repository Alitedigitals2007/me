import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import AssignmentSubmit from '@/components/academy/AssignmentSubmit';
import QuizTaker from '@/components/academy/QuizTaker';
import LatexText from '@/components/academy/LatexText';
import getPool from '@/lib/db';
import { getStudent } from '@/lib/student-session';
import { ensureAcademySchema } from '@/lib/academy-schema';
import { getModuleUnlockState } from '@/lib/academy';
import AppShell from '@/components/app/AppShell';
import { PageHeader, Panel, StatCard, Badge, EmptyState } from '@/components/app/UiKit';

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
          `SELECT a.id, a.course_id, a.title, a.instructions, a.due_at, a.max_score, a.is_scored, a.max_submissions, a.lesson_id,
                  a.required_for_next_lesson, a.required_for_next_module, a.module_id,
                  m.title AS module_title,
                  c.title AS course_title, c.slug AS course_slug,
                  s.content AS sub_content, s.file_url AS sub_file, s.status AS sub_status, s.score, s.feedback, s.submitted_at,
                  (SELECT COUNT(*)::int FROM submission_history h WHERE h.submission_id=s.id) AS submissions_used
           FROM assignments a
           JOIN courses c ON c.id=a.course_id
           LEFT JOIN modules m ON m.id=a.module_id
           LEFT JOIN submissions s ON s.assignment_id=a.id AND s.student_id=$1
           WHERE a.course_id = ANY($2::int[])
           ORDER BY a.due_at ASC NULLS LAST, a.id ASC`,
          [studentId, courseIds]
        ),
        getPool().query(
          `SELECT q.id, q.course_id, q.title, q.pass_pct, q.is_final_exam, q.is_scored, q.max_attempts, q.lesson_id,
                  q.module_id, q.required_for_next_module, m.title AS module_title,
                  c.title AS course_title, c.slug AS course_slug,
                  a.score, a.total, a.passed, a.attempted_at,
                  (SELECT COUNT(*)::int FROM quiz_attempts qa WHERE qa.quiz_id=q.id AND qa.student_id=$1) AS attempts_used
           FROM quizzes q
           JOIN courses c ON c.id=q.course_id
           LEFT JOIN modules m ON m.id=q.module_id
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

  const lockedModules = new Map<number, Set<number>>();
  for (const e of enrollments) {
    const state = await getModuleUnlockState(studentId, e.course_id);
    lockedModules.set(e.course_id, state.blocked);
  }

  return {
    enrollments,
    assignments: assignmentsRes.rows,
    quizzes: quizzesRes.rows.map((q: any) => ({ ...q, questions: questionsByQuiz.get(q.id) || [] })),
    lockedModules
  };
}

export default async function StudentAssignmentsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const activeTab = tab === 'submissions' || tab === 'tests' ? tab : 'all';
  const student = await getStudent();
  if (!student) redirect('/login?role=student&mode=login&next=%2Fstudent%2Fassignments');
  await ensureAcademySchema();

  const { enrollments, assignments, quizzes, lockedModules } = await fetchStudentData(student.id);

  const isLocked = (item: any) => !!item.module_id && !!lockedModules.get(item.course_id)?.has(Number(item.module_id));

  const toSubmit = assignments.filter((a) => !a.sub_status && !isLocked(a));
  const underReview = assignments.filter((a) => a.sub_status === 'pending' && a.submitted_at);
  const graded = assignments.filter((a) => a.sub_status === 'graded');
  const testsToTake = quizzes.filter((q) => !q.passed && !isLocked(q) && (!q.max_attempts || (q.attempts_used || 0) < q.max_attempts));
  const completedTests = quizzes.filter((q) => q.passed);

  return (
    <AppShell user={{ name: student.name }}>
      <div className="space-y-6 sm:space-y-8">
        <PageHeader
          eyebrow="ALITE Academy"
          title="My work"
          subtitle={`${toSubmit.length} to submit · ${testsToTake.length} to take · ${underReview.length} waiting for review`}
          actions={
            <Link href="/dashboard" className="rounded-full ring-1 ring-line px-4 py-2 text-xs font-semibold text-muted hover:text-ink hover:ring-accent/50 transition-all">
              ← Dashboard
            </Link>
          }
        />

        {/* Summary cards */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard label="To submit" value={toSubmit.length} icon="📝" hint="Awaiting your answer" alert={toSubmit.length > 0} />
          <StatCard label="Waiting review" value={underReview.length} icon="⏳" hint="Submitted, being graded" />
          <StatCard label="Graded" value={graded.length} icon="✅" hint="Assignments with scores" />
          <StatCard label="Tests done" value={completedTests.length} icon="🧪" hint="Quizzes completed" />
        </div>

        {/* Tabs */}
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-paper ring-1 ring-line p-1">
          <Link
            href="/student/assignments"
            className={`shrink-0 px-4 sm:px-5 py-2.5 rounded-full text-xs font-semibold transition-all ${
              activeTab === 'all' ? 'bg-card shadow-sm text-ink' : 'text-muted hover:text-ink'
            }`}
          >
            All ({assignments.length + quizzes.length})
          </Link>
          <Link
            href="/student/assignments?tab=submissions"
            className={`shrink-0 px-4 sm:px-5 py-2.5 rounded-full text-xs font-semibold transition-all ${
              activeTab === 'submissions' ? 'bg-card shadow-sm text-ink' : 'text-muted hover:text-ink'
            }`}
          >
            Assignments ({assignments.length})
          </Link>
          <Link
            href="/student/assignments?tab=tests"
            className={`shrink-0 px-4 sm:px-5 py-2.5 rounded-full text-xs font-semibold transition-all ${
              activeTab === 'tests' ? 'bg-card shadow-sm text-ink' : 'text-muted hover:text-ink'
            }`}
          >
            Tests ({quizzes.length})
          </Link>
        </div>

        {/* Assignments section */}
        {activeTab !== 'tests' && (
          <Panel title="Assignments" subtitle="Submit your answers and attach files">
            {assignments.length === 0 ? (
              <EmptyState icon="📝" title="No assignments yet" hint="Enroll in a course to see assignments here." />
            ) : (
              <div className="space-y-4">
                {assignments.map((a) => (
                  <div key={a.id} id={`assignment-${a.id}`} className="rounded-2xl bg-paper ring-1 ring-line p-4 sm:p-5 hover:ring-accent/40 transition-all scroll-mt-24">
                    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between gap-y-2 mb-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="accent">{a.course_title}</Badge>
                        {!a.sub_status && <Badge tone="warning">To submit</Badge>}
                        {a.sub_status === 'pending' && <Badge tone="warning">Submitted</Badge>}
                        {a.sub_status === 'graded' && <Badge tone="success">Graded</Badge>}
                        {a.required_for_next_lesson && <Badge tone="cyan">Gates next</Badge>}
                        {a.required_for_next_module && <Badge tone="warning">Gates next module</Badge>}
                        {a.module_title && <Badge tone="neutral">{a.module_title}</Badge>}
                        {isLocked(a) && <Badge tone="warning">🔒 Locked</Badge>}
                      </div>
                      <div className="text-left sm:ml-auto sm:text-right">
                        {a.due_at && (
                          <p className={`text-xs font-bold ${new Date(a.due_at) < new Date() ? 'text-danger' : 'text-muted'}`}>
                            {new Date(a.due_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                          </p>
                        )}
                        <p className="text-[11px] text-muted">{a.is_scored ? `max ${a.max_score}` : 'no score'} · {a.max_submissions ? `${a.max_submissions} max` : 'unlimited'} submissions</p>
                      </div>
                    </div>
                    <h3 className="font-display font-bold text-base sm:text-lg mb-2 break-words">{a.title}</h3>
                  {a.instructions && (
                    <div className="rounded-xl bg-card ring-1 ring-line p-4 mb-4">
                      <p className="text-xs font-black uppercase tracking-widest text-accent mb-2">Instructions</p>
                      <p className="text-sm text-ink-soft whitespace-pre-wrap break-words"><LatexText text={a.instructions} /></p>
                    </div>
                  )}

                  {!a.sub_status && !isLocked(a) && <AssignmentSubmit assignmentId={a.id} />}

                  {!a.sub_status && isLocked(a) && (
                    <div className="rounded-xl bg-ink/5 ring-1 ring-line p-4">
                      <p className="text-[11px] text-muted">
                        🔒 Locked — this assignment belongs to a module you have not unlocked yet. Finish the previous module first.
                      </p>
                    </div>
                  )}

                  {a.sub_status === 'pending' && (
                    <div className="rounded-2xl bg-amber-500/5 ring-1 ring-amber-500/25 p-4 mt-4">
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
                    <div className="rounded-2xl bg-emerald-500/5 ring-1 ring-emerald-500/25 p-4 mt-4">
                      <p className="text-xs font-black uppercase tracking-widest text-emerald-700 mb-2">Graded ✓</p>
                      {a.score !== null && (
                        <p className="text-sm font-semibold tabular-nums">{a.score}/{a.max_score} ({(a.score / Number(a.max_score || 1)) * 100}%)</p>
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
        </Panel>
      )}

      {/* Tests section */}
      {activeTab !== 'submissions' && (
        <Panel title="Tests & quizzes" subtitle="Take tests and check your scores">
          {quizzes.length === 0 ? (
            <EmptyState icon="🧪" title="No tests available yet" hint="Tests will appear here once your teacher adds them." />
          ) : (
            <div className="space-y-4">
              {quizzes.map((q) => {
                const alreadyTaken = q.passed || q.attempted_at;
                const canTake = testsToTake.some((t) => t.id === q.id);
                return (
                  <div key={q.id} className="rounded-2xl bg-paper ring-1 ring-line p-4 sm:p-5 hover:ring-accent/40 transition-all">
                    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between gap-y-2 mb-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="accent">{q.course_title}</Badge>
                        {q.is_final_exam && <Badge tone="success">Final exam</Badge>}
                        {q.passed && <Badge tone="success">Passed</Badge>}
                        {!q.passed && q.attempted_at && <Badge tone="warning">Attempted</Badge>}
                        {q.required_for_next_module && <Badge tone="warning">Gates next module</Badge>}
                        {q.module_title && <Badge tone="neutral">{q.module_title}</Badge>}
                        {isLocked(q) && <Badge tone="warning">🔒 Locked</Badge>}
                      </div>
                      <div className="text-left sm:ml-auto sm:text-right">
                        <p className="text-[11px] text-muted">
                          {q.is_scored ? `Pass mark ${q.pass_pct}%` : 'No score'}
                          {q.max_attempts ? ` · ${q.max_attempts - (q.attempts_used || 0)} attempt${q.max_attempts - (q.attempts_used || 0) === 1 ? '' : 's'} left` : ''}
                        </p>
                      </div>
                    </div>
                    <h3 className="font-display font-bold text-base sm:text-lg mb-1 break-words">{q.title}</h3>
                    <p className="text-sm text-muted mb-4">
                      {q.questions?.length ? `${q.questions.length} questions` : 'No questions yet'} ·
                      {q.lesson_id ? `Lesson: ${q.lesson_id}` : 'Course-wide'}
                    </p>

                    {alreadyTaken && q.passed && q.score !== null && (
                      <div className="rounded-2xl bg-emerald-500/5 ring-1 ring-emerald-500/25 p-4 mb-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-black uppercase tracking-widest text-emerald-700">Result</span>
                          <span className="font-display font-extrabold text-2xl text-emerald-700 tabular-nums">{q.score}/{q.total}</span>
                        </div>
                        <p className="text-xs text-muted tabular-nums">{Math.round((q.score / q.total) * 100)}% — pass mark {q.pass_pct}%</p>
                        {q.passed && (
                          <Link href="/dashboard#certificates" className="inline-block mt-3 text-xs font-semibold text-emerald-600 underline">Check certificate →</Link>
                        )}
                      </div>
                    )}

                    {alreadyTaken && !q.passed && q.is_scored && (
                      <div className="rounded-2xl bg-amber-500/5 ring-1 ring-amber-500/25 p-4 mb-4">
                        <p className="text-xs font-black uppercase tracking-widest text-amber-700 mb-2">Not passed yet</p>
                        {q.score !== null && (
                          <p className="text-sm text-muted tabular-nums">{q.score}/{q.total} — need {q.pass_pct}% to pass</p>
                        )}
                        {q.max_attempts && (q.max_attempts - (q.attempts_used || 0)) > 0 && (
                          <Link href={`/academy/${q.course_slug}/quiz/${q.id}`} className="inline-block mt-3 text-xs font-semibold text-amber-700 underline">Try again →</Link>
                        )}
                      </div>
                    )}

                    {canTake && !alreadyTaken && q.questions?.length > 0 && !isLocked(q) && (
                      <QuizTaker
                        quizId={q.id}
                        questions={q.questions}
                        passPct={q.pass_pct}
                        scored={q.is_scored}
                        attemptsLeft={q.max_attempts ? q.max_attempts - (q.attempts_used || 0) : null}
                      />
                    )}

                    {isLocked(q) && (
                      <div className="rounded-xl bg-ink/5 ring-1 ring-line p-4">
                        <p className="text-[11px] text-muted">
                          🔒 Locked — this test belongs to a module you have not unlocked yet. Finish the previous module first.
                        </p>
                      </div>
                    )}

                    {!canTake && !alreadyTaken && !isLocked(q) && (
                      <div className="rounded-xl bg-ink/5 ring-1 ring-line p-4">
                        <p className="text-[11px] text-muted">Complete the previous lessons to unlock this test.</p>
                      </div>
                    )}

                    {canTake && !alreadyTaken && !q.questions?.length && (
                      <div className="rounded-xl bg-ink/5 ring-1 ring-line p-4">
                        <p className="text-[11px] text-muted">This test has no questions yet — your teacher has not added them.</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      )}
      </div>
    </AppShell>
  );
}
