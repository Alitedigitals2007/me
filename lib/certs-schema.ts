import getPool from './db';

export const CERTS_DDL = `
CREATE TABLE IF NOT EXISTS certs (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  issuer TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL DEFAULT '',
  credential_id TEXT,
  image_url TEXT,
  type TEXT NOT NULL DEFAULT 'certification',
  order_index INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE certs ADD COLUMN IF NOT EXISTS title TEXT NOT NULL DEFAULT '';
ALTER TABLE certs ADD COLUMN IF NOT EXISTS issuer TEXT NOT NULL DEFAULT '';
ALTER TABLE certs ADD COLUMN IF NOT EXISTS date TEXT NOT NULL DEFAULT '';
ALTER TABLE certs ADD COLUMN IF NOT EXISTS credential_id TEXT;
ALTER TABLE certs ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE certs ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'certification';
ALTER TABLE certs ADD COLUMN IF NOT EXISTS order_index INT NOT NULL DEFAULT 0;
ALTER TABLE certs ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();
CREATE INDEX IF NOT EXISTS certs_type_idx ON certs (type);
CREATE INDEX IF NOT EXISTS certs_order_idx ON certs (order_index);
`;

let ensured = false;

async function schemaReady(): Promise<boolean> {
  try {
    const { rows } = await getPool().query(
      `SELECT to_regclass('public.certs') IS NOT NULL AS certs`
    );
    if (!rows[0]?.certs) return false;
    await getPool().query('SELECT title, issuer, date, credential_id, image_url, type, order_index FROM certs LIMIT 0');
    return true;
  } catch {
    return false;
  }
}

export async function ensureCertsSchema(): Promise<void> {
  if (ensured) return;
  try {
    const statements = CERTS_DDL.split(';')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => `${s};`);
    for (const stmt of statements) {
      try {
        await getPool().query(stmt);
      } catch (e) {
        console.error('certs ddl statement failed:', (e as Error).message, '->', stmt.slice(0, 80));
      }
    }
    ensured = await schemaReady();
  } catch (e) {
    console.error('certs schema', e);
  }
}
