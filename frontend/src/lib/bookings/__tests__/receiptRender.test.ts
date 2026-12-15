import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ getDb: vi.fn() }));

import { renderReceiptImage } from '../receipt';

// PNG 1x1 transparente válido para testar renderização com avatar no Satori.
const SAMPLE_PNG_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

describe('bookings/receipt renderReceiptImage', () => {
  it('gera PNG válido com logo Studio Veronna e avatar do colaborador', async () => {
    const res = await renderReceiptImage({
      id: 'bkg-1',
      code: 'AG-TEST1234',
      profileId: 'prof-1',
      clientName: 'Marina Costa',
      clientEmail: 'marina@marca.com',
      startsAt: '2026-12-16T13:00:00.000Z',
      endsAt: '2026-12-16T15:00:00.000Z',
      place: 'Studio Veronna · Bela Vista',
      staffName: 'Liziane Oliveira',
      staffAvatar: SAMPLE_PNG_DATA_URI,
      modality: 'photo',
      kind: 'individual',
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('image/png');
    const buf = Buffer.from(await res.arrayBuffer());
    expect(buf.length).toBeGreaterThan(5000);
    // Assinatura mágica PNG: 89 50 4E 47
    expect(buf.subarray(0, 4).toString('hex')).toBe('89504e47');
  });

  it('gera PNG válido usando iniciais quando colaborador não tem avatar', async () => {
    const res = await renderReceiptImage({
      id: 'bkg-2',
      code: 'AG-TEST5678',
      profileId: 'prof-2',
      clientName: 'Lucas Andrade',
      clientEmail: null,
      startsAt: '2026-12-17T14:00:00.000Z',
      endsAt: '2026-12-17T14:40:00.000Z',
      place: 'Estúdio Parceiro',
      staffName: 'Ana Paula',
      staffAvatar: null,
      modality: 'video',
      kind: 'collective',
    });

    expect(res.status).toBe(200);
    const buf = Buffer.from(await res.arrayBuffer());
    expect(buf.subarray(0, 4).toString('hex')).toBe('89504e47');
  });
});
