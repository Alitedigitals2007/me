import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';
import { getAdmin } from '@/lib/admin-auth';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();
    const { id } = await params;
    const body = await request.json();

    const { name, slug, description, parent_id, image_url, is_active, sort_order, commission_rate } = body;

    const { rows } = await getPool().query(
      `UPDATE marketplace_categories
       SET name = COALESCE($1, name),
           slug = COALESCE($2, slug),
           description = COALESCE($3, description),
           parent_id = COALESCE($4, parent_id),
           image_url = COALESCE($5, image_url),
           is_active = COALESCE($6, is_active),
           sort_order = COALESCE($7, sort_order),
           commission_rate = CASE WHEN $9::boolean THEN $10 ELSE commission_rate END,
           updated_at = now()
       WHERE id = $8
       RETURNING *`,
      [name ?? null, slug ?? null, description ?? null, parent_id ?? null, image_url ?? null, is_active ?? null, sort_order ?? null, id, commission_rate !== undefined, commission_rate ?? null]
    );

    if (!rows.length) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }

    return NextResponse.json({ category: rows[0] });
  } catch (error) {
    console.error('Update category error:', error);
    if (error instanceof Error && error.message.includes('duplicate key')) {
      return NextResponse.json({ error: 'Slug already exists' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Failed to update category' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await ensureMarketplaceSchema();
    const { id } = await params;

    // Check for children
    const { rows: children } = await getPool().query('SELECT id FROM marketplace_categories WHERE parent_id=$1', [id]);
    if (children.length) {
      return NextResponse.json({ error: 'Cannot delete category with subcategories. Move or delete them first.' }, { status: 400 });
    }

    // Check for listings
    const { rows: listings } = await getPool().query('SELECT id FROM marketplace_listings WHERE category_id=$1 OR subcategory_id=$1', [id]);
    if (listings.length) {
      return NextResponse.json({ error: 'Cannot delete category with listings. Move or delete them first.' }, { status: 400 });
    }

    const { rowCount } = await getPool().query('DELETE FROM marketplace_categories WHERE id=$1', [id]);
    if (!rowCount) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete category error:', error);
    return NextResponse.json({ error: 'Failed to delete category' }, { status: 500 });
  }
}