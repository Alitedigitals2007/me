import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { sendTelegram, siteUrl } from '@/lib/telegram';
import { getAdmin } from '@/lib/admin-auth';
import { slugify } from '@/lib/utils';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const { rows } = await getPool().query(
      `SELECT id, title, slug, description, cover_image, start_date, start_time,
              end_date, end_time, location, is_featured, status, created_at, updated_at
       FROM events ORDER BY start_date ASC, start_time ASC, id DESC`
    );
    return NextResponse.json({ ok: true, events: rows });
  } catch (e) {
    console.error('admin events list', e);
    return NextResponse.json({ error: 'failed to load events' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const fd = await req.formData();
    const id = String(fd.get('id') || '').trim();
    const title = String(fd.get('title') || '').trim();
    if (!title) return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    const slugBase = slugify(String(fd.get('slug') || '') || title);
    const description = String(fd.get('description') || '').trim();
    const coverImage = String(fd.get('cover_image') || '').trim();
    const startDate = String(fd.get('start_date') || '').trim();
    const startTime = String(fd.get('start_time') || '').trim();
    const endDate = String(fd.get('end_date') || '').trim();
    const endTime = String(fd.get('end_time') || '').trim();
    const location = String(fd.get('location') || '').trim();
    const isFeatured = String(fd.get('is_featured') === 'on');
    const status = ['draft', 'published'].includes(String(fd.get('status'))) ? String(fd.get('status')) : 'published';

    if (!startDate) return NextResponse.json({ error: 'Start date is required' }, { status: 400 });

    let slug = slugBase;
    const pool = getPool();
    if (id) {
      const { rows: dupe } = await pool.query('SELECT id FROM events WHERE slug=$1 AND id<>$2 LIMIT 1', [slug, id]);
      if (dupe.length) slug = `${slugBase}-${id}`;
      const { rows } = await pool.query(
        `UPDATE events SET title=$1, slug=$2, description=$3, cover_image=COALESCE(NULLIF($4,''), cover_image),
                 start_date=$5, start_time=$6, end_date=$7, end_time=$8, location=$9,
                 is_featured=$10, status=$11, updated_at=now()
                 WHERE id=$12 RETURNING title, slug`,
        [title, slug, description, coverImage, startDate, startTime, endDate, endTime, location, isFeatured, status, id]
      );
      if (!rows.length) return NextResponse.json({ error: 'Event not found' }, { status: 404 });
      if (rows[0].status === 'published' && status === 'published') {
        sendTelegram(`📅 Event updated: <b>${rows[0].title}</b>\n🔗 ${siteUrl()}/events/${rows[0].slug}`);
      }
    } else {
      const { rows: dupe } = await pool.query('SELECT id FROM events WHERE slug=$1 LIMIT 1', [slug]);
      if (dupe.length) slug = `${slugBase}-${Date.now().toString(36)}`;
      await pool.query(
        `INSERT INTO events (title, slug, description, cover_image, start_date, start_time, end_date, end_time, location, is_featured, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [title, slug, description, coverImage, startDate, startTime, endDate, endTime, location, isFeatured, status]
      );
      if (status === 'published') {
        sendTelegram(`📅 New event published: <b>${title}</b>\n🔗 ${siteUrl()}/events/${slug}`);
      }
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('admin event save', e);
    const err = e as { code?: string; message?: string };
    let msg = 'Save failed';
    if (err.code === '23505') msg = 'An event with this slug already exists';
    else if (err.code === '23502') msg = `Required field missing: ${(err.message || '').match(/column "([^"]+)"/)?.[1] ?? 'unknown'}`;
    return NextResponse.json({ error: msg, detail: (err.message || String(e)).slice(0, 300) }, { status: 500 });
  }
}
