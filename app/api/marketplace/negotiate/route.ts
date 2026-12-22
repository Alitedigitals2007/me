import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { cleanTypeConfig, normalizeListingType } from '@/lib/marketplace-input';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    await ensureMarketplaceSchema();
    const body = await request.json();
    const { listingId, customerEmail, customerName, customerPhone, proposedPrice, basePrice, proposedQuantity, customerMessage, package_id, ad_type_id, ad_days } = body;

    // Customer submitting a proposal for admin review. The admin may create a
    // coupon for the buyer; proposals never change checkout prices directly.
    if (
      !listingId ||
      !customerEmail ||
      proposedPrice === undefined ||
      proposedPrice === null ||
      proposedPrice === ''
    ) {
      return NextResponse.json({ error: 'listingId, customerEmail, and proposedPrice required' }, { status: 400 });
    }

    const email = String(customerEmail).trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return NextResponse.json({ error: 'Enter a valid email address' }, { status: 400 });
    }

    // Verify listing exists and allows negotiation proposals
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
    const parsedBase = Number(basePrice);
    const baseUnitPrice = Number.isFinite(parsedBase) && parsedBase >= 0 ? parsedBase : null;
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

    // Advertising proposals must record the selected ad type + duration so admin
    // knows exactly which ad option the proposal refers to.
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
        (listing_id, customer_email, customer_name, customer_phone, proposed_price, base_unit_price, proposed_quantity, customer_message, package_id, ad_type_id, ad_days)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        listingId,
        email,
        customerName ?? null,
        customerPhone ?? null,
        price,
        baseUnitPrice,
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
