import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { mockGetAuthUser, mockGetDb, mockNotifyMention, mockNotifyDm, mockNotifyClient } = vi.hoisted(() => ({
  mockGetAuthUser: vi.fn(),
  mockGetDb: vi.fn(),
  mockNotifyMention: vi.fn().mockResolvedValue(undefined),
  mockNotifyDm: vi.fn().mockResolvedValue(undefined),
  mockNotifyClient: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/auth-server', () => ({ getAuthUser: mockGetAuthUser }));
vi.mock('@/lib/db', () => ({ getDb: mockGetDb }));
vi.mock('@/lib/NotificationEngine', () => ({
  NotificationEngine: {
    notifySintoniaMention: mockNotifyMention,
    notifySintoniaDM: mockNotifyDm,
    notifyUserWithEmail: mockNotifyClient,
  },
}));

import { canAccessSintoniaChannel } from '../server';
import { GET as sintoniaGet, POST as sintoniaPost } from '@/app/api/sintonia/route';

const ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const COLAB_ID = '22222222-2222-4222-8222-222222222222';
const OTHER_ID = '33333333-3333-4333-8333-333333333333';
const CLIENT_ID = '44444444-4444-4444-8444-444444444444';
const CH_GENERAL_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CH_OTHER_DM_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const MSG_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

function makeDb(handler: (query: string, params: unknown[]) => unknown[]) {
  const calls: Array<{ query: string; params: unknown[] }> = [];
  const queryFn = async (q: string, params: unknown[] = []) => {
    const clean = q.replace(/\s+/g, ' ').trim();
    calls.push({ query: clean, params });
    return handler(clean, params);
  };
  return { sql: { query: queryFn }, calls };
}

describe('sintonia/access & API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('canAccessSintoniaChannel valida RBAC por tipo de canal', () => {
    expect(canAccessSintoniaChannel({ type: 'fio_geral', name: 'operacao-atelier' }, COLAB_ID, 'colaborador')).toBe(true);
    expect(canAccessSintoniaChannel({ type: 'general', name: 'design' }, ADMIN_ID, 'contador')).toBe(true);
    expect(canAccessSintoniaChannel({ type: 'fio_geral', name: 'operacao-atelier' }, CLIENT_ID, 'client')).toBe(false);

    expect(canAccessSintoniaChannel({ type: 'fio_cliente', name: 'cliente-x' }, ADMIN_ID, 'admin')).toBe(true);
    expect(canAccessSintoniaChannel({ type: 'fio_cliente', name: 'cliente-x' }, ADMIN_ID, 'gestor')).toBe(true);
    expect(canAccessSintoniaChannel({ type: 'fio_cliente', name: 'cliente-x' }, COLAB_ID, 'colaborador')).toBe(false);
    expect(canAccessSintoniaChannel({ type: 'fio_cliente', name: 'cliente-x' }, OTHER_ID, 'contador')).toBe(false);

    const dmOwn = { type: 'dm', name: `dm_${ADMIN_ID}_${COLAB_ID}` };
    expect(canAccessSintoniaChannel(dmOwn, COLAB_ID, 'colaborador')).toBe(true);
    expect(canAccessSintoniaChannel(dmOwn, OTHER_ID, 'admin')).toBe(false);
  });

  it('bloqueia client com 403 em GET e POST /api/sintonia', async () => {
    mockGetAuthUser.mockResolvedValue({ sub: CLIENT_ID, email: 'c@x.com', role: 'client' });
    const getRes = await sintoniaGet(new NextRequest('http://localhost/api/sintonia?action=channels'));
    expect(getRes.status).toBe(403);

    const postRes = await sintoniaPost(
      new NextRequest('http://localhost/api/sintonia', {
        method: 'POST',
        body: JSON.stringify({ action: 'send_message', channelId: CH_GENERAL_ID, textContent: 'oi' }),
      })
    );
    expect(postRes.status).toBe(403);
  });

  it('bloqueia leitura de DM alheia com 403', async () => {
    mockGetAuthUser.mockResolvedValue({ sub: COLAB_ID, email: 'col@x.com', role: 'colaborador' });
    const { sql } = makeDb((q) => {
      if (q.includes('FROM public.channels c')) {
        return [{ id: CH_OTHER_DM_ID, type: 'dm', name: `dm_${ADMIN_ID}_${OTHER_ID}` }];
      }
      return [];
    });
    mockGetDb.mockReturnValue(sql);

    const res = await sintoniaGet(
      new NextRequest(`http://localhost/api/sintonia?action=messages&channelId=${CH_OTHER_DM_ID}`)
    );
    expect(res.status).toBe(403);
  });

  it('envia mensagem, marca channel_reads com ON CONFLICT e retorna 200', async () => {
    mockGetAuthUser.mockResolvedValue({ sub: COLAB_ID, email: 'col@x.com', role: 'colaborador' });
    const { sql, calls } = makeDb((q) => {
      if (q.includes('FROM public.channels c')) {
        return [{ id: CH_GENERAL_ID, type: 'fio_geral', name: 'operacao-atelier' }];
      }
      if (q.includes('INSERT INTO public.messages')) {
        return [{ id: MSG_ID, channel_id: CH_GENERAL_ID, sender_id: COLAB_ID, text_content: 'Olá equipe', created_at: '2026-12-14T22:00:00Z' }];
      }
      if (q.includes('FROM public.profiles WHERE id =')) {
        return [{ id: COLAB_ID, nome: 'Ana Silva', avatar_url: null, role: 'colaborador', email: 'col@x.com' }];
      }
      return [];
    });
    mockGetDb.mockReturnValue(sql);

    const res = await sintoniaPost(
      new NextRequest('http://localhost/api/sintonia', {
        method: 'POST',
        body: JSON.stringify({ action: 'send_message', channelId: CH_GENERAL_ID, textContent: 'Olá equipe' }),
      })
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.message.id).toBe(MSG_ID);
    expect(calls.some((c) => c.query.includes('ON CONFLICT (channel_id, user_id)'))).toBe(true);
  });

  it('restringe create_channel a gestor/admin e delete_message a autor ou gestor/admin', async () => {
    mockGetAuthUser.mockResolvedValue({ sub: COLAB_ID, email: 'col@x.com', role: 'colaborador' });
    mockGetDb.mockReturnValue(makeDb(() => []).sql);

    const createBlocked = await sintoniaPost(
      new NextRequest('http://localhost/api/sintonia', {
        method: 'POST',
        body: JSON.stringify({ action: 'create_channel', name: 'pautas' }),
      })
    );
    expect(createBlocked.status).toBe(403);

    const { sql: delSql } = makeDb((q) => {
      if (q.includes('FROM public.messages WHERE id =')) {
        return [{ id: MSG_ID, channel_id: CH_GENERAL_ID, sender_id: ADMIN_ID }];
      }
      if (q.includes('FROM public.channels c')) {
        return [{ id: CH_GENERAL_ID, type: 'fio_geral', name: 'operacao-atelier' }];
      }
      return [];
    });
    mockGetDb.mockReturnValue(delSql);

    const delBlocked = await sintoniaPost(
      new NextRequest('http://localhost/api/sintonia', {
        method: 'POST',
        body: JSON.stringify({ action: 'delete_message', messageId: MSG_ID }),
      })
    );
    expect(delBlocked.status).toBe(403);

    mockGetAuthUser.mockResolvedValue({ sub: ADMIN_ID, email: 'adm@x.com', role: 'admin' });
    const createOk = await sintoniaPost(
      new NextRequest('http://localhost/api/sintonia', {
        method: 'POST',
        body: JSON.stringify({ action: 'create_channel', name: 'Pautas VIP' }),
      })
    );
    expect(createOk.status).toBe(201);

    const delOk = await sintoniaPost(
      new NextRequest('http://localhost/api/sintonia', {
        method: 'POST',
        body: JSON.stringify({ action: 'delete_message', messageId: MSG_ID }),
      })
    );
    expect(delOk.status).toBe(200);
  });
});
