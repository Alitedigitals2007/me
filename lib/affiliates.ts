import bcrypt from 'bcryptjs';
import getPool from './db';
import { ensureAffiliateSchema } from './affiliate-schema';
import { getSettings } from './settings';
import {
  createTransferRecipient,
  initiateTransfer,
  resolveAccountNumber,
  hasPaystackSecret,
} from './paystack';
import { sendTelegram, siteUrl } from './telegram';
import { makeReference } from './paystack';

export interface AffiliateSettings {
  commission_default: number;
  hold_days: number;
  min_payout: number;
  auto_payout: boolean;
  attribution_days: number;
}

export async function getAffiliateSettings(): Promise<AffiliateSettings> {
  const s = (await getSettings(true)) as unknown as Record<string, string>;
  const num = (key: string, fallback: number) => {
    const n = Number(s[key]);
    return Number.isFinite(n) ? n : fallback;
  };
  return {
    commission_default: num('affiliate_commission_default', 10),
    hold_days: num('affiliate_hold_days', 7),
    min_payout: num('affiliate_min_payout', 2000),
    auto_payout: s.affiliate_auto_payout === 'true',
    attribution_days: num('affiliate_attribution_days', 30),
  };
}

export function resolveCommissionRate(opts: {
  listingRate?: number | string | null;
  categoryRate?: number | string | null;
  globalRate: number;
  eligible?: boolean;
}): number {
  if (opts.eligible === false) return 0;
  if (opts.listingRate !== null && opts.listingRate !== undefined && opts.listingRate !== '') {
    const n = Number(opts.listingRate);
    if (Number.isFinite(n) && n >= 0) return n;
  }
  if (opts.categoryRate !== null && opts.categoryRate !== undefined && opts.categoryRate !== '') {
    const n = Number(opts.categoryRate);
    if (Number.isFinite(n) && n >= 0) return n;
  }
  return Number.isFinite(opts.globalRate) ? opts.globalRate : 10;
}

function roundMoney(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

function generateReferralCode(name: string): string {
  const base = (name || 'aff').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'aff';
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${base.toUpperCase()}${rand}`;
}

export interface AffiliateRow {
  id: number;
  name: string;
  email: string;
  phone: string;
  referral_code: string;
  status: string;
  bank_name: string;
  bank_code: string;
  account_number: string;
  account_name: string;
  paystack_recipient_code: string;
  created_at: string;
}

export async function registerAffiliate(input: {
  name: string;
  email: string;
  phone?: string;
  password: string;
  referred_by?: string;
}): Promise<{ ok: true; affiliate: AffiliateRow } | { ok: false; error: string }> {
  await ensureAffiliateSchema();
  const name = String(input.name || '').trim().slice(0, 120);
  const email = String(input.email || '').trim().toLowerCase();
  const phone = String(input.phone || '').trim().slice(0, 40);
  const password = String(input.password || '');
  if (name.length < 2) return { ok: false, error: 'Please enter your full name.' };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: 'Please enter a valid email address.' };
  if (password.length < 8) return { ok: false, error: 'Password must be at least 8 characters.' };

  const hash = await bcrypt.hash(password, 10);
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateReferralCode(name);
    try {
      const { rows } = await getPool().query(
        `INSERT INTO affiliates (name, email, phone, password_hash, referral_code)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, name, email, phone, referral_code, status, bank_name, bank_code,
                   account_number, account_name, paystack_recipient_code, created_at`,
        [name, email, phone, hash, code]
      );
      return { ok: true, affiliate: rows[0] as AffiliateRow };
    } catch (e) {
      const msg = (e as Error).message || '';
      if (msg.includes('affiliates_email_key')) {
        return { ok: false, error: 'An affiliate account already exists for this email. Please log in.' };
      }
      if (msg.includes('affiliates_code_key')) continue;
      console.error('registerAffiliate', e);
      return { ok: false, error: 'Could not create your affiliate account. Please try again.' };
    }
  }
  return { ok: false, error: 'Could not generate a unique referral code. Please try again.' };
}

export async function authenticateAffiliate(
  email: string,
  password: string
): Promise<AffiliateRow | null> {
  await ensureAffiliateSchema();
  const { rows } = await getPool().query(
    `SELECT * FROM affiliates WHERE LOWER(email) = LOWER($1) AND status = 'active' LIMIT 1`,
    [String(email || '').trim()]
  );
  if (!rows.length) return null;
  const ok = await bcrypt.compare(String(password || ''), rows[0].password_hash);
  return ok ? (rows[0] as AffiliateRow) : null;
}

export async function getAffiliateById(id: number): Promise<AffiliateRow | null> {
  await ensureAffiliateSchema();
  const { rows } = await getPool().query(
    `SELECT id, name, email, phone, referral_code, status, bank_name, bank_code,
            account_number, account_name, paystack_recipient_code, created_at
     FROM affiliates WHERE id = $1`,
    [id]
  );
  return (rows[0] as AffiliateRow) ?? null;
}

export async function getAffiliateByCode(code: string): Promise<AffiliateRow | null> {
  if (!code) return null;
  await ensureAffiliateSchema();
  const { rows } = await getPool().query(
    `SELECT id, name, email, phone, referral_code, status, bank_name, bank_code,
            account_number, account_name, paystack_recipient_code, created_at
     FROM affiliates WHERE UPPER(referral_code) = UPPER($1) AND status = 'active' LIMIT 1`,
    [code]
  );
  return (rows[0] as AffiliateRow) ?? null;
}

export async function recordAffiliateClick(
  code: string,
  meta: { path?: string; referrer?: string; ip?: string; userAgent?: string }
): Promise<boolean> {
  const affiliate = await getAffiliateByCode(code);
  if (!affiliate) return false;
  await getPool().query(
    `INSERT INTO affiliate_clicks (affiliate_id, path, referrer, ip, user_agent)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      affiliate.id,
      String(meta.path ?? '').slice(0, 300),
      String(meta.referrer ?? '').slice(0, 500),
      String(meta.ip ?? '').slice(0, 100),
      String(meta.userAgent ?? '').slice(0, 500),
    ]
  );
  return true;
}

