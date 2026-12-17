import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mockGetAuthUser = vi.fn();
const mockSqlQuery = vi.fn();

vi.mock('@/lib/auth-server', () => ({
  getAuthUser: () => mockGetAuthUser(),
}));

vi.mock('@/lib/db', () => ({
  getDb: () => ({ query: mockSqlQuery }),
}));

import { GET } from '../route';

describe('GET /api/home/forms/export', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejeita usuario nao autenticado ou colaborador (403)', async () => {
    mockGetAuthUser.mockResolvedValueOnce(null);
    const req = new NextRequest('http://localhost/api/home/forms/export?source=brief-idv&id=123');
    expect((await GET(req)).status).toBe(403);

    mockGetAuthUser.mockResolvedValueOnce({ sub: 'u1', role: 'colaborador' });
    expect((await GET(req)).status).toBe(403);
  });

  it('rejeita origem desconhecida ou id ausente (400) e registro inexistente (404)', async () => {
    mockGetAuthUser.mockResolvedValue({ sub: 'admin-1', role: 'admin' });

    const badSource = new NextRequest('http://localhost/api/home/forms/export?source=users&id=1');
    expect((await GET(badSource)).status).toBe(400);

    const missingId = new NextRequest('http://localhost/api/home/forms/export?source=orc-idv');
    expect((await GET(missingId)).status).toBe(400);

    mockSqlQuery.mockResolvedValueOnce([]);
    const notFoundReq = new NextRequest('http://localhost/api/home/forms/export?source=orc-idv&id=999');
    expect((await GET(notFoundReq)).status).toBe(404);
  });

  it('retorna payloads normalizados para briefing, mapa e formulario para gestor/admin (200)', async () => {
    mockGetAuthUser.mockResolvedValue({ sub: 'gestor-1', role: 'gestor' });

    mockSqlQuery.mockResolvedValueOnce([
      {
        id: 'b-1',
        Nome_Cliente: 'Marina Silva',
        Email: 'marina@marca.com',
        Nome_Marca: 'Atelier Marina',
        dados_completos: { Publico: 'Luxo' },
        created_at: '2026-12-17T10:00:00Z',
      },
    ]);
    const resBrief = await GET(new NextRequest('http://localhost/api/home/forms/export?source=brief-idv&id=b-1'));
    const jsonBrief = await resBrief.json();
    expect(resBrief.status).toBe(200);
    expect(jsonBrief.pdfKind).toBe('briefing');
    expect(jsonBrief.payload).toMatchObject({
      id: 'b-1',
      briefing_type: 'IDV',
      profiles: { nome: 'Marina Silva', email: 'marina@marca.com', empresa: 'Atelier Marina' },
    });

    mockSqlQuery.mockResolvedValueOnce([{ id: 'rx-1', nome: 'Carlos', instagram: '@carlos' }]);
    const resMapa = await GET(new NextRequest('http://localhost/api/home/forms/export?source=raiox&id=rx-1'));
    const jsonMapa = await resMapa.json();
    expect(resMapa.status).toBe(200);
    expect(jsonMapa.pdfKind).toBe('mapa');
    expect(jsonMapa.payload.id).toBe('rx-1');

    mockSqlQuery.mockResolvedValueOnce([{ id: 'o-1', Nome: 'Julia', WhatsApp: '11999990000' }]);
    const resForm = await GET(new NextRequest('http://localhost/api/home/forms/export?source=orc-insta&id=o-1'));
    const jsonForm = await resForm.json();
    expect(resForm.status).toBe(200);
    expect(jsonForm.pdfKind).toBe('formulario');
    expect(jsonForm.payload.tipo).toBe('Gerenciamento de Instagram');
  });
});
