import { NextRequest, NextResponse } from 'next/server';
import { getAffiliate } from '@/lib/affiliate-session';
import { requestWithdrawal } from '@/lib/affiliates';
import { rateLimit, clientIp } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const session = await getAffiliate();
    if (!session) return NextResponse.json({ error: 'Please log in.' }, { status: 401 });
    if (!rateLimit(`aff-withdraw:${session.id}:${clientIp(request)}`, 5, 10 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many withdrawal requests. Please wait.' }, { status: 429 });
    }
    let amount: number | undefined;
    try {
      const body = await request.json();
      if (body?.amount !== undefined && body?.amount !== null && body?.amount !== '') amount = Number(body.amount);
    } catch {
      /* no body */
    }
    const result = await requestWithdrawal(session.id, amount);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true, transfer: result.transfer });
  } catch (e) {
    console.error('affiliate withdraw', e);
    return NextResponse.json({ error: 'Could not request withdrawal right now.' }, { status: 500 });
  }
}
