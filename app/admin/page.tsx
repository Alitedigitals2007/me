import Link from 'next/link';
import { redirect } from 'next/navigation';
import getPool from '@/lib/db';
import { formatDateTime } from '@/lib/utils';
import { getAdmin } from '@/lib/admin-auth';
import { getSettings } from '@/lib/settings';
import { ensureAcademySchema } from '@/lib/academy-schema';
import PageShell from '@/components/site/PageShell';
import { PageHeader, Panel, StatCard, EmptyState, Badge, ui } from '@/components/app/UiKit';

export const metadata = { title: 'Admin · ALITE' };

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

interface AdminDashboardData {
  admin: { username?: string; email?: string; role?: string };
  stats: any[];
  academyNav: any[];
  recentMsgs: any[];
  academy: { students: number; pending: number; enrolled: number };
}

async function fetchAdminData(): Promise<AdminDashboardData> {
  const [ads, listings, messages, scheduled, viewsToday, viewsWeek, clicksWeek, upcomingEvents, recentMsgs] =
    await Promise.all([
      safeQuery("SELECT COUNT(*)::int AS c FROM ad_submissions WHERE status='paid'"),
      safeQuery("SELECT COUNT(*)::int AS c FROM marketplace_listings WHERE status='pending'"),
      safeQuery("SELECT COUNT(*)::int AS c FROM contact_messages WHERE is_read=false"),
      safeQuery("SELECT COUNT(*)::int AS c FROM blog_posts WHERE status='scheduled'"),
      safeQuery("SELECT COUNT(*)::int AS c FROM page_views WHERE viewed_at > now() - interval '1 day'"),
      safeQuery("SELECT COUNT(*)::int AS c FROM page_views WHERE viewed_at > now() - interval '7 days'"),
      safeQuery("SELECT COUNT(*)::int AS c FROM ad_clicks WHERE clicked_at > now() - interval '7 days'"),
      safeQuery("SELECT COUNT(*)::int AS c FROM events WHERE status='published' AND start_date >= CURRENT_DATE"),
      safeQuery('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 5')
    ]);

  let academy = { students: 0, pending: 0, enrolled: 0 };
  try {
    await ensureAcademySchema();
    const [st, ps, en] = await Promise.all([
      safeQuery('SELECT COUNT(*)::int AS c FROM students'),
      safeQuery(`SELECT COUNT(*)::int AS c FROM submissions WHERE status='pending'`),
      safeQuery(`SELECT COUNT(*)::int AS c FROM enrollments WHERE status IN ('active','completed')`)
    ]);
    academy = { students: st[0]?.c ?? 0, pending: ps[0]?.c ?? 0, enrolled: en[0]?.c ?? 0 };
  } catch {
    // academy schema not ready
  }

  const stats = [
    { label: 'Views today', value: viewsToday[0]?.c ?? 0, icon: '👁️', href: '/admin/analytics', alert: false },
    { label: 'Views 7 days', value: viewsWeek[0]?.c ?? 0, icon: '📈', href: '/admin/analytics', alert: false },
    { label: 'Ad clicks 7 days', value: clicksWeek[0]?.c ?? 0, icon: '🖱️', href: '/admin/ads', alert: false },
    { label: 'Paid ads to review', value: ads[0]?.c ?? 0, icon: '📣', href: '/admin/ads', alert: (ads[0]?.c ?? 0) > 0 },
    { label: 'Pending listings', value: listings[0]?.c ?? 0, icon: '📦', href: '/admin/marketplace', alert: (listings[0]?.c ?? 0) > 0 },
    { label: 'Unread messages', value: messages[0]?.c ?? 0, icon: '💬', href: '/admin/messages', alert: (messages[0]?.c ?? 0) > 0 },
    { label: 'Scheduled posts', value: scheduled[0]?.c ?? 0, icon: '📰', href: '/admin/blog', alert: false },
    { label: 'Upcoming events', value: upcomingEvents[0]?.c ?? 0, icon: '🎪', href: '/admin/events', alert: false },
    { label: 'Academy students', value: academy.students, icon: '🎓', href: '/admin/students', alert: false },
    { label: 'Submissions to grade', value: academy.pending, icon: '📝', href: '/admin/submissions', alert: academy.pending > 0 },
    { label: 'Active enrollments', value: academy.enrolled, icon: '📚', href: '/admin/academy', alert: false }
  ];

  const academyNav = [
    { label: 'Course studio', desc: 'Courses, lessons & quizzes', href: '/admin/academy', icon: '📚', alert: false },
    { label: 'Grade submissions', desc: `${academy.pending} waiting`, href: '/admin/submissions', icon: '📝', alert: academy.pending > 0 },
    { label: 'Students', desc: `${academy.students} registered`, href: '/admin/students', icon: '🎓', alert: false },
    { label: 'Certificates', desc: 'Issue & revoke', href: '/admin/certificates', icon: '🏆', alert: false }
  ];

  const session = (await getAdmin()) as { username?: string; email?: string } | null;
  const admin = { username: session?.username || 'Admin', email: session?.email || '', role: 'admin' };

  return { admin, stats, academyNav, recentMsgs, academy };
}

