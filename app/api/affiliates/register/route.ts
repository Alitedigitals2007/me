import { NextRequest, NextResponse } from 'next/server';
import { registerAffiliate } from '@/lib/affiliates';
import { createAffiliateSession } from '@/lib/affiliate-session';
import { rateLimit, clientIp } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    if (!rateLimit(`aff-reg:${clientIp(request)}`, 10, 60 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many sign-up attempts. Please try again later.' }, { status: 429 });
    }
    const body = await request.json();
    const result = await registerAffiliate({
      name: String(body.name ?? ''),
      email: String(body.email ?? ''),
      phone: String(body.phone ?? ''),
      password: String(body.password ?? ''),
      referred_by: typeof body.referred_by === 'string' ? body.referred_by : undefined,
    });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    await createAffiliateSession({
      id: result.affiliate.id,
      name: result.affiliate.name,
      email: result.affiliate.email,
      referral_code: result.affiliate.referral_code,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('affiliate register', e);
    return NextResponse.json({ error: 'Could not create your account right now.' }, { status: 500 });
  }
}
