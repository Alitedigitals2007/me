import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin-auth';
import { refundMarketplaceOrder } from '@/lib/reports';

export const runtime = 'nodejs';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const amount = body.amount !== undefined && body.amount !== '' && body.amount !== null ? Number(body.amount) : undefined;
    const result = await refundMarketplaceOrder(Number(id), {
      amount,
      reason: body.reason ? String(body.reason) : undefined,
      restock: body.restock !== false,
    });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true, amount: result.amount, reference: result.reference });
  } catch (e) {
    console.error('refund endpoint', e);
    return NextResponse.json({ error: 'Refund failed' }, { status: 500 });
  }
}
