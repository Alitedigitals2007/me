import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin-auth';
import { approveTransfer } from '@/lib/affiliates';

export const runtime = 'nodejs';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const { id } = await params;
    const result = await approveTransfer(Number(id));
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true, transfer: result.transfer });
  } catch (e) {
    console.error('approve transfer', e);
    return NextResponse.json({ error: 'Could not approve transfer.' }, { status: 500 });
  }
}
