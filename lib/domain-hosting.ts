import getPool from './db';
import { ensureMarketplaceSchema } from './marketplace-schema';
import { cleanBillingInterval } from './marketplace-input';
import type { DomainHostingItem, DomainHostingServiceType } from './types';

export function normalizeDomainHostingServiceType(value: unknown): DomainHostingServiceType {
  return String(value ?? '').trim().toLowerCase() === 'renewal' ? 'renewal' : 'new';
}

/** Customer price for a domain/hosting inventory item for new purchase or renewal. */
export function domainHostingPrice(
  item: Pick<DomainHostingItem, 'price' | 'new_price' | 'renewal_price'>,
  serviceType: DomainHostingServiceType
): number {
  const fallback = Number(item.price) || 0;
  const raw = serviceType === 'renewal' ? item.renewal_price : item.new_price;
  const n = Number(raw);
  const value = Number.isFinite(n) ? n : fallback;
  return Math.round(value * 100) / 100;
}

export function serializeInventoryRow(row: Record<string, unknown>): DomainHostingItem {
  const kind = String(row.kind) === 'hosting' ? 'hosting' : 'domain';
  const status = String(row.status) === 'unavailable' ? 'unavailable' : 'available';
  const legacyPrice = Number(row.price) || 0;
  const newPriceRaw = Number(row.new_price);
  const renewalPriceRaw = Number(row.renewal_price);
  const newPrice = row.new_price != null && Number.isFinite(newPriceRaw) ? newPriceRaw : legacyPrice;
  const renewalPrice = row.renewal_price != null && Number.isFinite(renewalPriceRaw) ? renewalPriceRaw : newPrice;
  return {
    id: Number(row.id),
    kind,
    name: String(row.name ?? ''),
    description: String(row.description ?? ''),
    price: newPrice,
    new_price: newPrice,
    renewal_price: renewalPrice,
    billing_interval: cleanBillingInterval(row.billing_interval, kind === 'domain' ? 'yearly' : 'monthly'),
    status,
    is_active: row.is_active !== false,
    notes: String(row.notes ?? ''),
    sort_order: Number(row.sort_order) || 0,
    created_at: row.created_at ? new Date(String(row.created_at)).toISOString() : undefined,
    updated_at: row.updated_at ? new Date(String(row.updated_at)).toISOString() : undefined,
  };
}

export async function listDomainHosting(opts: { includeInactive?: boolean; kind?: 'domain' | 'hosting' } = {}): Promise<DomainHostingItem[]> {
  await ensureMarketplaceSchema();
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (!opts.includeInactive) conditions.push('is_active = true');
  if (opts.kind) {
    params.push(opts.kind);
    conditions.push(`kind = $${params.length}`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await getPool().query(
    `SELECT * FROM marketplace_domain_hosting ${where} ORDER BY kind ASC, sort_order ASC, name ASC`,
    params
  );
  return rows.map((r) => serializeInventoryRow(r as Record<string, unknown>));
}

export async function getDomainHostingItems(ids: number[], kind?: 'domain' | 'hosting'): Promise<Map<number, DomainHostingItem>> {
  const map = new Map<number, DomainHostingItem>();
  const cleanIds = Array.from(new Set((ids ?? []).map(Number).filter((n) => Number.isInteger(n) && n > 0)));
  if (!cleanIds.length) return map;
  await ensureMarketplaceSchema();
  const params: unknown[] = [cleanIds];
  let query = 'SELECT * FROM marketplace_domain_hosting WHERE id = ANY($1::int[])';
  if (kind) {
    params.push(kind);
    query += ' AND kind = $2';
  }
  const { rows } = await getPool().query(query, params);
  for (const row of rows) {
    const item = serializeInventoryRow(row as Record<string, unknown>);
    map.set(item.id, item);
  }
  return map;
}

export function parseInventoryPayload(body: Record<string, unknown>): { ok: true; value: Omit<DomainHostingItem, 'id' | 'created_at' | 'updated_at'> } | { ok: false; error: string } {
  const kind = String(body.kind ?? 'domain').toLowerCase();
  if (kind !== 'domain' && kind !== 'hosting') return { ok: false, error: 'Kind must be domain or hosting.' };
  const name = String(body.name ?? '').trim();
  if (!name) return { ok: false, error: 'Name is required.' };

  const hasValue = (v: unknown) => v !== undefined && v !== null && String(v).trim() !== '';
  const rawNew = hasValue(body.new_price) ? body.new_price : body.price;
  const newPrice = Number(rawNew);
  if (!hasValue(rawNew) || !Number.isFinite(newPrice) || newPrice < 0) {
    return { ok: false, error: 'Enter a valid new price (0 or more).' };
  }
  const rawRenewal = hasValue(body.renewal_price) ? body.renewal_price : newPrice;
  const renewalPrice = Number(rawRenewal);
  if (!hasValue(rawRenewal) || !Number.isFinite(renewalPrice) || renewalPrice < 0) {
    return { ok: false, error: 'Enter a valid renewal price (0 or more).' };
  }

  const status = String(body.status ?? 'available').toLowerCase() === 'unavailable' ? 'unavailable' : 'available';
  const billing = cleanBillingInterval(body.billing_interval, kind === 'domain' ? 'yearly' : 'monthly');
  const roundedNew = Math.round(newPrice * 100) / 100;
  const roundedRenewal = Math.round(renewalPrice * 100) / 100;
  return {
    ok: true,
    value: {
      kind,
      name: name.slice(0, 140),
      description: String(body.description ?? '').trim().slice(0, 1000),
      price: roundedNew,
      new_price: roundedNew,
      renewal_price: roundedRenewal,
      billing_interval: billing,
      status,
      is_active: body.is_active === false || body.is_active === 'false' ? false : true,
      notes: String(body.notes ?? '').trim().slice(0, 1000),
      sort_order: Number.isFinite(Number(body.sort_order)) ? Math.floor(Number(body.sort_order)) : 0,
    },
  };
}
