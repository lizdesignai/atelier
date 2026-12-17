// src/components/qg/qgHelpers.ts

import type {
  QgAvailableClient,
  QgBriefingContact,
  QgBriefingKeys,
  QgBriefingPlatformMatch,
  QgMetrics,
  QgProjectMatrixRow,
  QgProjectModalLaunch,
  QgServiceType,
} from './qgTypes';

export function emitQgToast(message: string): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('showToast', { detail: message }));
  }
}

export function getWhatsAppUrl(phone?: string, name?: string): string | null {
  if (!phone) return null;
  const clean = String(phone).replace(/\D/g, '');
  if (!clean) return null;
  const fullNumber = clean.length <= 11 ? `55${clean}` : clean;
  const greeting = name
    ? `Olá ${name}! Aqui é a Liziane do Studio Veronna. Gostaria de dar continuidade ao seu formulário.`
    : 'Olá! Aqui é a Liziane do Studio Veronna. Gostaria de conversar sobre o seu formulário.';
  return `https://wa.me/${fullNumber}?text=${encodeURIComponent(greeting)}`;
}

export async function copyTextToClipboard(
  text: string,
  successMsg = 'Copiado para a área de transferência!',
): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else if (typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    emitQgToast(successMsg);
    return true;
  } catch {
    emitQgToast('Não foi possível copiar.');
    return false;
  }
}

export function getBriefingMatchKey(brief: any): string {
  return `${brief?.briefing_type || 'IDV'}:${String(brief?.id || '')}`;
}

export function extractBriefingContact(brief: any): QgBriefingContact {
  const ans = brief?.answers || {};
  const raw = brief?.raw || {};
  const d = raw?.dados_completos || {};

  const isInstagramOrOnboarding =
    brief?.briefing_type === 'INSTA' ||
    brief?.briefing_type === 'ONBOARDING' ||
    brief?.source_table === 'onboarding_respostas';

  const serviceType: QgServiceType = isInstagramOrOnboarding
    ? 'Gestão de Instagram'
    : 'Identidade Visual';

  const nome = String(
    brief?.profiles?.nome ||
      ans.Nome_Cliente ||
      ans.Nome ||
      ans.nome ||
      d.Nome_Cliente ||
      d.Nome ||
      d.nome ||
      'Cliente',
  ).trim();

  const email = String(
    brief?.profiles?.email || ans.Email || ans.email || d.Email || d.email || '',
  )
    .toLowerCase()
    .trim();

  const empresa = String(
    brief?.profiles?.empresa ||
      ans.Nome_Marca ||
      ans.nome_marca ||
      ans.Nome_Logotipo ||
      ans.Empresa ||
      ans.empresa ||
      d.Nome_Marca ||
      d.Empresa ||
      nome ||
      '',
  ).trim();

  const whatsapp = String(
    ans.WhatsApp || ans.whatsapp || d.WhatsApp || d.whatsapp || raw.whatsapp || '',
  ).trim();

  const instagram = String(
    ans.Instagram || ans.instagram || d.Instagram || d.instagram || '',
  ).trim();

  const clientId = brief?.client_id
    ? String(brief.client_id)
    : raw?.client_id
      ? String(raw.client_id)
      : null;

  return {
    nome,
    email,
    empresa,
    whatsapp,
    instagram,
    clientId,
    isInstagramOrOnboarding,
    serviceType,
  };
}

function projectMatchesService(proj: QgProjectMatrixRow, serviceType: QgServiceType): boolean {
  const txt = `${proj.serviceType || ''} ${proj.packageLabel || ''} ${proj.title || ''}`.toLowerCase();
  if (serviceType === 'Gestão de Instagram') {
    return txt.includes('instagram') || txt.includes('gestão') || txt.includes('pacote');
  }
  return txt.includes('identidade');
}

