import getPool from '@/lib/db';
import { getAffiliate } from '@/lib/affiliate-session';
import { getWriter } from '@/lib/writer-session';
import { getStudent } from '@/lib/student-session';
import { ensureAffiliateSchema } from '@/lib/affiliate-schema';
import { ensureWriterSchema } from '@/lib/writer-schema';
import { ensureMarketplaceSchema } from '@/lib/marketplace-schema';

export type NotificationRecipientType = 'affiliate' | 'writer' | 'user';
export type NotificationKind = 'notification' | 'task';

export interface NotificationRow {
  id: number;
  type: NotificationRecipientType;
  kind: NotificationKind;
  recipient_id: string;
  sender_id: number;
  title: string;
  body: string;
  read: boolean;
  created_at: string;
}

export interface NotificationRecipient {
  id: string;
  name: string;
  email: string;
}

export interface NotificationSessionRecipient {
  type: NotificationRecipientType;
  id: string;
  label: string;
}

const RECIPIENT_TYPES: NotificationRecipientType[] = ['affiliate', 'writer', 'user'];
const KINDS: NotificationKind[] = ['notification', 'task'];

export function isRecipientType(value: unknown): value is NotificationRecipientType {
  return typeof value === 'string' && (RECIPIENT_TYPES as string[]).includes(value);
}

export function normalizeKind(value: unknown): NotificationKind {
  return typeof value === 'string' && (KINDS as string[]).includes(value) ? (value as NotificationKind) : 'notification';
}

export function normalizeRecipientId(type: NotificationRecipientType, value: unknown): string {
  const raw = String(value ?? '').trim();
  return type === 'user' ? raw.toLowerCase() : raw;
}

let schemaPromise: Promise<void> | null = null;

export function ensureNotificationsSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const pool = getPool();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS notifications (
          id SERIAL PRIMARY KEY,
          type VARCHAR(20) NOT NULL DEFAULT 'user',
          kind VARCHAR(20) NOT NULL DEFAULT 'notification',
          recipient_id VARCHAR(255) NOT NULL,
          sender_id INT NOT NULL DEFAULT 1,
          title TEXT NOT NULL,
          body TEXT NOT NULL,
          read BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `);
      await pool.query(`ALTER TABLE notifications ADD COLUMN IF NOT EXISTS kind VARCHAR(20) NOT NULL DEFAULT 'notification'`);
      await pool.query(`CREATE INDEX IF NOT EXISTS notifications_type_recipient_idx ON notifications (type, recipient_id)`);
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
}

export async function listNotifications(
  filter: { type?: string; recipient_id?: string } = {}
): Promise<NotificationRow[]> {
  await ensureNotificationsSchema();
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (filter.type && isRecipientType(filter.type)) {
    params.push(filter.type);
    clauses.push(`type = $${params.length}`);
  }
  if (filter.recipient_id) {
    params.push(filter.recipient_id);
    clauses.push(`recipient_id = $${params.length}`);
  }
  const where = clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '';
  const { rows } = await getPool().query(
    `SELECT id, type, kind, recipient_id, sender_id, title, body, read, created_at
     FROM notifications${where}
     ORDER BY created_at DESC, id DESC
     LIMIT 500`,
    params
  );
  return rows as NotificationRow[];
}

export async function createNotification(input: {
  type: NotificationRecipientType;
  kind?: NotificationKind;
  recipient_id: string;
  title: string;
  body: string;
  sender_id?: number;
}): Promise<NotificationRow> {
  await ensureNotificationsSchema();
  const { rows } = await getPool().query(
    `INSERT INTO notifications (type, kind, recipient_id, sender_id, title, body)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, type, kind, recipient_id, sender_id, title, body, read, created_at`,
    [
      input.type,
      normalizeKind(input.kind),
      normalizeRecipientId(input.type, input.recipient_id),
      input.sender_id ?? 1,
      input.title.trim(),
      input.body.trim(),
    ]
  );
  return rows[0] as NotificationRow;
}

export async function markNotificationRead(
  id: number,
  scope?: { type: NotificationRecipientType; recipient_id: string },
  read = true
): Promise<NotificationRow | null> {
  await ensureNotificationsSchema();
  const params: unknown[] = [read, id];
  let where = 'id = $2';
  if (scope) {
    params.push(scope.type, normalizeRecipientId(scope.type, scope.recipient_id));
    where += ' AND type = $3 AND recipient_id = $4';
  }
  const { rows } = await getPool().query(
    `UPDATE notifications SET read = $1 WHERE ${where}
     RETURNING id, type, kind, recipient_id, sender_id, title, body, read, created_at`,
    params
  );
  return (rows[0] as NotificationRow) ?? null;
}

export async function deleteNotification(id: number): Promise<boolean> {
  await ensureNotificationsSchema();
  const result = await getPool().query('DELETE FROM notifications WHERE id = $1', [id]);
  return (result.rowCount ?? 0) > 0;
}

export async function getCurrentNotificationRecipient(): Promise<NotificationSessionRecipient | null> {
  const affiliate = await getAffiliate();
  if (affiliate) {
    return { type: 'affiliate', id: String(affiliate.id), label: affiliate.name || affiliate.email };
  }
  const writer = await getWriter();
  if (writer) {
    return { type: 'writer', id: String(writer.id), label: writer.name || writer.email };
  }
  const student = await getStudent();
  if (student?.email) {
    return { type: 'user', id: student.email.toLowerCase(), label: student.name || student.email };
  }
  return null;
}

export async function listNotificationRecipients(type: NotificationRecipientType): Promise<NotificationRecipient[]> {
  if (type === 'affiliate') {
    await ensureAffiliateSchema();
    const { rows } = await getPool().query(
      'SELECT id, name, email FROM affiliates ORDER BY name ASC, id ASC LIMIT 500'
    );
    return rows.map((r) => ({ id: String(r.id), name: String(r.name || ''), email: String(r.email || '') }));
  }
  if (type === 'writer') {
    await ensureWriterSchema();
    const { rows } = await getPool().query(
      'SELECT id, name, email FROM writer_users ORDER BY name ASC, id ASC LIMIT 500'
    );
    return rows.map((r) => ({ id: String(r.id), name: String(r.name || ''), email: String(r.email || '') }));
  }
  await ensureMarketplaceSchema();
  const { rows } = await getPool().query(
    `SELECT LOWER(customer_email) AS email, MAX(COALESCE(customer_name, '')) AS name
     FROM marketplace_orders
     WHERE customer_email IS NOT NULL AND customer_email <> ''
     GROUP BY LOWER(customer_email)
     ORDER BY MAX(created_at) DESC
     LIMIT 500`
  );
  return rows.map((r) => ({ id: String(r.email), name: String(r.name || ''), email: String(r.email) }));
}
