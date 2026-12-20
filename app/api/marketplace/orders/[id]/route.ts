import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema, updateOrderProcessingStatus, addOrderEvent } from '@/lib/marketplace';
import type { OrderProcessingStatus } from '@/lib/types';
import { getAdmin } from '@/lib/admin-auth';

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