// ==================== COMMISSIONS ====================

export async function createOrderCommissionEntries(
  orderId: number,
  affiliateId: number,
  items: Array<{
    listing_id: number;
    listing_title: string;
    total_price: number;
    commission_rate: number | null;
    commission_amount: number;
    commission_base?: number;
  }>
): Promise<number> {
  await ensureAffiliateSchema();
  const settings = await getAffiliateSettings();
  const holdUntil = new Date(Date.now() + Math.max(0, settings.hold_days) * 24 * 60 * 60 * 1000).toISOString();
  let total = 0;
  for (const item of items) {
    const amount = roundMoney(Number(item.commission_amount) || 0);
    if (amount <= 0) continue;
    const rate = Number(item.commission_rate) || 0;
    const base = item.commission_base ?? roundMoney(rate > 0 ? (amount * 100) / rate : 0);
    const { rowCount } = await getPool().query(
      `INSERT INTO affiliate_commissions
        (affiliate_id, order_id, listing_id, listing_title, base_amount, commission_rate, amount, status, hold_until)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8)
       ON CONFLICT (order_id, listing_id) DO NOTHING`,
      [affiliateId, orderId, item.listing_id, item.listing_title, base, rate, amount, holdUntil]
    );
    if (rowCount) total += amount;
  }
  if (total > 0) {
    await getPool().query(
      `UPDATE marketplace_orders SET commission_status = 'recorded' WHERE id = $1`,
      [orderId]
    );
  }
  return roundMoney(total);
}

export async function promoteAvailableCommissions(affiliateId?: number): Promise<void> {
  await ensureAffiliateSchema();
  try {
    await getPool().query(
      `UPDATE affiliate_commissions
       SET status = 'available', updated_at = now()
       WHERE status = 'pending'
         AND (hold_until IS NULL OR hold_until <= now())
         ${affiliateId ? 'AND affiliate_id = $1' : ''}`,
      affiliateId ? [affiliateId] : []
    );
  } catch (e) {
    console.error('promoteAvailableCommissions', e);
  }
}

