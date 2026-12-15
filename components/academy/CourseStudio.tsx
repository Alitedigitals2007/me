'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import ImageUploader from '@/components/admin/ImageUploader';
import BulkQuestionImport from '@/components/academy/BulkQuestionImport';
import AnimatedCourseText, { COURSE_TEXT_ANIMATIONS } from '@/components/academy/AnimatedCourseText';
import LatexText from '@/components/academy/LatexText';
import LatexTemplates from '@/components/academy/LatexTemplates';

interface Course {
  id: number; title: string; slug: string; description: string; price: string; status: string;
  delivery: string; level: string; duration: string; image_url: string; link: string; order_index: number;
  animation_text: string; text_animation: string; animation_speed: number;
}

const FX_LABELS: Record<string, string> = {
  none: 'None',
  gradient: 'Gradient shimmer',
  typewriter: 'Typewriter',
  rise: 'Words rise',
  stagger: 'Words fade in',
  glitch: 'Glitch'
};
interface Lesson {
  id: number; title: string; content: string; video_url: string; material_url: string;
  material_name: string; order_index: number; is_free_preview: boolean; module_id: number | null; attachment_url: string; attachment_name: string;
}
interface Mod { id: number; title: string; order_index: number; lessons: Lesson[] }
interface Assignment {
  id: number; lesson_id: number | null; module_id: number | null; title: string; instructions: string; due_at: string | null;
  max_score: number; is_scored: boolean; max_submissions: number; required_for_next_lesson: boolean;
  required_for_next_module: boolean;
}
interface Question { id: number; question: string; options: string[]; correct_index: number }
interface Quiz {
  id: number; lesson_id: number | null; module_id: number | null; is_final_exam: boolean; title: string; pass_pct: number;
  is_scored: boolean; max_attempts: number; questions: Question[]; time_limit: number; required_for_next_module: boolean;
}
interface ClassSession { id: number; title: string; starts_at: string; join_url: string; recording_url: string }

const input = 'rounded-xl bg-paper ring-1 ring-line px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-accent w-full';
const btn = 'px-5 py-2.5 rounded-full text-sm font-semibold bg-gradient-cta text-white disabled:opacity-60';
const btnGhost = 'px-5 py-2.5 rounded-full text-sm font-semibold ring-1 ring-line hover:ring-accent/50';
type FieldEl = HTMLTextAreaElement | HTMLInputElement;
const fieldRef = (slot: { current: FieldEl | null }) => (el: FieldEl | null) => { slot.current = el; };

