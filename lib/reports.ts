import getPool from './db';
import { ensureMarketplaceSchema } from './marketplace-schema';
import { ensureAffiliateSchema } from './affiliate-schema';
import { hasPaystackSecret, refundTransaction } from './paystack';
import { reverseOrderCommissions } from './affiliates';

const n = (v: unknown) => Math.round((Number(v) || 0) * 100) / 100;

export interface ExpenseRow {
  id: number;
  title: string;
  category: string;
  amount: number;
  incurred_on: string;
  notes: string;
  created_at: string;
}

export async function ensureReportsSchema(): Promise<void> {
  await ensureMarketplaceSchema();
  await ensureAffiliateSchema();
}

export async function listExpenses(): Promise<ExpenseRow[]> {
  await ensureReportsSchema();
  const { rows } = await getPool().query('SELECT * FROM business_expenses ORDER BY incurred_on DESC, id DESC LIMIT 500');
  return rows.map((r) => ({
    id: Number(r.id),
    title: String(r.title),
    category: String(r.category),
    amount: Number(r.amount),
    incurred_on: r.incurred_on ? new Date(r.incurred_on).toISOString().slice(0, 10) : '',
    notes: String(r.notes ?? ''),
    created_at: r.created_at ? new Date(r.created_at).toISOString() : '',
  }));
}

export async function addExpense(input: {
  title: string;
  category?: string;
  amount: number;
  incurred_on?: string;
  notes?: string;
}): Promise<ExpenseRow> {
  await ensureReportsSchema();
  const { rows } = await getPool().query(
    `INSERT INTO business_expenses (title, category, amount, incurred_on, notes)
     VALUES ($1, $2, $3, COALESCE($4::date, CURRENT_DATE), $5)
     RETURNING *`,
    [input.title.trim(), (input.category || 'general').trim(), n(input.amount), input.incurred_on || null, input.notes || '']
  );
  const r = rows[0];
  return {
    id: Number(r.id),
    title: String(r.title),
    category: String(r.category),
    amount: Number(r.amount),
    incurred_on: r.incurred_on ? new Date(r.incurred_on).toISOString().slice(0, 10) : '',
    notes: String(r.notes ?? ''),
    created_at: r.created_at ? new Date(r.created_at).toISOString() : '',
  };
}

export async function deleteExpense(id: number): Promise<void> {
  await ensureReportsSchema();
  await getPool().query('DELETE FROM business_expenses WHERE id = $1', [id]);
}

