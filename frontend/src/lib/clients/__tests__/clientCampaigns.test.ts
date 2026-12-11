import { describe, expect, it, vi } from 'vitest';

const recordedSql: string[] = [];

function makeMockSql() {
  const fn = async (strings: TemplateStringsArray) => {
    const sql = strings.join('?');
    recordedSql.push(sql);

    if (sql.includes('SELECT id, slug FROM public.crm_tags')) {
      return [
        { id: 'tag-lead-id', slug: 'lead' },
        { id: 'tag-vip-id', slug: 'vip' },
      ];
    }
    if (sql.includes("SELECT id FROM public.profiles WHERE role = 'client'")) {
      return [{ id: 'c1' }, { id: 'c3' }];
    }
    if (sql.includes('SELECT client_id, tag_id, COALESCE(source')) {
      return [{ client_id: 'c1', tag_id: 'tag-lead-id', source: 'auto' }];
    }
    if (sql.includes('SELECT client_id, tag_id FROM public.crm_client_tag_suppressions')) {
      return [];
    }
    if (sql.includes('FROM public.ig_cycles') || sql.includes('FROM public.fin_entries') || sql.includes('FROM public.tessera_work_items')) {
      return [];
    }

    if (sql.includes('CREATE TABLE') || sql.includes('ALTER TABLE') || sql.includes('CREATE INDEX') || sql.includes('INSERT INTO public.crm_tags')) {
      return [];
    }
    if (sql.includes('FROM public.profiles') && sql.includes("role = 'client'")) {
      return [
        { id: 'c1', nome: 'Ana Silva', email: 'ana@marca.com', empresa: 'Marca A' },
        { id: 'c2', nome: 'Bruno Costa', email: 'bruno@studio.com', empresa: 'Studio B' },
      ];
    }
    if (sql.includes('FROM public.crm_client_tags ct')) {
      return [
        { client_id: 'c1', tag_id: 't-vip', tag_name: 'VIP', name: 'VIP' },
      ];
    }
    if (sql.includes('FROM public.projects')) {
      return [
        { id: 'p1', client_id: 'c1', service_type: 'Identidade Visual', type: 'Identidade Visual', status: 'active', financial_value: 5000, contract_end: null },
        { id: 'p2', client_id: 'c2', service_type: 'Gestão de Instagram', type: 'Pacote 2', status: 'active', financial_value: 2000, contract_end: null },
      ];
    }
    if (sql.includes('FROM public.profiles') && sql.includes("role = 'lead'")) {
      return [
        { id: 'l1', nome: 'Carla Lead', email: 'carla@lead.com', empresa: 'Lead Corp' },
      ];
    }
    if (sql.includes('FROM public.leads')) {
      return [
        { id: 'l2', nome: 'Carla Lead Dup', email: 'carla@lead.com', nicho: 'Moda' },
        { id: 'l3', nome: 'Daniel Prospect', email: 'daniel@prospect.com', nicho: 'Saúde' },
      ];
    }
    if (sql.includes("role IN ('client', 'lead')")) {
      return [
        { id: 'c1', nome: 'Ana Silva', email: 'ana@marca.com', empresa: 'Marca A', role: 'client' },
        { id: 'c2', nome: 'Bruno Costa', email: 'bruno@studio.com', empresa: 'Studio B', role: 'client' },
        { id: 'l1', nome: 'Carla Lead', email: 'carla@lead.com', empresa: 'Lead Corp', role: 'lead' },
      ];
    }
    return [];
  };
  return fn;
}

vi.mock('@/lib/db', () => ({
  getDb: () => makeMockSql(),
}));

vi.mock('../clientDossierQueries', () => ({
  loadBriefingSignals: vi.fn().mockResolvedValue([]),
}));

import { renderCampaignBody, resolveCampaignAudience, syncAutoLeadTag } from '../clientCampaignService';
import { listSmartSegments } from '../clientSmartSegments';

describe('CRM Campaigns & Smart Segments', () => {
  it('renderiza template substituindo {{nome}} e {{empresa}} com escape HTML', () => {
    const html = renderCampaignBody('Olá {{nome}}, boas novas para {{empresa}}!', {
      nome: 'Ana Silva',
      empresa: 'Marca & Co',
    });
    expect(html).toContain('Olá Ana, boas novas para Marca &amp; Co!');
  });

  it('resolve audiencia com array de tags vazio e deduplica leads + clientes', async () => {
    const audience = await resolveCampaignAudience({
      audienceType: 'all',
      tagIds: [],
      serviceFilter: null,
    });

    expect(audience).toHaveLength(4);
    expect(audience.filter(a => a.source === 'client')).toHaveLength(2);
    expect(audience.filter(a => a.source === 'lead')).toHaveLength(2);
  });

  it('filtra clientes por tag e servico corretamente', async () => {
    const byTag = await resolveCampaignAudience({
      audienceType: 'clients',
      tagIds: ['t-vip'],
    });
    expect(byTag.map(c => c.id)).toEqual(['c1']);

    const byService = await resolveCampaignAudience({
      audienceType: 'clients',
      tagIds: [],
      serviceFilter: 'Instagram',
    });
    expect(byService.map(c => c.id)).toEqual(['c2']);
  });

  it('calcula os 6 publicos inteligentes automaticos a partir do banco', async () => {
    const segments = await listSmartSegments();
    expect(segments).toHaveLength(6);

    const idvUpsell = segments.find(s => s.key === 'idv_upsell_presenca');
    const leadsSeg = segments.find(s => s.key === 'leads_quentes');
    const vipSeg = segments.find(s => s.key === 'vip_alto_valor');

    expect(idvUpsell?.count).toBe(1);
    expect(leadsSeg?.count).toBe(2);
    expect(vipSeg?.count).toBe(1);
  });

  it('atribui e remove automaticamente a tag Lead conforme existencia de projetos/IDV', async () => {
    recordedSql.length = 0;
    await syncAutoLeadTag();
    const inserted = recordedSql.some(s => s.includes('INSERT INTO public.crm_client_tags (client_id, tag_id, source)'));
    const cleaned = recordedSql.some(s => s.includes('DELETE FROM public.crm_client_tags ct') && s.includes("ct.source = 'auto'"));
    expect(inserted).toBe(true);
    expect(cleaned).toBe(true);
  });
});
