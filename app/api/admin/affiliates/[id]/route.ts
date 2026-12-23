import { NextRequest, NextResponse } from 'next/server';
import { getAdmin } from '@/lib/admin-auth';
import { adminDeleteAffiliate, adminSetAffiliateStatus } from '@/lib/affiliates';

export const runtime = 'nodejs';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const { id } = await params;
    const body = await request.json();
    const status = body.status === 'suspended' ? 'suspended' : body.status === 'active' ? 'active' : null;
    if (!status) return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    await adminSetAffiliateStatus(Number(id), status);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('admin affiliate status', e);
    return NextResponse.json({ error: 'Could not update affiliate.' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const { id } = await params;
    const affiliateId = Number(id);
    if (!Number.isInteger(affiliateId) || affiliateId <= 0) {
      return NextResponse.json({ error: 'Invalid affiliate id' }, { status: 400 });
    }
    const result = await adminDeleteAffiliate(affiliateId);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('admin delete affiliate', e);
    return NextResponse.json({ error: 'Could not delete affiliate.' }, { status: 500 });
  }
}
