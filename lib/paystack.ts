import crypto from 'crypto';
import getPool from './db';
import { sendTelegram, siteUrl } from './telegram';
import { completeCouponRedemption } from './coupons';

const SECRET = process.env.PAYSTACK_SECRET_KEY || '';

export async function initializePayment(opts: {
  email: string;
  amountKobo: number;
  reference: string;
  metadata: Record<string, unknown>;
  callbackUrl: string;
}): Promise<string> {
  const res = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${SECRET}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      email: opts.email,
      amount: opts.amountKobo,
      reference: opts.reference,
      callback_url: opts.callbackUrl,
      metadata: opts.metadata
    })
  });
  const data = await res.json();
  if (!data.status) throw new Error(data.message || 'Paystack initialization failed');
  return data.data.authorization_url as string;
}

export async function verifyTransaction(reference: string) {
  if (!SECRET) return null;
  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${SECRET}` }
  });
  const data = await res.json();
  if (!data.status || data.data.status !== 'success') return null;
  return data.data;
}

export function verifyWebhookSignature(rawBody: string, signature?: string | null): boolean {
  if (!SECRET || !signature) return false;
  const hash = crypto.createHmac('sha512', SECRET).update(rawBody).digest('hex');
  return hash === signature;
}

export function makeReference(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function hasPaystackKeys(): boolean {
  return !!SECRET && !!process.env.PAYSTACK_PUBLIC_KEY;
}

export function hasPaystackSecret(): boolean {
  return !!SECRET;
}

async function paystackFetch(path: string, init?: RequestInit) {
  const res = await fetch(`https://api.paystack.co${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${SECRET}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {})
    }
  });
  const data = await res.json();
  if (!data.status) throw new Error(data.message || 'Paystack request failed');
  return data.data;
}

export async function listBanks(): Promise<{ name: string; code: string }[]> {
  const data = await paystackFetch('/bank?country=nigeria&currency=NGN');
  return Array.isArray(data) ? data.map((b: { name: string; code: string }) => ({ name: b.name, code: b.code })) : [];
}

export async function resolveAccountNumber(accountNumber: string, bankCode: string): Promise<{ account_name: string; account_number: string }> {
  const data = await paystackFetch(
    `/bank/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`
  );
  return { account_name: data.account_name, account_number: data.account_number };
}

export async function createTransferRecipient(opts: {
  name: string;
  accountNumber: string;
  bankCode: string;
}): Promise<{ recipient_code: string }> {
  return paystackFetch('/transferrecipient', {
    method: 'POST',
    body: JSON.stringify({
      type: 'nuban',
      name: opts.name,
      account_number: opts.accountNumber,
      bank_code: opts.bankCode,
      currency: 'NGN'
    })
  });
}

export async function initiateTransfer(opts: {
  amountKobo: number;
  recipient: string;
  reason: string;
  reference: string;
}): Promise<{ transfer_code: string; status: string }> {
  return paystackFetch('/transfer', {
    method: 'POST',
    body: JSON.stringify({
      source: 'balance',
      amount: opts.amountKobo,
      recipient: opts.recipient,
      reason: opts.reason,
      reference: opts.reference
    })
  });
}

async function finalizeLocalPayment(reference: string): Promise<{ success: boolean; message: string; type?: string; delivery?: { type: 'file' | 'link'; file_id?: string; link?: string; title?: string } }> {
  const { rows } = await getPool().query(
    `SELECT l.title, l.delivery_type, l.file_id, l.link
     FROM marketplace_purchases p JOIN marketplace_listings l ON l.id=p.listing_id
     WHERE p.paystack_ref=$1 AND p.status='completed'`,
    [reference]
  );
  if (rows.length) {
    await completeCouponRedemption(reference);
    return {
      success: true,
      message: 'Purchase complete! Check your email for details.',
      type: 'listing',
      delivery: {
        type: rows[0].delivery_type === 'file' ? 'file' as const : 'link' as const,
        file_id: rows[0].file_id || undefined,
        link: rows[0].link || undefined,
        title: rows[0].title
      }
    };
  }
  const { rows: courseRows } = await getPool().query(
    `SELECT c.title FROM enrollments e JOIN courses c ON c.id=e.course_id
     WHERE e.payment_ref=$1 AND e.status IN ('active','completed')`,
    [reference]
  );
  if (courseRows.length) {
    await completeCouponRedemption(reference);
    return {
      success: true,
      message: 'Enrollment confirmed — start learning!',
      type: 'course',
      delivery: { type: 'link' as const, link: '/dashboard', title: 'Your Academy dashboard' }
    };
  }
  return { success: false, message: 'Payment could not be verified.' };
}

