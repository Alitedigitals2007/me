import { randomUUID } from 'crypto';
import getPool from './db';

const MAX_BYTES = 50 * 1024 * 1024;
export const IMAGE_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
export const VIDEO_UPLOAD_MAX_BYTES = 25 * 1024 * 1024;
export const DOCUMENT_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|avif|bmp|heic|heif)$/i;
const VIDEO_EXT_RE = /\.(mp4|m4v|webm|mov|ogv|ogg)$/i;
const DOC_EXT_RE = /\.(pdf|zip|rar|epub|docx?|xlsx?|pptx?|txt)$/i;
const VIDEO_TYPES = [
  'video/mp4',
  'video/x-m4v',
  'video/webm',
  'video/quicktime',
  'video/ogg',
];
const DOC_TYPES = [
  'application/pdf',
  'application/zip',
  'application/x-zip-compressed',
  'application/x-rar-compressed',
  'application/epub+zip',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation'
];

export function isImageUpload(file: { type?: string; name?: string }): boolean {
  const type = (file.type || '').toLowerCase();
  if (type.startsWith('image/')) return type !== 'image/svg+xml' && type !== 'image/html';
  return !type || type === 'application/octet-stream' ? IMAGE_EXT_RE.test(file.name || '') : false;
}

export function isVideoUpload(file: { type?: string; name?: string }): boolean {
  const type = (file.type || '').toLowerCase();
  if (VIDEO_TYPES.includes(type)) return true;
  return !type || type === 'application/octet-stream' ? VIDEO_EXT_RE.test(file.name || '') : false;
}

export function isDocumentUpload(file: { type?: string; name?: string }): boolean {
  const type = (file.type || '').toLowerCase();
  if (DOC_TYPES.includes(type)) return true;
  return (!type || type === 'application/octet-stream') && DOC_EXT_RE.test(file.name || '');
}

export function isAllowedUpload(file: { type?: string; name?: string }): boolean {
  return isImageUpload(file) || isVideoUpload(file) || isDocumentUpload(file);
}

export type UploadKind = 'image' | 'video' | 'file';
export function uploadKindLabel(kind: UploadKind): string {
  if (kind === 'image') return 'JPG, PNG, WebP, GIF, AVIF, BMP, HEIC or HEIF images (no SVG)';
  if (kind === 'video') return 'MP4, M4V, WebM, MOV, OGG or OGV videos';
  return 'images (no SVG), PDF, ZIP, RAR, EPUB or Office documents';
}

export function validatesUploadKind(file: File, kind: UploadKind): boolean {
  if (kind === 'image') return isImageUpload(file);
  if (kind === 'video') return isVideoUpload(file);
  return isDocumentUpload(file);
}

export function maxBytesForKind(kind: UploadKind): number {
  if (kind === 'image') return IMAGE_UPLOAD_MAX_BYTES;
  if (kind === 'video') return VIDEO_UPLOAD_MAX_BYTES;
  return DOCUMENT_UPLOAD_MAX_BYTES;
}

let idMode: 'uuid' | 'serial' | null = null;

async function resolveIdMode(): Promise<'uuid' | 'serial'> {
  if (idMode) return idMode;
  try {
    const { rows } = await getPool().query(
      `SELECT data_type FROM information_schema.columns
       WHERE table_name='uploaded_images' AND column_name='id' LIMIT 1`
    );
    idMode = rows[0]?.data_type === 'uuid' ? 'uuid' : 'serial';
  } catch {
    idMode = 'serial';
  }
  return idMode;
}

export async function saveUploadFile(file: File | null, folder = 'general'): Promise<string> {
  if (!file) return '';
  const buffer = Buffer.from(await file.arrayBuffer());

  if (buffer.length > MAX_BYTES) {
    throw new Error('File must be 50MB or smaller');
  }
  if (!isAllowedUpload(file)) {
    throw new Error('File type not allowed. Upload an image, MP4/WebM/MOV video, PDF, ZIP, RAR, EPUB or Office document.');
  }

  const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
  const mode = await resolveIdMode();
  const values = [`upload.${ext}`, file.type || 'application/octet-stream', buffer, folder, buffer.length];

  const { rows } = mode === 'uuid'
    ? await getPool().query(
        `INSERT INTO uploaded_images (id, filename, content_type, data, folder, size_bytes)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [randomUUID(), ...values]
      )
    : await getPool().query(
        `INSERT INTO uploaded_images (filename, content_type, data, folder, size_bytes)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        values
      );

  return `/api/image/${rows[0].id}`;
}

export async function getImage(id: string): Promise<{ buffer: Buffer; contentType: string; filename: string; folder: string } | null> {
  const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) || /^\d+$/.test(id);
  if (!validId) return null;
  try {
    const { rows } = await getPool().query(
      `SELECT data, content_type, filename, folder FROM uploaded_images WHERE id = $1`,
      [id]
    );
    if (!rows.length) return null;
    return {
      buffer: rows[0].data,
      contentType: rows[0].content_type,
      filename: rows[0].filename,
      folder: String(rows[0].folder ?? 'general')
    };
  } catch {
    return null;
  }
}

export async function getImageMeta(id: string): Promise<{ id: string; contentType: string; filename: string; folder: string; sizeBytes: number } | null> {
  const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) || /^\d+$/.test(id);
  if (!validId) return null;
  try {
    const { rows } = await getPool().query(
      `SELECT id, content_type, filename, folder, size_bytes FROM uploaded_images WHERE id = $1`,
      [id]
    );
    if (!rows.length) return null;
    return {
      id: String(rows[0].id),
      contentType: String(rows[0].content_type),
      filename: String(rows[0].filename),
      folder: String(rows[0].folder ?? 'general'),
      sizeBytes: Number(rows[0].size_bytes) || 0,
    };
  } catch {
    return null;
  }
}
