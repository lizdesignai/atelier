import { beforeEach, describe, expect, it, vi } from 'vitest';

interface MockState {
  tags: Array<{ id: string; name: string; slug: string; color: string; description: string | null }>;
  clients: Array<{ id: string }>;
  projects: Array<{
    client_id: string;
    status: string;
    service_type: string | null;
    type: string | null;
    financial_value: number;
    contract_end: string | null;
  }>;
  cycles: Array<{ client_id: string }>;
  overdueFin: Array<{ client_id: string }>;
  overdueWork: Array<{ client_id: string }>;
  clientTags: Array<{ client_id: string; tag_id: string; source: 'auto' | 'manual' }>;
  suppressions: Array<{ client_id: string; tag_id: string }>;
}

let state: MockState;

function makeStatefulSql() {
  const fn = async (strings: TemplateStringsArray, ...values: any[]) => {
    const q = strings.join('?');

    if (q.includes('CREATE TABLE') || q.includes('ALTER TABLE') || q.includes('CREATE INDEX') || q.includes('INSERT INTO public.crm_tags')) {
      return [];
    }

    if (q.includes('DELETE FROM public.crm_client_tag_suppressions') && !q.includes('WHERE')) {
      state.suppressions = [];
      return [];
    }

    if (q.includes('SELECT id, slug FROM public.crm_tags')) {
      return state.tags.map((t) => ({ id: t.id, slug: t.slug }));
    }

    if (q.includes('SELECT slug FROM public.crm_tags WHERE id =')) {
      const tag = state.tags.find((t) => t.id === values[0]);
      return tag ? [{ slug: tag.slug }] : [];
    }

    if (q.includes("SELECT id FROM public.profiles WHERE role = 'client'")) {
      return state.clients;
    }

    if (q.includes('FROM public.projects') && q.includes('client_id IS NOT NULL')) {
      return state.projects;
    }

    if (q.includes('FROM public.ig_cycles')) {
      return state.cycles;
    }

    if (q.includes('FROM public.fin_entries')) {
      return state.overdueFin;
    }

    if (q.includes('FROM public.tessera_work_items')) {
      return state.overdueWork;
    }

    if (q.includes('SELECT client_id, tag_id, COALESCE(source')) {
      return state.clientTags;
    }

    if (q.includes('SELECT client_id, tag_id FROM public.crm_client_tag_suppressions')) {
      return state.suppressions;
    }

    if (q.includes("SELECT u.cid, u.tid, 'auto'")) {
      const cids = values[0] as string[];
      const tids = values[1] as string[];
      for (let i = 0; i < cids.length; i++) {
        const exists = state.clientTags.some((ct) => ct.client_id === cids[i] && ct.tag_id === tids[i]);
        if (!exists) {
          state.clientTags.push({ client_id: cids[i], tag_id: tids[i], source: 'auto' });
        }
      }
      return [];
    }

    if (q.includes('DELETE FROM public.crm_client_tags ct') && q.includes("ct.source = 'auto'")) {
      const cids = values[0] as string[];
      const tids = values[1] as string[];
      const delSet = new Set(cids.map((cid, i) => `${cid}:${tids[i]}`));
      state.clientTags = state.clientTags.filter(
        (ct) => !(ct.source === 'auto' && delSet.has(`${ct.client_id}:${ct.tag_id}`)),
      );
      return [];
    }

    if (q.includes('SELECT tag_id FROM public.crm_client_tags WHERE client_id =')) {
      const cid = values[0];
      return state.clientTags.filter((ct) => ct.client_id === cid).map((ct) => ({ tag_id: ct.tag_id }));
    }

    if (q.includes('SELECT client_id FROM public.crm_client_tags WHERE tag_id =')) {
      const tid = values[0];
      return state.clientTags.filter((ct) => ct.tag_id === tid).map((ct) => ({ client_id: ct.client_id }));
    }

    if (q.includes('INSERT INTO public.crm_client_tags (client_id, tag_id, source)')) {
      const [cid, tid] = values;
      const existing = state.clientTags.find((ct) => ct.client_id === cid && ct.tag_id === tid);
      if (existing) existing.source = 'manual';
      else state.clientTags.push({ client_id: cid, tag_id: tid, source: 'manual' });
      return [];
    }

    if (q.includes('DELETE FROM public.crm_client_tag_suppressions') && q.includes('WHERE client_id =')) {
      const [cid, tid] = values;
      state.suppressions = state.suppressions.filter((s) => !(s.client_id === cid && s.tag_id === tid));
      return [];
    }

    if (q.includes('DELETE FROM public.crm_client_tags') && q.includes('WHERE client_id =')) {
      const [cid, tid] = values;
      state.clientTags = state.clientTags.filter((ct) => !(ct.client_id === cid && ct.tag_id === tid));
      return [];
    }

    if (q.includes('INSERT INTO public.crm_client_tag_suppressions')) {
      const [cid, tid] = values;
      if (!state.suppressions.some((s) => s.client_id === cid && s.tag_id === tid)) {
        state.suppressions.push({ client_id: cid, tag_id: tid });
      }
      return [];
    }

    if (q.includes('JOIN public.crm_client_tags ct ON ct.tag_id = t.id') && q.includes('WHERE ct.client_id =')) {
      const cid = values[0];
      return state.clientTags
        .filter((ct) => ct.client_id === cid)
        .map((ct) => {
          const t = state.tags.find((x) => x.id === ct.tag_id)!;
          return { ...t, source: ct.source };
        });
    }

    return [];
  };
  return fn;
}

