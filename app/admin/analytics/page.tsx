import getPool from '@/lib/db';
import AppShell from '@/components/app/AppShell';
import { SectionHeader } from '@/components/app/UiKit';

export const metadata = { title: 'Analytics · ALITE' };

async function safeQuery(query: string, params?: any[]) {
  try {
    const { rows } = await getPool().query(query, params);
    return rows;
  } catch {
    return [];
  }
}

export default async function AnalyticsPage() {
  const [daily, topPaths, clicks, slots] = await Promise.all([
    safeQuery(`SELECT to_char(date_trunc('day', viewed_at), 'YYYY-MM-DD') AS day, COUNT(*)::int AS views
                FROM page_views WHERE viewed_at > now() - interval '14 days' GROUP BY 1 ORDER BY 1`),
    safeQuery('SELECT path, COUNT(*)::int AS views FROM page_views GROUP BY path ORDER BY views DESC LIMIT 20'),
    safeQuery(`SELECT a.advertiser_name, s.name AS slot, COUNT(c.id)::int AS clicks
                FROM ad_clicks c JOIN ad_submissions a ON a.id=c.ad_id JOIN ad_slots s ON s.id=a.slot_id
                GROUP BY a.advertiser_name, s.name ORDER BY clicks DESC`),
    safeQuery('SELECT * FROM ad_slots ORDER BY id ASC')
  ]);

  const max = Math.max(...daily.map((r) => r.views), 1);

  const content = (
    <div className="space-y-8">
      <SectionHeader title="Analytics" subtitle="Traffic, top pages and ad clicks." />

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="font-display font-bold uppercase text-xl">Views — last 14 days</h2>
          </div>
        </div>
        <div className="rounded-2xl bg-card ring-1 ring-line p-5">
          {daily.length ? (
            <div className="flex items-end gap-1.5 h-40">
              {daily.map((d) => (
                <div key={d.day} className="flex-1 flex flex-col items-center gap-1" title={`${d.day}: ${d.views}`}>
                  <span className="text-[10px] text-muted">{d.views}</span>
                  <div className="w-full rounded-t-md bg-gradient-to-t from-accent to-accent-2 transition-all" style={{ height: `${Math.max((d.views / max) * 100, 2)}%` }} />
                  <span className="text-[10px] text-muted">{d.day.slice(5)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">No views recorded yet.</p>
          )}
        </div>
      </div>

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6 mt-8">
        <SectionHeader title="Top pages" subtitle="Most viewed pages on the site" />
        <div className="rounded-2xl bg-card ring-1 ring-line overflow-hidden">
          {topPaths.map((p, i) => (
            <div key={p.path} className={`flex items-center justify-between px-5 py-3 border-b border-line last:border-0 text-sm ${i % 2 === 0 ? 'bg-ink/3' : ''}`}>
              <span className="text-ink-soft font-mono">{p.path}</span>
              <span className="font-bold">{p.views}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6 mt-8">
        <SectionHeader title="Ad performance" subtitle="Clicks by advertiser and slot" />
        <div className="rounded-2xl bg-card ring-1 ring-line overflow-hidden">
          {clicks.length ? (
            clicks.map((c) => (
              <div key={c.advertiser_name + c.slot} className="flex items-center justify-between px-5 py-3 border-b border-line last:border-0 text-sm">
                <span className="text-ink-soft">{c.advertiser_name} <span className="text-muted">· {c.slot}</span></span>
                <span className="font-bold">{c.clicks} clicks</span>
              </div>
            ))
          ) : (
            <p className="p-6 text-sm text-muted">No clicks yet.</p>
          )}
        </div>
      </div>

      <div className="rounded-3xl bg-card ring-1 shadow-card p-6 mt-8">
        <SectionHeader title="Slots" subtitle="Ad slot status and pricing" />
        <div className="rounded-2xl bg-card ring-1 ring-line overflow-hidden">
          {slots.map((s) => (
            <div key={s.id} className="flex items-center justify-between px-5 py-3 border-b border-line last:border-0 text-sm">
              <span className="text-ink-soft">{s.name} <span className="text-muted">· {s.position} · ₦{s.price_per_day}/day</span></span>
              <span className={`font-bold text-xs px-2.5 py-1 rounded-full ${s.is_active ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}>
                {s.is_active ? 'active' : 'paused'}
              </span>
            </div>
          ))}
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
