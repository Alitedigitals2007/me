import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { getAdmin } from '@/lib/admin-auth';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { listDomainHosting, parseInventoryPayload, serializeInventoryRow } from '@/lib/domain-hosting';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const includeInactive = request.nextUrl.searchParams.get('include_inactive') !== 'false';
    const items = await listDomainHosting({ includeInactive });
    return NextResponse.json({ items });
  } catch (e) {
    console.error('list domain/hosting', e);
    return NextResponse.json({ error: 'Failed to load domain & hosting inventory' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();
    const body = (await request.json()) as Record<string, unknown>;
    const parsed = parseInventoryPayload(body);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const v = parsed.value;
    const { rows } = await getPool().query(
      `INSERT INTO marketplace_domain_hosting
        (kind, name, description, price, new_price, renewal_price, billing_interval, status, is_active, notes, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      [v.kind, v.name, v.description, v.price, v.new_price, v.renewal_price, v.billing_interval, v.status, v.is_active, v.notes, v.sort_order]
    );
    return NextResponse.json({ item: serializeInventoryRow(rows[0]) }, { status: 201 });
  } catch (e) {
    console.error('create domain/hosting', e);
    return NextResponse.json({ error: 'Failed to save domain/hosting item' }, { status: 500 });
  }
}
