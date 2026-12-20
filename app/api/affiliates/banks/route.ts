import { NextResponse } from 'next/server';
import { getAffiliate } from '@/lib/affiliate-session';
import { listBanks } from '@/lib/paystack';

export const runtime = 'nodejs';

export async function GET() {
  const session = await getAffiliate();
  if (!session) return NextResponse.json({ error: 'Please log in.' }, { status: 401 });
  try {
    const banks = await listBanks();
    return NextResponse.json({ banks });
  } catch (e) {
    console.error('list banks', e);
    return NextResponse.json({ banks: [], error: 'Could not load the bank list. You can type your bank name and code manually.' });
  }
}
