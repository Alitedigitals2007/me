import { NextRequest, NextResponse } from 'next/server';
import { priceCheckoutSelections, publicLineBreakdown, type CheckoutSelectionInput } from '@/lib/marketplace-pricing';
import { rateLimit, clientIp } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    if (!rateLimit(`mkt-preview:${clientIp(request)}`, 80, 10 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many price checks. Please try again shortly.' }, { status: 429 });
    }
    const body = (await request.json()) as {
      selections?: CheckoutSelectionInput[];
      coupon_code?: string;
      email?: string;
    };
    const selections = Array.isArray(body.selections) ? body.selections : [];
    if (!selections.length) {
      return NextResponse.json({ error: 'Choose a product or package first.' }, { status: 400 });
    }
    const result = await priceCheckoutSelections({
      selections,
      couponCode: body.coupon_code,
      email: typeof body.email === 'string' ? body.email.trim() : null,
      strictCoupon: false,
      preview: true,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    const data = result.data;
    return NextResponse.json({
      ok: true,
      lines: publicLineBreakdown(data.lines),
      subtotal: data.subtotal,
      discount: data.discount,
      total: data.total,
      coupon_code: data.coupon_code,
      coupon_error: data.coupon_error ?? null,
      coupon: data.coupon_preview
        ? {
            code: data.coupon_preview.code,
            description: data.coupon_preview.description,
            discount: data.coupon_preview.discount,
            eligible_amount: data.coupon_preview.eligible_amount,
          }
        : null,
    });
  } catch (e) {
    console.error('checkout preview error', e);
    return NextResponse.json({ error: 'Could not calculate the price right now.' }, { status: 500 });
  }
}
