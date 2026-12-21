import { NextRequest, NextResponse } from 'next/server';
import { getImage } from '@/lib/uploads';
import getPool from '@/lib/db';
import { getAdmin } from '@/lib/admin-auth';

export const runtime = 'nodejs';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const file = await getImage(id);
    if (!file) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    if (file.folder === 'deliveries') {
      const admin = await getAdmin();
      if (!admin) {
        const { rows } = await getPool().query(
          `SELECT (
             EXISTS (SELECT 1 FROM marketplace_listings WHERE delivery_config::text LIKE '%' || $1 || '%')
             OR EXISTS (SELECT 1 FROM marketplace_order_items WHERE delivery_config::text LIKE '%' || $1 || '%')
           ) AS protected`,
          [String(id)]
        ).catch(() => ({ rows: [{ protected: true }] }));
        if (rows[0]?.protected) {
          return NextResponse.json({ error: 'Purchase required. Use the secure delivery link from your order.' }, { status: 403 });
        }
      }
    }

    // Paid product files require a completed purchase; everything else is publicly servable
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (isUuid) {
      const paidFile = await getPool().query(
        `SELECT EXISTS (
           SELECT 1 FROM marketplace_deliveries d
             JOIN marketplace_orders o ON o.id = d.order_id
             JOIN marketplace_listings l ON l.id = d.listing_id
            WHERE o.payment_status = 'completed'
              AND d.revoked = false
              AND l.delivery_config->>'file_id' = $1
         ) OR EXISTS (
           SELECT 1 FROM marketplace_purchases p
             JOIN marketplace_listings l ON l.id = p.listing_id
            WHERE p.status = 'completed'
              AND l.file_id = $1::uuid
         ) AS purchased`,
        [id]
      );
      if (paidFile.rows.length && !paidFile.rows[0].purchased) {
        return NextResponse.json({ error: 'Purchase required to download this file' }, { status: 403 });
      }
    }

    return new NextResponse(new Uint8Array(file.buffer), {
      headers: {
        'Content-Type': file.contentType,
        'Content-Disposition': `attachment; filename="${file.filename}"`,
        'Cache-Control': 'private, no-cache, no-store, must-revalidate'
      }
    });
  } catch (e) {
    console.error('file download', e);
    return NextResponse.json({ error: 'Failed to download file' }, { status: 500 });
  }
}