export default function CourseStudio({
  course, modules, assignments, quizzes, sessions
}: {
  course: Course; modules: Mod[]; assignments: Assignment[]; quizzes: Quiz[]; sessions: ClassSession[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<'basics' | 'appearance' | 'curriculum' | 'assignments' | 'quizzes' | 'classes'>('curriculum');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editingLesson, setEditingLesson] = useState<number | null>(null);
  const [expandedQuiz, setExpandedQuiz] = useState<number | null>(null);
  const descRef = useRef<FieldEl | null>(null);
  const assignRef = useRef<FieldEl | null>(null);
  const questionRef = useRef<FieldEl | null>(null);

  async function call(entity: string, method: 'POST' | 'PATCH' | 'DELETE', body: Record<string, unknown> | null, id?: number) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/academy/${entity}${id ? `/${id}` : ''}`, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401) { window.location.href = '/login?next=/admin'; return false; }
      if (!res.ok) { setError(data?.error || 'Action failed'); return false; }
      router.refresh();
      return true;
    } catch {
      setError('Action failed');
      return false;
    } finally {
      setBusy(false);
    }
  }

  // --- Basics form ---
  const [basics, setBasics] = useState({
    title: course.title, slug: course.slug, description: course.description, price: String(course.price),
    status: course.status, delivery: course.delivery, level: course.level, duration: course.duration,
    image_url: course.image_url, link: course.link, order_index: course.order_index
  });

  const [fx, setFx] = useState({
    animation_text: course.animation_text || '',
    text_animation: course.text_animation || 'none',
    animation_speed: String(course.animation_speed || 1)
  });

  // --- New item forms ---
  const [newModule, setNewModule] = useState('');
  const [lessonForm, setLessonForm] = useState({ module_id: 0, title: '', content: '', video_url: '', material_url: '', material_name: '', order_index: 0, is_free_preview: false, attachment_url: '', attachment_name: '' });
  const [assignForm, setAssignForm] = useState({
    title: '', instructions: '', due_at: '', max_score: 100, lesson_id: 0, module_id: 0,
    is_scored: true, max_submissions: 0, required_for_next_lesson: false, required_for_next_module: false
  });
  const [quizForm, setQuizForm] = useState({
    title: '', pass_pct: 60, lesson_id: 0, module_id: 0, is_final_exam: false, is_scored: true,
    max_attempts: 0, time_limit: 0, required_for_next_module: false
  });
  const [qForm, setQForm] = useState({ question: '', o1: '', o2: '', o3: '', o4: '', correct: 0 });
  const [classForm, setClassForm] = useState({ title: '', starts_at: '', join_url: '', recording_url: '' });

  const allLessons = modules.flatMap((m) => m.lessons);
  const lessonTitle = (id: number | null) => (id ? allLessons.find((l) => l.id === id)?.title : null);
  const moduleTitle = (id: number | null) => (id ? modules.find((m) => m.id === id)?.title : null);

  const TABS: [typeof tab, string][] = [
    ['curriculum', 'Curriculum'],
    ['basics', 'Basics'],
    ['appearance', 'Text FX'],
    ['assignments', 'Assignments'],
    ['quizzes', 'Quizzes'],
    ['classes', 'Live classes']
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition-all ${tab === key ? 'bg-accent text-white shadow-[0_4px_12px_rgba(79,70,229,0.3)]' : 'bg-card ring-1 ring-line hover:ring-accent/50'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-danger">{error}</p>}

      {tab === 'basics' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await call('courses', 'PATCH', { ...basics, price: Number(basics.price) || 0 }, course.id);
            if (ok) setBasics((b) => ({ ...b }));
          }}
          className="rounded-2xl bg-card ring-1 ring-line p-5 space-y-3 max-w-2xl"
        >
          <div className="grid sm:grid-cols-2 gap-3">
            <input className={input} value={basics.title} onChange={(e) => setBasics({ ...basics, title: e.target.value })} placeholder="Title" required />
            <input className={input} value={basics.slug} onChange={(e) => setBasics({ ...basics, slug: e.target.value })} placeholder="slug-url" />
            <input className={input} type="number" min={0} step="100" value={basics.price} onChange={(e) => setBasics({ ...basics, price: e.target.value })} placeholder="Price (0 = free)" />
            <input className={input} value={basics.level} onChange={(e) => setBasics({ ...basics, level: e.target.value })} placeholder="Level (e.g. Beginner)" />
            <input className={input} value={basics.duration} onChange={(e) => setBasics({ ...basics, duration: e.target.value })} placeholder="Duration (e.g. 6 weeks)" />
            <input className={input} type="number" value={basics.order_index} onChange={(e) => setBasics({ ...basics, order_index: Number(e.target.value) || 0 })} placeholder="Sort order" />
            <select className={input} value={basics.status} onChange={(e) => setBasics({ ...basics, status: e.target.value })}>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
            <select className={input} value={basics.delivery} onChange={(e) => setBasics({ ...basics, delivery: e.target.value })}>
              <option value="internal">Hosted here</option>
              <option value="external">External link</option>
            </select>
            {basics.delivery === 'external' && (
              <input className={input} value={basics.link} onChange={(e) => setBasics({ ...basics, link: e.target.value })} placeholder="External course URL" />
            )}
            <div className="sm:col-span-2">
              <ImageUploader label="Course image" folder="courses" value={basics.image_url} onChange={(url) => setBasics((b) => ({ ...b, image_url: url }))} />
            </div>
          </div>
          <textarea ref={fieldRef(descRef)} className={`${input} h-24`} value={basics.description} onChange={(e) => setBasics({ ...basics, description: e.target.value })} placeholder="Description" />
          <LatexTemplates textareaRef={descRef} onValueChange={(v) => setBasics((b) => ({ ...b, description: v }))} />
          <p className="text-[11px] text-muted">Descriptions can contain LaTeX maths, e.g. <code>$\pi &gt; 3$</code>.</p>
          <button className={btn} disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        </form>
      )}

      {tab === 'appearance' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await call(
              'courses',
              'PATCH',
              {
                animation_text: fx.animation_text,
                text_animation: fx.text_animation,
                animation_speed: Number(fx.animation_speed) || 1
              },
              course.id
            );
          }}
          className="grid lg:grid-cols-2 gap-5 items-start"
        >
          <div className="rounded-2xl bg-card ring-1 ring-line p-5 space-y-3">
            <div>
              <p className="text-xs font-black uppercase tracking-widest text-accent">Course text animation</p>
              <p className="text-xs text-muted mt-1">
                Pick how course titles animate on the academy list and course page. On the course page, you can add a custom line to animate above the title.
              </p>
            </div>
            <label className="text-xs font-semibold text-ink-soft block">
              Text to animate
              <input
                className={`${input} mt-1`}
                value={fx.animation_text}
                onChange={(e) => setFx({ ...fx, animation_text: e.target.value })}
                placeholder="Leave empty to animate the course title"
                maxLength={120}
              />
            </label>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-xs font-semibold text-ink-soft">
                Animation
                <select
                  className={`${input} mt-1`}
                  value={fx.text_animation}
                  onChange={(e) => setFx({ ...fx, text_animation: e.target.value })}
                >
                  {COURSE_TEXT_ANIMATIONS.map((animation) => (
                    <option key={animation} value={animation}>{FX_LABELS[animation] || animation}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-ink-soft">
                Speed
                <select
                  className={`${input} mt-1`}
                  value={fx.animation_speed}
                  onChange={(e) => setFx({ ...fx, animation_speed: e.target.value })}
                >
                  <option value="1">Normal</option>
                  <option value="2">Fast</option>
                  <option value="3">Very fast</option>
                </select>
              </label>
            </div>
            <button className={btn} disabled={busy}>{busy ? 'Saving…' : 'Save animation'}</button>
          </div>

          <div className="rounded-2xl bg-card ring-1 ring-line p-5">
            <p className="text-xs font-black uppercase tracking-widest text-accent">Live preview</p>
            <div className="mt-4 rounded-2xl bg-gradient-to-br from-accent/[0.08] via-card to-cyan-accent/[0.06] ring-1 ring-line p-6 min-h-44 flex flex-col justify-center overflow-hidden">
              <span className="text-[11px] font-black uppercase tracking-widest text-accent mb-2">Preview</span>
              <h3 className="font-display font-extrabold uppercase text-2xl md:text-3xl leading-tight break-words">
                <AnimatedCourseText
                  key={`${fx.text_animation}-${fx.animation_text}-${fx.animation_speed}`}
                  text={fx.animation_text.trim() || course.title}
                  animation={fx.text_animation}
                  speed={Number(fx.animation_speed)}
                />
              </h3>
              {fx.animation_text.trim() && (
                <p className="font-display font-bold uppercase text-base mt-2 text-ink-soft/80 break-words">
                  {course.title}
                </p>
              )}
              <p className="text-xs text-muted mt-3">
                {fx.animation_text.trim()
                  ? 'This line appears above the course title.'
                  : 'The course title itself animates with this style.'}
              </p>
            </div>
          </div>
        </form>
      )}

      {tab === 'curriculum' && (
        <div className="space-y-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await call('modules', 'POST', { course_id: course.id, title: newModule, order_index: modules.length })) setNewModule('');
            }}
            className="flex gap-2 max-w-xl"
          >
            <input className={input} value={newModule} onChange={(e) => setNewModule(e.target.value)} placeholder="New module / section title" required />
            <button className={btn} disabled={busy}>+ Add module</button>
          </form>

          <LessonForm
            busy={busy}
            form={lessonForm}
            setForm={setLessonForm}
            modules={modules}
            onSubmit={async () => {
              const { module_id, ...rest } = lessonForm;
              if (await call('lessons', 'POST', { ...rest, course_id: course.id, module_id: module_id || null })) {
                setLessonForm({ module_id: lessonForm.module_id, title: '', content: '', video_url: '', material_url: '', material_name: '', order_index: 0, is_free_preview: false, attachment_url: '', attachment_name: '' });
              }
            }}
          />

          {allLessons.length === 0 && modules.length === 0 && (
            <p className="text-sm text-muted rounded-2xl bg-card ring-1 ring-line p-6">No content yet — add a module and lessons above.</p>
          )}

          {modules.map((m) => {
            const moduleQuizzes = quizzes.filter((q) => q.module_id === m.id);
            const moduleAssignments = assignments.filter((a) => a.module_id === m.id);
            const prerequisites = [
              ...moduleQuizzes.filter((q) => q.required_for_next_module).map((q) => `pass “${q.title}”`),
              ...moduleAssignments.filter((a) => a.required_for_next_module).map((a) => `submit “${a.title}”`)
            ];
            return (
            <div key={m.id} className="rounded-2xl bg-card ring-1 ring-line p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="font-display font-bold uppercase text-sm text-accent">{m.title}</p>
                {m.id > 0 && (
                  <AdminApiButtonMini url={`/api/admin/academy/modules/${m.id}`} method="DELETE" label="Delete module" confirmText="Delete module (lessons stay, ungrouped)?" busy={busy} />
                )}
              </div>
              <div className="mt-3 space-y-2">
                {m.lessons.map((l) => (
                  <div key={l.id} className="rounded-xl bg-paper ring-1 ring-line p-3">
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-muted font-mono">#{l.order_index}</span>
                      <span className="text-sm font-semibold flex-1 min-w-0 truncate">{l.title}</span>
                      {l.is_free_preview && <span className="text-[10px] font-black uppercase text-emerald-600 bg-emerald-500/10 px-2 py-0.5 rounded-full">Free</span>}
                      {l.video_url && <span className="text-xs">🎬</span>}
                      {l.material_url && <span className="text-xs">📄</span>}
                      <button onClick={() => setEditingLesson(editingLesson === l.id ? null : l.id)} className="text-xs font-semibold text-accent">{editingLesson === l.id ? 'Close' : 'Edit'}</button>
                      <AdminApiButtonMini url={`/api/admin/academy/lessons/${l.id}`} method="DELETE" label="✕" confirmText="Delete this lesson?" busy={busy} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 pl-7">
                      {assignments.filter((a) => a.lesson_id === l.id).map((a) => (
                        <span key={`a-${a.id}`} className="text-[10px] font-black uppercase text-amber-600 bg-amber-500/10 px-2 py-0.5 rounded-full">📝 {a.title}</span>
                      ))}
                      {quizzes.filter((q) => q.lesson_id === l.id).map((q) => (
                        <span key={`q-${q.id}`} className="text-[10px] font-black uppercase text-cyan-700 bg-cyan-500/10 px-2 py-0.5 rounded-full">🧪 {q.title}</span>
                      ))}
                      <button
                        onClick={() => { setTab('assignments'); setAssignForm((f) => ({ ...f, lesson_id: l.id })); }}
                        className="text-[11px] font-semibold text-amber-700 hover:underline"
                      >
                        + Assignment
                      </button>
                      <button
                        onClick={() => { setTab('quizzes'); setQuizForm((f) => ({ ...f, lesson_id: l.id })); }}
                        className="text-[11px] font-semibold text-cyan-700 hover:underline"
                      >
                        + Test
                      </button>
                    </div>
                    {editingLesson === l.id && (
                      <InlineLessonEdit
                        lesson={l}
                        modules={modules}
                        busy={busy}
                        onSave={async (f) => {
                          const ok = await call('lessons', 'PATCH', {
                            title: f.title, content: f.content, video_url: f.video_url, material_url: f.material_url,
                            material_name: f.material_name, order_index: Number(f.order_index) || 0,
                            is_free_preview: f.is_free_preview, module_id: f.module_id || null,
                            attachment_url: f.attachment_url, attachment_name: f.attachment_name
                          }, l.id);
                          if (ok) setEditingLesson(null);
                        }}
                      />
                    )}
                  </div>
                ))}
                {m.lessons.length === 0 && <p className="text-xs text-muted">No lessons in this module yet.</p>}
              </div>

              {m.id > 0 && (
                <div className="mt-4 rounded-xl bg-paper ring-1 ring-line p-3 space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-widest text-muted">Module test & assignment</p>
                  <p className="text-[11px] text-muted">
                    A module can end with its own test and assignment. Mark either one as a prerequisite to lock the next module until students finish it.
                  </p>

                  {moduleQuizzes.length === 0 && moduleAssignments.length === 0 && (
                    <p className="text-xs text-muted">Nothing attached to this module yet.</p>
                  )}

                  {moduleQuizzes.map((q) => (
                    <div key={`mq-${q.id}`} className="flex flex-wrap items-center gap-2 rounded-lg bg-card ring-1 ring-line px-3 py-2">
                      <span className="text-xs font-semibold">🧪 {q.title}</span>
                      <span className="text-[10px] text-muted">{q.questions.length} questions · pass {q.pass_pct}%</span>
                      <button
                        onClick={() => call('quizzes', 'PATCH', { required_for_next_module: !q.required_for_next_module }, q.id)}
                        className={`ml-auto text-[10px] font-black uppercase px-2 py-1 rounded-full ${
                          q.required_for_next_module
                            ? 'bg-amber-500/15 text-amber-700 ring-1 ring-amber-500/30'
                            : 'bg-ink/5 text-muted ring-1 ring-line'
                        }`}
                      >
                        {q.required_for_next_module ? '✓ Prerequisite' : 'Make prerequisite'}
                      </button>
                    </div>
                  ))}

                  {moduleAssignments.map((a) => (
                    <div key={`ma-${a.id}`} className="flex flex-wrap items-center gap-2 rounded-lg bg-card ring-1 ring-line px-3 py-2">
                      <span className="text-xs font-semibold">📝 {a.title}</span>
                      <span className="text-[10px] text-muted">{a.is_scored ? `max ${a.max_score}` : 'no score'}</span>
                      <button
                        onClick={() => call('assignments', 'PATCH', { required_for_next_module: !a.required_for_next_module }, a.id)}
                        className={`ml-auto text-[10px] font-black uppercase px-2 py-1 rounded-full ${
                          a.required_for_next_module
                            ? 'bg-amber-500/15 text-amber-700 ring-1 ring-amber-500/30'
                            : 'bg-ink/5 text-muted ring-1 ring-line'
                        }`}
                      >
                        {a.required_for_next_module ? '✓ Prerequisite' : 'Make prerequisite'}
                      </button>
                    </div>
                  ))}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      onClick={() => { setTab('quizzes'); setQuizForm((f) => ({ ...f, module_id: m.id, lesson_id: 0 })); }}
                      className="text-[11px] font-semibold text-cyan-700 hover:underline"
                    >
                      + Module test
                    </button>
                    <button
                      onClick={() => { setTab('assignments'); setAssignForm((f) => ({ ...f, module_id: m.id, lesson_id: 0 })); }}
                      className="text-[11px] font-semibold text-amber-700 hover:underline"
                    >
                      + Module assignment
                    </button>
                  </div>

                  <p className="text-[11px] font-semibold text-ink-soft">
                    Next module unlocks when: {prerequisites.length ? prerequisites.join(' + ') : 'nothing required (always open)'}
                  </p>
                </div>
              )}
            </div>
            );
          })}
        </div>
      )}

      {tab === 'assignments' && (
        <div className="space-y-5 max-w-3xl">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await call('assignments', 'POST', {
                course_id: course.id, ...assignForm, lesson_id: assignForm.lesson_id || null,
                module_id: assignForm.module_id || null,
                due_at: assignForm.due_at || '', max_score: Number(assignForm.max_score) || 100,
                max_submissions: Number(assignForm.max_submissions) || 0
              })) {
                setAssignForm({ title: '', instructions: '', due_at: '', max_score: 100, lesson_id: 0, module_id: 0, is_scored: true, max_submissions: 0, required_for_next_lesson: false, required_for_next_module: false });
              }
            }}
            className="rounded-2xl bg-card ring-1 ring-line p-5 space-y-3"
          >
            <p className="text-xs font-black uppercase tracking-widest text-accent">New assignment</p>
            <input className={input} value={assignForm.title} onChange={(e) => setAssignForm({ ...assignForm, title: e.target.value })} placeholder="Title" required />
            <select className={input} value={assignForm.lesson_id} onChange={(e) => setAssignForm({ ...assignForm, lesson_id: Number(e.target.value) })}>
              <option value={0}>Course-wide (not linked to a lesson)</option>
              {allLessons.map((l) => <option key={l.id} value={l.id}>Lesson: {l.title}</option>)}
            </select>
            <select className={input} value={assignForm.module_id} onChange={(e) => setAssignForm({ ...assignForm, module_id: Number(e.target.value) })}>
              <option value={0}>No module (not attached to a module)</option>
              {modules.filter((m) => m.id > 0).map((m) => <option key={m.id} value={m.id}>Module: {m.title}</option>)}
            </select>
            <textarea ref={fieldRef(assignRef)} className={`${input} h-24`} value={assignForm.instructions} onChange={(e) => setAssignForm({ ...assignForm, instructions: e.target.value })} placeholder="Instructions — what should students submit?" />
            <LatexTemplates textareaRef={assignRef} onValueChange={(v) => setAssignForm((f) => ({ ...f, instructions: v }))} />
            <p className="text-[11px] text-muted">LaTeX works here too, e.g. <code>$E = mc^2$</code>.</p>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-xs text-muted">Deadline
                <input className={`${input} mt-1`} type="datetime-local" value={assignForm.due_at} onChange={(e) => setAssignForm({ ...assignForm, due_at: e.target.value })} />
              </label>
              {assignForm.is_scored && (
                <label className="text-xs text-muted">Max score
                  <input className={`${input} mt-1`} type="number" min={1} value={assignForm.max_score} onChange={(e) => setAssignForm({ ...assignForm, max_score: Number(e.target.value) || 100 })} />
                </label>
              )}
              <label className="text-xs text-muted">Max submissions (0 = unlimited)
                <input className={`${input} mt-1`} type="number" min={0} value={assignForm.max_submissions} onChange={(e) => setAssignForm({ ...assignForm, max_submissions: Number(e.target.value) || 0 })} />
              </label>
            </div>
            <div className="space-y-2 rounded-xl bg-paper ring-1 ring-line p-3">
              <label className="flex items-start gap-2 text-xs text-muted">
                <input type="checkbox" checked={assignForm.is_scored} onChange={(e) => setAssignForm({ ...assignForm, is_scored: e.target.checked })} className="accent-accent mt-0.5" />
                <span><b className="text-ink-soft">This assignment has marks</b> — admin gives a score. Turn off for practice work that only needs a review.</span>
              </label>
              <label className="flex items-start gap-2 text-xs text-muted">
                <input type="checkbox" checked={assignForm.required_for_next_lesson} onChange={(e) => setAssignForm({ ...assignForm, required_for_next_lesson: e.target.checked })} className="accent-accent mt-0.5" />
                <span><b className="text-ink-soft">Required to unlock the next lesson</b> — link this assignment to a lesson above. All later lessons stay locked until it is reviewed (scored work needs at least 60%).</span>
              </label>
              <label className="flex items-start gap-2 text-xs text-muted">
                <input type="checkbox" checked={assignForm.required_for_next_module} onChange={(e) => setAssignForm({ ...assignForm, required_for_next_module: e.target.checked })} className="accent-accent mt-0.5" />
                <span><b className="text-ink-soft">Required to unlock the next module</b> — link it to a module above. The next module stays locked until students submit this assignment.</span>
              </label>
            </div>
            <button className={btn} disabled={busy}>+ Add assignment</button>
          </form>

          {assignments.length === 0 && <p className="text-sm text-muted">No assignments yet.</p>}
          {assignments.map((a) => (
            <div key={a.id} className="rounded-2xl bg-card ring-1 ring-line p-5">
              <div className="flex items-center gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{a.title}</p>
                  <p className="text-xs text-muted">
                    {a.module_id && moduleTitle(a.module_id) ? `Module: ${moduleTitle(a.module_id)} · ` : ''}
                    {a.lesson_id && lessonTitle(a.lesson_id) ? `${lessonTitle(a.lesson_id)} · ` : a.module_id ? '' : 'Course-wide · '}
                    {a.due_at ? `Due ${new Date(a.due_at).toLocaleString('en-GB')}` : 'No deadline'} · {a.is_scored ? `max ${a.max_score}` : 'no score'} · {a.max_submissions ? `${a.max_submissions} submission${a.max_submissions === 1 ? '' : 's'} max` : 'unlimited submissions'}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${a.is_scored ? 'bg-accent/10 text-accent' : 'bg-ink/5 text-muted'}`}>{a.is_scored ? 'Scored' : 'Unscored'}</span>
                    {a.required_for_next_lesson && <span className="text-[10px] font-black uppercase text-amber-700 bg-amber-500/10 px-2 py-0.5 rounded-full">Gates next lesson</span>}
                    {a.required_for_next_module && <span className="text-[10px] font-black uppercase text-amber-700 bg-amber-500/10 px-2 py-0.5 rounded-full">Gates next module</span>}
                  </div>
                </div>
                <div className="ml-auto">
                  <AdminApiButtonMini url={`/api/admin/academy/assignments/${a.id}`} method="DELETE" label="Delete" confirmText="Delete assignment and its submissions?" busy={busy} />
                </div>
              </div>
              {a.instructions && <p className="text-sm text-muted mt-2 whitespace-pre-wrap break-words">{a.instructions}</p>}
              <AssignmentSettings
                key={`${a.id}-${a.is_scored}-${a.max_score}-${a.max_submissions}-${a.required_for_next_lesson}-${a.module_id}-${a.required_for_next_module}`}
                assignment={a}
                modules={modules}
                busy={busy}
                onSave={async (patch) => { await call('assignments', 'PATCH', patch, a.id); }}
              />
            </div>
          ))}
        </div>
      )}

      {tab === 'quizzes' && (
        <div className="space-y-5 max-w-3xl">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await call('quizzes', 'POST', {
                course_id: course.id,
                title: quizForm.title,
                pass_pct: Number(quizForm.pass_pct) || 60,
                lesson_id: quizForm.lesson_id || null,
                module_id: quizForm.module_id || null,
                is_final_exam: quizForm.is_final_exam,
                is_scored: quizForm.is_scored,
                max_attempts: Number(quizForm.max_attempts) || 0,
                time_limit: Number(quizForm.time_limit) || 0,
                required_for_next_module: quizForm.required_for_next_module
              })) {
                setQuizForm({ title: '', pass_pct: 60, lesson_id: 0, module_id: 0, is_final_exam: false, is_scored: true, max_attempts: 0, time_limit: 0, required_for_next_module: false });
              }
            }}
            className="rounded-2xl bg-card ring-1 ring-line p-5 space-y-3"
          >
            <p className="text-xs font-black uppercase tracking-widest text-accent">New test / quiz</p>
            <label className="text-xs text-muted block">Quiz title
              <input className={`${input} mt-1`} value={quizForm.title} onChange={(e) => setQuizForm({ ...quizForm, title: e.target.value })} placeholder="e.g. Final exam" required />
            </label>
            <div className="grid sm:grid-cols-2 gap-3">
              {quizForm.is_scored && (
                <label className="text-xs text-muted">Pass %
                  <input className={`${input} mt-1`} type="number" min={1} max={100} value={quizForm.pass_pct} onChange={(e) => setQuizForm({ ...quizForm, pass_pct: Number(e.target.value) || 60 })} />
                </label>
              )}
              <label className="text-xs text-muted">Attempts allowed (0 = unlimited)
                <input className={`${input} mt-1`} type="number" min={0} value={quizForm.max_attempts} onChange={(e) => setQuizForm({ ...quizForm, max_attempts: Number(e.target.value) || 0 })} />
              </label>
              <label className="text-xs text-muted">Time limit (minutes, 0 = no timer)
                <input className={`${input} mt-1`} type="number" min={0} value={quizForm.time_limit} onChange={(e) => setQuizForm({ ...quizForm, time_limit: Number(e.target.value) || 0 })} />
              </label>
            </div>
            <select className={input} value={quizForm.lesson_id} onChange={(e) => setQuizForm({ ...quizForm, lesson_id: Number(e.target.value) })}>
              <option value={0}>Course-wide (not linked to a lesson)</option>
              {allLessons.map((l) => <option key={l.id} value={l.id}>Lesson: {l.title}</option>)}
            </select>
            <select className={input} value={quizForm.module_id} onChange={(e) => setQuizForm({ ...quizForm, module_id: Number(e.target.value) })}>
              <option value={0}>No module (not attached to a module)</option>
              {modules.filter((m) => m.id > 0).map((m) => <option key={m.id} value={m.id}>Module: {m.title}</option>)}
            </select>
            <div className="space-y-2 rounded-xl bg-paper ring-1 ring-line p-3">
              <label className="flex items-start gap-2 text-xs text-muted">
                <input type="checkbox" checked={quizForm.is_scored} onChange={(e) => setQuizForm({ ...quizForm, is_scored: e.target.checked })} className="accent-accent mt-0.5" />
                <span><b className="text-ink-soft">This test has marks</b> — answers are scored and students need the pass % to complete it. Turn off for practice tests that only need completing.</span>
              </label>
              <label className="flex items-start gap-2 text-xs text-muted">
                <input type="checkbox" checked={quizForm.is_final_exam} onChange={(e) => setQuizForm({ ...quizForm, is_final_exam: e.target.checked })} className="accent-accent mt-0.5" />
                <span><b className="text-ink-soft">Make this the final exam</b> — required before a certificate is issued.</span>
              </label>
              <label className="flex items-start gap-2 text-xs text-muted">
                <input type="checkbox" checked={quizForm.required_for_next_module} onChange={(e) => setQuizForm({ ...quizForm, required_for_next_module: e.target.checked })} className="accent-accent mt-0.5" />
                <span><b className="text-ink-soft">Required to unlock the next module</b> — link it to a module above. The next module stays locked until students pass this test.</span>
              </label>
            </div>
            <button className={btn} disabled={busy}>+ Add quiz</button>
          </form>

          {quizzes.length === 0 && <p className="text-sm text-muted">No quizzes yet — add a test and mark one as the final exam so students can earn certificates.</p>}
          {quizzes.length > 0 && !quizzes.some((q) => q.is_final_exam) && (
            <p className="text-sm text-amber-700 bg-amber-500/10 ring-1 ring-amber-500/30 rounded-xl p-3">
              ⚠️ No final exam set — certificates stay locked until you mark one quiz as the final exam.
            </p>
          )}
          {quizzes.map((q) => (
            <div key={q.id} className="rounded-2xl bg-card ring-1 ring-line p-5">
              <div className="flex items-center gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{q.title}</p>
                    {q.is_final_exam && <span className="text-[10px] font-black uppercase text-emerald-700 bg-emerald-500/10 px-2 py-0.5 rounded-full">Final exam</span>}
                  </div>
                  <p className="text-xs text-muted">
                    {q.module_id && moduleTitle(q.module_id) ? `Module: ${moduleTitle(q.module_id)} · ` : ''}
                    {q.lesson_id && lessonTitle(q.lesson_id) ? `${lessonTitle(q.lesson_id)} · ` : q.module_id ? '' : 'Course-wide · '}
                    {q.questions.length} questions · {q.is_scored ? `pass ${q.pass_pct}%` : 'no score'} · {q.max_attempts ? `${q.max_attempts} attempt${q.max_attempts === 1 ? '' : 's'} max` : 'unlimited attempts'}
                  </p>
                  <span className={`inline-block text-[10px] font-black uppercase mt-1 px-2 py-0.5 rounded-full ${q.is_scored ? 'bg-accent/10 text-accent' : 'bg-ink/5 text-muted'}`}>{q.is_scored ? 'Scored' : 'Unscored'}</span>
                  {q.required_for_next_module && <span className="inline-block text-[10px] font-black uppercase mt-1 ml-1 px-2 py-0.5 rounded-full text-amber-700 bg-amber-500/10">Gates next module</span>}
                </div>
                <div className="ml-auto flex flex-wrap justify-end gap-2">
                  <button onClick={() => setExpandedQuiz(expandedQuiz === q.id ? null : q.id)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-paper ring-1 ring-line">
                    {expandedQuiz === q.id ? 'Close' : 'Questions'}
                  </button>
                  <AdminApiButtonMini url={`/api/admin/academy/quizzes/${q.id}`} method="DELETE" label="Delete" confirmText="Delete quiz and its questions?" busy={busy} />
                </div>
              </div>

              <QuizSettings
                key={`${q.id}-${q.is_scored}-${q.pass_pct}-${q.max_attempts}-${q.is_final_exam}-${q.module_id}-${q.required_for_next_module}`}
                quiz={q}
                modules={modules}
                busy={busy}
                onSave={async (patch) => { await call('quizzes', 'PATCH', patch, q.id); }}
              />

              {expandedQuiz === q.id && (
                <div className="mt-4 space-y-3 border-t border-line pt-4">
                  {q.questions.map((qq, i) => (
                    <div key={qq.id} className="flex items-start gap-3 rounded-xl bg-paper ring-1 ring-line p-3">
                      <span className="text-xs text-muted font-mono mt-0.5">{i + 1}.</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold break-words">{qq.question}</p>
                        <div className="grid grid-cols-2 gap-1 mt-1.5">
                          {qq.options.map((o, oi) => (
                            <span key={oi} className={`text-xs px-2 py-1 rounded ${oi === qq.correct_index ? 'bg-emerald-500/10 text-emerald-700 font-bold' : 'text-muted'}`}>
                              {String.fromCharCode(65 + oi)}. {o} {oi === qq.correct_index ? '✓' : ''}
                            </span>
                          ))}
                        </div>
                      </div>
                      <AdminApiButtonMini url={`/api/admin/academy/questions/${qq.id}`} method="DELETE" label="✕" confirmText="Delete question?" busy={busy} />
                    </div>
                  ))}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const options = [qForm.o1, qForm.o2, qForm.o3, qForm.o4].map((o) => o.trim()).filter(Boolean);
                      if (options.length < 2) { setError('Provide at least 2 options'); return; }
                      if (await call('questions', 'POST', { quiz_id: q.id, question: qForm.question, options, correct_index: Math.min(qForm.correct, options.length - 1), order_index: q.questions.length })) {
                        setQForm({ question: '', o1: '', o2: '', o3: '', o4: '', correct: 0 });
                      }
                    }}
                    className="rounded-xl bg-paper ring-1 ring-line p-4 space-y-3"
                  >
                    <p className="text-xs font-black uppercase tracking-widest text-accent">Add question</p>
                    <input ref={fieldRef(questionRef)} className={input} value={qForm.question} onChange={(e) => setQForm({ ...qForm, question: e.target.value })} placeholder="Question" required />
                    <LatexTemplates textareaRef={questionRef} onValueChange={(v) => setQForm((f) => ({ ...f, question: v }))} />
                    <p className="text-[11px] text-muted">Questions and options can contain LaTeX, e.g. <code>$x^2$</code>.</p>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {([['o1', 0], ['o2', 1], ['o3', 2], ['o4', 3]] as const).map(([key, idx]) => (
                        <label key={key} className="flex items-center gap-2">
                          <input type="radio" name={`correct-${q.id}`} checked={qForm.correct === idx} onChange={() => setQForm({ ...qForm, correct: idx })} className="accent-accent shrink-0" title="Correct answer" />
                          <input className={input} value={qForm[key]} onChange={(e) => setQForm({ ...qForm, [key]: e.target.value })} placeholder={`Option ${String.fromCharCode(65 + idx)}${idx < 2 ? ' *' : ''}`} required={idx < 2} />
                        </label>
                      ))}
                    </div>
                    <button className={btn} disabled={busy}>+ Add question</button>
                  </form>
                  <BulkQuestionImport quizId={q.id} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'classes' && (
        <div className="space-y-5 max-w-3xl">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await call('sessions', 'POST', { course_id: course.id, ...classForm })) {
                setClassForm({ title: '', starts_at: '', join_url: '', recording_url: '' });
              }
            }}
            className="rounded-2xl bg-card ring-1 ring-line p-5 space-y-3"
          >
            <p className="text-xs font-black uppercase tracking-widest text-accent">Schedule live class</p>
            <input className={input} value={classForm.title} onChange={(e) => setClassForm({ ...classForm, title: e.target.value })} placeholder="Class title" required />
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-xs text-muted">Starts
                <input className={`${input} mt-1`} type="datetime-local" value={classForm.starts_at} onChange={(e) => setClassForm({ ...classForm, starts_at: e.target.value })} required />
              </label>
              <label className="text-xs text-muted">Join link (Zoom/Meet)
                <input className={`${input} mt-1`} value={classForm.join_url} onChange={(e) => setClassForm({ ...classForm, join_url: e.target.value })} placeholder="https://…" />
              </label>
            </div>
            <label className="text-xs text-muted">Recording link (after class)
              <input className={`${input} mt-1`} value={classForm.recording_url} onChange={(e) => setClassForm({ ...classForm, recording_url: e.target.value })} placeholder="https://…" />
            </label>
            <button className={btn} disabled={busy}>+ Add class</button>
          </form>

          {sessions.length === 0 && <p className="text-sm text-muted">No classes scheduled yet.</p>}
          {sessions.map((s) => (
            <div key={s.id} className="rounded-2xl bg-card ring-1 ring-line p-5 flex items-center gap-3">
              <div className="min-w-0">
                <p className="font-semibold">{s.title}</p>
                <p className="text-xs text-muted">{new Date(s.starts_at).toLocaleString('en-GB')}</p>
                {s.join_url && <p className="text-xs text-accent truncate">{s.join_url}</p>}
              </div>
              <div className="ml-auto">
                <AdminApiButtonMini url={`/api/admin/academy/sessions/${s.id}`} method="DELETE" label="Delete" confirmText="Delete this class?" busy={busy} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AdminApiButtonMini({ url, method, body, label, confirmText, busy }: {
  url: string;
  method: 'DELETE' | 'PATCH' | 'POST';
  body?: Record<string, unknown>;
  label: string;
  confirmText?: string;
  busy: boolean;
}) {
  const router = useRouter();
  const [localBusy, setLocalBusy] = useState(false);
  const ariaLabel = label.trim().length > 1 ? label : (confirmText || 'Delete').replace(/\?$/, '');
  return (
    <button
      aria-label={ariaLabel}
      disabled={busy || localBusy}
      onClick={async () => {
        if (confirmText && !window.confirm(confirmText)) return;
        setLocalBusy(true);
        try {
          const res = await fetch(url, {
            method,
            headers: body ? { 'Content-Type': 'application/json' } : undefined,
            body: body ? JSON.stringify(body) : undefined
          });
          if (res.status === 401) { window.location.href = '/login?next=/admin'; return; }
          const data = await res.json().catch(() => null);
          if (!res.ok) window.alert(data?.error || 'Action failed');
          else router.refresh();
        } catch {
          window.alert('Action failed');
        } finally {
          setLocalBusy(false);
        }
      }}
      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-paper ring-1 ring-line text-ink-soft hover:ring-danger/40 transition-all disabled:opacity-50"
    >
      {localBusy ? '…' : label}
    </button>
  );
}

function AssignmentSettings({ assignment, modules, busy, onSave }: {
  assignment: Assignment;
  modules: Mod[];
  busy: boolean;
  onSave: (patch: Record<string, unknown>) => Promise<void>;
}) {
  const [isScored, setIsScored] = useState(assignment.is_scored);
  const [maxScore, setMaxScore] = useState(assignment.max_score);
  const [maxSubmissions, setMaxSubmissions] = useState(assignment.max_submissions);
  const [required, setRequired] = useState(assignment.required_for_next_lesson);
  const [moduleId, setModuleId] = useState(assignment.module_id || 0);
  const [gatesModule, setGatesModule] = useState(assignment.required_for_next_module);

  return (
    <div className="mt-4 rounded-xl bg-paper ring-1 ring-line p-4 space-y-3">
      <p className="text-xs font-black uppercase tracking-widest text-accent">Assignment settings</p>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="text-xs text-muted">Max submissions (0 = unlimited)
          <input className={`${input} mt-1`} type="number" min={0} value={maxSubmissions} onChange={(e) => setMaxSubmissions(Number(e.target.value) || 0)} />
        </label>
        {isScored && (
          <label className="text-xs text-muted">Max score
            <input className={`${input} mt-1`} type="number" min={1} value={maxScore} onChange={(e) => setMaxScore(Number(e.target.value) || 100)} />
          </label>
        )}
        <label className="text-xs text-muted sm:col-span-2">Attach to module
          <select className={`${input} mt-1`} value={moduleId} onChange={(e) => setModuleId(Number(e.target.value) || 0)}>
            <option value={0}>No module</option>
            {modules.filter((m) => m.id > 0).map((m) => <option key={m.id} value={m.id}>Module: {m.title}</option>)}
          </select>
        </label>
      </div>
      <div className="space-y-2">
        <label className="flex items-start gap-2 text-xs text-muted">
          <input type="checkbox" checked={isScored} onChange={(e) => setIsScored(e.target.checked)} className="accent-accent mt-0.5" />
          <span><b className="text-ink-soft">Has marks</b> — admin gives a score. Off = review only.</span>
        </label>
        <label className="flex items-start gap-2 text-xs text-muted">
          <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} className="accent-accent mt-0.5" />
          <span><b className="text-ink-soft">Required to unlock the next lesson</b> — needs a linked lesson.</span>
        </label>
        <label className="flex items-start gap-2 text-xs text-muted">
          <input type="checkbox" checked={gatesModule} onChange={(e) => setGatesModule(e.target.checked)} className="accent-accent mt-0.5" />
          <span><b className="text-ink-soft">Required to unlock the next module</b> — needs a linked module. Students must submit it before the next module opens.</span>
        </label>
      </div>
      <button
        disabled={busy}
        onClick={() => onSave({
          is_scored: isScored,
          max_score: isScored ? Number(maxScore) || 1 : assignment.max_score,
          max_submissions: Number(maxSubmissions) || 0,
          required_for_next_lesson: required,
          module_id: moduleId || null,
          required_for_next_module: gatesModule
        })}
        className="px-4 py-2 rounded-full text-xs font-semibold bg-accent text-white disabled:opacity-60"
      >
        {busy ? 'Saving…' : 'Save assignment settings'}
      </button>
    </div>
  );
}

function QuizSettings({ quiz, modules, busy, onSave }: {
  quiz: Quiz;
  modules: Mod[];
  busy: boolean;
  onSave: (patch: Record<string, unknown>) => Promise<void>;
}) {
  const [isScored, setIsScored] = useState(quiz.is_scored);
  const [passPct, setPassPct] = useState(quiz.pass_pct);
  const [maxAttempts, setMaxAttempts] = useState(quiz.max_attempts);
  const [isFinal, setIsFinal] = useState(quiz.is_final_exam);
  const [timeLimit, setTimeLimit] = useState(quiz.time_limit);
  const [moduleId, setModuleId] = useState(quiz.module_id || 0);
  const [gatesModule, setGatesModule] = useState(quiz.required_for_next_module);

  return (
    <div className="mt-4 rounded-xl bg-paper ring-1 ring-line p-4 space-y-3">
      <p className="text-xs font-black uppercase tracking-widest text-accent">Test settings</p>
      <div className="grid sm:grid-cols-2 gap-3">
        {isScored && (
          <label className="text-xs text-muted">Pass %
            <input className={`${input} mt-1`} type="number" min={1} max={100} value={passPct} onChange={(e) => setPassPct(Number(e.target.value) || 60)} />
          </label>
        )}
        <label className="text-xs text-muted">Attempts allowed (0 = unlimited)
          <input className={`${input} mt-1`} type="number" min={0} value={maxAttempts} onChange={(e) => setMaxAttempts(Number(e.target.value) || 0)} />
        </label>
        <label className="text-xs text-muted">Time limit (minutes, 0 = no timer)
          <input className={`${input} mt-1`} type="number" min={0} value={timeLimit} onChange={(e) => setTimeLimit(Number(e.target.value) || 0)} />
        </label>
        <label className="text-xs text-muted sm:col-span-2">Attach to module
          <select className={`${input} mt-1`} value={moduleId} onChange={(e) => setModuleId(Number(e.target.value) || 0)}>
            <option value={0}>No module</option>
            {modules.filter((m) => m.id > 0).map((m) => <option key={m.id} value={m.id}>Module: {m.title}</option>)}
          </select>
        </label>
      </div>
      <div className="space-y-2">
        <label className="flex items-start gap-2 text-xs text-muted">
          <input type="checkbox" checked={isScored} onChange={(e) => setIsScored(e.target.checked)} className="accent-accent mt-0.5" />
          <span><b className="text-ink-soft">Has marks</b> — answers are scored. Off = students only need to complete it.</span>
        </label>
        <label className="flex items-start gap-2 text-xs text-muted">
          <input type="checkbox" checked={isFinal} onChange={(e) => setIsFinal(e.target.checked)} className="accent-accent mt-0.5" />
          <span><b className="text-ink-soft">Final exam</b> — required before a certificate is issued.</span>
        </label>
        <label className="flex items-start gap-2 text-xs text-muted">
          <input type="checkbox" checked={gatesModule} onChange={(e) => setGatesModule(e.target.checked)} className="accent-accent mt-0.5" />
          <span><b className="text-ink-soft">Required to unlock the next module</b> — needs a linked module. Students must pass this test before the next module opens.</span>
        </label>
      </div>
      <button
        disabled={busy}
        onClick={() => onSave({
          is_scored: isScored,
          pass_pct: isScored ? Number(passPct) || 60 : quiz.pass_pct,
          max_attempts: Number(maxAttempts) || 0,
          is_final_exam: isFinal,
          time_limit: Number(timeLimit) || 0,
          module_id: moduleId || null,
          required_for_next_module: gatesModule
        })}
        className="px-4 py-2 rounded-full text-xs font-semibold bg-accent text-white disabled:opacity-60"
      >
        {busy ? 'Saving…' : 'Save test settings'}
      </button>
    </div>
  );
}

function LessonForm({
  form, setForm, modules, onSubmit, busy, compact = false, submitLabel = 'Add lesson'
}: {
  form: { module_id: number; title: string; content: string; video_url: string; material_url: string; material_name: string; order_index: number; is_free_preview: boolean; attachment_url: string; attachment_name: string; };
  setForm: (f: { module_id: number; title: string; content: string; video_url: string; material_url: string; material_name: string; order_index: number; is_free_preview: boolean; attachment_url: string; attachment_name: string; }) => void;
  modules: Mod[];
  onSubmit: (f: { module_id: number; title: string; content: string; video_url: string; material_url: string; material_name: string; order_index: number; is_free_preview: boolean; attachment_url: string; attachment_name: string; }) => void | Promise<void>;
  busy: boolean;
  compact?: boolean;
  submitLabel?: string;
}) {
  const [showAdvanced, setShowAdvanced] = useState(!!form.video_url || !!form.material_url || !!form.content);
  const contentRef = useRef<FieldEl | null>(null);
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onSubmit(form); }}
      className={`rounded-2xl bg-card ring-1 ring-line p-4 space-y-3 ${compact ? '' : 'max-w-3xl'}`}
    >
      {!compact && <p className="text-xs font-black uppercase tracking-widest text-accent">Add lesson</p>}
      <div className="grid sm:grid-cols-2 gap-3">
        <input className={input} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Lesson title" required />
        <select className={input} value={form.module_id} onChange={(e) => setForm({ ...form, module_id: Number(e.target.value) })}>
          <option value={0}>— No module —</option>
          {modules.filter((m) => m.id > 0).map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
        </select>
      </div>

      {showAdvanced && (
        <>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="text-xs text-muted">Video link (YouTube/Vimeo/Drive — plays embedded, not downloadable)
              <input className={`${input} mt-1`} value={form.video_url} onChange={(e) => setForm({ ...form, video_url: e.target.value })} placeholder="https://youtube.com/watch?v=…" />
            </label>
            <label className="text-xs text-muted">Material link (opens in browser — view only)
              <div className="grid sm:grid-cols-2 gap-2 mt-1">
                <input className={input} value={form.material_name} onChange={(e) => setForm({ ...form, material_name: e.target.value })} placeholder="Label (e.g. Class notes)" />
                <input className={input} value={form.material_url} onChange={(e) => setForm({ ...form, material_url: e.target.value })} placeholder="https://…" />
              </div>
            </label>
            <label className="text-xs text-muted">Attachment file (PDF, DOC, ZIP — students download)
              <div className="flex flex-col gap-2 mt-1">
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.zip,.txt"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const fd = new FormData();
                    fd.append('file', file);
                    fd.append('folder', 'lessons');
                      try {
                        const res = await fetch('/api/upload', { method: 'POST', body: fd });
                      const data = await res.json();
                      if (!res.ok) throw new Error(data.error || 'Upload failed');
                      setForm({ ...form, attachment_url: data.url, attachment_name: file.name });
                    } catch (err) {
                      window.alert(err instanceof Error ? err.message : 'Upload failed');
                    }
                    e.target.value = '';
                  }}
                  className="block w-full text-sm text-ink-soft file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-accent file:text-white hover:file:bg-accent/90"
                />
                {form.attachment_url && (
                  <div className="flex items-center gap-2 bg-paper ring-1 ring-line rounded-xl p-2">
                    <span className="text-xs text-muted truncate">{form.attachment_name}</span>
                    <button
                      onClick={() => setForm({ ...form, attachment_url: '', attachment_name: '' })}
                      className="text-xs text-danger hover:text-danger"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
            </label>
          </div>
          <textarea ref={fieldRef(contentRef)} className={`${input} h-32`} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} placeholder="Lesson content / notes (students read this)" />
          <LatexTemplates textareaRef={contentRef} onValueChange={(v) => setForm({ ...form, content: v })} />
          <p className="text-[11px] text-muted">LaTeX is supported: <code>$x^2$</code> for inline maths, <code>$$ ... $$</code> (or <code>\[ ... \]</code>) for a centred block.</p>
          {form.content.trim() && (
            <details className="rounded-xl bg-paper ring-1 ring-line p-3">
              <summary className="text-xs font-semibold text-accent cursor-pointer">Preview rendered content</summary>
              <div className="mt-2 space-y-2 text-sm text-ink-soft whitespace-pre-wrap break-words">
                {form.content.split(/\n{2,}/).map((p, i) => <p key={i}><LatexText text={p} /></p>)}
              </div>
            </details>
          )}
          <div className="grid sm:grid-cols-3 gap-3">
            <label className="text-xs text-muted">Order
              <input className={`${input} mt-1`} type="number" value={form.order_index} onChange={(e) => setForm({ ...form, order_index: Number(e.target.value) || 0 })} />
            </label>
            <label className="flex items-center gap-2 text-xs text-muted mt-5">
              <input type="checkbox" checked={form.is_free_preview} onChange={(e) => setForm({ ...form, is_free_preview: e.target.checked })} className="accent-accent" />
              Free preview (no enrollment needed)
            </label>
          </div>
        </>
      )}

      <div className="flex gap-2 flex-wrap">
        {!showAdvanced && (
          <button type="button" onClick={() => setShowAdvanced(true)} className={btnGhost}>+ Content, video & material</button>
        )}
        <button className={btn} disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
      </div>
    </form>
  );
}

function InlineLessonEdit({
  lesson, modules, busy, onSave
}: {
  lesson: Lesson;
  modules: Mod[];
  busy: boolean;
  onSave: (f: { module_id: number; title: string; content: string; video_url: string; material_url: string; material_name: string; order_index: number; is_free_preview: boolean; attachment_url: string; attachment_name: string; }) => void | Promise<void>;
}) {
  const [form, setForm] = useState({
    module_id: lesson.module_id || 0,
    title: lesson.title,
    content: lesson.content,
    video_url: lesson.video_url,
    material_url: lesson.material_url,
    material_name: lesson.material_name,
    order_index: lesson.order_index,
    is_free_preview: lesson.is_free_preview,
    attachment_url: lesson.attachment_url || '',
    attachment_name: lesson.attachment_name || ''
  });
  return (
    <div className="mt-3">
      <LessonForm busy={busy} form={form} setForm={setForm} modules={modules} compact submitLabel="Save lesson" onSubmit={onSave} />
    </div>
  );
}
