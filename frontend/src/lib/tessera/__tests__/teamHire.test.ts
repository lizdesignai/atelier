import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockRequireTessera, mockSqlQuery, mockHashPassword } = vi.hoisted(() => ({
  mockRequireTessera: vi.fn(),
  mockSqlQuery: vi.fn(),
  mockHashPassword: vi.fn(),
}));

vi.mock('@/lib/tessera/authHelper', () => ({
  requireTessera: mockRequireTessera,
  authError: (auth: { status: number; error: string }) =>
    new Response(JSON.stringify({ error: auth.error }), { status: auth.status }),
}));
vi.mock('@/lib/tessera/itemQueries', () => ({
  sqlClient: () => ({ query: mockSqlQuery }),
}));
vi.mock('@/lib/auth', () => ({
  hashPassword: mockHashPassword,
}));
vi.mock('resend', () => ({
  Resend: vi.fn(),
}));

import { POST } from '@/app/api/tessera/team/hire/route';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const ADMIN_ID = '22222222-2222-4222-8222-222222222222';
const GESTOR_ID = '33333333-3333-4333-8333-333333333333';

function makeReq(body: Record<string, unknown>) {
  return new NextRequest('http://localhost/api/tessera/team/hire', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('/api/tessera/team/hire', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHashPassword.mockResolvedValue('hashed_pw');
    mockRequireTessera.mockResolvedValue({
      ok: true,
      user: { id: ADMIN_ID, nome: 'Admin', email: 'admin@v.com', role: 'admin', cargo: null, avatar_url: null },
      organization: { id: ORG_ID, name: 'Studio Veronna', slug: 'studio', settings: {} },
      isManager: true,
    });
    mockSqlQuery.mockResolvedValue([]);
  });

  it('bloqueia usuário não gestor com 403', async () => {
    mockRequireTessera.mockResolvedValueOnce({ ok: false, status: 403, error: 'Ação restrita a gestores.' });
    const res = await POST(makeReq({ nome: 'Novo', email: 'novo@v.com' }));
    expect(res.status).toBe(403);
  });

  it('bloqueia gestor tentando criar conta admin com 403', async () => {
    mockRequireTessera.mockResolvedValueOnce({
      ok: true,
      user: { id: GESTOR_ID, nome: 'Gestor', email: 'g@v.com', role: 'gestor', cargo: null, avatar_url: null },
      organization: { id: ORG_ID, name: 'Studio Veronna', slug: 'studio', settings: {} },
      isManager: true,
    });
    const res = await POST(makeReq({ nome: 'Novo Admin', email: 'a2@v.com', role: 'admin' }));
    expect(res.status).toBe(403);
  });

  it('rejeita e-mail inválido ou nome curto com 400', async () => {
    const resEmail = await POST(makeReq({ nome: 'Beatriz', email: 'email-invalido' }));
    expect(resEmail.status).toBe(400);

    const resNome = await POST(makeReq({ nome: 'A', email: 'ok@v.com' }));
    expect(resNome.status).toBe(400);
  });

  it('retorna 409 com orientação de reativação quando e-mail pertence a desligado', async () => {
    mockSqlQuery.mockResolvedValueOnce([
      { id: '44444444-4444-4444-8444-444444444444', nome: 'Carlos', email: 'c@v.com', contract_status: 'dismissed' },
    ]);
    const res = await POST(makeReq({ nome: 'Carlos', email: 'c@v.com' }));
    const json = await res.json();
    expect(res.status).toBe(409);
    expect(json.code).toBe('dismissed_member');
    expect(String(json.error)).toContain('Desligados');
  });

  it('retorna 409 quando e-mail já existe ativo', async () => {
    mockSqlQuery.mockResolvedValueOnce([
      { id: '55555555-5555-4555-8555-555555555555', nome: 'Ana', email: 'ana@v.com', contract_status: 'active' },
    ]);
    const res = await POST(makeReq({ nome: 'Ana', email: 'ana@v.com' }));
    const json = await res.json();
    expect(res.status).toBe(409);
    expect(json.code).toBe('email_exists');
  });

  it('admin contrata colaborador completo com membership, fin_cost_rates e auditoria', async () => {
    const res = await POST(
      makeReq({
        nome: 'Beatriz Albuquerque',
        email: 'Beatriz@StudioVeronna.com.br',
        role: 'colaborador',
        cargo: 'Designer Gráfico',
        telefone: '(11) 99999-1111',
        weekly_capacity_hours: 35,
        max_wip: 4,
        deadline_buffer_days: 1,
        work_days: [1, 2, 3, 4, 5],
        skills: ['design', 'carrossel'],
        capture: { photo: true, video: false },
        compensation: {
          contract_model: 'fixed',
          monthly_fixed_value: 4500,
          per_demand_value: 0,
          per_client_value: 0,
          hourly_rate_override: 80,
        },
      }),
    );
    const json = await res.json();
    expect(res.status).toBe(201);
    expect(json.ok).toBe(true);
    expect(json.defaultPassword).toBe('Atelier2026!');
    expect(json.user.email).toBe('beatriz@studioveronna.com.br');

    const queries = mockSqlQuery.mock.calls.map(c => String(c[0]));
    expect(queries.some(q => q.includes('INSERT INTO public.profiles'))).toBe(true);
    expect(queries.some(q => q.includes('INSERT INTO public.tessera_memberships'))).toBe(true);
    expect(queries.some(q => q.includes('INSERT INTO public.fin_cost_rates'))).toBe(true);
    expect(queries.some(q => q.includes('INSERT INTO public.tessera_audit_events'))).toBe(true);

    const membershipCall = mockSqlQuery.mock.calls.find(c => String(c[0]).includes('INSERT INTO public.tessera_memberships'));
    const settingsJson = JSON.parse(String(membershipCall?.[1]?.[5]));
    expect(settingsJson.compensation.monthly_fixed_value).toBe(4500);
    expect(settingsJson.capture).toEqual({ photo: true, video: false });
    expect(settingsJson.work_profile.max_wip).toBe(4);
  });

  it('gestor contrata colaborador ignorando compensation e sem gravar fin_cost_rates', async () => {
    mockRequireTessera.mockResolvedValueOnce({
      ok: true,
      user: { id: GESTOR_ID, nome: 'Gestor', email: 'g@v.com', role: 'gestor', cargo: null, avatar_url: null },
      organization: { id: ORG_ID, name: 'Studio Veronna', slug: 'studio', settings: {} },
      isManager: true,
    });

    const res = await POST(
      makeReq({
        nome: 'Marina Silva',
        email: 'marina@v.com',
        role: 'colaborador',
        password: 'SenhaForte123',
        compensation: { contract_model: 'fixed', monthly_fixed_value: 9000 },
      }),
    );
    const json = await res.json();
    expect(res.status).toBe(201);
    expect(json.defaultPassword).toBe('SenhaForte123');

    const queries = mockSqlQuery.mock.calls.map(c => String(c[0]));
    expect(queries.some(q => q.includes('INSERT INTO public.fin_cost_rates'))).toBe(false);
    const membershipCall = mockSqlQuery.mock.calls.find(c => String(c[0]).includes('INSERT INTO public.tessera_memberships'));
    const settingsJson = JSON.parse(String(membershipCall?.[1]?.[5]));
    expect(settingsJson.compensation).toBeUndefined();
  });

  it('contrata contador sem criar tessera_memberships nem team_performance', async () => {
    const res = await POST(
      makeReq({
        nome: 'Helena Contabil',
        email: 'helena@contabil.com',
        role: 'contador',
      }),
    );
    const json = await res.json();
    expect(res.status).toBe(201);
    expect(json.user.role).toBe('contador');

    const queries = mockSqlQuery.mock.calls.map(c => String(c[0]));
    const profileCall = mockSqlQuery.mock.calls.find(c => String(c[0]).includes('INSERT INTO public.profiles'));
    expect(profileCall?.[1]?.[4]).toBe('Atelier Contabilidade');
    expect(queries.some(q => q.includes('INSERT INTO public.tessera_memberships'))).toBe(false);
    expect(queries.some(q => q.includes('INSERT INTO public.team_performance'))).toBe(false);
  });
});
