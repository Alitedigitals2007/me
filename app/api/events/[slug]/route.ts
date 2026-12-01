import { NextResponse } from 'next/server';
import getPool from '@/lib/db';

export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const { rows } = await getPool().query(
      `SELECT id, title, slug, description, cover_image, start_date, start_time,
              end_date, end_time, location, is_featured, status, created_at, updated_at
       FROM events WHERE slug=$1 AND status='published' LIMIT 1`,
      [slug]
    );
    if (!rows.length) return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    return NextResponse.json({ ok: true, event: rows[0] });
  } catch (e) {
    console.error('event detail', e);
    return NextResponse.json({ error: 'failed to load event' }, { status: 500 });
  }
}
