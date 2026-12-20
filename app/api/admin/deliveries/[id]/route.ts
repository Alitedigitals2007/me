import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin-auth';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const revoked = body.revoked !== undefined ? !!body.revoked : true;
    const { rows } = await getPool().query(
      `UPDATE marketplace_deliveries
       SET revoked = $1, revoked_at = CASE WHEN $1 THEN now() ELSE NULL END
       WHERE id = $2
       RETURNING *`,
      [revoked, id]
    );
    if (!rows.length) return NextResponse.json({ error: 'Delivery not found' }, { status: 404 });
    return NextResponse.json({ delivery: rows[0] });
  } catch (error) {
    console.error('Admin delivery update error:', error);
    return NextResponse.json({ error: 'Failed to update delivery' }, { status: 500 });
  }
}
