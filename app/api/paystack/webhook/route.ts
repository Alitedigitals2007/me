import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { verifyWebhookSignature, finalizePayment } from '@/lib/paystack';
import { updateOrderProcessingStatus, createDeliveryAccess, ensureMarketplaceSchema } from '@/lib/marketplace';
import { completeCouponRedemption } from '@/lib/coupons';
import type { OrderProcessingStatus } from '@/lib/types';

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('x-paystack-signature');

    if (!verifyWebhookSignature(rawBody, signature)) {
      console.error('Invalid Paystack webhook signature');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
    }

    const event = JSON.parse(rawBody);

    // Only handle successful charge events
    if (event.event !== 'charge.success') {
      return NextResponse.json({ received: true });
    }

    const data = event.data;
    const reference = data.reference;
    const metadata = data.metadata || {};

    // Handle marketplace orders
    if (metadata.type === 'marketplace') {
      await ensureMarketplaceSchema();

      const client = await getPool().connect();
      try {
        await client.query('BEGIN');

        // Check if order exists and is pending
        const { rows: orderRows } = await client.query(
          `SELECT id, items, payment_status, processing_status FROM marketplace_orders WHERE payment_ref=$1`,
          [reference]
        );

        if (!orderRows.length) {
          await client.query('ROLLBACK');
          console.warn('Marketplace order not found for reference:', reference);
          return NextResponse.json({ received: true });
        }

        const order = orderRows[0];

        if (order.payment_status === 'completed') {
          await client.query('ROLLBACK');
          return NextResponse.json({ received: true }); // Already processed
        }

        // Update order payment status
        await client.query(
          `UPDATE marketplace_orders
           SET payment_status = 'completed',
               payment_data = $1,
               processing_status = 'confirmed',
               updated_at = now()
           WHERE id = $2`,
          [JSON.stringify(data), order.id]
        );

        // Add confirmation event
        await client.query(
          `INSERT INTO marketplace_order_events (order_id, status, title, description)
           VALUES ($1, 'confirmed', 'Payment confirmed', 'Payment has been verified. Your order is now confirmed.')`,
          [order.id]
        );

        // Create delivery access for each item
        const items = order.items as any[];
        for (const item of items) {
          if (item.delivery_method === 'link' || item.delivery_method === 'file') {
            await createDeliveryAccess(
              order.id,
              item.listing_id,
              item.delivery_method,
              item.delivery_config,
              30, // 30 days expiry
              5   // 5 max downloads
            );
          }
        }

        // Complete coupon redemption
        await completeCouponRedemption(reference);

        await client.query('COMMIT');

        // Send notification (could integrate with Telegram here)
        console.log(`Marketplace order ${order.id} paid successfully: ${reference}`);

      } catch (error) {
        await client.query('ROLLBACK');
        console.error('Webhook processing error:', error);
        return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
      } finally {
        client.release();
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Paystack webhook error:', error);
    return NextResponse.json({ error: 'Webhook failed' }, { status: 500 });
  }
}