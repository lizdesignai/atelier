// src/components/qg/qgBucketCollector.ts
import { extractBriefingContact } from './qgHelpers';
import type { QgServiceType, QgTouchpoint } from './qgTypes';

export interface MutableAccountBucket {
  key: string;
  nome: string;
  empresa: string;
  email: string;
  whatsapp: string;
  instagram: string;
  nicho: string;
  leadId: string | null;
  clientIds: string[];
  touchpoints: QgTouchpoint[];
  unreadForms: Array<{ id: string | number; table: string }>;
}

export function cleanPhone8(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 8 ? digits.slice(-8) : '';
}

export function normalizeName(name: string): string {
  return String(name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function resolveServiceTypeFromText(text: string): QgServiceType {
  const lower = text.toLowerCase();
  if (/lan[cç]amento/.test(lower)) return 'Fórmula de Lançamento';
  if (lower.includes('insta') || lower.includes('gerenciamento') || lower.includes('social')) return 'Gestão de Instagram';
  if (lower.includes('tráfego') || lower.includes('trafego')) return 'Gestão de Tráfego';
  if (lower.includes('mapa') || lower.includes('consultoria')) return 'O Mapa';
  return 'Identidade Visual';
}

export function collectTouchpointBuckets(params: {
  consultorias: any[];
  formularios: any[];
  briefings: any[];
  pesquisas: any[];
  mapas: any[];
  prospectMeetings: any[];
}): MutableAccountBucket[] {
  const buckets = new Map<string, MutableAccountBucket>();
  const emailToKey = new Map<string, string>();
  const phoneToKey = new Map<string, string>();
  const nameToKey = new Map<string, string>();

  const findOrCreateBucket = (info: {
    fallbackKey: string;
    nome?: string;
    empresa?: string;
    email?: string;
    whatsapp?: string;
    instagram?: string;
    nicho?: string;
    leadId?: string | null;
    clientId?: string | null;
  }): MutableAccountBucket => {
    const email = String(info.email || '').toLowerCase().trim();
    const phone8 = cleanPhone8(info.whatsapp || '');
    const normName = normalizeName(info.nome || '');

    const existingKey =
      (email && email.includes('@') && emailToKey.get(email)) ||
      (phone8 && phoneToKey.get(phone8)) ||
      (normName.length >= 4 && nameToKey.get(normName)) ||
      info.fallbackKey;

    let bucket = buckets.get(existingKey);
    if (!bucket) {
      bucket = {
        key: existingKey,
        nome: String(info.nome || 'Contato').trim() || 'Contato',
        empresa: String(info.empresa || '').trim(),
        email,
        whatsapp: String(info.whatsapp || '').trim(),
        instagram: String(info.instagram || '').trim(),
        nicho: String(info.nicho || '').trim(),
        leadId: info.leadId || null,
        clientIds: info.clientId ? [info.clientId] : [],
        touchpoints: [],
        unreadForms: [],
      };
      buckets.set(existingKey, bucket);
    } else {
      if (bucket.nome === 'Contato' && info.nome) bucket.nome = String(info.nome).trim();
      if (!bucket.empresa && info.empresa) bucket.empresa = String(info.empresa).trim();
      if (!bucket.email && email) bucket.email = email;
      if (!bucket.whatsapp && info.whatsapp) bucket.whatsapp = String(info.whatsapp).trim();
      if (!bucket.instagram && info.instagram) bucket.instagram = String(info.instagram).trim();
      if (!bucket.nicho && info.nicho) bucket.nicho = String(info.nicho).trim();
      if (!bucket.leadId && info.leadId) bucket.leadId = info.leadId;
      if (info.clientId && !bucket.clientIds.includes(info.clientId)) bucket.clientIds.push(info.clientId);
    }

    if (email && email.includes('@') && !emailToKey.has(email)) emailToKey.set(email, bucket.key);
    if (phone8 && !phoneToKey.has(phone8)) phoneToKey.set(phone8, bucket.key);
    if (normName.length >= 4 && !nameToKey.has(normName)) nameToKey.set(normName, bucket.key);
    return bucket;
  };

  for (const b of params.briefings) {
    const c = extractBriefingContact(b);
    const bucket = findOrCreateBucket({
      fallbackKey: `brief:${b.briefing_type || 'IDV'}:${b.id}`,
      nome: c.nome,
      empresa: c.empresa,
      email: c.email,
      whatsapp: c.whatsapp,
      instagram: c.instagram,
      clientId: c.clientId,
    });
    bucket.touchpoints.push({
      id: `brief:${b.briefing_type || 'IDV'}:${b.id}`,
      kind: 'briefing',
      label: c.isInstagramOrOnboarding ? 'Dossiê Instagram' : 'Briefing IDV',
      subtitle: c.empresa || c.email || 'Briefing de imersão',
      createdAt: String(b.created_at || new Date().toISOString()),
      isUnread: false,
      serviceSide: c.isInstagramOrOnboarding ? 'insta' : 'idv',
      serviceType: c.serviceType,
      isLegacyInstaBriefing: b.briefing_type === 'INSTA',
      raw: b,
    });
  }

  for (const f of params.formularios) {
    const d = f.dados_completos || {};
    const nome = String(d.Nome || d.nome || f.Nome || 'Sem Nome').trim();
    const email = String(d.Email || d.email || f.Email || f.email || '').trim();
    const whatsapp = String(d.WhatsApp || d.whatsapp || f.WhatsApp || f.whatsapp || '').trim();
    const empresa = String(d.Nome_Marca_Area || f.Nome_Marca_Area || d.Nicho || f.nicho || '').trim();
    const isInsta = (f.tipo || '').toLowerCase().includes('insta') || (f.tipo || '').toLowerCase().includes('gerenciamento');
    const bucket = findOrCreateBucket({ fallbackKey: `form:${f.table_name}:${f.id}`, nome, empresa, email, whatsapp });
    if (!f.lido && f.table_name) bucket.unreadForms.push({ id: f.id, table: String(f.table_name) });
    bucket.touchpoints.push({
      id: `form:${f.table_name}:${f.id}`,
      kind: 'orcamento',
      label: isInsta ? 'Orçamento Instagram' : 'Orçamento IDV',
      subtitle: [d.Investimento || f.Investimento, d.Quantidade_Posts ? `${d.Quantidade_Posts} posts` : ''].filter(Boolean).join(' · ') || 'Solicitação comercial',
      createdAt: String(f.created_at || new Date().toISOString()),
      isUnread: !f.lido,
      serviceSide: isInsta ? 'insta' : 'idv',
      serviceType: isInsta ? 'Gestão de Instagram' : 'Identidade Visual',
      raw: f,
    });
  }

  for (const c of params.consultorias) {
    const bucket = findOrCreateBucket({
      fallbackKey: `cons:${c.id}`,
      nome: c.nome,
      empresa: c.nicho,
      email: c.email,
      whatsapp: c.telefone,
      instagram: c.instagram,
      nicho: c.nicho,
      leadId: c.source_table === 'leads' ? String(c.id) : null,
    });
    bucket.touchpoints.push({
      id: `cons:${c.id}`,
      kind: 'consultoria',
      label: 'Consultoria & Triagem',
      subtitle: c.nicho || c.funcao_empresa || 'Ficha de posicionamento',
      createdAt: String(c.created_at || new Date().toISOString()),
      isUnread: false,
      serviceSide: 'general',
      serviceType: resolveServiceTypeFromText(`${c.nicho || ''} ${c.ai_visual_diagnosis || ''}`),
      raw: c,
    });
  }

  for (const m of params.mapas) {
    const bucket = findOrCreateBucket({
      fallbackKey: `mapa:${m.id}`,
      nome: m.nome_cliente || m.nome || m.Nome || m.nome_marca || 'Cliente',
      email: m.email || m.Email,
      whatsapp: m.whatsapp || m.WhatsApp,
      instagram: m.instagram || m.Instagram,
    });
    bucket.touchpoints.push({
      id: `mapa:${m.id}`,
      kind: 'mapa',
      label: 'Raio-X Instagram',
      subtitle: m.score_geral || m.Score_Geral ? `Score ${m.score_geral || m.Score_Geral}` : 'Diagnóstico de perfil',
      createdAt: String(m.created_at || new Date().toISOString()),
      isUnread: false,
      serviceSide: 'insta',
      serviceType: 'O Mapa',
      raw: m,
    });
  }

  for (const p of params.pesquisas) {
    const bucket = findOrCreateBucket({
      fallbackKey: `pesq:${p.pesquisa_type}:${p.id}`,
      nome: p.nome_cliente,
      email: p.email,
      whatsapp: p.whatsapp,
    });
    bucket.touchpoints.push({
      id: `pesq:${p.pesquisa_type}:${p.id}`,
      kind: 'pesquisa',
      label: p.pesquisa_type === 'INSTA' ? 'NPS Instagram' : 'NPS IDV',
      subtitle: p.chance_indicar ? `Nota ${p.chance_indicar}/10` : 'Pesquisa de satisfação',
      createdAt: String(p.created_at || new Date().toISOString()),
      isUnread: false,
      serviceSide: p.pesquisa_type === 'INSTA' ? 'insta' : 'idv',
      serviceType: p.pesquisa_type === 'INSTA' ? 'Gestão de Instagram' : 'Identidade Visual',
      raw: p,
    });
  }

  for (const mt of params.prospectMeetings) {
    const bucket = findOrCreateBucket({
      fallbackKey: `meet:${mt.id}`,
      nome: mt.lead_name || 'Prospect',
      email: mt.lead_email || '',
      whatsapp: mt.lead_phone || '',
      leadId: mt.lead_id ? String(mt.lead_id) : null,
    });
    bucket.touchpoints.push({
      id: `meet:${mt.id}`,
      kind: 'meeting',
      label: 'Reunião Comercial',
      subtitle: mt.title || 'Alinhamento de proposta',
      createdAt: String(mt.meeting_date || new Date().toISOString()),
      isUnread: false,
      serviceSide: 'general',
      serviceType: 'O Mapa',
      raw: mt,
    });
  }

  return Array.from(buckets.values());
}
