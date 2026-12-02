import { NextRequest, NextResponse } from 'next/server';
import { isAllowedUpload, saveUploadFile } from '@/lib/uploads';
import { getAdmin } from '@/lib/admin-auth';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  console.log('[UPLOAD] Request received');
  const admin = await getAdmin();
  console.log('[UPLOAD] Admin:', admin ? 'ok' : 'null');
  if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    console.log('[UPLOAD] Parsing formData...');
    const fd = await req.formData();
    console.log('[UPLOAD] FormData parsed');
    const fileEntry = fd.get('file');
    const file = fileEntry instanceof File ? fileEntry : null;
    console.log('[UPLOAD] File:', file ? `${file.name} ${file.type} ${file.size}` : 'none');
    if (!file) {
      console.log('[UPLOAD] No file instance');
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }
    if (!isAllowedUpload(file)) {
      console.log('[UPLOAD] File type not allowed');
      return NextResponse.json({ error: 'File type not allowed. Allowed: images (not SVG), PDF, ZIP, RAR, EPUB, Office documents.' }, { status: 400 });
    }
    if (file.size > 50 * 1024 * 1024) {
      console.log('[UPLOAD] File too large');
      return NextResponse.json({ error: 'File must be 50MB or smaller' }, { status: 400 });
    }
    const folder = String(fd.get('folder') || 'general').replace(/[^a-z0-9_-]/gi, '');
    console.log('[UPLOAD] Saving file...');
    const url = await saveUploadFile(file, folder || 'general');
    console.log('[UPLOAD] Saved:', url);
    if (!url) return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
    return NextResponse.json({ url });
  } catch (e) {
    console.error('[UPLOAD] Error:', e);
    return NextResponse.json({ error: 'Upload failed. Check the database connection and try again.' }, { status: 500 });
  }
}
