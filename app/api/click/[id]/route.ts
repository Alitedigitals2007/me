import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { siteUrl } from '@/lib/telegram';

export const runtime = 'nodejs';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const { rows } = await getPool().query(
      "SELECT target_url FROM ad_submissions WHERE id=$1 AND status='approved'",
      [id]
    );
    if (rows.length && rows[0].target_url) {
      // Awaited so the click isn't lost when the serverless function freezes
      try {
        await getPool().query('INSERT INTO ad_clicks (ad_id) VALUES ($1)', [id]);
      } catch { /* counting must never block the redirect */ }
      return NextResponse.redirect(rows[0].target_url, 302);
    }
  } catch { /* fall through to home */ }
  return NextResponse.redirect(new URL('/', siteUrl()), 302);
}

