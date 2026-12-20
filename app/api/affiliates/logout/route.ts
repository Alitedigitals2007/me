import { NextResponse } from 'next/server';
import { destroyAffiliateSession } from '@/lib/affiliate-session';

export const runtime = 'nodejs';

export async function POST() {
  await destroyAffiliateSession();
  return NextResponse.json({ ok: true });
}
