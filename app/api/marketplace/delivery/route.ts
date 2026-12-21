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

    // Prefer the delivery-time snapshot (stored on the delivery, then the
    // structured order line) so replacing listing files later never changes
    // what an existing customer receives. Fall back to the live listing only
    // for legacy deliveries created before snapshots existed.
    let config = (delivery.delivery_config && typeof delivery.delivery_config === 'object'
      ? delivery.delivery_config
      : {}) as Record<string, unknown>;
    if (!Object.keys(config).length && delivery.order_item_id) {
      const { rows: itemRows } = await getPool().query(
        `SELECT delivery_config FROM marketplace_order_items WHERE id=$1 AND order_id=$2 LIMIT 1`,
        [delivery.order_item_id, delivery.order_id]
      );
      if (itemRows[0]?.delivery_config && typeof itemRows[0].delivery_config === 'object') {
        config = itemRows[0].delivery_config as Record<string, unknown>;
      }
    }
    if (!Object.keys(config).length) {
      const { rows: listingRows } = await getPool().query(
        `SELECT delivery_config FROM marketplace_listings WHERE id=$1`,
        [delivery.listing_id]
      );
      config = (listingRows[0]?.delivery_config ?? {}) as Record<string, unknown>;
    }

    if (delivery.delivery_type === 'file') {
      type DeliveryFile = { name?: string; url?: string };
      const rawFiles: DeliveryFile[] = Array.isArray(config.files)
        ? (config.files as unknown[]).filter((f): f is DeliveryFile => !!f && typeof f === 'object')
        : [];
      const files = rawFiles.filter((f) => typeof f.url === 'string' && /^(\/api\/image\/[A-Za-z0-9-]+|https?:\/\/)\S+$/.test(f.url as string));
      let fileId = typeof config.file_id === 'string' && config.file_id
        ? config.file_id
        : (accessUrl && /^\/api\/image\/([A-Za-z0-9-]+)$/.test(accessUrl) ? accessUrl.replace('/api/image/', '') : null);

      if (!files.length && !fileId) {
        return NextResponse.json({ error: 'No file attached to this delivery' }, { status: 404 });
      }

      const chosenParam = searchParams.get('file');
      if (files.length > 1 && chosenParam === null) {
        const escape = (v: string) => v.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
        const rows = files.map((f, i) => `
          <li><a href="?token=${encodeURIComponent(token)}&amp;file=${i}">${escape(String(f.name || `File ${i + 1}`))}</a></li>`).join('');
        const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Your files</title><style>body{font-family:system-ui,sans-serif;max-width:640px;margin:40px auto;padding:0 20px;line-height:1.5}h1{font-size:1.3rem}li{margin:10px 0}a{color:#b45309}</style></head><body><h1>Your download files</h1><ul>${rows}</ul><p>These links are unique to your order. Do not share them.</p></body></html>`;
        return new NextResponse(html, {
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'private, no-cache, no-store, must-revalidate',
          },
        });
      }

      const chosen = files.length ? files[Math.max(0, Math.min(files.length - 1, Number(chosenParam || 0) || 0))] : null;
      const chosenUrl = chosen?.url || '';
      const imageMatch = /^\/api\/image\/([A-Za-z0-9-]+)$/.exec(chosenUrl);
      if (imageMatch) fileId = imageMatch[1];
      else if (/^https?:\/\//.test(chosenUrl)) accessUrl = chosenUrl;

      const ok = await recordDeliveryDownload(token);
      if (!ok) return NextResponse.json({ error: 'Download limit exceeded' }, { status: 403 });

      if (fileId) {
        const file = await getImage(fileId);
        if (!file) return NextResponse.json({ error: 'File not found' }, { status: 404 });
        const safeName = file.filename.replace(/"/g, '');
        return new NextResponse(new Uint8Array(file.buffer), {
          headers: {
            'Content-Type': file.contentType,
            'Content-Disposition': `attachment; filename="${safeName}"`,
            'Cache-Control': 'private, no-cache, no-store, must-revalidate',
          },
        });
      }
      if (accessUrl) return NextResponse.redirect(accessUrl, 302);
      return NextResponse.json({ error: 'No file attached to this delivery' }, { status: 404 });
    }

    // Link / external delivery
    if (!accessUrl && typeof config.link === 'string') accessUrl = config.link;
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
