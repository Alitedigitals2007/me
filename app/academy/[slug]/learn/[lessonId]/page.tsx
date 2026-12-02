import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import LessonComplete from '@/components/academy/LessonComplete';
import AssignmentSubmit from '@/components/academy/AssignmentSubmit';
import LatexText from '@/components/academy/LatexText';
import getPool from '@/lib/db';
import { getStudent } from '@/lib/student-session';
import { getCourseBySlug, getLesson, getAllLessons, getCurriculum, getEnrollment, isEnrollmentActive, lessonUnlocked, embedVideoUrl, getLessonGates, getModuleUnlockState } from '@/lib/academy';
import AppShell from '@/components/app/AppShell';
import { PageHeader, Panel, Badge, EmptyState, ui } from '@/components/app/UiKit';

function materialHref(url: string): string {
  if (/\.pdf($|\?)/i.test(url) && !url.includes('docs.google.com')) {
    return `https://docs.google.com/viewer?url=${encodeURIComponent(url)}`;
  }
  return url;
}

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string; lessonId: string }> }): Promise<Metadata> {
  const { lessonId } = await params;
  const lesson = await getLesson(Number(lessonId));
  return { title: lesson ? `${lesson.title} · Academy` : 'Lesson · Academy' };
}

export default async function LessonPage({ params }: { params: Promise<{ slug: string; lessonId: string }> }) {
  const { slug, lessonId } = await params;
  const student = await getStudent();
  if (!student) redirect(`/academy/login?next=${encodeURIComponent(`/academy/${slug}/learn/${lessonId}`)}`);

  const course = await getCourseBySlug(slug);
  if (!course) notFound();
  const lesson = await getLesson(Number(lessonId));
  if (!lesson || lesson.course_id !== course.id) notFound();

  const enrollment = await getEnrollment(student.id, course.id);
  const enrolled = isEnrollmentActive(enrollment);
  if (!lessonUnlocked(lesson, enrolled)) redirect(`/academy/${slug}`);

  const [flat, curriculum, { rows: doneRows }, { rows: lessonAssignments }, { rows: lessonQuizzes }] = await Promise.all([
    getAllLessons(course.id),
    getCurriculum(course.id),
    getPool().query('SELECT lesson_id FROM lesson_progress WHERE student_id=$1 AND course_id=$2', [student.id, course.id]),
    getPool().query(
       `SELECT a.id, a.title, a.instructions, a.due_at, a.max_score, a.is_scored, a.max_submissions,
               s.content AS sub_content, s.file_url AS sub_file, s.status AS sub_status,
               s.score, s.feedback, s.submitted_at,
               (SELECT COUNT(*)::int FROM submission_history h WHERE h.submission_id=s.id) AS submissions_used
        FROM assignments a
        LEFT JOIN submissions s ON s.assignment_id=a.id AND s.student_id=$1
        WHERE a.lesson_id=$2 AND a.course_id=$3
        ORDER BY a.id ASC`,
      [student.id, lesson.id, course.id]
    ),
    getPool().query(
       `SELECT q.id, q.title, q.pass_pct, q.is_final_exam, q.is_scored, q.max_attempts, q.time_limit,
               a.score, a.total, a.passed, a.attempted_at,
               (SELECT COUNT(*)::int FROM quiz_attempts qa2 WHERE qa2.quiz_id=q.id AND qa2.student_id=$1) AS attempts_used
        FROM quizzes q
        LEFT JOIN LATERAL (
          SELECT score, total, passed, attempted_at FROM quiz_attempts
          WHERE quiz_id=q.id AND student_id=$1 ORDER BY id DESC LIMIT 1
        ) a ON true
       WHERE q.lesson_id=$2 AND q.course_id=$3
       ORDER BY q.id ASC`,
      [student.id, lesson.id, course.id]
    )
  ]);
  const gateInfo = enrolled ? await getLessonGates(student.id, course.id) : { blocked: new Set<number>(), gates: [] };
  if (gateInfo.blocked.has(lesson.id)) redirect(`/academy/${course.slug}`);
  const moduleState = enrolled ? await getModuleUnlockState(student.id, course.id) : { modules: [], blocked: new Set<number>(), gates: [] };
  if (lesson.module_id && moduleState.blocked.has(Number(lesson.module_id))) {
    redirect(`/academy/${course.slug}#module-${lesson.module_id}`);
  }

  const doneSet = new Set(doneRows.map((r) => r.lesson_id));
  const idx = flat.findIndex((l) => l.id === lesson.id);
  const prev = idx > 0 ? flat[idx - 1] : null;
  const nextCandidate = idx >= 0 && idx < flat.length - 1 ? flat[idx + 1] : null;
  const next = nextCandidate && !gateInfo.blocked.has(nextCandidate.id) && !(nextCandidate.module_id && moduleState.blocked.has(Number(nextCandidate.module_id))) ? nextCandidate : null;
  const openGates = gateInfo.gates.filter((g) => !g.satisfied);

  // If this is the last lesson in its module, determine module-level next step
  const currentModule = lesson.module_id ? curriculum.find((m) => m.id === lesson.module_id) : null;
  const isLastInModule = currentModule && !currentModule.lessons.some((l) => l.order_index > lesson.order_index);
  const moduleItems = currentModule ? moduleState.modules.find((s) => s.id === currentModule.id)?.items : [];
  const moduleLessons = currentModule ? flat.filter((l) => l.module_id === currentModule.id) : [];
  const moduleLessonsDone = moduleLessons.every((l) => doneSet.has(l.id));
  const moduleTest = moduleItems?.find((i) => i.kind === 'quiz' && i.required);
  const moduleAssignment = moduleItems?.find((i) => i.kind === 'assignment' && i.required);
  const showModuleNext = isLastInModule && (moduleTest || moduleAssignment);
  const moduleNextHref = moduleTest
    ? `/academy/${course.slug}/quiz/${moduleTest.id}`
    : moduleAssignment
      ? `/student/assignments#assignment-${moduleAssignment.id}`
      : null;
  const moduleNextLabel = moduleTest ? 'Test' : moduleAssignment ? 'Assignment' : null;

  const video = embedVideoUrl(lesson.video_url);
  const directVideo = /\.(mp4|webm|m3u8)($|\?)/i.test(lesson.video_url);
  const paragraphs = lesson.content ? lesson.content.split(/\n{2,}/) : [];

  return (
    <AppShell user={{ name: student.name }}>
      <div className="space-y-8">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <Link href="/academy" className="hover:text-accent transition-colors">Academy</Link>
          <span className="text-muted/60">/</span>
          <Link href={`/academy/${course.slug}`} className="hover:text-accent transition-colors truncate max-w-48">{course.title}</Link>
          <span className="text-muted/60">/</span>
          <span className="text-ink font-semibold">Lesson {idx + 1}</span>
        </div>

        <PageHeader
          eyebrow={`Lesson ${idx + 1} of ${flat.length}`}
          title={lesson.title}
          subtitle={`${doneSet.size} completed · ${doneSet.size === flat.length && flat.length > 0 ? 'curriculum complete 🎉' : 'keep going'}`}
        />

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Panel bodyClassName="p-0!">
              {video && (
                <div className="aspect-video bg-ink">
                  {directVideo ? (
                    <video src={lesson.video_url} controls controlsList="nodownload noremoteplayback" className="w-full h-full" />
                  ) : (
                    <iframe
                      src={video}
                      title={lesson.title}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture"
                      allowFullScreen
                      referrerPolicy="strict-origin-when-cross-origin"
                    />
                  )}
                </div>
              )}
              <div className="p-6 md:p-8">
                {paragraphs.length > 0 ? (
                  <div className="space-y-4 text-ink-soft leading-relaxed">
                    {paragraphs.map((p, i) => (
                      <p key={i} className="whitespace-pre-wrap break-words"><LatexText text={p} /></p>
                    ))}
                  </div>
                ) : (
                  !video && !lesson.material_url && !lesson.attachment_url && (
                    <EmptyState icon="📄" title="No written content yet" hint="Watch the video or check the materials." />
                  )
                )}

                {lesson.material_url && (
                  <div className="mt-6 rounded-xl bg-paper ring-1 ring-line p-4">
                    <a
                      href={materialHref(lesson.material_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 rounded-full bg-card ring-1 ring-line px-5 py-3 text-sm font-semibold hover:ring-accent/50 transition-all"
                    >
                      📄 {lesson.material_name || 'Open course material'} <span className="text-muted font-normal">(opens in browser)</span>
                    </a>
                  </div>
                )}

                {lesson.attachment_url && (
                  <div className="mt-4 rounded-xl bg-paper ring-1 ring-line p-4">
                    <a
                      href={lesson.attachment_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 rounded-full bg-card ring-1 ring-line px-5 py-3 text-sm font-semibold hover:ring-accent/50 transition-all"
                    >
                      📎 {lesson.attachment_name || 'Download attachment'}
                    </a>
                  </div>
                )}
              </div>
            </Panel>

            <LessonComplete lessonId={lesson.id} initiallyDone={doneSet.has(lesson.id)} />

            {openGates.length > 0 && (
              <div className="rounded-2xl bg-amber-500/10 ring-1 ring-amber-500/30 p-4">
                <p className="text-xs font-black uppercase tracking-widest text-amber-700">Unlock the next lesson</p>
                <ul className="mt-2 space-y-1 text-sm text-amber-900">
                  {openGates.map((g) => (
                    <li key={g.assignmentId}>• {g.title} — needs to be {g.requirement}.</li>
                  ))}
                </ul>
              </div>
            )}

            {enrolled && (lessonAssignments.length > 0 || lessonQuizzes.length > 0) && (
              <div className="space-y-4">
                <p className="text-xs font-black uppercase tracking-widest text-accent">Lesson assignment &amp; test</p>

                {lessonAssignments.map((a) => (
                  <Panel key={`assignment-${a.id}`} title={a.title} subtitle="Assignment">
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                      <Badge tone={a.sub_status === 'graded' ? 'success' : a.sub_status === 'pending' ? 'warning' : 'neutral'}>
                        {a.sub_status === 'graded' ? 'Graded' : a.sub_status === 'pending' ? 'Submitted' : 'Not submitted'}
                      </Badge>
                      <span className="text-xs text-muted ml-auto">
                        {a.due_at ? `Due ${new Date(a.due_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}` : 'No deadline'} · {a.is_scored ? `max ${a.max_score}` : 'no score'}
                        {a.max_submissions ? ` · ${a.submissions_used || 0}/${a.max_submissions} submissions used` : ''}
                      </span>
                    </div>
                    {a.instructions && <p className="text-sm text-muted mb-3 whitespace-pre-wrap break-words"><LatexText text={a.instructions} /></p>}

                    {a.sub_status === 'graded' ? (
                      <div className="rounded-xl bg-emerald-500/10 ring-1 ring-emerald-500/30 p-4">
                        <p className="font-bold text-emerald-700">{a.is_scored ? `Score: ${a.score}/${a.max_score}` : 'Reviewed — no score for this assignment'}</p>
                        {a.feedback && <p className="text-sm text-ink-soft mt-1 break-words whitespace-pre-wrap">Feedback: {a.feedback}</p>}
                      </div>
                    ) : a.sub_status === 'pending' ? (
                      <div className="rounded-xl bg-paper ring-1 ring-line p-4">
                        <p className="text-sm font-semibold">Your submission:</p>
                        {a.sub_content && <p className="text-sm text-ink-soft mt-1 whitespace-pre-wrap break-words">{a.sub_content}</p>}
                        {a.sub_file && (
                          <a href={a.sub_file} target="_blank" rel="noopener noreferrer" className="text-sm text-accent font-semibold underline mt-1 inline-block">📎 Attached file</a>
                        )}
                        <p className="text-xs text-muted mt-2">
                          {a.max_submissions && (a.submissions_used || 0) >= a.max_submissions
                            ? `All ${a.max_submissions} submissions used — waiting for review.`
                            : 'Waiting for review — every resubmission is saved.'}
                        </p>
                        {(!a.max_submissions || (a.submissions_used || 0) < a.max_submissions) && (
                          <AssignmentSubmit assignmentId={a.id} initialContent={a.sub_content || ''} initialFileUrl={a.sub_file || ''} />
                        )}
                      </div>
                    ) : (
                      <AssignmentSubmit assignmentId={a.id} />
                    )}
                  </Panel>
                ))}

                {lessonQuizzes.map((q) => (
                  <Panel key={`quiz-${q.id}`} title={q.title} subtitle={q.is_final_exam ? 'Final exam' : 'Test'}>
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                      <Badge tone="cyan">{q.is_final_exam ? 'Final exam' : 'Test'}</Badge>
                      {q.passed !== null && q.passed !== undefined && (
                        <Badge tone={q.passed ? 'success' : 'warning'}>{q.passed ? 'Passed' : 'Retry'}</Badge>
                      )}
                      <span className="text-xs text-muted ml-auto">
                        {q.is_scored ? `Pass mark ${q.pass_pct}%` : 'No score — complete it'}
                        {q.max_attempts ? ` · ${q.attempts_used || 0}/${q.max_attempts} attempts used` : ''}
                        {q.time_limit ? ` · ${q.time_limit} min timer` : ''}
                      </span>
                    </div>
                    {q.attempted_at ? (
                      <p className="text-sm text-muted mb-3">
                        Last attempt: <b className="tabular-nums">{q.score}/{q.total}</b> ({q.total ? Math.round((q.score / q.total) * 100) : 0}%) · {new Date(q.attempted_at).toLocaleDateString('en-GB')}
                      </p>
                    ) : (
                      <p className="text-sm text-muted mb-3">You have not taken this test yet.</p>
                    )}
                     {q.max_attempts && (q.attempts_used || 0) >= q.max_attempts ? (
                      <span className="inline-block text-sm font-semibold text-muted">No attempts left</span>
                    ) : (
                      <Link href={`/academy/${course.slug}/quiz/${q.id}`} className={ui.btn}>
                        {q.attempted_at ? 'Retake test' : 'Take test'} →
                      </Link>
                    )}
                  </Panel>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              {prev ? (
                <Link href={`/academy/${course.slug}/learn/${prev.id}`} className="rounded-full bg-card ring-1 ring-line px-5 py-2.5 text-sm font-semibold hover:ring-accent/50 transition-all truncate max-w-44">
                  ← {prev.title}
                </Link>
              ) : <span />}
              {showModuleNext && moduleNextHref ? (
                moduleLessonsDone ? (
                  <Link href={moduleNextHref} className="rounded-full bg-card ring-1 ring-line px-5 py-2.5 text-sm font-semibold hover:ring-accent/50 transition-all text-right truncate max-w-44">
                    {moduleNextLabel} →
                  </Link>
                ) : (
                  <span className="rounded-full bg-amber-500/10 ring-1 ring-amber-500/30 text-amber-800 px-5 py-2.5 text-sm font-semibold text-right">
                    Complete all module lessons to unlock {moduleNextLabel?.toLowerCase()}
                  </span>
                )
              ) : next ? (
                <Link href={`/academy/${course.slug}/learn/${next.id}`} className="rounded-full bg-card ring-1 ring-line px-5 py-2.5 text-sm font-semibold hover:ring-accent/50 transition-all text-right truncate max-w-44">
                  {next.title} →
                </Link>
              ) : nextCandidate ? (
                <span className="rounded-full bg-amber-500/10 ring-1 ring-amber-500/30 text-amber-800 px-5 py-2.5 text-sm font-semibold text-right">
                  {nextCandidate.title} — locked until the required assignment is done
                </span>
              ) : (
                <Link href="/dashboard" className={ui.btn}>
                  Back to dashboard
                </Link>
              )}
            </div>
          </div>

          <aside className="lg:col-span-1">
            <div className="lg:sticky lg:top-24">
              <Panel title="Curriculum" bodyClassName="p-4!">
                <div className="flex items-center justify-between mb-2 px-1">
                  <p className="text-xs text-muted tabular-nums">{doneSet.size}/{flat.length} done</p>
                  <p className="text-xs font-bold text-accent tabular-nums">{flat.length ? Math.round((doneSet.size / flat.length) * 100) : 0}%</p>
                </div>
                <div className="h-2 rounded-full bg-ink/10 overflow-hidden mb-4">
                  <div
                    className="h-full bg-gradient-to-r from-accent to-cyan-accent transition-all"
                    style={{ width: `${flat.length ? Math.round((doneSet.size / flat.length) * 100) : 0}%` }}
                  />
                </div>
                <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-1">
                  {curriculum.map((m) => {
                    const state = moduleState.modules.find((s) => s.id === m.id);
                    return (
                      <div key={m.id}>
                        <p className="text-[11px] font-black uppercase tracking-wider text-muted mb-1.5 px-1">{m.title}</p>
                        <div className="space-y-1">
                          {m.lessons.map((l) => {
                            const current = l.id === lesson.id;
                            const isDone = doneSet.has(l.id);
                            const isLocked = gateInfo.blocked.has(l.id) || !!(l.module_id && moduleState.blocked.has(Number(l.module_id)));
                            return (
                              <Link
                                key={l.id}
                                href={`/academy/${course.slug}/learn/${l.id}`}
                                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                                  current ? 'bg-accent text-white' : isDone ? 'text-emerald-600 hover:bg-ink/5' : 'text-ink-soft hover:bg-ink/5'
                                }`}
                              >
                                <span>{isDone ? '✓' : isLocked ? '🔒' : current ? '▶' : '○'}</span>
                                <span className="truncate">{l.title}</span>
                              </Link>
                            );
                          })}
                          {state && state.items.length > 0 && (
                            <>
                              {state.items.map((item) => {
                                const itemLocked = !moduleLessonsDone || !item.satisfied;
                                const href = item.kind === 'quiz'
                                  ? `/academy/${course.slug}/quiz/${item.id}`
                                  : `/student/assignments#assignment-${item.id}`;
                                return itemLocked ? (
                                  <div key={`${item.kind}-${item.id}`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-muted opacity-70">
                                    <span>{item.kind === 'quiz' ? '🧪' : '📝'}</span>
                                    <span className="truncate">{item.title}</span>
                                    <span className="ml-auto text-[10px]">Complete lessons first</span>
                                  </div>
                                ) : (
                                  <Link key={`${item.kind}-${item.id}`} href={href} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-ink-soft hover:bg-ink/5 transition-colors">
                                    <span>{item.kind === 'quiz' ? '🧪' : '📝'}</span>
                                    <span className="truncate">{item.title}</span>
                                  </Link>
                                );
                              })}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Panel>
            </div>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
