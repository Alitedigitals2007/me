/* Bulk import roles, certifications and awards from a JSON file.
   Usage:
     node scripts/bulk-import.cjs <path-to-json>
   Example:
     node scripts/bulk-import.cjs scripts/bulk-import.template.json
*/
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

function loadEnv() {
  const file = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(file)) return {};
  const out = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^"(.*)"$/, '$1');
  }
  return out;
}

const env = loadEnv();
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || env.DATABASE_URL,
  ssl: process.env.DATABASE_URL && process.env.DATABASE_URL.includes('localhost')
    ? false
    : { rejectUnauthorized: false }
});

const ROLES_DDL = `
CREATE TABLE IF NOT EXISTS roles (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  org TEXT NOT NULL DEFAULT '',
  start_date TEXT NOT NULL DEFAULT '',
  end_date TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  order_index INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;

async function run() {
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: node scripts/bulk-import.cjs <path-to-json>');
    process.exit(1);
  }

  const absPath = path.resolve(file);
  if (!fs.existsSync(absPath)) {
    console.error('File not found:', absPath);
    process.exit(1);
  }

  const data = JSON.parse(fs.readFileSync(absPath, 'utf8'));

  // Ensure roles table exists
  await pool.query(ROLES_DDL);

  // Import roles
  if (Array.isArray(data.roles)) {
    for (const r of data.roles) {
      await pool.query(
        `INSERT INTO roles (title, org, start_date, end_date, description, order_index)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [r.title || '', r.org || '', r.start_date || '', r.end_date || '', r.description || '', r.order_index || 0]
      );
    }
    console.log(`-- Imported ${data.roles.length} roles --`);
  }

  // Import certifications & awards into certs table
  const certs = [...(data.certifications || []), ...(data.awards || [])];
  if (certs.length > 0) {
    await pool.query(`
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
    `);
    for (const c of certs) {
      await pool.query(
        `INSERT INTO certs (title, issuer, date, credential_id, image_url, type, order_index)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [c.title || '', c.issuer || '', c.date || '', c.credential_id || null, c.image_url || null, c.type || 'certification', c.order_index || 0]
      );
    }
    const certCount = data.certifications ? data.certifications.length : 0;
    const awardCount = data.awards ? data.awards.length : 0;
    console.log(`-- Imported ${certCount} certifications and ${awardCount} awards --`);
  }

  await pool.end();
  console.log('-- Bulk import complete --');
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