export async function reverseOrderCommissions(orderId: number): Promise<void> {
  await ensureAffiliateSchema();
  await getPool().query(
    `UPDATE affiliate_commissions
     SET status = 'reversed', updated_at = now()
     WHERE order_id = $1 AND status IN ('pending', 'available')`,
    [orderId]
  );
  await getPool().query(
    `UPDATE marketplace_orders SET commission_status = 'reversed' WHERE id = $1`,
    [orderId]
  );
}

const round2 = (n: unknown) => roundMoney(Number(n) || 0);

export async function getAffiliateDashboard(affiliateId: number) {
  await ensureAffiliateSchema();
  await promoteAvailableCommissions(affiliateId);

  const [clicksRes, ordersRes, commRes, transfersRes, referralRes] = await Promise.all([
    getPool().query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE created_at >= now() - interval '7 days')::int AS last7,
              COUNT(*) FILTER (WHERE created_at >= now() - interval '30 days')::int AS last30
       FROM affiliate_clicks WHERE affiliate_id = $1`,
      [affiliateId]
    ),
    getPool().query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE payment_status = 'completed')::int AS paid,
              COALESCE(SUM(total) FILTER (WHERE payment_status = 'completed'), 0) AS volume
       FROM marketplace_orders WHERE affiliate_id = $1`,
      [affiliateId]
    ),
    getPool().query(
      `SELECT status, COUNT(*)::int AS n, COALESCE(SUM(amount), 0) AS total
       FROM affiliate_commissions WHERE affiliate_id = $1 GROUP BY status`,
      [affiliateId]
    ),
    getPool().query(
      `SELECT * FROM affiliate_transfers WHERE affiliate_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [affiliateId]
    ),
    getPool().query(
      `SELECT id, tracking_id, customer_name, customer_email, total, payment_status, processing_status, commission_total, created_at, items
       FROM marketplace_orders WHERE affiliate_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [affiliateId]
    ),
  ]);

  const commissionsByStatus: Record<string, { count: number; total: number }> = {};
  for (const row of commRes.rows) {
    commissionsByStatus[row.status] = { count: row.n, total: round2(row.total) };
  }
  const pending = commissionsByStatus.pending?.total ?? 0;
  const available = commissionsByStatus.available?.total ?? 0;
  const paid = commissionsByStatus.paid?.total ?? 0;
  const reversed = commissionsByStatus.reversed?.total ?? 0;

  const reserved = transfersRes.rows
    .filter((t) => t.status === 'pending' || t.status === 'processing')
    .reduce((s: number, t) => s + Number(t.amount), 0);

  return {
    clicks: {
      total: clicksRes.rows[0]?.total ?? 0,
      last7: clicksRes.rows[0]?.last7 ?? 0,
      last30: clicksRes.rows[0]?.last30 ?? 0,
    },
    orders: {
      total: ordersRes.rows[0]?.total ?? 0,
      paid: ordersRes.rows[0]?.paid ?? 0,
      volume: round2(ordersRes.rows[0]?.volume),
    },
    conversion: {
      paidOrders: ordersRes.rows[0]?.paid ?? 0,
      totalOrders: ordersRes.rows[0]?.total ?? 0,
      clickToOrderRate: (clicksRes.rows[0]?.total ?? 0) > 0
        ? round2(((ordersRes.rows[0]?.paid ?? 0) / clicksRes.rows[0].total) * 100)
        : 0,
    },
    commissions: {
      pending,
      available,
      paid,
      reversed,
      withheld: round2(reserved),
      withdrawable: round2(Math.max(0, available - reserved)),
    },
    transfers: transfersRes.rows,
    referrals: referralRes.rows.map((r) => ({
      id: r.id,
      tracking_id: r.tracking_id,
      customer: maskCustomer(r.customer_name || r.customer_email || 'Customer'),
      total: Number(r.total),
      payment_status: r.payment_status,
      processing_status: r.processing_status,
      commission_total: Number(r.commission_total),
      created_at: r.created_at,
    })),
  };
}

