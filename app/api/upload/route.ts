import { NextRequest, NextResponse } from 'next/server';
import { isAllowedUpload, saveUploadFile } from '@/lib/uploads';
import { getAdmin } from '@/lib/admin-auth';
import { getWriter } from '@/lib/writer-session';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const fd = await req.formData();
    const fileEntry = fd.get('file');
    const file = fileEntry instanceof File ? fileEntry : null;
    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }
    if (!isAllowedUpload(file)) {
      return NextResponse.json({ error: 'File type not allowed. Allowed: images (not SVG), PDF, ZIP, RAR, EPUB, Office documents.' }, { status: 400 });
    }

    // Admins and signed-in writers may upload any allowed file. Anonymous
    // advertisers only get image uploads (<=10MB, forced into the ads
    // folder) so the public ad form works without opening a general upload.
    const admin = await getAdmin();
    const writer = admin ? null : await getWriter();
    const mime = (file.type || '').toLowerCase();
    const isImage =
      (mime.startsWith('image/') && mime !== 'image/svg+xml') ||
      /\.(jpe?g|png|webp|gif|avif|bmp|heic|heif)$/i.test(file.name || '');
    if (!admin && !writer) {
      if (!isImage || file.size > 10 * 1024 * 1024) {
        return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
      }
    } else if (file.size > 50 * 1024 * 1024) {
      return NextResponse.json({ error: 'File must be 50MB or smaller' }, { status: 400 });
    }

    const requestedFolder = String(fd.get('folder') || 'general').replace(/[^a-z0-9_-]/gi, '');
    const folder = !admin && !writer ? 'ads' : requestedFolder || 'general';
    const url = await saveUploadFile(file, folder);
    if (!url) return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
    return NextResponse.json({ url });
  } catch (e) {
    console.error('upload', e);
    return NextResponse.json({ error: 'Upload failed. Check the database connection and try again.' }, { status: 500 });
  }
}