export default async function AdminDashboard() {
  const [admin, settings] = await Promise.all([getAdmin(), getSettings()]);
  if (!admin) return redirect('/login');

  const data = await fetchAdminData();
  const firstName = data.admin.username?.split(' ')[0] || data.admin.username || 'Admin';
  const attention = data.stats.filter((s) => s.alert).length;

  return (
    <PageShell settings={settings} title="Admin Control Center" showTray={false}>
      <PageHeader
        eyebrow="Control center"
        title={`Hi, ${firstName}`}
        subtitle={
          attention > 0
            ? `${attention} thing${attention === 1 ? '' : 's'} need your attention — everything else is on one screen.`
            : 'Everything is running smoothly — all on one screen.'
        }
        actions={
          <>
            <Link href="/" className={ui.btnGhost}>
              🌍 View site
            </Link>
            <Link href="/dashboard" className={ui.btnSoft}>
              Student view
            </Link>
          </>
        }
      />

      {attention > 0 && (
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-danger/90 via-rose-500 to-accent-2 p-5 text-white shadow-lift sm:p-6" aria-label="Needs attention">
          <span className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-white/15 blur-3xl" aria-hidden />
          <div className="relative flex flex-wrap items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/20 text-xl" aria-hidden>⚠</span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg font-extrabold leading-tight">
                {attention} thing{attention === 1 ? '' : 's'} need{attention === 1 ? 's' : ''} your attention
              </h2>
              <p className="text-sm text-white/80">Tap a chip to jump straight to the queue.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {data.stats.filter((s) => s.alert).map((s) => (
                <Link
                  key={s.label}
                  href={s.href}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold ring-1 ring-white/30 backdrop-blur transition-all hover:-translate-y-0.5 hover:bg-white/25"
                >
                  <span aria-hidden>{s.icon}</span>
                  {s.label} · <span className="tabular-nums">{s.value}</span> →
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
        {data.stats.map((s) => (
          <StatCard
            key={s.label}
            label={s.label}
            value={s.value}
            icon={s.icon}
            href={s.href}
            alert={s.alert}
          />
        ))}
      </div>

      {/* Academy shortcuts */}
      <Panel title="Academy" subtitle="Manage courses, students, grades and certificates">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {data.academyNav.map((n) => (
            <Link
              key={n.label}
              href={n.href}
              className={`group relative overflow-hidden rounded-2xl bg-paper ring-1 p-5 hover:shadow-lift hover:-translate-y-0.5 transition-all ${
                n.alert ? 'ring-danger/40' : 'ring-line hover:ring-accent/40'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="grid place-items-center w-10 h-10 rounded-xl bg-card ring-1 ring-line text-lg">
                  {n.icon}
                </span>
                {n.alert && <Badge tone="danger">Action needed</Badge>}
              </div>
              <p className="font-display font-bold group-hover:text-accent transition-colors">{n.label}</p>
              <p className="text-xs text-muted mt-1">{n.desc}</p>
              <span className="inline-block text-xs font-semibold text-accent mt-3">Open →</span>
            </Link>
          ))}
        </div>
      </Panel>

      {/* Messages */}
      <Panel
        title="Latest messages"
        subtitle="Recent contact form submissions"
        actions={
          <Link href="/admin/messages" className={ui.iconBtn}>
            View all →
          </Link>
        }
      >
        {data.recentMsgs.length ? (
          <div className="space-y-3">
            {data.recentMsgs.map((m) => (
              <div
                key={m.id}
                className="rounded-xl bg-paper ring-1 ring-line px-5 py-4 hover:ring-accent/40 transition-all"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="grid place-items-center w-9 h-9 rounded-full bg-gradient-to-br from-accent/15 to-cyan-accent/15 text-xs font-black uppercase text-accent shrink-0">
                      {(m.name || '?').slice(0, 2)}
                    </span>
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm truncate">{m.name}</p>
                      <p className="text-xs text-muted truncate">{m.email}</p>
                    </div>
                  </div>
                  <span className="text-xs text-muted shrink-0">{formatDateTime(m.created_at)}</span>
                </div>
                <p className="text-sm text-ink-soft mt-2.5 line-clamp-2">{m.message}</p>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon="💬" title="No messages yet" hint="Contact form submissions will land here." />
        )}
      </Panel>

      {/* Additions */}
      <Panel title="Additions" subtitle="Quick-add roles, certifications, and awards">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Link
            href="/admin/roles"
            className="group relative overflow-hidden rounded-2xl bg-paper ring-1 p-5 hover:shadow-lift hover:-translate-y-0.5 transition-all hover:ring-accent/40"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="grid place-items-center w-10 h-10 rounded-xl bg-accent/10 text-accent text-lg">
                🎓
              </span>
            </div>
            <p className="font-display font-bold group-hover:text-accent transition-colors">Add Role</p>
            <p className="text-xs text-muted mt-1">Leadership &amp; positions</p>
          </Link>
          <Link
            href="/admin/certifications"
            className="group relative overflow-hidden rounded-2xl bg-paper ring-1 p-5 hover:shadow-lift hover:-translate-y-0.5 transition-all hover:ring-accent/40"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="grid place-items-center w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 text-lg transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                🏅
              </span>
              <span className="text-accent opacity-0 transition-all duration-300 group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden>→</span>
            </div>
            <p className="font-display font-bold group-hover:text-accent transition-colors">Certifications</p>
            <p className="text-xs text-muted mt-1">Add &amp; manage certifications</p>
          </Link>
          <Link
            href="/admin/certifications?type=award"
            className="group relative overflow-hidden rounded-2xl bg-paper ring-1 p-5 hover:shadow-lift hover:-translate-y-0.5 transition-all hover:ring-accent/40"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="grid place-items-center w-10 h-10 rounded-xl bg-rose-100 text-rose-700 text-lg transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                🏆
              </span>
              <span className="text-accent opacity-0 transition-all duration-300 group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden>→</span>
            </div>
            <p className="font-display font-bold group-hover:text-accent transition-colors">Awards</p>
            <p className="text-xs text-muted mt-1">Add &amp; manage honors</p>
          </Link>
          <Link
            href="/admin/content"
            className="group relative overflow-hidden rounded-2xl bg-paper ring-1 p-5 hover:shadow-lift hover:-translate-y-0.5 transition-all hover:ring-accent/40"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="grid place-items-center w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 text-lg">
                ⚙️
              </span>
            </div>
            <p className="font-display font-bold group-hover:text-accent transition-colors">Bulk Manager</p>
            <p className="text-xs text-muted mt-1">Add/delete posts, roles, certs, awards</p>
          </Link>
        </div>
      </Panel>
    </PageShell>
  );
}
