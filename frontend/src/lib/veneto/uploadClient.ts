export type VenetoUploadBucket = 'community_images' | 'community_covers' | 'avatars';

export async function uploadVenetoImage(
  file: File,
  bucket: VenetoUploadBucket,
): Promise<string> {
  const rawExt = (file.name.split('.').pop() || 'jpg').toLowerCase();
  const cleanExt = /^[a-z0-9]{2,5}$/.test(rawExt) ? rawExt : 'jpg';
  const filePath = `${Date.now()}_${Math.random().toString(36).slice(2, 9)}.${cleanExt}`;

  const formData = new FormData();
  formData.append('bucket', bucket);
  formData.append('path', filePath);
  formData.append('contentType', file.type || 'image/jpeg');
  formData.append('file', file);

  const res = await fetch('/api/storage/upload', {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(45000),
  });
  const json = (await res.json().catch(() => ({}))) as {
    data?: { publicUrl?: string };
    publicUrl?: string;
    url?: string;
    error?: { message?: string } | string;
  };

  if (!res.ok) {
    const errMsg =
      typeof json.error === 'string'
        ? json.error
        : json.error?.message || 'Falha ao enviar imagem.';
    throw new Error(errMsg);
  }

  const publicUrl = json.data?.publicUrl || json.publicUrl || json.url;
  if (!publicUrl) {
    throw new Error('Servidor não retornou a URL pública da imagem.');
  }
  return publicUrl;
}
