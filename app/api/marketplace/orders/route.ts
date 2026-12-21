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

    const safeCustomerData =
      order.customer_data && typeof order.customer_data === 'object'
        ? Object.fromEntries(
            Object.entries(order.customer_data).filter(([, value]) => typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
          )
        : {};
    const response = NextResponse.json({
      order: {
        tracking_id: order.tracking_id,
        created_at: order.created_at,
        updated_at: order.updated_at,
        completed_at: order.completed_at,
        total: order.total,
        subtotal: order.subtotal,
        discount_amount: order.discount_amount,
        coupon_code: order.coupon_code,
        payment_status: order.payment_status,
        payment_method: order.payment_method,
        processing_status: order.processing_status,
        expected_completion_date: order.expected_completion_date,
        customer_name: order.customer_name,
        customer_email: order.customer_email,
        customer_phone: order.customer_phone,
        customer_data: safeCustomerData,
        items: (order.items ?? []).map((item) => ({
          listing_id: item.listing_id,
          listing_title: item.listing_title,
          listing_slug: item.listing_slug,
          listing_image: item.listing_image,
          listing_type: item.listing_type,
          component_type: item.component_type ?? 'item',
          component_name: item.component_name ?? null,
          package_name: item.package_name ?? null,
          billing_interval: item.billing_interval ?? 'one-time',
          description: item.description ?? null,
          features: item.features ?? [],
          quantity: item.quantity,
          unit_price: item.unit_price,
          total_price: item.total_price,
          addons: item.addons ?? [],
          custom_data: item.custom_data ?? {},
          delivery_method: item.delivery_method,
          delivery_notes:
            item.delivery_config && typeof item.delivery_config === 'object' && typeof (item.delivery_config as Record<string, unknown>).instructions === 'string'
              ? String((item.delivery_config as Record<string, unknown>).instructions)
              : null,
          expiry_days:
            item.delivery_config && typeof item.delivery_config === 'object' && (item.delivery_config as Record<string, unknown>).expiry_days != null
              ? Number((item.delivery_config as Record<string, unknown>).expiry_days) || null
              : null,
        })),
      },
      events: events.map((event) => ({
        id: event.id,
        status: event.status,
        title: event.title,
        description: event.description,
        created_at: event.created_at,
      })),
      deliveries: deliveries.map((d) => ({
        listing_id: d.listing_id,
        listing_title: d.listing_title ?? null,
        order_item_id: d.order_item_id ?? null,
        delivery_type: d.delivery_type,
        access_token: d.access_token,
        expires_at: d.expires_at,
        max_downloads: d.max_downloads,
        download_count: d.download_count,
      })),
    });
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (error) {
    console.error('Order tracking error:', error);
    return NextResponse.json({ error: 'Failed to fetch order' }, { status: 500 });
  }
}