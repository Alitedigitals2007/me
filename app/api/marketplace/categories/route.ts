import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import type { MarketplaceCategory } from '@/lib/types';
import { getAdmin } from '@/lib/admin-auth';

export async function GET(request: NextRequest) {
  try {
    await ensureMarketplaceSchema();

    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get('include_inactive') === 'true';
    const slug = searchParams.get('slug');

    if (slug) {
      const { rows } = await getPool().query('SELECT * FROM marketplace_categories WHERE slug=$1', [slug]);
      return NextResponse.json({ category: rows[0] ?? null });
    }

    const where = includeInactive ? '' : 'WHERE is_active = true';
    const { rows } = await getPool().query(
      `SELECT * FROM marketplace_categories ${where} ORDER BY sort_order ASC, name ASC`
    );

    // Build tree
    const map = new Map<number, MarketplaceCategory & { children: MarketplaceCategory[] }>();
    const roots: (MarketplaceCategory & { children: MarketplaceCategory[] })[] = [];

    for (const row of rows) {
      map.set(row.id, { ...row, children: [] });
    }

    for (const row of rows) {
      const node = map.get(row.id)!;
      if (row.parent_id && map.has(row.parent_id)) {
        map.get(row.parent_id)!.children.push(node);
      } else {
        roots.push(node);
      }
    }

    return NextResponse.json({ categories: roots });
  } catch (error) {
    console.error('Categories API error:', error);
    return NextResponse.json({ error: 'Failed to fetch categories' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();
    const body = await request.json();

    const { name, slug, description, parent_id, image_url, is_active, sort_order, commission_rate } = body;

    if (!name || !slug) {
      return NextResponse.json({ error: 'name and slug required' }, { status: 400 });
    }

    const { rows } = await getPool().query(
      `INSERT INTO marketplace_categories (name, slug, description, parent_id, image_url, is_active, sort_order, commission_rate)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [name, slug, description ?? '', parent_id ?? null, image_url ?? '', is_active ?? true, sort_order ?? 0, commission_rate ?? null]
    );

    return NextResponse.json({ category: rows[0] }, { status: 201 });
  } catch (error) {
    console.error('Create category error:', error);
    if (error instanceof Error && error.message.includes('duplicate key')) {
      return NextResponse.json({ error: 'Slug already exists' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Failed to create category' }, { status: 500 });
  }
}