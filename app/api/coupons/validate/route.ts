import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { previewCoupon, type CouponContext } from '@/lib/coupons';
import { rateLimit, clientIp } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  if (!rateLimit(`coupon:${clientIp(req)}`, 30, 10 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many coupon attempts. Try again later.' }, { status: 429 });
  }
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const context: CouponContext = 'listing';
    const itemId = Number(body.item_id ?? body.listing_id);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return NextResponse.json({ error: 'Choose a product first.' }, { status: 400 });
    }

    const { rows } = await getPool().query(
      "SELECT COALESCE(discounted_price, normal_price) AS price FROM marketplace_listings WHERE id=$1 AND status='published'",
      [itemId]
    );
    if (!rows.length) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    const amount = Number(rows[0].price) || 0;
    if (!(amount > 0)) {
      return NextResponse.json({ error: 'This item is free — no coupon needed.' }, { status: 400 });
    }

    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const result = await previewCoupon({
      code: String(body.code || ''),
      context,
      itemId,
      amount,
      email
    });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true, ...result.preview });
  } catch (e) {
    console.error('validate coupon', e);
    return NextResponse.json({ error: 'Could not check this coupon right now.' }, { status: 500 });
  }
}
