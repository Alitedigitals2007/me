import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { getAdmin } from '@/lib/admin-auth';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const listingId = searchParams.get('listingId');

    let query = `
      SELECT n.*, l.title as listing_title
      FROM marketplace_negotiations n
      LEFT JOIN marketplace_listings l ON l.id = n.listing_id
      WHERE 1=1
    `;
    const params: unknown[] = [];
    let idx = 1;

    if (status) {
      query += ` AND n.status = $${idx++}`;
      params.push(status);
    }
    if (listingId) {
      query += ` AND n.listing_id = $${idx++}`;
      params.push(Number(listingId));
    }
    query += ` ORDER BY n.created_at DESC LIMIT 50`;

    const { rows } = await getPool().query(query, params);
    return NextResponse.json({ negotiations: rows });
  } catch (error) {
    console.error('List negotiations error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed to load negotiations' }, { status: 500 });
  }
}
