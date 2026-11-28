import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { sendTelegram, siteUrl } from '@/lib/telegram';
import { getAdmin } from '@/lib/admin-auth';

export const runtime = 'nodejs';

const ACTIONS: Record<string, { sql: string; telegram?: (row: { title: string; slug?: string }) => string }> = {
  publish: {
    sql: "UPDATE events SET status='published', updated_at=now() WHERE id=$1 RETURNING title, slug",
    telegram: (r) => `📅 Event published: <b>${r.title}</b>\n🔗 ${siteUrl()}/events/${r.slug}`
  },
  unpublish: {
    sql: "UPDATE events SET status='draft', updated_at=now() WHERE id=$1 RETURNING title"
  },
  delete: { sql: 'DELETE FROM events WHERE id=$1' }
};

export async function POST(_req: NextRequest, { params }: { params: Promise<{ action: string; id: string }> }) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const { action, id } = await params;
  const fn = ACTIONS[action];
  if (!fn) return NextResponse.json({ error: 'unknown action' }, { status: 400 });
  try {
    const { rows } = await getPool().query(fn.sql, [id]);
    if (fn.telegram && rows.length) sendTelegram(fn.telegram(rows[0]));
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'failed' }, { status: 500 });
  }
}
