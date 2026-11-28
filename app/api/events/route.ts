import { NextResponse } from 'next/server';
import getPool from '@/lib/db';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const { rows } = await getPool().query(
      `SELECT id, title, slug, description, cover_image, start_date, start_time,
              end_date, end_time, location, is_featured, status, created_at, updated_at
       FROM events
       WHERE status='published' AND start_date >= CURRENT_DATE
       ORDER BY start_date ASC, start_time ASC, id DESC`
    );
    return NextResponse.json({ ok: true, events: rows });
  } catch (e) {
    console.error('events list', e);
    return NextResponse.json({ error: 'failed to load events' }, { status: 500 });
  }
}
