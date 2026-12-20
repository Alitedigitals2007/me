import getPool from './db';
import { sendTelegram, siteUrl } from './telegram';
import { getSettings } from './settings';
import { releaseExpiredCouponRedemptions } from './coupons';
import { publishDueStories } from './data';
import { promoteAvailableCommissions } from './affiliates';

let running = false;

async function oncePerDay(key: string): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  try {
    const { rowCount } = await getPool().query(
      `INSERT INTO settings (key, value) VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
       WHERE settings.value <> EXCLUDED.value`,
      [`cron_${key}_day`, day]
    );
    return (rowCount ?? 0) > 0;
  } catch {
    return false;
  }
}

async function dailyReport() {
  const settings = await getSettings();
  if (settings.telegram_daily_report !== 'true') return;
  if (!(await oncePerDay('daily_report'))) return;
  try {
    const { rows } = await getPool().query(
      `SELECT
         (SELECT COUNT(*) FROM page_views WHERE viewed_at::date = CURRENT_DATE - 1) AS views,
         (SELECT COUNT(*) FROM ad_clicks WHERE clicked_at::date = CURRENT_DATE - 1) AS clicks,
         (SELECT COUNT(*) FROM contact_messages WHERE created_at::date = CURRENT_DATE - 1) AS messages,
         (SELECT COUNT(*) FROM ad_submissions WHERE status='approved' AND end_date < CURRENT_DATE) AS expired
      `
    );
    const top = await getPool().query(
      `SELECT path, COUNT(*) AS v FROM page_views
        WHERE viewed_at >= CURRENT_DATE - 1
        GROUP BY path ORDER BY v DESC LIMIT 5`
    );
    const r = rows[0];
    const lines = (top.rows as { path: string; v: string }[]).map((p, i) => `${i + 1}. ${p.path} — ${p.v}`);
    await sendTelegram(
      `📈 <b>Yesterday report</b>\n\n` +
      `👀 Views: <b>${r.views}</b>\n` +
      `🖱 Ad clicks: <b>${r.clicks}</b>\n` +
      `✉️ Messages: <b>${r.messages}</b>\n` +
      `⛔ Ads expired: <b>${r.expired}</b>` +
      (lines.length ? `\n\n🔥 Top pages:\n${lines.join('\n')}` : '') +
      `\n🔗 ${siteUrl()}/admin/analytics`
    );
  } catch {
    // DB not available
  }
}

async function weeklyDigest() {
  const settings = await getSettings();
  if (settings.telegram_weekly_digest !== 'true') return;
  const isMonday = new Date().getDay() === 1;
  if (!isMonday) return;
  if (!(await oncePerDay('weekly_digest'))) return;
  try {
    const total = await getPool().query(
      `SELECT
         (SELECT COUNT(*) FROM page_views WHERE viewed_at >= CURRENT_DATE - 7) AS views,
         (SELECT COUNT(*) FROM ad_clicks WHERE clicked_at >= CURRENT_DATE - 7) AS clicks
      `
    );
    const topPosts = await getPool().query(
      `SELECT path, COUNT(*) AS v FROM page_views
        WHERE viewed_at >= CURRENT_DATE - 7 AND path LIKE '/blog/%'
        GROUP BY path ORDER BY v DESC LIMIT 5`
    );
    const topAds = await getPool().query(
      `SELECT a.advertiser_name, COUNT(c.id) AS clicks
         FROM ad_clicks c JOIN ad_submissions a ON a.id = c.ad_id
        WHERE c.clicked_at >= CURRENT_DATE - 7
        GROUP BY a.id ORDER BY clicks DESC LIMIT 5`
    );
    const t = total.rows[0];
    const posts = (topPosts.rows as { path: string; v: string }[]).map((p, i) => `${i + 1}. ${p.path.replace('/blog/', '')} — ${p.v}`);
    const ads = (topAds.rows as { advertiser_name: string; clicks: string }[]).map((a, i) => `${i + 1}. ${a.advertiser_name} — ${a.clicks}`);
    await sendTelegram(
      `📊 <b>Weekly digest (7 days)</b>\n\n` +
      `👀 Views: <b>${Number(t.views).toLocaleString()}</b>\n` +
      `🖱 Ad clicks: <b>${t.clicks}</b>\n` +
      `\n📝 Top posts:\n${posts.length ? posts.join('\n') : 'No blog traffic yet.'}` +
      `\n\n📣 Top ads:\n${ads.length ? ads.join('\n') : 'No ad clicks yet.'}` +
      `\n🔗 ${siteUrl()}/admin/analytics`
    );
  } catch {
    // DB not available
  }
}

