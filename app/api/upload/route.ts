import { NextRequest, NextResponse } from 'next/server';
import {
  isAllowedUpload,
  saveUploadFile,
  validatesUploadKind,
  uploadKindLabel,
  maxBytesForKind,
  IMAGE_UPLOAD_MAX_BYTES,
  VIDEO_UPLOAD_MAX_BYTES,
  type UploadKind,
} from '@/lib/uploads';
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
    const rawKind = String(fd.get('kind') || '').toLowerCase();
    const requestedKind: UploadKind | null = ['image', 'video', 'file'].includes(rawKind) ? (rawKind as UploadKind) : null;
    if (!isAllowedUpload(file)) {
      return NextResponse.json({ error: 'File type not allowed. Allowed: images (not SVG), videos, PDF, ZIP, RAR, EPUB, Office documents.' }, { status: 400 });
    }
    if (requestedKind && !validatesUploadKind(file, requestedKind)) {
      return NextResponse.json({ error: `File type not allowed. Allowed: ${uploadKindLabel(requestedKind)}.` }, { status: 400 });
    }

    // Admins and signed-in writers may upload any allowed file. Anonymous
    // advertisers only get image uploads (<=10MB, forced into the ads
    // folder) so the public ad form works without opening a general upload.
    const admin = await getAdmin();
    const writer = admin ? null : await getWriter();
    if (!admin && !writer) {
      if (requestedKind === 'image' || !requestedKind) {
        if (!validatesUploadKind(file, 'image') || file.size > IMAGE_UPLOAD_MAX_BYTES) {
          return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
        }
      } else {
        return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
      }
    } else if (requestedKind) {
      const maxBytes = maxBytesForKind(requestedKind);
      if (file.size > maxBytes) {
        return NextResponse.json({ error: `File must be ${Math.round(maxBytes / (1024 * 1024))}MB or smaller.` }, { status: 400 });
      }
    } else if (file.size > VIDEO_UPLOAD_MAX_BYTES) {
      return NextResponse.json({ error: 'File must be 25MB or smaller.' }, { status: 400 });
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