function maskCustomer(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return 'Customer';
  if (s.includes('@')) {
    const [local, domain] = s.split('@');
    return `${local.slice(0, 2)}***@${domain}`;
  }
  const parts = s.split(/\s+/);
  return parts.map((p) => (p ? `${p[0]}${'*'.repeat(Math.max(1, p.length - 1))}` : '')).join(' ');
}

export async function getAffiliateCommissions(affiliateId: number) {
  await ensureAffiliateSchema();
  await promoteAvailableCommissions(affiliateId);
  const { rows } = await getPool().query(
    `SELECT acl.*, mo.tracking_id
     FROM affiliate_commissions acl
     LEFT JOIN marketplace_orders mo ON mo.id = acl.order_id
     WHERE acl.affiliate_id = $1
     ORDER BY acl.created_at DESC LIMIT 200`,
    [affiliateId]
  );
  return rows;
}

// ==================== BANK / PAYOUTS ====================

export async function updateAffiliateBank(
  affiliateId: number,
  input: { bank_name: string; bank_code: string; account_number: string }
): Promise<{ ok: true; affiliate: AffiliateRow } | { ok: false; error: string }> {
  await ensureAffiliateSchema();
  const bankName = String(input.bank_name || '').trim().slice(0, 100);
  const bankCode = String(input.bank_code || '').trim().slice(0, 20);
  const accountNumber = String(input.account_number || '').replace(/\s+/g, '').slice(0, 20);
  if (bankName.length < 2 || !bankCode || !/^\d{6,20}$/.test(accountNumber)) {
    return { ok: false, error: 'Enter a valid bank, bank code and account number.' };
  }

  let accountName = '';
  let recipientCode = '';
  const existing = await getAffiliateById(affiliateId);
  if (!existing) return { ok: false, error: 'Affiliate account not found.' };

  if (hasPaystackSecret()) {
    try {
      const resolved = await resolveAccountNumber(accountNumber, bankCode);
      accountName = resolved.account_name;
      const recipient = await createTransferRecipient({
        name: accountName,
        accountNumber,
        bankCode,
      });
      recipientCode = recipient.recipient_code;
    } catch (e) {
      return { ok: false, error: (e as Error).message || 'Could not verify bank account details.' };
    }
  } else {
    accountName = existing.account_name || existing.name;
    recipientCode = existing.paystack_recipient_code;
  }

  const { rows } = await getPool().query(
    `UPDATE affiliates
     SET bank_name = $2, bank_code = $3, account_number = $4, account_name = $5,
         paystack_recipient_code = $6, updated_at = now()
     WHERE id = $1
     RETURNING id, name, email, phone, referral_code, status, bank_name, bank_code,
               account_number, account_name, paystack_recipient_code, created_at`,
    [affiliateId, bankName, bankCode, accountNumber, accountName, recipientCode]
  );
  return { ok: true, affiliate: rows[0] as AffiliateRow };
}

async function ensureRecipient(affiliate: AffiliateRow): Promise<string> {
  if (affiliate.paystack_recipient_code) return affiliate.paystack_recipient_code;
  if (!affiliate.account_number || !affiliate.bank_code) {
    throw new Error('Bank account details are not set.');
  }
  const resolved = await resolveAccountNumber(affiliate.account_number, affiliate.bank_code);
  const recipient = await createTransferRecipient({
    name: resolved.account_name,
    accountNumber: affiliate.account_number,
    bankCode: affiliate.bank_code,
  });
  await getPool().query(
    `UPDATE affiliates SET account_name = $2, paystack_recipient_code = $3, updated_at = now() WHERE id = $1`,
    [affiliate.id, resolved.account_name, recipient.recipient_code]
  );
  return recipient.recipient_code;
}

