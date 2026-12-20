export interface BuyerContact {
  email: string;
  name: string;
  phone: string;
}

const CONTACT_KEY = 'alite_buyer_contact';
const REFERRAL_KEY = 'alite_referral_code';

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function readString(key: string): string {
  try {
    return storage()?.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function writeString(key: string, value: string): void {
  try {
    const store = storage();
    if (!store) return;
    if (value) store.setItem(key, value);
    else store.removeItem(key);
  } catch {
    // Storage can be unavailable in private browsing; the server cart still holds the email.
  }
}

export function readBuyerContact(): BuyerContact {
  const raw = readString(CONTACT_KEY);
  if (!raw) return { email: '', name: '', phone: '' };
  try {
    const parsed = JSON.parse(raw) as Partial<BuyerContact>;
    return {
      email: typeof parsed.email === 'string' ? parsed.email : '',
      name: typeof parsed.name === 'string' ? parsed.name : '',
      phone: typeof parsed.phone === 'string' ? parsed.phone : '',
    };
  } catch {
    return { email: '', name: '', phone: '' };
  }
}

export function saveBuyerContact(contact: Partial<BuyerContact>): BuyerContact {
  const next: BuyerContact = {
    email: String(contact.email ?? '').trim().slice(0, 254),
    name: String(contact.name ?? '').trim().slice(0, 160),
    phone: String(contact.phone ?? '').trim().slice(0, 40),
  };
  writeString(CONTACT_KEY, next.email || next.name || next.phone ? JSON.stringify(next) : '');
  return next;
}

export function readReferralCode(): string {
  return readString(REFERRAL_KEY).trim().toUpperCase().slice(0, 32);
}

export function saveReferralCode(code: string): void {
  writeString(REFERRAL_KEY, code.trim().toUpperCase().slice(0, 32));
}
