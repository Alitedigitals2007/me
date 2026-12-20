import { NextRequest, NextResponse } from 'next/server';
import { authenticateAffiliate } from '@/lib/affiliates';
import { createAffiliateSession } from '@/lib/affiliate-session';
import { rateLimit, clientIp } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    if (!rateLimit(`aff-login:${clientIp(request)}`, 15, 15 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many login attempts. Please wait and try again.' }, { status: 429 });
    }
    const body = await request.json();
    const affiliate = await authenticateAffiliate(String(body.email ?? ''), String(body.password ?? ''));
    if (!affiliate) {
      return NextResponse.json({ error: 'Invalid email or password, or account suspended.' }, { status: 401 });
    }
    await createAffiliateSession({
      id: affiliate.id,
      name: affiliate.name,
      email: affiliate.email,
      referral_code: affiliate.referral_code,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('affiliate login', e);
    return NextResponse.json({ error: 'Could not log you in right now.' }, { status: 500 });
  }
}
