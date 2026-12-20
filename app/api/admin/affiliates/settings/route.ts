import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin-auth';
import { setSetting, getSettings } from '@/lib/settings';

export const runtime = 'nodejs';

const NUMERIC_KEYS = [
  'affiliate_commission_default',
  'affiliate_hold_days',
  'affiliate_min_payout',
  'affiliate_attribution_days',
] as const;

export async function GET() {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const s = (await getSettings(true)) as unknown as Record<string, string>;
  return NextResponse.json({
    affiliate_commission_default: Number(s.affiliate_commission_default ?? 10),
    affiliate_hold_days: Number(s.affiliate_hold_days ?? 7),
    affiliate_min_payout: Number(s.affiliate_min_payout ?? 2000),
    affiliate_attribution_days: Number(s.affiliate_attribution_days ?? 30),
    affiliate_auto_payout: s.affiliate_auto_payout === 'true',
  });
}

export async function POST(request: NextRequest) {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const body = await request.json();
    for (const key of NUMERIC_KEYS) {
      if (body[key] !== undefined) {
        const n = Number(body[key]);
        if (!Number.isFinite(n) || n < 0) return NextResponse.json({ error: `Invalid value for ${key}` }, { status: 400 });
        await setSetting(key, String(n));
      }
    }
    if (body.affiliate_auto_payout !== undefined) {
      await setSetting('affiliate_auto_payout', body.affiliate_auto_payout ? 'true' : 'false');
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('affiliate settings', e);
    return NextResponse.json({ error: 'Could not save affiliate settings.' }, { status: 500 });
  }
}
