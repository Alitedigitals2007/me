import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin-auth';
import { addExpense, listExpenses } from '@/lib/reports';

export const runtime = 'nodejs';

export async function GET() {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    return NextResponse.json({ expenses: await listExpenses() });
  } catch (e) {
    console.error('list expenses', e);
    return NextResponse.json({ error: 'Failed to load expenses' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const body = await request.json();
    const title = String(body.title ?? '').trim();
    const amount = Number(body.amount);
    if (!title) return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ error: 'Enter a valid amount' }, { status: 400 });
    const expense = await addExpense({
      title,
      category: String(body.category || 'general'),
      amount,
      incurred_on: body.incurred_on ? String(body.incurred_on) : undefined,
      notes: String(body.notes || ''),
    });
    return NextResponse.json({ expense }, { status: 201 });
  } catch (e) {
    console.error('add expense', e);
    return NextResponse.json({ error: 'Failed to save expense' }, { status: 500 });
  }
}
