import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { getDeliveryByToken, recordDeliveryDownload } from '@/lib/marketplace';
import { getImage } from '@/lib/uploads';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get('token');
    if (!token) {
      return NextResponse.json({ error: 'token required' }, { status: 400 });
    }

    const delivery = await getDeliveryByToken(token);
    if (!delivery) {
      return NextResponse.json({ error: 'Invalid or expired delivery link' }, { status: 404 });
    }

    // Only paid orders can access delivery links
    const { rows: orderRows } = await getPool().query(
      `SELECT payment_status FROM marketplace_orders WHERE id=$1`,
      [delivery.order_id]
    );
    if (!orderRows.length || orderRows[0].payment_status !== 'completed') {
      return NextResponse.json({ error: 'Payment is required before accessing this delivery' }, { status: 403 });
    }

    if (delivery.expires_at && new Date(delivery.expires_at) < new Date()) {
      return NextResponse.json({ error: 'This delivery link has expired' }, { status: 410 });
    }
    if (delivery.max_downloads !== null && delivery.download_count >= delivery.max_downloads) {
      return NextResponse.json({ error: 'Download limit exceeded' }, { status: 403 });
    }

    let accessUrl = delivery.access_url;

    if (delivery.delivery_type === 'file') {
      const { rows: listingRows } = await getPool().query(
        `SELECT delivery_config FROM marketplace_listings WHERE id=$1`,
        [delivery.listing_id]
      );
      const config = (listingRows[0]?.delivery_config ?? {}) as Record<string, unknown>;
      const fileId = typeof config.file_id === 'string' ? config.file_id : accessUrl;
      if (!fileId) {
        return NextResponse.json({ error: 'No file attached to this delivery' }, { status: 404 });
      }
      const ok = await recordDeliveryDownload(token);
      if (!ok) return NextResponse.json({ error: 'Download limit exceeded' }, { status: 403 });
      const file = await getImage(fileId);
      if (!file) return NextResponse.json({ error: 'File not found' }, { status: 404 });
      return new NextResponse(new Uint8Array(file.buffer), {
        headers: {
          'Content-Type': file.contentType,
          'Content-Disposition': `attachment; filename="${file.filename.replace(/"/g, '')}"`,
          'Cache-Control': 'private, no-cache, no-store, must-revalidate',
        },
      });
    }

    // Link / external delivery
    if (!accessUrl) {
      const { rows: listingRows } = await getPool().query(
        `SELECT delivery_config FROM marketplace_listings WHERE id=$1`,
        [delivery.listing_id]
      );
      const config = (listingRows[0]?.delivery_config ?? {}) as Record<string, unknown>;
      if (typeof config.link === 'string') accessUrl = config.link;
    }
    if (!accessUrl) {
      return NextResponse.json({ error: 'Delivery link is not available yet' }, { status: 404 });
    }
    const ok = await recordDeliveryDownload(token);
    if (!ok) return NextResponse.json({ error: 'Download limit exceeded' }, { status: 403 });
    return NextResponse.redirect(accessUrl, 302);
  } catch (error) {
    console.error('Delivery access error:', error);
    return NextResponse.json({ error: 'Failed to access delivery' }, { status: 500 });
  }
}
