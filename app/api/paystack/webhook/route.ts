import { NextRequest, NextResponse } from 'next/server';
import { verifyWebhookSignature, finalizePayment } from '@/lib/paystack';
import { handleTransferWebhook } from '@/lib/affiliates';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('x-paystack-signature');
    if (!verifyWebhookSignature(rawBody, signature)) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
    }

    let event: { event?: string; data?: Record<string, unknown> };
    try {
      event = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }

    if (event.event === 'charge.success' && typeof event.data?.reference === 'string') {
      await finalizePayment(event.data.reference);
    } else if (typeof event.event === 'string' && event.event.startsWith('transfer.') && event.data) {
      await handleTransferWebhook(event.event, event.data as Parameters<typeof handleTransferWebhook>[1]);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Paystack webhook error:', error);
    return NextResponse.json({ error: 'Webhook failed' }, { status: 500 });
  }
}
