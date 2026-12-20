import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { getAdmin } from '@/lib/admin-auth';

export const runtime = 'nodejs';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();

    const { id } = await params;
    const body = await request.json();
    const { action, adminResponse } = body;

    const status = action === 'accept' ? 'accepted' : action === 'decline' ? 'declined' : action === 'close' ? 'closed' : 'pending';
    const adminClosed = action === 'close';

    const { rows } = await getPool().query(
      `UPDATE marketplace_negotiations
       SET status = $1, admin_response = $2, responded_at = now(), admin_closed = $3
       WHERE id = $4
       RETURNING *`,
      [status, adminResponse ?? null, adminClosed, id]
    );

    if (!rows.length) return NextResponse.json({ error: 'Negotiation not found' }, { status: 404 });

    const neg = rows[0];

    // If accepted, update any carts linked to this negotiation
    if (status === 'accepted') {
      await getPool().query(
        `UPDATE marketplace_carts
         SET negotiation_status = 'accepted', negotiated_price = $1
         WHERE negotiation_id = $2`,
        [neg.proposed_price, id]
      );
    }

    return NextResponse.json({ ok: true, negotiation: neg });
  } catch (error) {
    console.error('Respond negotiation error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed to respond' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();

    const { id } = await params;
    await getPool().query('DELETE FROM marketplace_negotiations WHERE id = $1', [id]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Delete negotiation error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed to delete' }, { status: 500 });
  }
}
