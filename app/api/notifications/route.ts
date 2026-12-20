import { NextRequest, NextResponse } from 'next/server';
import {
  getCurrentNotificationRecipient,
  listNotifications,
  markNotificationRead,
} from '@/lib/notifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const recipient = await getCurrentNotificationRecipient();
  if (!recipient) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const rows = await listNotifications({ type: recipient.type, recipient_id: recipient.id });
    return NextResponse.json(rows);
  } catch (error) {
    console.error('Get own notifications error:', error);
    return NextResponse.json({ error: 'Failed to fetch notifications' }, { status: 500 });
  }
}

async function markRead(request: NextRequest) {
  const recipient = await getCurrentNotificationRecipient();
  if (!recipient) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let numericId = 0;
  let read = true;
  try {
    const payload = (await request.json()) as { id?: number | string; read?: boolean };
    numericId = Number(payload.id);
    if (typeof payload.read === 'boolean') read = payload.read;
  } catch {
    /* invalid body handled below */
  }

  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ error: 'Invalid notification id' }, { status: 400 });
  }

  const row = await markNotificationRead(
    numericId,
    { type: recipient.type, recipient_id: recipient.id },
    read
  );
  if (!row) return NextResponse.json({ error: 'Notification not found' }, { status: 404 });
  return NextResponse.json(row);
}

export async function POST(request: NextRequest) {
  return markRead(request);
}

export async function PATCH(request: NextRequest) {
  return markRead(request);
}
