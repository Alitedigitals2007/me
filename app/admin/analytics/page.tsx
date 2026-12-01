import getPool from '@/lib/db';
import { PageHeader, Panel, EmptyState, Badge, ui } from '@/components/app/UiKit';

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
  const totalViews = daily.reduce((acc, d) => acc + d.views, 0);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Overview"
        title="Analytics"
        subtitle={`${totalViews} views in the last 14 days · traffic, top pages and ad performance.`}
      />

      <Panel title="Views — last 14 days" subtitle="Daily page views across the whole site">
        {daily.length ? (
          <div className="rounded-2xl bg-paper ring-1 ring-line p-5">
            <div className="flex items-end gap-1.5 h-44">
              {daily.map((d) => (
                <div key={d.day} className="flex-1 flex flex-col items-center gap-1 group" title={`${d.day}: ${d.views} views`}>
                  <span className="text-[10px] text-muted tabular-nums opacity-0 group-hover:opacity-100 transition-opacity">{d.views}</span>
                  <div
                    className="w-full rounded-t-md bg-gradient-to-t from-accent to-accent-2 group-hover:from-accent-2 group-hover:to-cyan-accent transition-all"
                    style={{ height: `${Math.max((d.views / max) * 100, 2)}%` }}
                  />
                  <span className="text-[10px] text-muted">{d.day.slice(5)}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <EmptyState icon="📈" title="No views recorded yet" hint="Traffic data appears once people start visiting the site." />
        )}
      </Panel>

      <Panel title="Top pages" subtitle="Most viewed pages on the site">
        {topPaths.length === 0 ? (
          <EmptyState icon="📄" title="No page data yet" />
        ) : (
          <div className="rounded-2xl ring-1 ring-line overflow-hidden divide-y divide-line">
            {topPaths.map((p, i) => (
              <div key={p.path} className={`flex items-center justify-between gap-4 px-5 py-3 text-sm ${i % 2 === 1 ? 'bg-paper/60' : ''}`}>
                <span className="flex items-center gap-3 min-w-0">
                  <span className="text-[10px] font-black text-muted w-6 tabular-nums">{i + 1}</span>
                  <span className="text-ink-soft font-mono truncate">{p.path}</span>
                </span>
                <span className="font-bold tabular-nums shrink-0">{p.views}</span>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Ad performance" subtitle="Clicks by advertiser and slot">
        {clicks.length ? (
          <div className="rounded-2xl ring-1 ring-line overflow-hidden divide-y divide-line">
            {clicks.map((c) => (
              <div key={c.advertiser_name + c.slot} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                <span className="text-ink-soft truncate">
                  {c.advertiser_name} <span className="text-muted">· {c.slot}</span>
                </span>
                <span className="font-bold tabular-nums shrink-0">{c.clicks} clicks</span>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon="📣" title="No ad clicks yet" />
        )}
      </Panel>

      <Panel title="Slots" subtitle="Ad slot status and pricing">
        {slots.length === 0 ? (
          <EmptyState icon="▣" title="No ad slots configured" />
        ) : (
          <div className="rounded-2xl ring-1 ring-line overflow-hidden divide-y divide-line">
            {slots.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                <span className="text-ink-soft truncate">
                  {s.name} <span className="text-muted">· {s.position} · ₦{s.price_per_day}/day</span>
                </span>
                <Badge tone={s.is_active ? 'success' : 'danger'}>{s.is_active ? 'active' : 'paused'}</Badge>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
