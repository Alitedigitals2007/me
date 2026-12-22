import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema, updateOrderProcessingStatus, addOrderEvent } from '@/lib/marketplace';
import type { OrderProcessingStatus } from '@/lib/types';
import { getAdmin } from '@/lib/admin-auth';
import { ensureCouponSchema } from '@/lib/coupon-schema';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();
    const { id } = await params;

    const { rows } = await getPool().query(
      `SELECT mo.*, 
         (SELECT json_agg(oe ORDER BY oe.created_at) FROM marketplace_order_events oe WHERE oe.order_id = mo.id) as events,
         (SELECT json_agg(md ORDER BY md.created_at) FROM marketplace_deliveries md WHERE md.order_id = mo.id) as deliveries
       FROM marketplace_orders mo
       WHERE mo.id = $1`,
      [id]
    );

    if (!rows.length) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const order = rows[0];
    return NextResponse.json({
      order: {
        ...order,
        items: order.items as any[],
        events: order.events as any[],
        deliveries: order.deliveries as any[],
      },
    });
  } catch (error) {
    console.error('Get order error:', error);
    return NextResponse.json({ error: 'Failed to fetch order' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();
    const { id } = await params;
    const body = await request.json();

    const { processing_status, expected_completion_date, internal_notes, event_title, event_description, customer_visible } = body;

    const updates: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    if (processing_status) {
      await updateOrderProcessingStatus(parseInt(id, 10), processing_status as OrderProcessingStatus, expected_completion_date);
    }

    if (internal_notes !== undefined) {
      updates.push(`internal_notes = $${idx++}`);
      values.push(internal_notes);
    }

    if (expected_completion_date && !processing_status) {
      updates.push(`expected_completion_date = $${idx++}`);
      values.push(expected_completion_date);
    }

    if (updates.length) {
      updates.push(`updated_at = now()`);
      values.push(id);
      await getPool().query(`UPDATE marketplace_orders SET ${updates.join(', ')} WHERE id = $${idx}`, values);
    }

    if (event_title) {
      await addOrderEvent(
        parseInt(id, 10),
        processing_status as OrderProcessingStatus || 'processing',
        event_title,
        event_description,
        customer_visible !== false
      );
    }

    // Return updated order
    const { rows } = await getPool().query('SELECT * FROM marketplace_orders WHERE id=$1', [id]);
    return NextResponse.json({ order: rows[0] });
  } catch (error) {
    console.error('Update order error:', error);
    return NextResponse.json({ error: 'Failed to update order' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();
    await ensureCouponSchema();
    const { id } = await params;
    const orderId = parseInt(id, 10);
    if (!Number.isFinite(orderId) || orderId <= 0) {
      return NextResponse.json({ error: 'Invalid order id' }, { status: 400 });
    }

    const pool = getPool();
    const { rows } = await pool.query('SELECT * FROM marketplace_orders WHERE id=$1', [orderId]);
    if (!rows.length) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    const order = rows[0];

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Restore stock reserved by this order (skip already-refunded orders,
      // whose refund flow handles restocking itself).
      if (order.payment_status !== 'refunded' && Array.isArray(order.items)) {
        const restockByListing = new Map<number, number>();
        for (const item of order.items) {
          const component = String(item.component_type ?? 'item');
          if (component === 'domain' || component === 'hosting' || component === 'addon') continue;
          const lid = Number(item.listing_id);
          if (!Number.isFinite(lid)) continue;
          restockByListing.set(lid, (restockByListing.get(lid) ?? 0) + (Number(item.quantity) || 1));
        }
        for (const [lid, qty] of restockByListing) {
          await client.query(
            'UPDATE marketplace_listings SET stock = stock + $1 WHERE id = $2 AND stock IS NOT NULL',
            [qty, lid]
          );
        }
      }

      // Release any coupon redemption linked to this order's payment reference.
      if (order.payment_ref) {
        await client.query(
          `WITH released AS (
             UPDATE coupon_redemptions SET status='cancelled'
             WHERE payment_ref=$1 AND status IN ('pending','completed')
             RETURNING coupon_id
           ),
           counts AS (
             SELECT coupon_id, COUNT(*)::int AS n FROM released GROUP BY coupon_id
           )
           UPDATE coupons c SET used_count = GREATEST(c.used_count - counts.n, 0)
           FROM counts WHERE c.id = counts.coupon_id`,
          [order.payment_ref]
        );
      }

      // Order items, answers, events, deliveries and affiliate commissions
      // are removed via ON DELETE CASCADE.
      await client.query('DELETE FROM marketplace_orders WHERE id=$1', [orderId]);
      await client.query('COMMIT');
    } catch (e) {
      try { await client.query('ROLLBACK'); } catch {}
      throw e;
    } finally {
      client.release();
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Delete order error:', error);
    return NextResponse.json({ error: 'Failed to delete order' }, { status: 500 });
  }
}