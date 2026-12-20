import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { getAdmin } from '@/lib/admin-auth';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    await ensureMarketplaceSchema();
    const body = await request.json();
    const { listingId, customerEmail, customerName, customerPhone, proposedPrice, proposedQuantity, customerMessage, action, negotiationId, adminResponse } = body;

    if (action === 'respond' && negotiationId && adminResponse) {
      // Admin responding to a negotiation
      const isAdmin = await getAdmin();
      if (!isAdmin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

      const status = adminResponse === 'accept' ? 'accepted' : adminResponse === 'decline' ? 'declined' : adminResponse === 'close' ? 'closed' : 'pending';
      const adminClosed = adminResponse === 'close';

      const { rows } = await getPool().query(
        `UPDATE marketplace_negotiations
         SET status = $1, admin_response = $2, responded_at = now(), admin_closed = $3
         WHERE id = $4
         RETURNING *`,
        [status, adminResponse, adminClosed, negotiationId]
      );

      if (!rows.length) return NextResponse.json({ error: 'Negotiation not found' }, { status: 404 });

      const neg = rows[0];

      // If accepted, update any carts linked to this negotiation
      if (status === 'accepted') {
        await getPool().query(
          `UPDATE marketplace_carts
           SET negotiation_status = 'accepted', negotiated_price = $1
           WHERE negotiation_id = $2`,
          [neg.proposed_price, negotiationId]
        );
      }

      return NextResponse.json({ ok: true, negotiation: neg });
    }

    // Customer creating a new negotiation
    if (!listingId || !customerEmail || !proposedPrice) {
      return NextResponse.json({ error: 'listingId, customerEmail, and proposedPrice required' }, { status: 400 });
    }

    // Verify listing exists and allows negotiation
    const { rows: listingRows } = await getPool().query(
      'SELECT id, negotiation_enabled FROM marketplace_listings WHERE id = $1',
      [listingId]
    );
    if (!listingRows.length) return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    if (!listingRows[0].negotiation_enabled) {
      return NextResponse.json({ error: 'Negotiation is not enabled for this item' }, { status: 400 });
    }

    const price = Number(proposedPrice);
    const qty = Number(proposedQuantity) || 1;

    const { rows } = await getPool().query(
      `INSERT INTO marketplace_negotiations
        (listing_id, customer_email, customer_name, customer_phone, proposed_price, proposed_quantity, customer_message)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [listingId, customerEmail, customerName ?? null, customerPhone ?? null, price, qty, customerMessage ?? null]
    );

    // Link cart to negotiation if provided
    const cartId = body.cartId;
    if (cartId) {
      await getPool().query(
        `UPDATE marketplace_carts
         SET negotiation_status = 'pending', negotiation_id = $1
         WHERE id = $2`,
        [rows[0].id, cartId]
      );
    }

    return NextResponse.json({ ok: true, negotiation: rows[0] });
  } catch (error) {
    console.error('Negotiation error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Negotiation failed' }, { status: 500 });
  }
}
