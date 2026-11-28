import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { sendTelegram, siteUrl } from '@/lib/telegram';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const eventId = Number(body.event_id);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const whatsapp = String(body.whatsapp || '').trim();

    if (!eventId || !name || !email) {
      return NextResponse.json({ error: 'Event, name and email are required' }, { status: 400 });
    }

    const event = await getPool().query('SELECT title, slug FROM events WHERE id=$1 AND status=\'published\' LIMIT 1', [eventId]);
    if (!event.rows.length) {
      return NextResponse.json({ error: 'Event not found or not published' }, { status: 404 });
    }

    // Prevent duplicate registration for the same event + email
    const existing = await getPool().query('SELECT id FROM event_registrations WHERE event_id=$1 AND LOWER(email)=LOWER($2) LIMIT 1', [eventId, email]);
    if (existing.rows.length) {
      return NextResponse.json({ error: 'You are already registered for this event' }, { status: 409 });
    }

    await getPool().query(
      `INSERT INTO event_registrations (event_id, name, email, whatsapp, status)
       VALUES ($1,$2,$3,$4,'registered')`,
      [eventId, name, email, whatsapp]
    );

    const e = event.rows[0];
    sendTelegram(
      `🎟 New event registration\n\n<b>${e.title}</b>\n👤 ${name}\n✉ ${email}\n📱 ${whatsapp || '—'}\n🔗 ${siteUrl()}/events/${e.slug}`
    );

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('event register', e);
    const err = e as { code?: string; message?: string };
    let msg = 'Registration failed';
    if (err.code === '23505') msg = 'You are already registered for this event';
    return NextResponse.json({ error: msg, detail: (err.message || String(e)).slice(0, 300) }, { status: 500 });
  }
}