vi.mock('@/lib/db', () => ({
  getDb: () => makeStatefulSql(),
}));

import { evaluateAutoTagSlugsForClient, invalidateAutoTagsCooldown, syncAutoClientTags } from '../clientAutoTags';
import { setClientTags, setTagClients } from '../clientCampaignService';

describe('CRM Auto Tags Engine & Manual Overrides', () => {
  beforeEach(() => {
    invalidateAutoTagsCooldown();
    state = {
      tags: [
        { id: 't-lead', name: 'Lead', slug: 'lead', color: '#D97706', description: null },
        { id: 't-presenca', name: 'Presença', slug: 'presenca', color: '#142C48', description: null },
        { id: 't-idv', name: 'Identidade Visual', slug: 'identidade-visual', color: '#1F513F', description: null },
        { id: 't-mapa', name: 'O Mapa', slug: 'o-mapa', color: '#0F766E', description: null },
        { id: 't-upsell', name: 'Upsell', slug: 'upsell', color: '#4338CA', description: null },
        { id: 't-ren', name: 'Renovação Próxima', slug: 'renovacao-proxima', color: '#B45309', description: null },
        { id: 't-risco', name: 'Atenção / Risco', slug: 'atencao-risco', color: '#991B1B', description: null },
        { id: 't-vip', name: 'VIP', slug: 'vip', color: '#640606', description: null },
        { id: 't-custom', name: 'Indicação', slug: 'indicacao', color: '#111111', description: null },
      ],
      clients: [{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }],
      projects: [
        {
          client_id: 'c1',
          status: 'active',
          service_type: 'Identidade Visual',
          type: 'Identidade Visual',
          financial_value: 2000,
          contract_end: '2026-12-25',
        },
        {
          client_id: 'c3',
          status: 'active',
          service_type: 'Gestão de Instagram',
          type: 'Pacote 1',
          financial_value: 1000,
          contract_end: null,
        },
      ],
      cycles: [],
      overdueFin: [{ client_id: 'c1' }],
      overdueWork: [],
      clientTags: [
        // Stale auto lead tag on c1 (should be removed)
        { client_id: 'c1', tag_id: 't-lead', source: 'auto' },
        // Manual custom tag on c1 (must stay)
        { client_id: 'c1', tag_id: 't-custom', source: 'manual' },
      ],
      suppressions: [
        // User intentionally removed Identidade Visual from c1
        { client_id: 'c1', tag_id: 't-idv' },
      ],
    };
  });

  it('avalia todas as 8 regras automaticas corretamente', () => {
    const nowMs = Date.parse('2026-12-10T12:00:00Z');

    const leadSlugs = evaluateAutoTagSlugsForClient(
      {
        projects: [{ status: 'archived', service_type: 'Identidade Visual', type: 'IDV' }],
        hasExpiringCycle7d: false,
        hasOverdueReceivable: false,
        hasOverdueOrBlockedWorkItem: false,
        nowMs,
      },
      1000,
    );
    expect(leadSlugs).toEqual(['lead']);

    const comboSlugs = evaluateAutoTagSlugsForClient(
      {
        projects: [
          { status: 'active', service_type: 'Identidade Visual', type: 'IDV', financial_value: 1000, contract_end: '2026-12-20' },
          { status: 'active', service_type: 'Gestão de Instagram', type: 'Pacote 2', financial_value: 1200 },
          { status: 'completed', service_type: 'O Mapa', type: 'O Mapa - Sessão Única', financial_value: 500 },
        ],
        hasExpiringCycle7d: false,
        hasOverdueReceivable: false,
        hasOverdueOrBlockedWorkItem: true,
        nowMs,
      },
      1000,
    );
    expect(comboSlugs).toContain('presenca');
    expect(comboSlugs).toContain('identidade-visual');
    expect(comboSlugs).toContain('o-mapa');
    expect(comboSlugs).toContain('renovacao-proxima');
    expect(comboSlugs).toContain('atencao-risco');
    expect(comboSlugs).toContain('vip');
    expect(comboSlugs).not.toContain('upsell');
    expect(comboSlugs).not.toContain('lead');

    const mapaUpsell = evaluateAutoTagSlugsForClient(
      {
        projects: [{ status: 'delivered', service_type: 'O Mapa', type: 'O Mapa' }],
        hasExpiringCycle7d: true,
        hasOverdueReceivable: false,
        hasOverdueOrBlockedWorkItem: false,
        nowMs,
      },
      1000,
    );
    expect(mapaUpsell).toEqual(['o-mapa', 'upsell', 'renovacao-proxima']);

    const trafficCombo = evaluateAutoTagSlugsForClient(
      {
        projects: [
          { status: 'active', service_type: 'Identidade Visual', type: 'IDV', financial_value: 900 },
          { status: 'active', service_type: 'Gestão de Tráfego', type: 'Adicional · Gestão de Tráfego', financial_value: 1500 },
        ],
        hasExpiringCycle7d: false,
        hasOverdueReceivable: false,
        hasOverdueOrBlockedWorkItem: false,
        nowMs,
      },
      1000,
    );
    expect(trafficCombo).toContain('gestao-trafego');
    expect(trafficCombo).toContain('identidade-visual');
    expect(trafficCombo).toContain('vip');
    expect(trafficCombo).not.toContain('presenca');

    const launchCombo = evaluateAutoTagSlugsForClient(
      {
        projects: [
          { status: 'active', service_type: 'Fórmula de Lançamento', type: 'Ciclo Completo · Fórmula de Lançamento', financial_value: 4500 },
          { status: 'active', service_type: 'Gestão de Instagram', type: 'Pacote 1', financial_value: 1500 },
        ],
        hasExpiringCycle7d: false,
        hasOverdueReceivable: false,
        hasOverdueOrBlockedWorkItem: false,
        nowMs,
      },
      1000,
    );
    expect(launchCombo).toContain('formula-lancamento');
    expect(launchCombo).toContain('presenca');
    expect(launchCombo).toContain('vip');
    expect(launchCombo).not.toContain('gestao-trafego');
  });

  it('sincroniza tags automaticas preservando adicoes manuais, custom tags e supressoes', async () => {
    const res = await syncAutoClientTags({ force: true });

    expect(res.evaluatedClients).toBe(3);
    expect(res.removed).toBe(1); // stale auto lead tag on c1

    const c1TagIds = state.clientTags.filter((ct) => ct.client_id === 'c1').map((ct) => ct.tag_id);
    // Respects suppression on t-idv
    expect(c1TagIds).not.toContain('t-idv');
    // Removed stale auto t-lead
    expect(c1TagIds).not.toContain('t-lead');
    // Preserves manual custom tag
    expect(c1TagIds).toContain('t-custom');
    // Added auto tags
    expect(c1TagIds).toContain('t-upsell');
    expect(c1TagIds).toContain('t-atencao-risco'.replace('atencao-risco', 'risco'));
    expect(c1TagIds).toContain('t-vip');

    // c2 has no projects -> gets auto lead
    const c2Tags = state.clientTags.filter((ct) => ct.client_id === 'c2');
    expect(c2Tags).toEqual([{ client_id: 'c2', tag_id: 't-lead', source: 'auto' }]);

    // Resetting overrides restores t-idv on c1
    const resetRes = await syncAutoClientTags({ resetOverrides: true });
    expect(resetRes.added).toBeGreaterThanOrEqual(1);
    expect(state.suppressions).toHaveLength(0);
    expect(state.clientTags.some((ct) => ct.client_id === 'c1' && ct.tag_id === 't-idv')).toBe(true);
  });

  it('setClientTags e setTagClients gravam source manual e registram supressao ao remover tag automatica', async () => {
    // First sync c1 cleanly (without t-idv suppression)
    state.suppressions = [];
    await syncAutoClientTags({ force: true });

    // Manually remove auto tag 't-vip' and custom add 't-custom' stays; keep existing 't-idv'
    const c1Current = state.clientTags.filter((ct) => ct.client_id === 'c1').map((ct) => ct.tag_id);
    const nextIds = c1Current.filter((id) => id !== 't-vip').concat(['t-mapa']);

    const updated = await setClientTags('c1', nextIds);
    expect(updated.some((t) => t.id === 't-mapa' && t.assignmentSource === 'manual')).toBe(true);
    expect(state.suppressions.some((s) => s.client_id === 'c1' && s.tag_id === 't-vip')).toBe(true);

    // Re-sync must NOT re-add suppressed t-vip and must NOT delete manual t-mapa
    await syncAutoClientTags({ force: true });
    expect(state.clientTags.some((ct) => ct.client_id === 'c1' && ct.tag_id === 't-vip')).toBe(false);
    expect(state.clientTags.some((ct) => ct.client_id === 'c1' && ct.tag_id === 't-mapa' && ct.source === 'manual')).toBe(true);

    // Re-enable t-vip via setTagClients -> clears suppression and sets source = manual
    await setTagClients('t-vip', ['c1']);
    expect(state.suppressions.some((s) => s.client_id === 'c1' && s.tag_id === 't-vip')).toBe(false);
    expect(state.clientTags.some((ct) => ct.client_id === 'c1' && ct.tag_id === 't-vip' && ct.source === 'manual')).toBe(true);
  });
});
