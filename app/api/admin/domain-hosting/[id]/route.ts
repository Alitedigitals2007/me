import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { getAdmin } from '@/lib/admin-auth';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { parseInventoryPayload, serializeInventoryRow } from '@/lib/domain-hosting';

export const runtime = 'nodejs';

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();
    const { id } = await params;
    const itemId = Number(id);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return NextResponse.json({ error: 'Invalid item id' }, { status: 400 });
    }
    const body = (await request.json()) as Record<string, unknown>;
    if (!('name' in body) || !('kind' in body) || !('price' in body)) {
      const { rows: existingRows } = await getPool().query('SELECT * FROM marketplace_domain_hosting WHERE id=$1', [itemId]);
      if (!existingRows.length) return NextResponse.json({ error: 'Item not found' }, { status: 404 });
      body.name = body.name ?? existingRows[0].name;
      body.kind = body.kind ?? existingRows[0].kind;
      body.price = body.price ?? existingRows[0].price;
      body.description = body.description ?? existingRows[0].description;
      body.billing_interval = body.billing_interval ?? existingRows[0].billing_interval;
      body.status = body.status ?? existingRows[0].status;
      body.is_active = body.is_active ?? existingRows[0].is_active;
      body.notes = body.notes ?? existingRows[0].notes;
      body.sort_order = body.sort_order ?? existingRows[0].sort_order;
    }
    const parsed = parseInventoryPayload(body);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const v = parsed.value;
    const { rows } = await getPool().query(
      `UPDATE marketplace_domain_hosting SET
         kind=$1, name=$2, description=$3, price=$4, billing_interval=$5,
         status=$6, is_active=$7, notes=$8, sort_order=$9, updated_at=now()
       WHERE id=$10 RETURNING *`,
      [v.kind, v.name, v.description, v.price, v.billing_interval, v.status, v.is_active, v.notes, v.sort_order, itemId]
    );
    if (!rows.length) return NextResponse.json({ error: 'Item not found' }, { status: 404 });
    return NextResponse.json({ item: serializeInventoryRow(rows[0]) });
  } catch (e) {
    console.error('update domain/hosting', e);
    return NextResponse.json({ error: 'Failed to update domain/hosting item' }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();
    const { id } = await params;
    const itemId = Number(id);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return NextResponse.json({ error: 'Invalid item id' }, { status: 400 });
    }
    const { rowCount } = await getPool().query('DELETE FROM marketplace_domain_hosting WHERE id=$1', [itemId]);
    if (!rowCount) return NextResponse.json({ error: 'Item not found' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('delete domain/hosting', e);
    return NextResponse.json({ error: 'Failed to delete domain/hosting item' }, { status: 500 });
  }
}
