import { NextRequest, NextResponse } from 'next/server';
import { getDeliveryByToken, recordDeliveryDownload } from '@/lib/marketplace';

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

    // Check expiry
    if (delivery.expires_at && new Date(delivery.expires_at) < new Date()) {
      return NextResponse.json({ error: 'This delivery link has expired' }, { status: 410 });
    }

    // Check download limit
    if (delivery.max_downloads !== null && delivery.download_count >= delivery.max_downloads) {
      return NextResponse.json({ error: 'Download limit exceeded' }, { status: 403 });
    }

    // Record download
    const success = await recordDeliveryDownload(token);
    if (!success) {
      return NextResponse.json({ error: 'Unable to process download' }, { status: 500 });
    }

    // Return delivery info (actual file/link delivery would be handled by a separate endpoint)
    return NextResponse.json({
      delivery_type: delivery.delivery_type,
      access_url: delivery.access_url,
      listing_id: delivery.listing_id,
      order_id: delivery.order_id,
    });
  } catch (error) {
    console.error('Delivery access error:', error);
    return NextResponse.json({ error: 'Failed to access delivery' }, { status: 500 });
  }
}