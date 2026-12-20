import { NextRequest, NextResponse } from 'next/server';
import { getAffiliate } from '@/lib/affiliate-session';
import { updateAffiliateBank } from '@/lib/affiliates';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const session = await getAffiliate();
    if (!session) return NextResponse.json({ error: 'Please log in.' }, { status: 401 });
    const body = await request.json();
    const result = await updateAffiliateBank(session.id, {
      bank_name: String(body.bank_name ?? ''),
      bank_code: String(body.bank_code ?? ''),
      account_number: String(body.account_number ?? ''),
    });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true, affiliate: result.affiliate });
  } catch (e) {
    console.error('affiliate bank', e);
    return NextResponse.json({ error: 'Could not save bank details right now.' }, { status: 500 });
  }
}