export async function requestWithdrawal(
  affiliateId: number,
  requestedAmount?: number
): Promise<{ ok: true; transfer: Record<string, unknown> } | { ok: false; error: string }> {
  await ensureAffiliateSchema();
  await promoteAvailableCommissions(affiliateId);
  const settings = await getAffiliateSettings();
  const affiliate = await getAffiliateById(affiliateId);
  if (!affiliate) return { ok: false, error: 'Affiliate account not found.' };
  if (!affiliate.account_number || !affiliate.bank_code) {
    return { ok: false, error: 'Please add your bank account details before requesting a withdrawal.' };
  }

  const { rows: availRows } = await getPool().query(
    `SELECT id, amount FROM affiliate_commissions
     WHERE affiliate_id = $1 AND status = 'available'
     ORDER BY created_at ASC`,
    [affiliateId]
  );
  const available = roundMoney(availRows.reduce((s, r) => s + Number(r.amount), 0));

  const { rows: reservedRows } = await getPool().query(
    `SELECT COALESCE(SUM(amount), 0) AS reserved FROM affiliate_transfers
     WHERE affiliate_id = $1 AND status IN ('pending', 'processing')`,
    [affiliateId]
  );
  const reserved = roundMoney(Number(reservedRows[0]?.reserved) || 0);
  const withdrawable = roundMoney(Math.max(0, available - reserved));

  if (withdrawable < settings.min_payout) {
    return {
      ok: false,
      error: `Minimum payout is ₦${settings.min_payout.toLocaleString()}. Your withdrawable balance is ₦${withdrawable.toLocaleString()}.`,
    };
  }

  const amount = roundMoney(
    requestedAmount && requestedAmount > 0 ? Math.min(requestedAmount, withdrawable) : withdrawable
  );
  if (amount < settings.min_payout) {
    return { ok: false, error: `Minimum payout is ₦${settings.min_payout.toLocaleString()}.` };
  }

  // Reserve the commissions that cover this payout (FIFO)
  const commissionIds: number[] = [];
  let covered = 0;
  for (const row of availRows) {
    if (covered >= amount) break;
    commissionIds.push(row.id);
    covered += Number(row.amount);
  }

  const reference = makeReference('AFF');
  const { rows } = await getPool().query(
    `INSERT INTO affiliate_transfers
      (affiliate_id, amount, reference, recipient_code, status, reason, commission_ids)
     VALUES ($1, $2, $3, $4, 'pending', 'Affiliate commission payout', $5)
     RETURNING *`,
    [affiliateId, amount, reference, affiliate.paystack_recipient_code, commissionIds]
  );
  let transfer = rows[0];

  if (settings.auto_payout && hasPaystackSecret()) {
    const result = await executeTransfer(transfer.id);
    if (result.ok) transfer = result.transfer;
  }

  return { ok: true, transfer };
}

export async function executeTransfer(
  transferId: number
): Promise<{ ok: true; transfer: Record<string, unknown> } | { ok: false; error: string }> {
  await ensureAffiliateSchema();
  const { rows } = await getPool().query('SELECT * FROM affiliate_transfers WHERE id = $1', [transferId]);
  if (!rows.length) return { ok: false, error: 'Transfer not found.' };
  const transfer = rows[0];
  if (transfer.status === 'processing' || transfer.status === 'success') {
    return { ok: true, transfer };
  }
  if (!hasPaystackSecret()) {
    return { ok: false, error: 'Paystack is not configured — transfers cannot be sent automatically.' };
  }
  const affiliate = await getAffiliateById(transfer.affiliate_id);
  if (!affiliate) return { ok: false, error: 'Affiliate account not found.' };

  try {
    const recipientCode = await ensureRecipient(affiliate);
    const reference = transfer.status === 'failed' ? makeReference('AFF') : transfer.reference;
    const result = await initiateTransfer({
      amountKobo: Math.round(Number(transfer.amount) * 100),
      recipient: recipientCode,
      reason: transfer.reason || 'Affiliate commission payout',
      reference,
    });
    const { rows: updated } = await getPool().query(
      `UPDATE affiliate_transfers
       SET status = 'processing', recipient_code = $2, reference = $3,
           paystack_transfer_code = $4, updated_at = now()
       WHERE id = $1 RETURNING *`,
      [transfer.id, recipientCode, reference, result.transfer_code || '']
    );
    return { ok: true, transfer: updated[0] };
  } catch (e) {
    const message = (e as Error).message || 'Transfer failed';
    await getPool().query(
      `UPDATE affiliate_transfers SET status = 'failed', reason = $2, updated_at = now() WHERE id = $1`,
      [transfer.id, message]
    );
    return { ok: false, error: message };
  }
}