export function matchBriefingToPlatform(
  brief: any,
  availableClients: QgAvailableClient[],
  projectsMatrix: QgProjectMatrixRow[],
): QgBriefingPlatformMatch {
  const contact = extractBriefingContact(brief);

  // Priorizar clientes reais sobre leads ao casar por e-mail/nome
  const orderedClients = [...availableClients].sort((a, b) => Number(Boolean(a.isLead)) - Number(Boolean(b.isLead)));

  let matchedClient: QgAvailableClient | null = null;
  if (contact.clientId) {
    matchedClient = orderedClients.find(c => c.id === contact.clientId) || null;
  }
  if (!matchedClient && contact.email) {
    matchedClient =
      orderedClients.find(c => (c.email || '').toLowerCase().trim() === contact.email) || null;
  }
  if (!matchedClient && contact.nome.length >= 4) {
    const targetName = contact.nome.toLowerCase();
    matchedClient =
      orderedClients.find(c => (c.nome || '').toLowerCase().trim() === targetName) || null;
  }

  const clientActiveProjects = matchedClient && !matchedClient.isLead
    ? projectsMatrix.filter(p => p.clientId === matchedClient!.id && p.status === 'active')
    : [];

  const matchingActiveProject =
    clientActiveProjects.find(p => projectMatchesService(p, contact.serviceType)) || null;

  return {
    contact,
    matchedClient,
    isLeadMatch: Boolean(matchedClient?.isLead),
    activeProjectsCount: clientActiveProjects.length,
    matchingActiveProject,
  };
}

export function buildBriefingProjectLaunch(
  brief: any,
  match: QgBriefingPlatformMatch,
): QgProjectModalLaunch {
  if (match.matchedClient) {
    return {
      initialClientId: match.matchedClient.id,
      initialServiceType: match.contact.serviceType,
    };
  }
  return {
    initialNewClient: {
      nome: match.contact.nome,
      email: match.contact.email,
      empresa: match.contact.empresa || match.contact.nome,
      instagram: match.contact.instagram,
    },
    initialServiceType: match.contact.serviceType,
  };
}

export function buildBriefingKeys(briefings: any[]): QgBriefingKeys {
  const emailSet = new Set<string>();
  const phoneSet = new Set<string>();
  const nameSet = new Set<string>();

  for (const b of briefings) {
    const c = extractBriefingContact(b);
    const phone = c.whatsapp.replace(/\D/g, '');
    if (c.email && c.email.includes('@')) emailSet.add(c.email);
    if (phone.length >= 8) phoneSet.add(phone.slice(-8));
    if (c.nome.length >= 3) nameSet.add(c.nome.toLowerCase());
  }

  return { emailSet, phoneSet, nameSet };
}

export function isFormConverted(form: any, keys: QgBriefingKeys): boolean {
  const d = form?.dados_completos || {};
  const fEmail = String(d.Email || d.email || form?.Email || form?.email || '').toLowerCase().trim();
  const fPhone = String(d.WhatsApp || d.whatsapp || form?.WhatsApp || form?.whatsapp || '').replace(/\D/g, '');
  const fName = String(d.Nome || d.nome || form?.Nome || '').toLowerCase().trim();

  if (fEmail && keys.emailSet.has(fEmail)) return true;
  if (fPhone.length >= 8 && keys.phoneSet.has(fPhone.slice(-8))) return true;
  if (fName.length >= 3 && keys.nameSet.has(fName)) return true;
  return false;
}

export function isLeadConverted(lead: any, keys: QgBriefingKeys): boolean {
  const email = String(lead?.email || '').toLowerCase().trim();
  const phone = String(lead?.telefone || '').replace(/\D/g, '');
  const name = String(lead?.nome || '').toLowerCase().trim();

  if (email && keys.emailSet.has(email)) return true;
  if (phone.length >= 8 && keys.phoneSet.has(phone.slice(-8))) return true;
  if (name.length >= 3 && keys.nameSet.has(name)) return true;
  return false;
}

