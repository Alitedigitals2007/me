import { NextRequest, NextResponse } from 'next/server';
import { createOrderFromCart } from '@/lib/marketplace';
import { initializePayment, makeReference } from '@/lib/paystack';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { cartId, customer } = body;

    if (!cartId || !customer?.email) {
      return NextResponse.json({ error: 'cartId and customer.email required' }, { status: 400 });
    }

    // Create order from cart
    const { order, reference } = await createOrderFromCart(cartId, {
      email: customer.email,
      name: customer.name,
      phone: customer.phone,
      custom_fields: customer.custom_fields,
    });

    // Initialize Paystack payment
    const amountKobo = Math.round(order.total * 100);
    const callbackUrl = `${process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'}/marketplace/order/${order.tracking_id}?payment=complete`;

    const authorizationUrl = await initializePayment({
      email: customer.email,
      amountKobo,
      reference,
      metadata: {
        order_id: order.id,
        tracking_id: order.tracking_id,
        type: 'marketplace',
        customer_name: customer.name,
        customer_phone: customer.phone,
      },
      callbackUrl,
    });

    return NextResponse.json({
      success: true,
      authorization_url: authorizationUrl,
      reference,
      tracking_id: order.tracking_id,
      order_id: order.id,
    });
  } catch (error) {
    console.error('Checkout error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Checkout failed' },
      { status: 500 }
    );
  }
}