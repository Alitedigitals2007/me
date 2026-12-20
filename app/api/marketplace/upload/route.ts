import { NextRequest, NextResponse } from 'next/server';
import { isAllowedUpload, saveUploadFile } from '@/lib/uploads';
import { rateLimit, clientIp } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  if (!rateLimit(`mkt-upload:${clientIp(req)}`, 20, 10 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many uploads. Try again later.' }, { status: 429 });
  }
  try {
    const fd = await req.formData();
    const entry = fd.get('file');
    const file = entry instanceof File ? entry : null;
    if (!file) return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: 'File must be 10MB or smaller' }, { status: 400 });
    }
    if (!isAllowedUpload(file)) {
      return NextResponse.json({ error: 'File type not allowed. Allowed: images (not SVG), PDF, ZIP, RAR, EPUB, Office documents.' }, { status: 400 });
    }
    const url = await saveUploadFile(file, 'orders');
    if (!url) return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
    return NextResponse.json({ ok: true, url, name: file.name, size: file.size, type: file.type });
  } catch (e) {
    console.error('marketplace upload', e);
    return NextResponse.json({ error: 'Upload failed. Try again.' }, { status: 500 });
  }
}
