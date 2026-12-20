import { NextRequest, NextResponse } from 'next/server';
import { getOrCreateCart, updateCart, addToCart, removeFromCart, applyCouponToCart, getCart } from '@/lib/marketplace';

function getSessionId(request: NextRequest): string {
  // Try to get session from cookie or header
  const sessionCookie = request.cookies.get('mkt_session')?.value;
  if (sessionCookie) return sessionCookie;

  // Generate from IP + User-Agent as fallback
  const ip = request.headers.get('x-forwarded-for') ?? request.headers.get('x-real-ip') ?? 'unknown';
  const ua = request.headers.get('user-agent') ?? 'unknown';
  return `anon_${Buffer.from(ip + ua).toString('base64').slice(0, 32)}`;
}

export async function GET(request: NextRequest) {
  try {
    const sessionId = getSessionId(request);
    const cart = await getCart(sessionId);

    const response = NextResponse.json({ cart });
    if (!request.cookies.has('mkt_session')) {
      response.cookies.set('mkt_session', sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 30, // 30 days
        path: '/',
      });
    }
    return response;
  } catch (error) {
    console.error('Get cart error:', error);
    return NextResponse.json({ error: 'Failed to get cart' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const sessionId = getSessionId(request);
    const body = await request.json();
    const { action, listingId, quantity, addons, customData, couponCode, customerEmail } = body;

    let cart;

    switch (action) {
      case 'add':
        if (!listingId || !quantity) {
          return NextResponse.json({ error: 'listingId and quantity required' }, { status: 400 });
        }
        cart = await addToCart(
          sessionId,
          listingId,
          quantity,
          addons ?? [],
          customData ?? {},
          customerEmail
        );
        break;

      case 'remove':
        if (!listingId) {
          return NextResponse.json({ error: 'listingId required' }, { status: 400 });
        }
        cart = await removeFromCart(
          // We need cartId - get it from session
          (await getOrCreateCart(sessionId, customerEmail)).id,
          listingId,
          addons ?? [],
          body.customData && typeof body.customData === 'object' ? body.customData : undefined
        );
        break;

      case 'update':
        if (!body.items) {
          return NextResponse.json({ error: 'items array required' }, { status: 400 });
        }
        cart = await updateCart(
          (await getOrCreateCart(sessionId, customerEmail)).id,
          body.items,
          body.couponCode
        );
        break;

      case 'coupon':
        cart = await applyCouponToCart(
          (await getOrCreateCart(sessionId, customerEmail)).id,
          typeof couponCode === 'string' ? couponCode : ''
        );
        break;

      case 'clear':
        cart = await updateCart(
          (await getOrCreateCart(sessionId, customerEmail)).id,
          [],
          null
        );
        break;

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    const response = NextResponse.json({ cart });
    if (!request.cookies.has('mkt_session')) {
      response.cookies.set('mkt_session', sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 30,
        path: '/',
      });
    }
    return response;
  } catch (error) {
    console.error('Cart API error:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Cart operation failed' }, { status: 500 });
  }
}