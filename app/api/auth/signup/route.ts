import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import getPool from '@/lib/db';
import { destroySession } from '@/lib/session';
import { ensureAffiliateSchema } from '@/lib/affiliate-schema';
import { createAffiliateSession, destroyAffiliateSession } from '@/lib/affiliate-session';
import { registerAffiliate } from '@/lib/affiliates';
import { ensureWriterSchema } from '@/lib/writer-schema';
import { destroyWriterSession } from '@/lib/writer-session';
import { sendTelegram, siteUrl } from '@/lib/telegram';
import { rateLimit, clientIp } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  if (!rateLimit(`auth-signup:${clientIp(req)}`, 5, 10 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
  }
  try {
    const { role, name, email, password, phone } = await req.json();
    if (role !== 'affiliate' && role !== 'writer') {
      return NextResponse.json({ error: 'Choose whether you want to join as an affiliate or a writer' }, { status: 400 });
    }

    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanName || cleanName.length > 80) return NextResponse.json({ error: 'Your name is required' }, { status: 400 });
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) return NextResponse.json({ error: 'A valid email is required' }, { status: 400 });
    if (!password || String(password).length < 8) {
      return NextResponse.json({ error: 'Password must be at least 8 characters' }, { status: 400 });
    }

    await Promise.all([ensureAffiliateSchema(), ensureWriterSchema()]);
    const pool = getPool();

    const [admins, affiliates, writers] = await Promise.all([
      pool.query('SELECT id FROM users WHERE LOWER(email) = $1', [cleanEmail]),
      pool.query('SELECT id FROM affiliates WHERE LOWER(email) = $1', [cleanEmail]),
      pool.query('SELECT id FROM writer_users WHERE LOWER(email) = $1', [cleanEmail])
    ]);
    if (admins.rows.length || affiliates.rows.length || writers.rows.length) {
      return NextResponse.json({ error: 'An account with this email already exists — log in instead.' }, { status: 409 });
    }

    if (role === 'affiliate') {
      const result = await registerAffiliate({
        name: cleanName,
        email: cleanEmail,
        phone: String(phone || '').trim(),
        password: String(password),
      });
      if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
      await Promise.all([destroySession(), destroyWriterSession(), destroyAffiliateSession()]);
      await createAffiliateSession({
        id: result.affiliate.id,
        name: result.affiliate.name,
        email: result.affiliate.email,
        referral_code: result.affiliate.referral_code,
      });
      sendTelegram(
        `🤝 <b>New affiliate joined</b>\n` +
        `👤 ${result.affiliate.name} (${result.affiliate.email})\n` +
        `🔗 ${siteUrl()}/admin/affiliates`
      );
      return NextResponse.json({ ok: true, role, redirect: '/affiliates/dashboard' });
    }

    const hash = await bcrypt.hash(String(password), 10);
    const { rows } = await pool.query(
      `INSERT INTO writer_users (name, email, password_hash, status) VALUES ($1, $2, $3, 'pending') RETURNING id, name, email`,
      [cleanName, cleanEmail, hash]
    );

    sendTelegram(
      `📝 <b>New writer application</b>\n` +
      `👤 ${rows[0].name} (${rows[0].email})\n` +
      `🔗 ${siteUrl()}/admin/writers`
    );

    return NextResponse.json({
      ok: true,
      role,
      pending: true,
      message: 'Application received! Your writer account is pending admin approval — you can log in once it is approved.'
    });
  } catch (e) {
    console.error('auth signup', e);
    return NextResponse.json({ error: 'Signup failed. Try again.' }, { status: 500 });
  }
}
