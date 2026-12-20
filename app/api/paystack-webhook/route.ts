import { NextRequest, NextResponse } from 'next/server';
import { verifyWebhookSignature, finalizePayment } from '@/lib/paystack';
import { handleTransferWebhook } from '@/lib/affiliates';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const raw = await req.text();
  const signature = req.headers.get('x-paystack-signature');
  if (!verifyWebhookSignature(raw, signature)) {
    return NextResponse.json({ status: 'invalid signature' }, { status: 400 });
  }
  let event: { event?: string; data?: { reference?: string } };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ status: 'bad payload' }, { status: 400 });
  }
  if (event.event === 'charge.success' && event.data?.reference) {
    // Single shared completion path (same idempotency guards as the /thanks route)
    await finalizePayment(event.data.reference);
  } else if (typeof event.event === 'string' && event.event.startsWith('transfer.')) {
    await handleTransferWebhook(
      event.event,
      ((event as { data?: Parameters<typeof handleTransferWebhook>[1] }).data) ?? {}
    );
  }
  return NextResponse.json({ status: 'ok' });
}
