import { NextRequest, NextResponse } from 'next/server';
import getPool from '@/lib/db';
import { getOrCreateCart, updateCart, addToCart, removeFromCart, applyCouponToCart, getCart, saveCartContact } from '@/lib/marketplace';
import { getAffiliate } from '@/lib/affiliate-session';

function getSessionId(request: NextRequest): string {
  // Try to get session from cookie or header
  const sessionCookie = request.cookies.get('mkt_session')?.value;
  if (sessionCookie) return sessionCookie;

  // Generate from IP + User-Agent as fallback
  const ip = request.headers.get('x-forwarded-for') ?? request.headers.get('x-real-ip') ?? 'unknown';
  const ua = request.headers.get('user-agent') ?? 'unknown';
  return `anon_${Buffer.from(ip + ua).toString('base64').slice(0, 32)}`;
}

async function resolveReferralCode(request: NextRequest): Promise<string> {
  try {
    const affiliate = await getAffiliate();
    if (affiliate?.referral_code) return affiliate.referral_code;
  } catch {
    // no affiliate session
  }
  const fromQuery = request.nextUrl.searchParams.get('referral_code') || request.nextUrl.searchParams.get('ref');
  if (fromQuery && /^[A-Za-z0-9_-]{3,32}$/.test(fromQuery)) return fromQuery.toUpperCase();
  const fromCookie = request.cookies.get('alite_ref')?.value;
  if (fromCookie && /^[A-Za-z0-9_-]{3,32}$/.test(fromCookie)) return fromCookie.toUpperCase();
  return '';
}

export async function GET(request: NextRequest) {
  try {
    const sessionId = getSessionId(request);
    const cart = await getCart(sessionId);
    const referralCode = await resolveReferralCode(request);

    const response = NextResponse.json({ cart, referral_code: referralCode || null });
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
    const { action, listingId, quantity, addons, customData, couponCode, customerEmail, customerName, customerPhone, negotiationId } = body;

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
          typeof customerEmail === 'string' ? customerEmail : undefined,
          typeof customerName === 'string' ? customerName : undefined,
          typeof customerPhone === 'string' ? customerPhone : undefined
        );
        break;

      case 'contact': {
        const existing = await getOrCreateCart(sessionId, typeof customerEmail === 'string' ? customerEmail : undefined);
        await saveCartContact(existing.id, {
          email: typeof customerEmail === 'string' ? customerEmail : undefined,
          name: typeof customerName === 'string' ? customerName : undefined,
          phone: typeof customerPhone === 'string' ? customerPhone : undefined,
        });
        cart = (await getCart(sessionId)) ?? existing;
        break;
      }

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

      case 'negotiate': {
        if (!negotiationId) {
          return NextResponse.json({ error: 'negotiationId required' }, { status: 400 });
        }
        const existing = await getOrCreateCart(sessionId, customerEmail);
        await getPool().query(
          `UPDATE marketplace_carts
           SET negotiation_status = 'pending', negotiation_id = $1
           WHERE id = $2`,
          [negotiationId, existing.id]
        );
        cart = (await getCart(sessionId)) ?? existing;
        break;
      }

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