export async function approveTransfer(
  transferId: number
): Promise<{ ok: true; transfer: Record<string, unknown> } | { ok: false; error: string }> {
  return executeTransfer(transferId);
}

export async function handleTransferWebhook(
  event: string,
  data: {
    reference?: string;
    transfer_code?: string;
    status?: string;
    reason?: string;
    amount?: number;
  }
): Promise<void> {
  if (!event.startsWith('transfer.')) return;
  await ensureAffiliateSchema();
  const reference = data.reference || '';
  const code = data.transfer_code || '';
  if (!reference && !code) return;

  const { rows } = await getPool().query(
    `SELECT * FROM affiliate_transfers
     WHERE ($1 <> '' AND reference = $1) OR ($2 <> '' AND paystack_transfer_code = $2)
     LIMIT 1`,
    [reference, code]
  );
  if (!rows.length) return;
  const transfer = rows[0];

  if (event === 'transfer.success') {
    await getPool().query(
      `UPDATE affiliate_transfers SET status = 'success', updated_at = now() WHERE id = $1`,
      [transfer.id]
    );
    if (Array.isArray(transfer.commission_ids) && transfer.commission_ids.length) {
      await getPool().query(
        `UPDATE affiliate_commissions
         SET status = 'paid', transfer_id = $2, updated_at = now()
         WHERE id = ANY($1::int[]) AND status IN ('available', 'pending')`,
        [transfer.commission_ids, transfer.id]
      );
    }
    sendTelegram(
      `💸 <b>Affiliate payout completed</b>\nAmount: ₦${Number(transfer.amount).toLocaleString()}\nRef: ${transfer.reference}\n🔗 ${siteUrl()}/admin/affiliates`
    );
  } else if (event === 'transfer.failed') {
    await getPool().query(
      `UPDATE affiliate_transfers SET status = 'failed', reason = $2, updated_at = now() WHERE id = $1`,
      [transfer.id, data.reason || 'Transfer failed']
    );
  } else if (event === 'transfer.reversed') {
    await getPool().query(
      `UPDATE affiliate_transfers SET status = 'reversed', reason = $2, updated_at = now() WHERE id = $1`,
      [transfer.id, data.reason || 'Transfer reversed']
    );
    if (Array.isArray(transfer.commission_ids) && transfer.commission_ids.length) {
      await getPool().query(
        `UPDATE affiliate_commissions
         SET status = 'reversed', updated_at = now()
         WHERE id = ANY($1::int[]) AND status = 'paid'`,
        [transfer.commission_ids]
      );
    }
    sendTelegram(
      `⚠️ <b>Affiliate transfer reversed</b>\nAmount: ₦${Number(transfer.amount).toLocaleString()}\nRef: ${transfer.reference}\n🔗 ${siteUrl()}/admin/affiliates`
    );
  }
}

// ==================== ADMIN ====================

export async function adminListAffiliates() {
  await ensureAffiliateSchema();
  const { rows } = await getPool().query(
    `SELECT a.id, a.name, a.email, a.phone, a.referral_code, a.status, a.bank_name,
            a.account_number, a.account_name, a.created_at,
            COALESCE((SELECT COUNT(*)::int FROM affiliate_clicks c WHERE c.affiliate_id = a.id), 0) AS clicks,
            COALESCE((SELECT COUNT(*)::int FROM marketplace_orders o WHERE o.affiliate_id = a.id AND o.payment_status = 'completed'), 0) AS orders,
            COALESCE((SELECT SUM(amount) FROM affiliate_commissions cm WHERE cm.affiliate_id = a.id AND cm.status IN ('pending','available')), 0) AS unpaid,
            COALESCE((SELECT SUM(amount) FROM affiliate_commissions cm WHERE cm.affiliate_id = a.id AND cm.status = 'paid'), 0) AS paid
     FROM affiliates a ORDER BY a.created_at DESC LIMIT 500`
  );
  return rows;
}

