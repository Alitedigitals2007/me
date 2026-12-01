import Link from 'next/link';
import { redirect } from 'next/navigation';
import getPool from '@/lib/db';
import { formatDateTime } from '@/lib/utils';
import { getAdmin } from '@/lib/admin-auth';
import { ensureAcademySchema } from '@/lib/academy-schema';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

export const metadata = { title: 'Admin · ALITE' };

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

const STAT_COLORS = {
  views: 'from-accent via-accent-2 to-cyan-accent',
  clicks: 'from-violet-500 via-violet-600 to-indigo-600',
  ads: 'from-amber-400 via-amber-500 to-orange-500',
  listings: 'from-emerald-500 via-emerald-400 to-teal-500',
  messages: 'from-cyan-400 via-cyan-500 to-blue-500',
  posts: 'from-rose-500 via-rose-600 to-pink-500',
  events: 'from-orange-400 via-orange-500 to-red-500',
  students: 'from-indigo-500 via-indigo-600 to-purple-500',
  submissions: 'from-rose-500 via-rose-600 to-pink-500',
  enrollments: 'from-emerald-500 via-emerald-400 to-teal-500',
};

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
    { label: 'Views today', value: viewsToday[0]?.c ?? 0, color: STAT_COLORS.views, icon: '👁️', href: '/admin/analytics', alert: false },
    { label: 'Views 7 days', value: viewsWeek[0]?.c ?? 0, color: STAT_COLORS.views, icon: '📈', href: '/admin/analytics', alert: false },
    { label: 'Ad clicks 7 days', value: clicksWeek[0]?.c ?? 0, color: STAT_COLORS.clicks, icon: '🖱️', href: '/admin/ads', alert: false },
    { label: 'Paid ads to review', value: ads[0]?.c ?? 0, color: STAT_COLORS.ads, icon: '📢', href: '/admin/ads', alert: (ads[0]?.c ?? 0) > 0 },
    { label: 'Pending listings', value: listings[0]?.c ?? 0, color: STAT_COLORS.listings, icon: '📦', href: '/admin/marketplace', alert: (listings[0]?.c ?? 0) > 0 },
    { label: 'Unread messages', value: messages[0]?.c ?? 0, color: STAT_COLORS.messages, icon: '💬', href: '/admin/messages', alert: (messages[0]?.c ?? 0) > 0 },
    { label: 'Scheduled posts', value: scheduled[0]?.c ?? 0, color: STAT_COLORS.posts, icon: '📅', href: '/admin/blog', alert: false },
    { label: 'Upcoming events', value: upcomingEvents[0]?.c ?? 0, color: STAT_COLORS.events, icon: '🎪', href: '/admin/events', alert: false },
    { label: 'Academy students', value: academy.students, color: STAT_COLORS.students, icon: '🎓', href: '/admin/students', alert: false },
    { label: 'Submissions to grade', value: academy.pending, color: STAT_COLORS.submissions, icon: '📝', href: '/admin/submissions', alert: academy.pending > 0 },
    { label: 'Active enrollments', value: academy.enrolled, color: STAT_COLORS.enrollments, icon: '📚', href: '/admin/academy', alert: false },
  ];

  const academyNav = [
    { label: 'Course studio', desc: 'Courses, lessons & quizzes', href: '/admin/academy', icon: '📚' },
    { label: 'Grade submissions', desc: `${academy.pending} waiting`, href: '/admin/submissions', icon: '📝', alert: academy.pending > 0 },
    { label: 'Students', desc: `${academy.students} registered`, href: '/admin/students', icon: '🎓' },
    { label: 'Certificates', desc: 'Issue & revoke', href: '/admin/certificates', icon: '🏆' },
  ];

  const admin = { username: 'Admin', email: '', role: 'admin' };

  return { admin, stats, academyNav, recentMsgs, academy };
}

export default async function AdminDashboard() {
  const admin = await getAdmin();
  if (!admin) return redirect('/login');

  const data = await fetchAdminData();

  const content = (
    <div className="space-y-10">
      {/* Header */}
      <SectionHeader
        title={`Hi, {data.admin.username ?? 'Admin'}`}
        subtitle="Everything running on one screen."
        actions={
          <div className="flex gap-2">
            <Link
              href="/"
              className="rounded-full ring-1 ring-line px-5 py-2.5 text-xs font-semibold text-muted hover:text-ink hover:ring-accent/50 transition-all"
            >
              View site
            </Link>
            <Link
              href="/dashboard"
              className="rounded-full bg-accent/10 text-accent px-5 py-2.5 text-xs font-semibold ring-1 ring-accent/30 hover:bg-accent/15 transition-all"
            >
              Student view
            </Link>
          </div>
        }
      />

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {data.stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className={`relative overflow-hidden rounded-3xl bg-card ring-1 shadow-card p-6 hover:-translate-y-1 hover:shadow-lift transition-all group ${s.alert ? 'ring-danger/40' : 'ring-line hover:ring-accent/40'}`}
          >
            <span className={`absolute inset-x-0 top-0 h-1.5 ${s.alert ? 'bg-danger' : s.color}`} aria-hidden />
            <div className="relative z-10 flex items-end justify-between mb-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted">{s.label}</span>
              <span className="text-xl font-bold text-ink">{s.icon}</span>
            </div>
            <p className={`font-display font-extrabold text-2xl md:text-3xl mt-1 ${s.alert ? 'text-danger' : 'text-accent'}`}>
              {s.value}
            </p>
            {s.alert && <p className="text-[11px] font-bold text-danger mt-1">Needs attention</p>}
          </Link>
        ))}
      </div>

      {/* Academy section */}
      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <SectionHeader title="Academy" subtitle="Manage courses, students, grades and certificates" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {data.academyNav.map((n) => (
            <Link
              key={n.label}
              href={n.href}
              className={`rounded-3xl bg-card ring-1 shadow-card p-6 hover:shadow-lift transition-all group ${n.alert ? 'ring-danger/40' : 'ring-line hover:ring-accent/40'}`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xl font-bold text-ink">{n.icon}</span>
                {n.alert && <span className="text-xs font-bold text-danger">!</span>}
              </div>
              <p className="font-display font-bold group-hover:text-accent transition-colors">{n.label}</p>
              <p className="text-xs text-muted mt-1">{n.desc}</p>
              <span className="inline-block text-xs font-semibold text-accent mt-3">Open →</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Messages */}
      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <SectionHeader title="Latest messages" subtitle="Recent contact form submissions" />
        <div className="rounded-2xl bg-card ring-1 ring-line overflow-hidden">
          {data.recentMsgs.length ? (
            data.recentMsgs.map((m) => (
              <div key={m.id} className="px-6 py-4 border-b border-line last:border-0 hover:bg-ink/[0.02] transition-all">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-display font-bold text-sm">{m.name}</p>
                    <p className="text-xs text-muted">{m.email}</p>
                  </div>
                  <span className="text-xs text-muted shrink-0">{formatDateTime(m.created_at)}</span>
                </div>
                <p className="text-sm text-ink-soft mt-2 line-clamp-2">{m.message}</p>
              </div>
            ))
          ) : (
            <div className="px-6 py-12 text-center">
              <p className="text-muted text-lg">No messages yet.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const adminNavItems = [
    { href: '/admin', label: 'Dashboard', icon: '🏠' },
    { href: '/admin/academy', label: 'Academy', icon: '📚' },
    { href: '/admin/students', label: 'Students', icon: '🎓' },
    { href: '/admin/submissions', label: 'Submissions', icon: '📝' }
  ];

  return <AppShell navItems={adminNavItems}>{content}</AppShell>;
}
