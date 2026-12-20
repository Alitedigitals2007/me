import { NextRequest, NextResponse } from 'next/server';
import {
  isAllowedUpload,
  isImageUpload,
  isVideoUpload,
  saveUploadFile,
  uploadKindLabel,
  validatesUploadKind,
  maxBytesForKind,
  type UploadKind,
} from '@/lib/uploads';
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
    const rawKind = String(fd.get('kind') || '').toLowerCase();
    const kind: UploadKind | null = ['image', 'video', 'file'].includes(rawKind)
      ? (rawKind as UploadKind)
      : isImageUpload(file)
        ? 'image'
        : isVideoUpload(file)
          ? 'video'
          : isAllowedUpload(file)
            ? 'file'
            : null;
    if (!kind || !validatesUploadKind(file, kind)) {
      return NextResponse.json({
        error: `File type not allowed. Allowed: ${uploadKindLabel(kind ?? 'file')}.`,
      }, { status: 400 });
    }
    const maxBytes = maxBytesForKind(kind);
    if (file.size > maxBytes) {
      return NextResponse.json({
        error: `File must be ${Math.round(maxBytes / (1024 * 1024))}MB or smaller.`,
      }, { status: 400 });
    }
    const url = await saveUploadFile(file, kind === 'video' ? 'videos' : kind === 'image' ? 'orders' : 'orders');
    if (!url) return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
    return NextResponse.json({ ok: true, url, name: file.name, size: file.size, type: file.type, kind });
  } catch (e) {
    console.error('marketplace upload', e);
    return NextResponse.json({ error: 'Upload failed. Try again.' }, { status: 500 });
  }
}