export async function adminListCommissions() {
  await ensureAffiliateSchema();
  await promoteAvailableCommissions();
  const { rows } = await getPool().query(
    `SELECT cm.*, a.name AS affiliate_name, a.email AS affiliate_email, mo.tracking_id
     FROM affiliate_commissions cm
     JOIN affiliates a ON a.id = cm.affiliate_id
     LEFT JOIN marketplace_orders mo ON mo.id = cm.order_id
     ORDER BY cm.created_at DESC LIMIT 500`
  );
  return rows;
}

export async function adminListTransfers() {
  await ensureAffiliateSchema();
  const { rows } = await getPool().query(
    `SELECT t.*, a.name AS affiliate_name, a.email AS affiliate_email
     FROM affiliate_transfers t
     JOIN affiliates a ON a.id = t.affiliate_id
     ORDER BY t.created_at DESC LIMIT 500`
  );
  return rows;
}

export async function adminSetAffiliateStatus(
  affiliateId: number,
  status: 'active' | 'suspended'
): Promise<void> {
  await ensureAffiliateSchema();
  await getPool().query(`UPDATE affiliates SET status = $2, updated_at = now() WHERE id = $1`, [
    affiliateId,
    status,
  ]);
}

export async function adminDeleteAffiliate(
  affiliateId: number
): Promise<{ ok: true } | { ok: false; error: string }> {
  await ensureAffiliateSchema();
  const { rowCount } = await getPool().query('DELETE FROM affiliates WHERE id = $1', [affiliateId]);
  if (!rowCount) return { ok: false, error: 'Affiliate not found.' };
  return { ok: true };
}


export async function getAffiliateClicks(affiliateId: number) {
  await ensureAffiliateSchema();
  const { rows } = await getPool().query(
    `SELECT id, path, referrer, created_at FROM affiliate_clicks
     WHERE affiliate_id = $1 ORDER BY created_at DESC LIMIT 100`,
    [affiliateId]
  );
  return rows.map((r) => ({
    id: Number(r.id),
    path: String(r.path || ''),
    referrer: String(r.referrer || ''),
    created_at: r.created_at ? new Date(r.created_at).toISOString() : '',
  }));
}

export async function updateAffiliateProfile(
  affiliateId: number,
  input: { name?: string; phone?: string }
): Promise<{ ok: true; affiliate: AffiliateRow } | { ok: false; error: string }> {
  await ensureAffiliateSchema();
  const name = String(input.name ?? '').trim().slice(0, 120);
  const phone = String(input.phone ?? '').trim().slice(0, 40);
  if (name.length < 2) return { ok: false, error: 'Please enter your full name.' };
  const { rows } = await getPool().query(
    `UPDATE affiliates SET name = $2, phone = $3, updated_at = now() WHERE id = $1
     RETURNING id, name, email, phone, referral_code, status, bank_name, bank_code,
               account_number, account_name, paystack_recipient_code, created_at`,
    [affiliateId, name, phone]
  );
  if (!rows.length) return { ok: false, error: 'Affiliate account not found.' };
  return { ok: true, affiliate: rows[0] as AffiliateRow };
}

export async function changeAffiliatePassword(
  affiliateId: number,
  currentPassword: string,
  newPassword: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  await ensureAffiliateSchema();
  if (String(newPassword || '').length < 8) {
    return { ok: false, error: 'New password must be at least 8 characters.' };
  }
  const { rows } = await getPool().query('SELECT password_hash FROM affiliates WHERE id = $1', [affiliateId]);
  if (!rows.length) return { ok: false, error: 'Affiliate account not found.' };
  const valid = await bcrypt.compare(String(currentPassword || ''), String(rows[0].password_hash));
  if (!valid) return { ok: false, error: 'Current password is incorrect.' };
  const hash = await bcrypt.hash(String(newPassword), 10);
  await getPool().query('UPDATE affiliates SET password_hash = $2, updated_at = now() WHERE id = $1', [affiliateId, hash]);
  return { ok: true };
}
