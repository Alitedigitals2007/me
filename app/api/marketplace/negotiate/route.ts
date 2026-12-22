import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { getAdmin } from '@/lib/admin-auth';
import { cleanTypeConfig, normalizeListingType } from '@/lib/marketplace-input';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    await ensureMarketplaceSchema();
    const body = await request.json();
    const { listingId, customerEmail, customerName, customerPhone, proposedPrice, proposedQuantity, customerMessage, action, negotiationId, adminResponse, package_id, ad_type_id, ad_days } = body;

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
    if (
      !listingId ||
      !customerEmail ||
      proposedPrice === undefined ||
      proposedPrice === null ||
      proposedPrice === ''
    ) {
      return NextResponse.json({ error: 'listingId, customerEmail, and proposedPrice required' }, { status: 400 });
    }

    // Verify listing exists and allows negotiation
    const { rows: listingRows } = await getPool().query(
      'SELECT id, listing_type, negotiation_enabled, packages, type_config FROM marketplace_listings WHERE id = $1',
      [listingId]
    );
    if (!listingRows.length) return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    const listingRow = listingRows[0];
    if (!listingRow.negotiation_enabled) {
      return NextResponse.json({ error: 'Negotiation is not enabled for this item' }, { status: 400 });
    }

    const price = Number(proposedPrice);
    if (!Number.isFinite(price) || price < 0) {
      return NextResponse.json({ error: 'Enter a valid proposed price' }, { status: 400 });
    }
    const qty = Math.max(1, Math.floor(Number(proposedQuantity) || 1));
    const listingType = normalizeListingType(listingRow.listing_type, 'simple_product');

    // Validate that the selected package (if any) belongs to this listing.
    let normalizedPackageId: string | null = null;
    if (package_id !== undefined && package_id !== null && String(package_id).trim() !== '') {
      const packages = Array.isArray(listingRow.packages) ? listingRow.packages : [];
      const match = packages.find((p: { id?: unknown }) => String(p?.id ?? '') === String(package_id).trim());
      if (!match) {
        return NextResponse.json({ error: 'The selected package is not valid for this listing' }, { status: 400 });
      }
      normalizedPackageId = String(package_id).trim();
    }

    // Advertising negotiations must record the selected ad type + duration so the
    // agreed price cannot be reused for a different ad option.
    let normalizedAdTypeId: string | null = null;
    let normalizedAdDays: number | null = null;
    if (listingType === 'advertising') {
      const typeConfig = cleanTypeConfig(listingRow.type_config);
      const requestedTypeId = String(ad_type_id ?? '').trim();
      const requestedDays = Math.floor(Number(ad_days));
      const adType = (typeConfig.ad_types ?? []).find((t) => t.id === requestedTypeId && t.durations.length > 0);
      if (!adType) {
        return NextResponse.json({ error: 'Choose a valid ad type for your negotiation' }, { status: 400 });
      }
      const duration = adType.durations.find((d) => Number(d.days) === requestedDays);
      if (!duration) {
        return NextResponse.json({ error: 'Choose a valid duration (in days) for your negotiation' }, { status: 400 });
      }
      normalizedAdTypeId = adType.id;
      normalizedAdDays = Number(duration.days);
      normalizedPackageId = null;
    }

    const { rows } = await getPool().query(
      `INSERT INTO marketplace_negotiations
        (listing_id, customer_email, customer_name, customer_phone, proposed_price, proposed_quantity, customer_message, package_id, ad_type_id, ad_days)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        listingId,
        customerEmail,
        customerName ?? null,
        customerPhone ?? null,
        price,
        qty,
        customerMessage ?? null,
        normalizedPackageId,
        normalizedAdTypeId,
        normalizedAdDays,
      ]
    );

    return NextResponse.json({ ok: true, negotiation: rows[0] });
  } catch (error) {
    console.error('Negotiation error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Negotiation failed' }, { status: 500 });
  }
}