export function computeQgMetrics(params: {
  consultorias: any[];
  formularios: any[];
  briefings: any[];
  pesquisas: any[];
  mapas: any[];
  convertedCount: number;
}): QgMetrics {
  const totalLeads = params.consultorias.length;
  const totalOrcamentos = params.formularios.length;
  const unreadOrcamentos = params.formularios.filter(f => !f.lido).length;
  const totalBriefings = params.briefings.length;
  const totalPesquisas = params.pesquisas.length;
  const totalMapas = params.mapas.length;
  const fechamentosReais = params.convertedCount;
  const taxaConversaoOrcamento = totalLeads > 0 ? Math.round((totalOrcamentos / totalLeads) * 100) : 0;
  const taxaConversaoReal = totalOrcamentos > 0 ? Math.round((fechamentosReais / totalOrcamentos) * 100) : 0;

  let gargalo = 'Operação com Fluxo Saudável';
  let recomendacao = 'Equilíbrio positivo entre atração, orçamentos e fechamentos validados.';
  let gargaloSeverity: 'healthy' | 'warning' | 'alert' = 'healthy';

  if (taxaConversaoReal < 15 && totalOrcamentos > 5) {
    gargalo = 'Atenção no Fechamento Comercial (Orçamento -> Briefing)';
    recomendacao = 'Volume alto de orçamentos pendentes de avanço. Reative os prospects via WhatsApp.';
    gargaloSeverity = 'warning';
  } else if (taxaConversaoOrcamento < 20 && totalLeads > 10) {
    gargalo = 'Atenção na Qualificação da Triagem';
    recomendacao = 'Leads da triagem demorando para pedir proposta comercial.';
    gargaloSeverity = 'warning';
  } else if (totalLeads < 10) {
    gargalo = 'Atenção ao Topo do Funil de Atração';
    recomendacao = 'Volume reduzido de novas pessoas conhecendo o Studio Veronna.';
    gargaloSeverity = 'alert';
  }

  return {
    totalLeads,
    totalOrcamentos,
    unreadOrcamentos,
    totalBriefings,
    totalPesquisas,
    totalMapas,
    fechamentosReais,
    taxaConversaoOrcamento,
    taxaConversaoReal,
    gargalo,
    recomendacao,
    gargaloSeverity,
  };
}

export function filterMatchesSearch(item: any, type: string, searchTerm: string): boolean {
  if (!searchTerm.trim()) return true;
  const term = searchTerm.toLowerCase();

  let name = '';
  let email = '';
  let phone = '';
  let brand = '';
  let niche = '';

  if (type === 'consultoria') {
    name = item.nome || '';
    email = item.email || '';
    phone = item.telefone || '';
    niche = `${item.nicho || ''} ${item.funcao_empresa || ''}`;
  } else if (type === 'formulario') {
    const d = item.dados_completos || {};
    name = d.Nome || d.nome || item.Nome || '';
    email = d.Email || d.email || item.Email || item.email || '';
    phone = d.WhatsApp || d.whatsapp || item.WhatsApp || '';
    brand = d.Nome_Marca_Area || d.nome_marca_area || '';
    niche = d.Nicho || item.nicho || '';
  } else if (type === 'briefing') {
    const c = extractBriefingContact(item);
    name = c.nome;
    email = c.email;
    phone = c.whatsapp;
    brand = c.empresa;
  } else if (type === 'pesquisa') {
    name = item.nome_cliente || '';
    email = item.email || '';
    phone = item.whatsapp || '';
  } else if (type === 'mapa') {
    name = item.nome_cliente || item.nome || item.Nome || item.nome_marca || '';
    email = item.email || item.Email || '';
    phone = item.whatsapp || item.WhatsApp || '';
    brand = item.instagram || item.Instagram || '';
  }

  return (
    name.toLowerCase().includes(term) ||
    email.toLowerCase().includes(term) ||
    phone.toLowerCase().includes(term) ||
    brand.toLowerCase().includes(term) ||
    niche.toLowerCase().includes(term)
  );
}