export async function finalizePayment(reference: string): Promise<{ success: boolean; message: string; type?: string; delivery?: { type: 'file' | 'link'; file_id?: string; link?: string; title?: string } }> {
  const txn = await verifyTransaction(reference);
  if (!txn) return finalizeLocalPayment(reference);
  const meta = txn.metadata || {};
  const amountNaira = (txn.amount || 0) / 100;
  if (meta.type === 'ad') {
    const { rowCount, rows } = await getPool().query(
      `UPDATE ad_submissions SET status='paid', amount_paid=$2, paystack_ref=$3
       WHERE id=$1 AND status='pending_payment' RETURNING id, advertiser_name`,
      [meta.id, amountNaira, reference]
    );
    if (rowCount) {
      sendTelegram(`💰 New ad payment received from <b>${rows[0].advertiser_name}</b> (₦${amountNaira.toLocaleString()}, ref ${reference}).\n🔗 ${siteUrl()}/admin/ads`);
    }
    return { success: !!rowCount, message: rowCount ? 'Your ad is now in the review queue — it goes live after approval.' : 'This payment was already processed.', type: 'ad' };
  }
  if (meta.type === 'marketplace') {
    const { rows } = await getPool().query(
      `SELECT tracking_id, total, payment_status FROM marketplace_orders WHERE payment_ref=$1`,
      [reference]
    );
    if (!rows.length) return { success: false, message: 'Marketplace order not found for this payment.' };
    const expectedKobo = Math.round(Number(rows[0].total) * 100);
    if (Number(txn.amount || 0) < expectedKobo) {
      return { success: false, message: 'Payment amount did not match the order total.' };
    }
    const { completeMarketplaceOrderPayment } = await import('./marketplace');
    const result = await completeMarketplaceOrderPayment(reference, txn as unknown as Record<string, unknown>);
    if (!result.ok) return { success: false, message: 'We could not confirm this payment. Please contact support.' };
    const trackingId = result.order?.tracking_id ?? rows[0].tracking_id;
    return {
      success: true,
      message: 'Payment confirmed! Your order is on its way.',
      type: 'marketplace',
      delivery: { type: 'link' as const, link: `/marketplace/order/${trackingId}`, title: 'View your order' }
    };
  }
  if (meta.type === 'listing') {
    const { rowCount, rows } = await getPool().query(
      `UPDATE marketplace_purchases SET status='completed'
       WHERE paystack_ref=$1 AND status='pending' RETURNING listing_id`,
      [reference]
    );
    let delivery: { type: 'file' | 'link'; file_id?: string; link?: string; title?: string } | undefined;
    if (rowCount) {
      const listingId = rows[0].listing_id;
      const { rows: listingRows } = await getPool().query(
        `SELECT title, delivery_type, file_id, link FROM marketplace_listings WHERE id=$1`,
        [listingId]
      );
      if (listingRows.length) {
        sendTelegram(
          `💰 <b>Listing sold:</b> ${listingRows[0].title} — ₦${amountNaira.toLocaleString()}${meta.coupon_code ? ` (coupon ${meta.coupon_code})` : ''}\n📧 buyer email on Paystack receipt\n🔗 ${siteUrl()}/admin/marketplace`
        );
        delivery = {
          type: listingRows[0].delivery_type === 'file' ? 'file' as const : 'link' as const,
          file_id: listingRows[0].file_id || undefined,
          link: listingRows[0].link || undefined,
          title: listingRows[0].title
        };
      }
    }
    await completeCouponRedemption(reference);
    return { 
      success: !!rowCount, 
      message: rowCount ? 'Purchase complete! Check your email for details.' : 'This order was already processed.', 
      type: 'listing',
      delivery
    };
  }
  if (meta.type === 'course') {
    const courseId = Number(meta.course_id);
    const studentId = Number(meta.student_id);
    const { rowCount, rows } = await getPool().query(
      `UPDATE enrollments SET status='active', amount_paid=$3, payment_ref=$4
       WHERE course_id=$1 AND student_id=$2 AND status='pending'
       RETURNING id`,
      [courseId, studentId, amountNaira, reference]
    );
    if (rowCount) {
      const { rows: cRows } = await getPool().query('SELECT title FROM courses WHERE id=$1', [courseId]);
      sendTelegram(`🎓 <b>Paid course enrollment</b>\nCourse: ${cRows[0]?.title || courseId} — ₦${amountNaira.toLocaleString()}${meta.coupon_code ? ` (coupon ${meta.coupon_code})` : ''}\nRef: ${reference}\n🔗 ${siteUrl()}/admin/academy`);
      await completeCouponRedemption(reference);
      return { success: true, message: 'Enrollment confirmed — start learning!', type: 'course', delivery: { type: 'link' as const, link: '/dashboard', title: 'Your Academy dashboard' } };
    }
    const active = await getPool().query(`SELECT id FROM enrollments WHERE course_id=$1 AND student_id=$2 AND status IN ('active','completed')`, [courseId, studentId]);
    if (active.rows.length) {
      return { success: true, message: 'You are already enrolled in this course.', type: 'course', delivery: { type: 'link' as const, link: '/dashboard', title: 'Your Academy dashboard' } };
    }
    return { success: false, message: 'This payment could not be matched to an enrollment.', type: 'course' };
  }
  return { success: false, message: 'Payment reference is not recognised.' };
}

export async function refundTransaction(
  reference: string,
  amountNaira?: number
): Promise<{ ok: boolean; error?: string; reference?: string }> {
  try {
    const payload: Record<string, unknown> = { transaction: reference };
    if (typeof amountNaira === 'number' && Number.isFinite(amountNaira) && amountNaira > 0) {
      payload.amount = Math.round(amountNaira * 100);
    }
    const res = await paystackFetch('/refund', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res && res.status === false) {
      return { ok: false, error: res.message || 'Paystack refund failed' };
    }
    return { ok: true, reference: res?.data?.reference || res?.data?.id?.toString?.() };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Paystack refund failed' };
  }
}
