import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin-auth';
import { deleteNotification, markNotificationRead } from '@/lib/notifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function updateRead(request: NextRequest, params: Promise<{ id: string }>) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ error: 'Invalid notification id' }, { status: 400 });
  }

  let read = true;
  try {
    const payload = (await request.json()) as { read?: boolean };
    if (typeof payload.read === 'boolean') read = payload.read;
  } catch {
    /* empty body defaults to marking as read */
  }

  const row = await markNotificationRead(numericId, undefined, read);
  if (!row) return NextResponse.json({ error: 'Notification not found' }, { status: 404 });
  return NextResponse.json(row);
}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  return updateRead(request, context.params);
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  return updateRead(request, context.params);
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ error: 'Invalid notification id' }, { status: 400 });
  }

  const deleted = await deleteNotification(numericId);
  if (!deleted) return NextResponse.json({ error: 'Notification not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
