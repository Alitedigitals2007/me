import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin-auth';
import {
  createNotification,
  isRecipientType,
  listNotifications,
  normalizeKind,
  normalizeRecipientId,
} from '@/lib/notifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type') ?? '';
  const recipientId = searchParams.get('recipient_id') ?? '';

  try {
    const rows = await listNotifications({
      type: isRecipientType(type) ? type : undefined,
      recipient_id: recipientId.trim() || undefined,
    });
    return NextResponse.json(rows);
  } catch (error) {
    console.error('Get notifications error:', error);
    return NextResponse.json({ error: 'Failed to fetch notifications' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const payload = (await request.json()) as {
      type?: string;
      kind?: string;
      recipient_id?: string | number;
      title?: string;
      body?: string;
    };
    const title = String(payload.title ?? '').trim();
    const body = String(payload.body ?? '').trim();
    const recipientId = normalizeRecipientId(
      isRecipientType(payload.type) ? payload.type : 'user',
      payload.recipient_id
    );

    if (!isRecipientType(payload.type) || !recipientId || !title || !body) {
      return NextResponse.json(
        { error: 'type, recipient_id, title and body are required' },
        { status: 400 }
      );
    }

    const row = await createNotification({
      type: payload.type,
      kind: normalizeKind(payload.kind),
      recipient_id: recipientId,
      title,
      body,
      sender_id: Number(admin.id) || 1,
    });
    return NextResponse.json(row, { status: 201 });
  } catch (error) {
    console.error('Create notification error:', error);
    return NextResponse.json({ error: 'Failed to create notification' }, { status: 500 });
  }
}
