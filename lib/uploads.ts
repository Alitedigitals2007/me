import { randomUUID } from 'crypto';
import getPool from './db';

const MAX_BYTES = 50 * 1024 * 1024;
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

export function isAllowedUpload(file: { type?: string; name?: string }): boolean {
  const type = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  if (type.startsWith('image/')) return type !== 'image/svg+xml' && type !== 'image/html';
  if (DOC_TYPES.includes(type)) return true;
  if (!type || type === 'application/octet-stream') {
    return /\.(pdf|zip|rar|epub|docx?|xlsx?|pptx?|txt)$/i.test(name) ||
      /\.(jpe?g|png|webp|gif|avif|bmp)$/i.test(name);
  }
  return false;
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
    throw new Error('File type not allowed. Allowed: images (not SVG), PDF, ZIP, RAR, EPUB, Office documents.');
  }

  // Use Cloudinary if configured (works in dev mode without multipart issues)
  if (hasCloudinaryConfigured()) {
    return uploadToCloudinary(buffer, folder);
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

export async function getImage(id: string): Promise<{ buffer: Buffer; contentType: string; filename: string } | null> {
  const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) || /^\d+$/.test(id);
  if (!validId) return null;
  try {
    const { rows } = await getPool().query(
      `SELECT data, content_type, filename FROM uploaded_images WHERE id = $1`,
      [id]
    );
    if (!rows.length) return null;
    return {
      buffer: rows[0].data,
      contentType: rows[0].content_type,
      filename: rows[0].filename
    };
  } catch {
    return null;
  }
}

export function hasCloudinaryConfigured(): boolean {
  return !!(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  );
}

async function uploadToCloudinary(buffer: Buffer, folder: string): Promise<string> {
  const { v2: cloudinary } = await import('cloudinary');
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
  const base64 = `data:image/png;base64,${buffer.toString('base64')}`;
  const result = await cloudinary.uploader.upload(base64, {
    folder,
    resource_type: 'auto',
  });
  return result.secure_url;
}