async function eventDayReminders() {
  const settings = await getSettings();
  if (settings.telegram_event_reminders !== 'true') return;
  if (!(await oncePerDay('event_reminders'))) return;
  try {
    const { rows: events } = await getPool().query(
      `SELECT id, title, slug, start_date, start_time, location FROM events
        WHERE status='published' AND start_date = CURRENT_DATE
        ORDER BY start_time, id`
    );
    if (!events.length) return;

    const lines = [];
    let totalReminded = 0;
    for (const ev of events as { id: number; title: string; slug: string; start_date: Date; start_time: string; location: string }[]) {
      const { rows: regs } = await getPool().query(
        `SELECT name, email, whatsapp, reminder_sent FROM event_registrations
          WHERE event_id=$1 AND status='registered'
          ORDER BY registered_at ASC`,
        [ev.id]
      );
      const due = (regs as { name: string; email: string; whatsapp: string; reminder_sent: boolean }[]).filter((r) => !r.reminder_sent);
      if (due.length) {
        await getPool().query(
          `UPDATE event_registrations SET reminder_sent=true WHERE event_id=$1 AND status='registered' AND reminder_sent=false`,
          [ev.id]
        );
        totalReminded += due.length;
        const when = `${new Date(ev.start_date).toISOString().slice(0, 10)}` + (ev.start_time ? ` at ${ev.start_time}` : '');
        const where = ev.location ? ` · ${ev.location}` : '';
        lines.push(`${ev.title} — ${when}${where}`);
        for (const r of due) {
          lines.push(`   • ${r.name} — ${r.email} (${r.whatsapp || 'no phone'})`);
        }
      }
    }

    if (lines.length) {
      await sendTelegram(
        `📣 <b>Event day reminders — ${new Date().toISOString().slice(0, 10)}</b>\n\n${lines.join('\n')}\n\n🔗 ${siteUrl()}/admin/events`
      );
    }
  } catch {
    // DB not available
  }
}

async function expiringAds() {
  const settings = await getSettings();
  if (settings.telegram_expiring_ads !== 'true') return;
  if (!(await oncePerDay('expiring_ads'))) return;
  try {
    const { rows } = await getPool().query(
      `SELECT advertiser_name, contact, end_date FROM ad_submissions
        WHERE status='approved' AND end_date BETWEEN CURRENT_DATE AND CURRENT_DATE + 2
        ORDER BY end_date`
    );
    if (!rows.length) return;
    const lines = (rows as { advertiser_name: string; contact: string; end_date: Date }[]).map(
      (a, i) => `${i + 1}. <b>${a.advertiser_name}</b> — ends ${new Date(a.end_date).toISOString().slice(0, 10)} (${a.contact})`
    );
    await sendTelegram(
      `⏳ <b>Ads ending in 2 days</b> (renew or let them expire)\n\n${lines.join('\n')}\n🔗 ${siteUrl()}/admin/ads`
    );
  } catch {
    // DB not available
  }
}

export async function runScheduledTasks({ reports = true }: { reports?: boolean } = {}) {
  if (running) return { skipped: true, published: 0, expired: 0 };
  running = true;
  try {
    const posts = await getPool().query(
      `UPDATE blog_posts SET status='published', publish_at=COALESCE(publish_at, now())
       WHERE status='scheduled' AND publish_at <= now()
       RETURNING title, slug`
    );
    for (const p of posts.rows) {
      await sendTelegram(`📝 Blog post published: <b>${p.title}</b>\n🔗 ${siteUrl()}/blog/${p.slug}`);
    }
    const stories = await publishDueStories();
    for (const s of stories) {
      await sendTelegram(`📖 Scheduled story published: <b>${s.title}</b>\n🔗 ${siteUrl()}/stories/${s.slug}`);
    }
    const ads = await getPool().query(
      `UPDATE ad_submissions SET status='expired'
       WHERE status='approved' AND end_date < CURRENT_DATE RETURNING id`
    );
    await releaseExpiredCouponRedemptions();
    try {
      await promoteAvailableCommissions();
    } catch {
      // affiliate schema not ready
    }
    if (reports) {
      await dailyReport();
      await expiringAds();
      await weeklyDigest();
      await eventDayReminders();
    }
    return { published: (posts.rowCount ?? 0) + stories.length, expired: ads.rowCount ?? 0 };
  } finally {
    running = false;
  }
}
