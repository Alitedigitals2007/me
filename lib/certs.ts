import getPool from './db';
import { ensureCertsSchema } from './certs-schema';
import type { CertItem } from './types';

export async function getCerts(): Promise<CertItem[]> {
  await ensureCertsSchema();
  try {
    const { rows } = await getPool().query(
      'SELECT * FROM certs ORDER BY order_index ASC, id ASC'
    );
    return rows;
  } catch {
    return [];
  }
}

export async function getCert(id: number): Promise<CertItem | null> {
  await ensureCertsSchema();
  try {
    const { rows } = await getPool().query('SELECT * FROM certs WHERE id=$1', [id]);
    return rows[0] ?? null;
  } catch {
    return null;
  }
}