export async function getFinancialReport() {
  await ensureReportsSchema();
  const pool = getPool();

  // Paystack fees in kobo are stored in payment_data->fees after webhook/verify.
  const ordersRes = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE payment_status = 'completed')::int AS completed_orders,
       COUNT(*) FILTER (WHERE payment_status = 'refunded')::int AS refunded_orders,
       COALESCE(SUM(subtotal) FILTER (WHERE payment_status IN ('completed','refunded')), 0) AS gross_sales,
       COALESCE(SUM(discount_amount) FILTER (WHERE payment_status IN ('completed','refunded')), 0) AS discounts,
       COALESCE(SUM(total) FILTER (WHERE payment_status = 'completed'), 0) AS completed_total,
       COALESCE(SUM(COALESCE(refund_amount, total)) FILTER (WHERE payment_status = 'refunded'), 0) AS refunds,
       COALESCE(SUM(
         CASE WHEN COALESCE(payment_data->>'fees','') ~ '^[0-9]+$'
              THEN (payment_data->>'fees')::numeric / 100 ELSE 0 END
       ) FILTER (WHERE payment_status IN ('completed','refunded')), 0) AS paystack_fees,
       COUNT(*) FILTER (WHERE payment_status = 'pending')::int AS pending_payment_orders
     FROM marketplace_orders`
  );
  const o = ordersRes.rows[0] || {};

  let productCost = 0;
  let hostingDomainCost = 0;
  try {
    const costRes = await pool.query(
      `SELECT
         COALESCE(SUM((item->>'quantity')::numeric * COALESCE(ml.cost, 0)), 0) AS product_cost,
         COALESCE(SUM(CASE WHEN mc.slug IN ('hosting-plans','domain-registration')
                             OR msc.slug IN ('hosting-plans','domain-registration')
                             OR ml.slug ILIKE '%hosting%' OR ml.slug ILIKE '%domain%'
                           THEN (item->>'quantity')::numeric * COALESCE(ml.cost, 0) ELSE 0 END), 0) AS hosting_domain_cost
       FROM marketplace_orders mo
       CROSS JOIN LATERAL jsonb_array_elements(mo.items) AS item
       LEFT JOIN marketplace_listings ml ON ml.id = CASE WHEN COALESCE(item->>'listing_id','') ~ '^[0-9]+$' THEN (item->>'listing_id')::int ELSE NULL END
       LEFT JOIN marketplace_categories mc ON mc.id = ml.category_id
       LEFT JOIN marketplace_categories msc ON msc.id = ml.subcategory_id
       WHERE mo.payment_status IN ('completed','refunded')`
    );
    productCost = n(costRes.rows[0]?.product_cost);
    hostingDomainCost = n(costRes.rows[0]?.hosting_domain_cost);
  } catch (e) {
    console.error('report cost query', e);
  }

  const commRes = await pool.query(
    `SELECT status, COUNT(*)::int AS n, COALESCE(SUM(amount), 0) AS total
     FROM affiliate_commissions GROUP BY status`
  );
  const comm: Record<string, number> = {};
  for (const r of commRes.rows) comm[String(r.status)] = n(r.total);
  const commissionsPending = comm.pending || 0;
  const commissionsPayable = comm.available || 0;
  const commissionsPaid = comm.paid || 0;
  const commissionsReversed = comm.reversed || 0;

  const transferRes = await pool.query(
    `SELECT
       COALESCE(SUM(amount) FILTER (WHERE status = 'success'), 0) AS completed,
       COALESCE(SUM(amount) FILTER (WHERE status IN ('pending','processing')), 0) AS pending,
       COUNT(*) FILTER (WHERE status = 'failed')::int AS failed_count
     FROM affiliate_transfers`
  );
  const t = transferRes.rows[0] || {};

  const expRes = await pool.query(
    `SELECT category, COALESCE(SUM(amount), 0) AS total FROM business_expenses GROUP BY category ORDER BY total DESC`
  );
  const expensesByCategory = expRes.rows.map((r) => ({ category: String(r.category), total: n(r.total) }));
  const expensesTotal = n(expensesByCategory.reduce((s, r) => s + r.total, 0));

  const grossSales = n(o.gross_sales);
  const discounts = n(o.discounts);
  const refunds = n(o.refunds);
  const paystackFees = n(o.paystack_fees);
  const netCollections = n(grossSales - discounts - refunds);

  const realisedProfit = n(netCollections - paystackFees - hostingDomainCost - commissionsPaid - expensesTotal);
  const estimatedProfit = n(
    netCollections - paystackFees - hostingDomainCost - (commissionsPaid + commissionsPayable + commissionsPending) - expensesTotal
  );

  // Monthly breakdown for the last 6 months
  const monthlyRes = await pool.query(
    `SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month,
            COALESCE(SUM(total) FILTER (WHERE payment_status = 'completed'), 0) AS collected,
            COALESCE(SUM(discount_amount) FILTER (WHERE payment_status IN ('completed','refunded')), 0) AS discounts,
            COALESCE(SUM(COALESCE(refund_amount, total)) FILTER (WHERE payment_status = 'refunded'), 0) AS refunds,
            COUNT(*) FILTER (WHERE payment_status = 'completed')::int AS orders
     FROM marketplace_orders
     WHERE created_at >= date_trunc('month', now()) - interval '5 months'
     GROUP BY 1 ORDER BY 1 DESC`
  );

  return {
    orders: {
      completed: Number(o.completed_orders) || 0,
      refunded: Number(o.refunded_orders) || 0,
      pendingPayment: Number(o.pending_payment_orders) || 0,
    },
    revenue: {
      grossSales,
      discounts,
      refunds,
      paystackFees,
      netCollections,
      completedTotal: n(o.completed_total),
    },
    costs: {
      hostingDomainCost,
      productCost,
      otherListingCost: n(Math.max(0, productCost - hostingDomainCost)),
      expensesTotal,
      expensesByCategory,
    },
    affiliates: {
      commissionsPending,
      commissionsPayable,
      commissionsPaid,
      commissionsReversed,
      transfersCompleted: n(t.completed),
      transfersPending: n(t.pending),
      transfersFailed: Number(t.failed_count) || 0,
    },
    profit: { realised: realisedProfit, estimated: estimatedProfit },
    monthly: monthlyRes.rows.map((m) => ({
      month: String(m.month),
      collected: n(m.collected),
      discounts: n(m.discounts),
      refunds: n(m.refunds),
      orders: Number(m.orders) || 0,
    })),
  };
}

export async function refundMarketplaceOrder(
  orderId: number,
  input: { amount?: number; reason?: string; restock?: boolean }
): Promise<{ ok: true; amount: number; reference: string } | { ok: false; error: string }> {
  await ensureReportsSchema();
  const { rows } = await getPool().query('SELECT * FROM marketplace_orders WHERE id = $1', [orderId]);
  if (!rows.length) return { ok: false, error: 'Order not found.' };
  const order = rows[0];
  if (order.payment_status !== 'completed') {
    return { ok: false, error: `Only paid orders can be refunded (status: ${order.payment_status}).` };
  }
  const total = n(order.total);
  const amount = input.amount !== undefined && input.amount !== null ? n(input.amount) : total;
  if (!(amount > 0) || amount > total) {
    return { ok: false, error: `Refund amount must be between 0 and ${total}.` };
  }

  let paystackRef = '';
  if (hasPaystackSecret() && order.payment_ref) {
    const res = await refundTransaction(order.payment_ref, amount);
    if (!res.ok) return { ok: false, error: res.error || 'Paystack refund failed.' };
    paystackRef = res.reference || '';
  }

  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const upd = await client.query(
      `UPDATE marketplace_orders
       SET payment_status = 'refunded', processing_status = 'refunded', refund_amount = $2,
           refund_reason = $3, refund_reference = $4, refunded_at = now(), updated_at = now()
       WHERE id = $1 AND payment_status = 'completed' RETURNING id`,
      [orderId, amount, input.reason || '', paystackRef]
    );
    if (!upd.rowCount) {
      await client.query('ROLLBACK');
      return { ok: false, error: 'Order was already refunded or changed.' };
    }
    if (input.restock !== false && Array.isArray(order.items)) {
      // Restock only main product/package lines once per listing (domain,
      // hosting and add-on component lines do not hold their own stock).
      const restockByListing = new Map<number, number>();
      for (const item of order.items) {
        const component = String(item.component_type ?? 'item');
        if (component === 'domain' || component === 'hosting' || component === 'addon') continue;
        const lid = Number(item.listing_id);
        if (!Number.isFinite(lid)) continue;
        restockByListing.set(lid, (restockByListing.get(lid) ?? 0) + (Number(item.quantity) || 1));
      }
      for (const [lid, qty] of restockByListing) {
        await client.query(
          'UPDATE marketplace_listings SET stock = stock + $1 WHERE id = $2 AND stock IS NOT NULL',
          [qty, lid]
        );
      }
    }
    await client.query(
      `INSERT INTO marketplace_order_events (order_id, status, title, description)
       VALUES ($1, 'refunded', 'Order refunded', $2)`,
      [orderId, `A refund of ₦${amount.toLocaleString()} has been processed.${input.reason ? ' Reason: ' + input.reason : ''}`]
    );
    await client.query('COMMIT');
  } catch (e) {
    try { await client.query('ROLLBACK'); } catch {}
    console.error('refund order', e);
    return { ok: false, error: 'Could not record the refund.' };
  } finally {
    client.release();
  }

  await reverseOrderCommissions(orderId);
  return { ok: true, amount, reference: paystackRef };
}
