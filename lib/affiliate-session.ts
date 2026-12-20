import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

export const AFFILIATE_COOKIE = 'alite_affiliate';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export interface AffiliateSession {
  id: number;
  name: string;
  email: string;
  referral_code: string;
}

function secret(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error('SESSION_SECRET is not set');
  return new TextEncoder().encode(s);
}

export async function createAffiliateSession(affiliate: AffiliateSession): Promise<void> {
  const token = await new SignJWT({ affiliate })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + MAX_AGE)
    .sign(secret());
  const store = await cookies();
  store.set(AFFILIATE_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: MAX_AGE,
    path: '/'
  });
}

export async function destroyAffiliateSession(): Promise<void> {
  const store = await cookies();
  store.delete(AFFILIATE_COOKIE);
}

export async function getAffiliate(): Promise<AffiliateSession | null> {
  try {
    const store = await cookies();
    const token = store.get(AFFILIATE_COOKIE)?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, secret());
    const p = payload as unknown as { affiliate?: AffiliateSession };
    return p.affiliate ?? null;
  } catch {
    return null;
  }
}
