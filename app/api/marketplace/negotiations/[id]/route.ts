import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { ensureCouponSchema } from '@/lib/coupon-schema';
import { getAdmin } from '@/lib/admin-auth';
import { couponTargetError, parseCouponPayload } from '@/lib/coupons';

export const runtime = 'nodejs';

function generateDealCode(): string {
  return `DEAL-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();
    await ensureCouponSchema();

    const { id } = await params;
    const body = await request.json();
    const action = String(body.action ?? '');
    if (action === 'dismiss') {
      const { rows } = await getPool().query(
        `UPDATE marketplace_negotiations
         SET status = 'closed', admin_closed = true, admin_response = $2, responded_at = now()
         WHERE id = $1
         RETURNING *`,
        [id, typeof body.adminResponse === 'string' && body.adminResponse.trim() ? body.adminResponse.trim() : 'Dismissed']
      );
      if (!rows.length) return NextResponse.json({ error: 'Negotiation not found' }, { status: 404 });
      return NextResponse.json({ ok: true, negotiation: rows[0] });
    }
    if (action !== 'create_coupon') {
      return NextResponse.json({ error: 'Unsupported action. Use create_coupon or dismiss.' }, { status: 400 });
    }

    const discountValue = Number(body.discount_value);
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      return NextResponse.json({ error: 'Enter a discount amount greater than 0.' }, { status: 400 });
    }

    const { rows: negRows } = await getPool().query(
      'SELECT * FROM marketplace_negotiations WHERE id = $1',
      [id]
    );
    if (!negRows.length) return NextResponse.json({ error: 'Negotiation not found' }, { status: 404 });
    const neg = negRows[0];
    if (neg.coupon_code) {
      return NextResponse.json(
        { error: 'A coupon has already been created for this proposal.', negotiation: neg },
        { status: 409 }
      );
    }
    if (neg.admin_closed || neg.status === 'closed') {
      return NextResponse.json({ error: 'This proposal was dismissed and cannot be turned into a coupon.' }, { status: 400 });
    }

    const { rows: listingRows } = await getPool().query(
      'SELECT title FROM marketplace_listings WHERE id = $1',
      [neg.listing_id]
    );
    const listingTitle = listingRows[0]?.title || `Listing #${neg.listing_id}`;

    const requestedCode = typeof body.code === 'string' ? body.code.trim() : '';
    const code = requestedCode || generateDealCode();

    let expiresAt: string | null = null;
    if (body.expires_in_days !== undefined && body.expires_in_days !== null && String(body.expires_in_days).trim() !== '') {
      const days = Math.floor(Number(body.expires_in_days));
      if (!Number.isFinite(days) || days < 1) {
        return NextResponse.json({ error: 'Coupon validity must be at least 1 day.' }, { status: 400 });
      }
      expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    }

    const parsed = parseCouponPayload({
      code,
      description: `Negotiated price — ${listingTitle}`.slice(0, 240),
      discount_type: 'fixed',
      discount_value: discountValue,
      max_discount: 0,
      applies_to: 'products',
      listing_id: neg.listing_id,
      category_id: null,
      starts_at: null,
      expires_at: expiresAt,
      max_uses: 1,
      max_uses_per_customer: 1,
      min_order: 0,
      is_active: true,
    });
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const targetError = await couponTargetError(parsed.value);
    if (targetError) return NextResponse.json({ error: targetError }, { status: 400 });

    const c = parsed.value;
    let coupon;
    try {
      const { rows } = await getPool().query(
        `INSERT INTO coupons
          (code, description, discount_type, discount_value, max_discount, applies_to,
           listing_id, category_id, starts_at, expires_at, max_uses, max_uses_per_customer,
           min_order, is_active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         RETURNING *`,
        [
          c.code,
          c.description,
          c.discount_type,
          c.discount_value,
          c.max_discount,
          c.applies_to,
          c.listing_id,
          c.category_id,
          c.starts_at,
          c.expires_at,
          c.max_uses,
          c.max_uses_per_customer,
          c.min_order,
          c.is_active,
        ]
      );
      coupon = rows[0];
    } catch (e) {
      if ((e as { code?: string }).code === '23505') {
        return NextResponse.json({ error: 'A coupon with this code already exists. Try another code.' }, { status: 409 });
      }
      throw e;
    }

    const { rows: updated } = await getPool().query(
      `UPDATE marketplace_negotiations
       SET coupon_id = $1, coupon_code = $2, status = 'coupon_created',
           admin_response = $3, responded_at = now()
       WHERE id = $4
       RETURNING *`,
      [coupon.id, coupon.code, `Coupon created: ${coupon.code}`, id]
    );

    return NextResponse.json({ ok: true, coupon, negotiation: updated[0] });
  } catch (error) {
    console.error('Create negotiation coupon error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create coupon' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();

    const { id } = await params;
    await getPool().query('DELETE FROM marketplace_negotiations WHERE id = $1', [id]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Delete negotiation error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed to delete' }, { status: 500 });
  }
}
