// src/lib/instagram/studioPulseMedia.ts
import { getDb } from '@/lib/db';

export function parseIsoTimestamp(raw: unknown): string | null {
  if (!raw) return null;
  const d = raw instanceof Date ? raw : new Date(String(raw));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export async function persistMediaToStorageObjects(
  url: string | null | undefined,
  bucket: 'avatars' | 'instagram',
  filePrefix: string,
): Promise<string | null> {
  if (!url || typeof url !== 'string' || !url.trim()) return null;
  const cleanUrl = url.trim();
  if (cleanUrl.startsWith('/api/storage/file/')) return cleanUrl;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(cleanUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
      referrerPolicy: 'no-referrer',
    });
    clearTimeout(timer);
    if (!res.ok) return cleanUrl;

    const buffer = Buffer.from(await res.arrayBuffer());
    if (!buffer.length) return cleanUrl;

    const mimeType = res.headers.get('content-type') || 'image/jpeg';
    const fileName = `${filePrefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40)}_${Date.now()}.jpg`;

    const sql = getDb();
    await sql`
      INSERT INTO public.storage_objects (bucket_name, file_name, file_data, mime_type, size)
      VALUES (${bucket}, ${fileName}, ${buffer}, ${mimeType}, ${buffer.length})
    `;
    return `/api/storage/file/${bucket}/${fileName}`;
  } catch {
    return cleanUrl;
  }
}
