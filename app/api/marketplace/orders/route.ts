import { NextRequest, NextResponse } from 'next/server';
import { getOrderByTrackingId, getOrderEvents, getOrderDeliveries } from '@/lib/marketplace';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const trackingId = searchParams.get('tracking_id');

    if (!trackingId) {
      return NextResponse.json({ error: 'tracking_id required' }, { status: 400 });
    }

    const order = await getOrderByTrackingId(trackingId);
    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const events = await getOrderEvents(order.id, true);
    const deliveries = order.payment_status === 'completed' ? await getOrderDeliveries(order.id) : [];

    return NextResponse.json({
      order: {
        tracking_id: order.tracking_id,
        created_at: order.created_at,
        total: order.total,
        payment_status: order.payment_status,
        processing_status: order.processing_status,
        expected_completion_date: order.expected_completion_date,
        customer_name: order.customer_name,
        items: (order.items ?? []).map((item) => ({
          listing_id: item.listing_id,
          listing_title: item.listing_title,
          listing_slug: item.listing_slug,
          listing_image: item.listing_image,
          listing_type: item.listing_type,
          quantity: item.quantity,
          unit_price: item.unit_price,
          total_price: item.total_price,
          addons: item.addons ?? [],
        })),
      },
      events,
      deliveries: deliveries.map((d) => ({
        listing_id: d.listing_id,
        delivery_type: d.delivery_type,
        access_token: d.access_token,
        expires_at: d.expires_at,
        max_downloads: d.max_downloads,
        download_count: d.download_count,
      })),
    });
  } catch (error) {
    console.error('Order tracking error:', error);
    return NextResponse.json({ error: 'Failed to fetch order' }, { status: 500 });
  }
}