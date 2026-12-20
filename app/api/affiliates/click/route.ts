import { NextRequest, NextResponse } from 'next/server';
import { recordAffiliateClick } from '@/lib/affiliates';
import { clientIp } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const ref = request.nextUrl.searchParams.get('ref') ?? '';
  let next = request.nextUrl.searchParams.get('next') ?? '/';
  if (!next.startsWith('/') || next.startsWith('//')) next = '/';
  try {
    if (/^[A-Za-z0-9_-]{3,32}$/.test(ref)) {
      await recordAffiliateClick(ref, {
        path: next,
        referrer: request.headers.get('referer') ?? '',
        ip: clientIp(request),
        userAgent: request.headers.get('user-agent') ?? '',
      });
    }
  } catch (e) {
    console.error('affiliate click', e);
  }
  return NextResponse.redirect(new URL(next, request.url));
}
