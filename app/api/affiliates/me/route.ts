import { NextResponse } from 'next/server';
import { getAffiliate } from '@/lib/affiliate-session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const affiliate = await getAffiliate();
  return NextResponse.json({
    affiliate: affiliate
      ? {
          id: affiliate.id,
          name: affiliate.name,
          email: affiliate.email,
          referral_code: affiliate.referral_code,
        }
      : null,
  });
}
