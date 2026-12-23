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
    if (!('name' in body) || !('kind' in body) || (!('price' in body) && !('new_price' in body) && !('renewal_price' in body))) {
      const { rows: existingRows } = await getPool().query('SELECT * FROM marketplace_domain_hosting WHERE id=$1', [itemId]);
      if (!existingRows.length) return NextResponse.json({ error: 'Item not found' }, { status: 404 });
      const existing = existingRows[0];
      const existingNew = existing.new_price ?? existing.price ?? 0;
      const existingRenewal = existing.renewal_price ?? existing.price ?? existingNew;
      body.name = body.name ?? existing.name;
      body.kind = body.kind ?? existing.kind;
      body.price = body.price ?? existingNew;
      body.new_price = body.new_price ?? existingNew;
      body.renewal_price = body.renewal_price ?? existingRenewal;
      body.description = body.description ?? existing.description;
      body.billing_interval = body.billing_interval ?? existing.billing_interval;
      body.status = body.status ?? existing.status;
      body.is_active = body.is_active ?? existing.is_active;
      body.notes = body.notes ?? existing.notes;
      body.sort_order = body.sort_order ?? existing.sort_order;
    }
    const parsed = parseInventoryPayload(body);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const v = parsed.value;
    const { rows } = await getPool().query(
      `UPDATE marketplace_domain_hosting SET
         kind=$1, name=$2, description=$3, price=$4, new_price=$5, renewal_price=$6, billing_interval=$7,
         status=$8, is_active=$9, notes=$10, sort_order=$11, updated_at=now()
       WHERE id=$12 RETURNING *`,
      [v.kind, v.name, v.description, v.price, v.new_price, v.renewal_price, v.billing_interval, v.status, v.is_active, v.notes, v.sort_order, itemId]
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
