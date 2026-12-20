import getPool from './db';

export const AFFILIATE_DDL = `
CREATE TABLE IF NOT EXISTS affiliates (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  referral_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  bank_name TEXT NOT NULL DEFAULT '',
  bank_code TEXT NOT NULL DEFAULT '',
  account_number TEXT NOT NULL DEFAULT '',
  account_name TEXT NOT NULL DEFAULT '',
  paystack_recipient_code TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS affiliates_email_key ON affiliates (LOWER(email));
CREATE UNIQUE INDEX IF NOT EXISTS affiliates_code_key ON affiliates (referral_code);

CREATE TABLE IF NOT EXISTS affiliate_clicks (
  id SERIAL PRIMARY KEY,
  affiliate_id INT NOT NULL REFERENCES affiliates(id) ON DELETE CASCADE,
  path TEXT NOT NULL DEFAULT '',
  referrer TEXT NOT NULL DEFAULT '',
  ip TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS affiliate_clicks_affiliate_idx ON affiliate_clicks (affiliate_id, created_at);

CREATE TABLE IF NOT EXISTS affiliate_commissions (
  id SERIAL PRIMARY KEY,
  affiliate_id INT NOT NULL REFERENCES affiliates(id) ON DELETE CASCADE,
  order_id INT NOT NULL REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  listing_id INT,
  listing_title TEXT NOT NULL DEFAULT '',
  base_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  commission_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  hold_until TIMESTAMPTZ,
  transfer_id INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS affiliate_commissions_order_listing_key ON affiliate_commissions (order_id, listing_id);
CREATE INDEX IF NOT EXISTS affiliate_commissions_affiliate_idx ON affiliate_commissions (affiliate_id, status);

CREATE TABLE IF NOT EXISTS affiliate_transfers (
  id SERIAL PRIMARY KEY,
  affiliate_id INT NOT NULL REFERENCES affiliates(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  reference TEXT NOT NULL,
  recipient_code TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  paystack_transfer_code TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  commission_ids INT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS affiliate_transfers_reference_key ON affiliate_transfers (reference);
CREATE INDEX IF NOT EXISTS affiliate_transfers_affiliate_idx ON affiliate_transfers (affiliate_id, status);

ALTER TABLE affiliate_commissions ADD COLUMN IF NOT EXISTS transfer_id INT;
ALTER TABLE affiliate_commissions ADD COLUMN IF NOT EXISTS hold_until TIMESTAMPTZ;
ALTER TABLE affiliate_commissions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE affiliate_transfers ADD COLUMN IF NOT EXISTS commission_ids INT[] NOT NULL DEFAULT '{}';
ALTER TABLE affiliate_transfers ADD COLUMN IF NOT EXISTS paystack_transfer_code TEXT NOT NULL DEFAULT '';
ALTER TABLE affiliate_transfers ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
`;

let ensured = false;

async function schemaReady(): Promise<boolean> {
  try {
    const { rows } = await getPool().query(
      `SELECT to_regclass('public.affiliates') IS NOT NULL AS affiliates,
              to_regclass('public.affiliate_clicks') IS NOT NULL AS clicks,
              to_regclass('public.affiliate_commissions') IS NOT NULL AS commissions,
              to_regclass('public.affiliate_transfers') IS NOT NULL AS transfers`
    );
    return Object.values(rows[0]).every(Boolean);
  } catch {
    return false;
  }
}

export async function ensureAffiliateSchema(): Promise<void> {
  if (ensured) return;
  try {
    const statements = AFFILIATE_DDL.split(';')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => `${s};`);
    for (const stmt of statements) {
      try {
        await getPool().query(stmt);
      } catch (e) {
        console.error('affiliate ddl statement failed:', (e as Error).message, '->', stmt.slice(0, 100));
      }
    }
    ensured = await schemaReady();
  } catch (e) {
    console.error('affiliate schema', e);
  }
}
