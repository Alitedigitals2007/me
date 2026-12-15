import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { getAdmin } from '@/lib/admin-auth';
import { ensureCertsSchema } from '@/lib/certs-schema';

export const runtime = 'nodejs';

interface BulkItem {
  title?: unknown;
  issuer?: unknown;
  date?: unknown;
  credential_id?: unknown;
  image_url?: unknown;
  type?: unknown;
}

function str(v: unknown): string {
  return String(v ?? '').trim();
}

function normalizeType(v: unknown, fallback: string): string {
  const t = str(v).toLowerCase();
  if (t === 'award' || t === 'awards') return 'award';
  if (t === 'certification' || t === 'certifications' || t === 'cert' || t === 'certs') return 'certification';
  return fallback === 'award' ? 'award' : 'certification';
}

/** POST { items: [...], defaultType?: 'certification'|'award' } — bulk-create certs/awards. */
export async function POST(req: NextRequest) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  let body: { items?: BulkItem[]; defaultType?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Send JSON with an items array' }, { status: 400 });
  }

  const items = Array.isArray(body.items) ? body.items.slice(0, 500) : [];
  if (!items.length) return NextResponse.json({ error: 'No items to import' }, { status: 400 });
  const fallbackType = normalizeType(body.defaultType, 'certification');

  const skipped: { index: number; reason: string }[] = [];
  let inserted = 0;

  try {
    await ensureCertsSchema();
    const { rows } = await getPool().query('SELECT COALESCE(MAX(order_index), 0) AS max_order FROM certs');
    let order = Number(rows[0]?.max_order ?? 0) + 1;

    for (let i = 0; i < items.length; i++) {
      const raw = items[i] || {};
      const title = str(raw.title);
      const issuer = str(raw.issuer);
      if (!title || !issuer) {
        skipped.push({ index: i + 1, reason: !title ? 'missing title' : 'missing issuer' });
        continue;
      }
      const type = normalizeType(raw.type, fallbackType);
      await getPool().query(
        `INSERT INTO certs (title, issuer, date, credential_id, image_url, type, order_index)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          title,
          issuer,
          str(raw.date),
          str(raw.credential_id) || null,
          str(raw.image_url) || null,
          type,
          order++
        ]
      );
      inserted++;
    }
  } catch (e) {
    console.error('certs bulk import', e);
    return NextResponse.json({ error: 'Import failed — check the server logs' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, inserted, skipped });
}
