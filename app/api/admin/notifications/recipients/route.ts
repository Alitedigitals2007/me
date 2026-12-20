import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin-auth';
import { isRecipientType, listNotificationRecipients } from '@/lib/notifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type');
  if (!isRecipientType(type)) {
    return NextResponse.json({ error: 'Invalid recipient type' }, { status: 400 });
  }

  try {
    const recipients = await listNotificationRecipients(type);
    return NextResponse.json(recipients);
  } catch (error) {
    console.error('List notification recipients error:', error);
    return NextResponse.json({ error: 'Failed to load recipients' }, { status: 500 });
  }
}
