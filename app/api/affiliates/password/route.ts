import { NextRequest, NextResponse } from 'next/server';
import { getAffiliate } from '@/lib/affiliate-session';
import { changeAffiliatePassword } from '@/lib/affiliates';
import { rateLimit, clientIp } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const session = await getAffiliate();
    if (!session) return NextResponse.json({ error: 'Please log in.' }, { status: 401 });
    if (!rateLimit(`aff-pass:${session.id}:${clientIp(request)}`, 5, 10 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many attempts. Please wait and try again.' }, { status: 429 });
    }
    const body = await request.json();
    const result = await changeAffiliatePassword(session.id, String(body.current_password ?? ''), String(body.new_password ?? ''));
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('affiliate password', e);
    return NextResponse.json({ error: 'Could not change password right now.' }, { status: 500 });
  }
}
