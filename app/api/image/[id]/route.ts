import { NextRequest, NextResponse } from 'next/server';
import { getImage } from '@/lib/uploads';
import { getAdmin } from '@/lib/admin-auth';
import getPool from '@/lib/db';

export const runtime = 'nodejs';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const image = await getImage(id);
    if (!image) {
      // Return a placeholder instead of 404 to avoid broken images
      return new NextResponse(null, { status: 404 });
    }
    // Paid product delivery files are private: customers must use their unique
    // delivery token (/api/marketplace/delivery?token=...) and admins can preview.
    // Only protect files actually referenced as paid delivery content, so public
    // gallery/resource attachments remain viewable.
    if (image.folder === 'deliveries') {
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
          return NextResponse.json({ error: 'Purchase required to access this delivery file' }, { status: 403 });
        }
      }
    }
    // Never render active content (HTML/SVG) inline from user uploads
    const unsafe = /text\/html|image\/svg/i.test(image.contentType);
    const contentType = unsafe ? 'application/octet-stream' : image.contentType;
    const range = req.headers.get('range');
    const baseHeaders: Record<string, string> = {
      'Content-Type': contentType,
      'Cache-Control': unsafe ? 'private, no-store' : 'public, max-age=31536000, immutable',
      'Content-Disposition': `${unsafe ? 'attachment' : 'inline'}; filename="${image.filename}"`,
      'Accept-Ranges': 'bytes',
      'X-Content-Type-Options': 'nosniff',
    };
    if (range && !unsafe) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (match) {
        const total = image.buffer.length;
        const start = match[1] ? Number(match[1]) : 0;
        const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
        if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && start < total) {
          const chunk = image.buffer.subarray(start, end + 1);
          return new NextResponse(new Uint8Array(chunk), {
            status: 206,
            headers: {
              ...baseHeaders,
              'Content-Range': `bytes ${start}-${end}/${total}`,
              'Content-Length': String(chunk.length),
            },
          });
        }
      }
      return new NextResponse(null, { status: 416, headers: { 'Content-Range': `bytes */${image.buffer.length}` } });
    }
    return new NextResponse(new Uint8Array(image.buffer), {
      headers: { ...baseHeaders, 'Content-Length': String(image.buffer.length) },
    });
  } catch (e) {
    console.error('image serve', e);
    return new NextResponse(null, { status: 500 });
  }
}