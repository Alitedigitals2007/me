import { NextRequest, NextResponse } from 'next/server';
import { createOrderFromCart, getCart, getCartById, completeMarketplaceOrderPayment } from '@/lib/marketplace';
import { initializePayment, hasPaystackSecret } from '@/lib/paystack';
import { getAffiliate } from '@/lib/affiliate-session';
import { rateLimit, clientIp } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const ip = clientIp(request);
    if (!rateLimit(`mkt-checkout:${ip}`, 10, 10 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many checkout attempts. Please try again shortly.' }, { status: 429 });
    }

    const body = await request.json();
    const { customer } = body as {
      affiliate_code?: string;
      customer?: { email?: string; name?: string; phone?: string; custom_fields?: Record<string, unknown>; affiliate_code?: string };
    };

    let cartId = typeof body.cartId === 'string' ? body.cartId : '';
    if (!cartId) {
      const sessionId = request.cookies.get('mkt_session')?.value;
      if (sessionId) {
        const cart = await getCart(sessionId);
        if (cart) cartId = cart.id;
      }
    }

    if (!cartId || !customer?.email) {
      return NextResponse.json({ error: 'cartId and customer.email required' }, { status: 400 });
    }

    // Negotiation enforcement: if cart has a pending negotiation or listing requires negotiation,
    // checkout must wait until negotiation is accepted
    const cart = await getCartById(cartId);
    if (cart) {
      const needsNegotiation = cart.items.some((item: { negotiation_enabled?: boolean }) => item.negotiation_enabled);
      if (needsNegotiation && cart.negotiation_status !== 'accepted') {
        return NextResponse.json({
          error: 'This item requires admin negotiation before checkout. Please negotiate first.',
          negotiation_required: true,
          negotiation_status: cart.negotiation_status,
        }, { status: 403 });
      }
      if (cart.negotiation_status === 'declined' || cart.negotiation_status === 'closed') {
        return NextResponse.json({
          error: 'Negotiation for this item was declined or closed. Please contact admin.',
          negotiation_required: true,
          negotiation_status: cart.negotiation_status,
        }, { status: 403 });
      }
    }

    const email = String(customer.email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    }

    let affiliateCode: string | null = null;
    try {
      const affiliate = await getAffiliate();
      affiliateCode = affiliate?.referral_code ?? null;
    } catch {
      affiliateCode = null;
    }
    const explicitRef =
      typeof body.affiliate_code === 'string' && body.affiliate_code.trim()
        ? body.affiliate_code.trim()
        : typeof customer.affiliate_code === 'string' && customer.affiliate_code.trim()
          ? customer.affiliate_code.trim()
          : '';
    if (!affiliateCode && explicitRef) affiliateCode = explicitRef;
    if (!affiliateCode) {
      const refCookie = request.cookies.get('alite_ref')?.value;
      if (refCookie) affiliateCode = refCookie;
    }

    const { order, reference } = await createOrderFromCart(cartId, {
      email,
      name: customer.name,
      phone: customer.phone,
      custom_fields: customer.custom_fields,
      affiliate_code: affiliateCode,
    });

    const site = process.env.NEXT_PUBLIC_SITE_URL ?? request.nextUrl.origin;

    // Local / demo mode when Paystack secret is not configured
    if (!hasPaystackSecret()) {
      await completeMarketplaceOrderPayment(reference, { local: true });
      return NextResponse.json({
        success: true,
        local: true,
        reference,
        tracking_id: order.tracking_id,
        order_id: order.id,
        tracking_url: `/marketplace/order/${order.tracking_id}`,
      });
    }

    if (order.total <= 0) {
      await completeMarketplaceOrderPayment(reference, { free: true, local: true });
      return NextResponse.json({
        success: true,
        local: true,
        reference,
        tracking_id: order.tracking_id,
        order_id: order.id,
        tracking_url: `/marketplace/order/${order.tracking_id}`,
      });
    }

    const amountKobo = Math.round(order.total * 100);
    const callbackUrl = `${site}/marketplace/order/${order.tracking_id}?payment=complete`;

    const authorizationUrl = await initializePayment({
      email,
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
