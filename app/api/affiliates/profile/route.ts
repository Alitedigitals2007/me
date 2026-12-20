import { NextRequest, NextResponse } from 'next/server';
import { getAffiliate } from '@/lib/affiliate-session';
import { updateAffiliateProfile } from '@/lib/affiliates';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const session = await getAffiliate();
    if (!session) return NextResponse.json({ error: 'Please log in.' }, { status: 401 });
    const body = await request.json();
    const result = await updateAffiliateProfile(session.id, { name: body.name, phone: body.phone });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true, affiliate: result.affiliate });
  } catch (e) {
    console.error('affiliate profile', e);
    return NextResponse.json({ error: 'Could not update profile right now.' }, { status: 500 });
  }
}
