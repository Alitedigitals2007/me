import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin-auth';
import { deleteExpense } from '@/lib/reports';

export const runtime = 'nodejs';

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const { id } = await params;
    await deleteExpense(Number(id));
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('delete expense', e);
    return NextResponse.json({ error: 'Failed to delete expense' }, { status: 500 });
  }
}
