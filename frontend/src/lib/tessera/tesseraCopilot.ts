// src/lib/tessera/tesseraCopilot.ts
/**
 * Copiloto Operacional Tessera (Onda 4).
 * 
 * Elimina a necessidade de recorrer ao ChatGPT externo fornecendo inteligência contextual
 * conectada à verdade do estúdio no Neon:
 * 1. Decomposição de notas de reunião/briefing em tarefas com Reference Class histórica (P50/P85),
 *    dossiê da marca e sugestão automática de responsáveis via routing_rules.
 * 2. Geração de Boletim Factual para o Cliente (WhatsApp/Sintonia) 100% ancorado em fatos do banco,
 *    sem datas alucinadas e com previsão probabilística P85.
 * 3. Commit transacional em lote das tarefas aprovadas para tessera_work_items.
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { getDb } from '@/lib/db';
import { forecastRemainingBacklogDays } from './flowMetrics';

export interface ProposedWorkItem {
  title: string;
  type: string;
  description: string;
  acceptance_criteria: string;
  estimate_minutes: number;
  day_offset: number; // 0 = hoje, 1 = amanhã, etc.
  suggested_owner_id: string | null;
  suggested_owner_name?: string | null;
  client_visible: boolean;
  priority: 'low' | 'medium' | 'high' | 'urgent';
}

export interface ProjectCopilotContext {
  project: {
    id: string;
    name: string;
    type: string;
    status: string;
    idv_phase: string | null;
    current_gate: string | null;
    deadline: string | null;
    client_id: string | null;
    client_name: string;
    client_company?: string | null;
  };
  brandSnapshot: {
    slogan?: string | null;
    purpose?: string | null;
    differentials?: string | null;
    audience?: string | null;
    antiPatterns?: string | null;
    aiInsight?: string | null;
  };
  activeCycle?: {
    id: string;
    cycleNumber: number;
    objective?: string | null;
    editorialStrategy?: string | null;
    pillars?: string[];
  } | null;
  routingRules: Record<string, { assigneeId: string; assigneeName: string }>;
  teamMembers: Array<{ id: string; nome: string; role: string }>;
  referenceClassEstimates: Record<string, { p50: number; p85: number }>;
}

export interface ClientBriefResult {
  briefText: string;
  facts: {
    projectName: string;
    clientName: string;
    completedRecent: Array<{ title: string; completedAt: string }>;
    inProgress: Array<{ title: string; ownerName?: string }>;
    awaitingClient: Array<{ title: string; waitingHours?: number }>;
    totalRemaining: number;
    p85ForecastDays: number;
  };
}

// ---------------------------------------------------------------------------
// 1. Context Assembler (Neon SQL)
// ---------------------------------------------------------------------------

export async function fetchProjectCopilotContext(projectId: string): Promise<ProjectCopilotContext | null> {
  const sql = getDb();

  // 1.1 Projeto e Cliente
  const projRows = await sql.query(
    `SELECT p.id, p.type, p.status, p.idv_phase, p.current_gate, p.data_limite, p.client_id,
            p.briefing_ai_insight, p.curadoria_ai_insight, p.instagram_ai_insight,
            COALESCE(pr.nome, pr.company_name, 'Cliente Atelier') AS client_name,
            pr.company_name, pr.email AS client_email
     FROM public.projects p
     LEFT JOIN public.profiles pr ON pr.id = p.client_id
     WHERE p.id = $1::uuid
     LIMIT 1`,
    [projectId]
  );

  if (projRows.length === 0) return null;
  const p = projRows[0] as any;

  // 1.2 Dossiê do Briefing IDV (se disponível)
  let brandSnapshot: ProjectCopilotContext['brandSnapshot'] = {
    aiInsight: p.briefing_ai_insight || p.curadoria_ai_insight || p.instagram_ai_insight || null,
  };

  if (p.client_email || p.client_name) {
    const briefRows = await sql.query(
      `SELECT "Tagline", "Proposito", "Diferencial", "Resumo_Publico", "O_Que_Nao_Fazer",
              dados_completos
       FROM public.briefings_identidade_visual
       WHERE LOWER("Email") = LOWER($1) OR LOWER("Nome_Cliente") ILIKE LOWER($2)
       ORDER BY created_at DESC
       LIMIT 1`,
      [p.client_email || '', `%${p.client_name}%`]
    );

    if (briefRows.length > 0) {
      const b = briefRows[0] as any;
      brandSnapshot = {
        slogan: b.Tagline || null,
        purpose: b.Proposito || null,
        differentials: b.Diferencial || null,
        audience: b.Resumo_Publico || null,
        antiPatterns: b.O_Que_Nao_Fazer || null,
        aiInsight: brandSnapshot.aiInsight,
      };
    }
  }

  // 1.3 Ciclo Ativo de Presença/Instagram (se houver)
  let activeCycle: ProjectCopilotContext['activeCycle'] = null;
  const cycleRows = await sql.query(
    `SELECT id, cycle_number, objective, editorial_strategy, pillars
     FROM public.ig_cycles
     WHERE (project_id = $1::uuid OR client_id = $2::uuid)
       AND status IN ('active', 'in_progress', 'planning')
     ORDER BY cycle_number DESC
     LIMIT 1`,
    [projectId, p.client_id || '00000000-0000-0000-0000-000000000000']
  );

  if (cycleRows.length > 0) {
    const c = cycleRows[0] as any;
    let pillars: string[] = [];
    if (Array.isArray(c.pillars)) {
      pillars = c.pillars.map((item: any) => typeof item === 'string' ? item : item.name || item.titulo || String(item));
    }
    activeCycle = {
      id: c.id,
      cycleNumber: c.cycle_number,
      objective: c.objective || null,
      editorialStrategy: c.editorial_strategy || null,
      pillars,
    };
  }

  // 1.4 Membros da Equipe Ativos
  const memberRows = await sql.query(
    `SELECT pr.id, pr.nome, pr.role
     FROM public.profiles pr
     JOIN public.tessera_memberships tm ON tm.user_id = pr.id
     WHERE tm.is_active = TRUE
     ORDER BY pr.nome ASC`
  );
  const teamMembers = memberRows.map((m: any) => ({
    id: m.id,
    nome: m.nome || 'Membro',
    role: m.role,
  }));

  // 1.5 Regras de Roteamento (routing_rules)
  const ruleRows = await sql.query(
    `SELECT rr.task_type, rr.assignee_id, pr.nome AS assignee_name
     FROM public.routing_rules rr
     JOIN public.profiles pr ON pr.id = rr.assignee_id
     WHERE rr.project_id IS NULL OR rr.project_id = $1::uuid`,
    [projectId]
  );
  const routingRules: Record<string, { assigneeId: string; assigneeName: string }> = {};
  for (const r of ruleRows as any[]) {
    routingRules[r.task_type.toLowerCase()] = {
      assigneeId: r.assignee_id,
      assigneeName: r.assignee_name,
    };
  }

  // 1.6 Reference Class Histórica (P50 e P85 reais do estúdio)
  const refRows = await sql.query(
    `SELECT type,
            ROUND(PERCENTILE_CONT(0.50) WITHIN GROUP (ORDER BY COALESCE(NULLIF(actual_minutes, 0), estimate_minutes, 45))::numeric, 0) AS p50,
            ROUND(PERCENTILE_CONT(0.85) WITHIN GROUP (ORDER BY COALESCE(NULLIF(actual_minutes, 0), estimate_minutes, 60))::numeric, 0) AS p85
     FROM public.tessera_work_items
     WHERE status_id = 'done'
     GROUP BY type`
  );
  const referenceClassEstimates: Record<string, { p50: number; p85: number }> = {
    design: { p50: 30, p85: 60 },
    video: { p50: 30, p85: 60 },
    copy: { p50: 20, p85: 45 },
    setup: { p50: 15, p85: 45 },
    reuniao: { p50: 45, p85: 60 },
    planning: { p50: 40, p85: 65 },
    captacao: { p50: 60, p85: 120 },
    gate: { p50: 15, p85: 30 },
  };
  for (const row of refRows as any[]) {
    if (row.type) {
      referenceClassEstimates[row.type.toLowerCase()] = {
        p50: Number(row.p50) || 30,
        p85: Number(row.p85) || 60,
      };
    }
  }

  return {
    project: {
      id: p.id,
      name: p.client_name,
      type: p.type,
      status: p.status,
      idv_phase: p.idv_phase,
      current_gate: p.current_gate,
      deadline: p.data_limite,
      client_id: p.client_id,
      client_name: p.client_name,
      client_company: p.company_name,
    },
    brandSnapshot,
    activeCycle,
    routingRules,
    teamMembers,
    referenceClassEstimates,
  };
}

// ---------------------------------------------------------------------------
// 2. Decomposição com Gemini (ou Heurística de Fallback)
// ---------------------------------------------------------------------------

export async function decomposeMeetingNotes(
  context: ProjectCopilotContext,
  rawNotes: string
): Promise<{ items: ProposedWorkItem[]; brandContextSummary: string }> {
  const brandContextSummary = [
    `Cliente: ${context.project.client_name} (${context.project.type})`,
    context.project.idv_phase ? `Fase IDV: ${context.project.idv_phase}` : null,
    context.brandSnapshot.slogan ? `Tagline: "${context.brandSnapshot.slogan}"` : null,
    context.brandSnapshot.differentials ? `Diferencial: ${context.brandSnapshot.differentials}` : null,
    context.activeCycle ? `Ciclo Atual #${context.activeCycle.cycleNumber}: ${context.activeCycle.objective || 'Em andamento'}` : null,
  ].filter(Boolean).join(' • ');

  const apiKey = process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY_BRIEFING || '';

  if (apiKey && rawNotes.trim().length > 10) {
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({
        model: 'gemini-2.5-flash',
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
        },
      });

      const memberMapText = context.teamMembers
        .map(m => `- ${m.nome} (ID: "${m.id}", Papel: ${m.role})`)
        .join('\n');

      const routingText = Object.entries(context.routingRules)
        .map(([type, r]) => `- tipo "${type}": preferencialmente ${r.assigneeName} (ID: "${r.assigneeId}")`)
        .join('\n');

      const refText = Object.entries(context.referenceClassEstimates)
        .map(([type, est]) => `- "${type}": P50 = ${est.p50}min, P85 = ${est.p85}min`)
        .join('\n');

      const prompt = `
Você é o Copiloto Operacional de Alta Performance do Atelier (Tessera OS).
Sua missão é transformar notas de reunião, transcrições de áudio do WhatsApp ou solicitações de briefing em um pacote de demandas operacionais acionáveis, precisas e objetivas.

CONTEXTO REAL DO CLIENTE:
- Nome: ${context.project.client_name}
- Tipo de Contrato: ${context.project.type}
- Fase Atual: ${context.project.idv_phase || 'Operação Regular'}
- Propósito/Diferencial: ${context.brandSnapshot.purpose || context.brandSnapshot.differentials || 'Não especificado'}
- O Que NÃO Fazer (Anti-patterns): ${context.brandSnapshot.antiPatterns || 'Nenhum'}
- Ciclo IG: ${context.activeCycle?.objective || 'N/A'} (Pilares: ${context.activeCycle?.pillars?.join(', ') || 'Geral'})

MEMBROS DA EQUIPE DISPONÍVEIS:
${memberMapText}

REGRAS DE ROTEAMENTO DO ESTÚDIO:
${routingText}

ESTIMATIVAS DE REFERÊNCIA HISTÓRICA DO ESTÚDIO (Reference Class Forecasting - P50/P85):
${refText}

NOTAS / BRIEFING RECEBIDO:
"""
${rawNotes}
"""

INSTRUÇÕES OBRIGATÓRIAS:
1. Decomponha em 2 a 8 demandas atômicas e claras.
2. Cada demanda deve ter um verbo de ação claro no título (ex: "Criar Carrossel...", "Revisar Copy...", "Agendar Gravação...").
3. Use apenas os tipos válidos do estúdio: "design", "video", "copy", "setup", "reuniao", "captacao", "planning", "gate", "deliverable".
4. Defina o estimate_minutes baseado estritamente na Reference Class P50/P85 fornecida (NUNCA invente 300 minutos ou 2 minutos).
5. Defina day_offset (dias a partir de hoje: 0 = hoje, 1 = amanhã, 2 = D+2 dias úteis, etc.) distribuindo a carga de forma equilibrada.
6. Atribua o suggested_owner_id usando os IDs dos membros informados acima conforme as regras de roteamento (ex: design para designer, vídeo para editor).
7. Marque client_visible: true APENAS se for uma entrega que o cliente precisa aprovar no Cockpit/Curadoria (ex: carrossel final, roteiro aprovado). Se for setup/tarefa interna, use false.
8. Critérios de Aceite (acceptance_criteria): descreva em 1-2 frases o que o revisor do Atelier deve verificar antes de aprovar.

Retorne EXATAMENTE este JSON:
{
  "items": [
    {
      "title": "string",
      "type": "design | video | copy | setup | reuniao | captacao | planning | gate",
      "description": "string",
      "acceptance_criteria": "string",
      "estimate_minutes": number,
      "day_offset": number,
      "suggested_owner_id": "string UUID ou null",
      "client_visible": boolean,
      "priority": "low | medium | high | urgent"
    }
  ]
}
`;

      const result = await model.generateContent(prompt);
      const text = result.response.text();
      const parsed = JSON.parse(text);

      if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
        const validatedItems: ProposedWorkItem[] = parsed.items.map((it: any) => {
          const type = (it.type || 'design').toLowerCase();
          const ref = context.referenceClassEstimates[type] || { p50: 30, p85: 60 };
          const owner = context.teamMembers.find(m => m.id === it.suggested_owner_id);

          return {
            title: String(it.title || 'Nova Demanda').trim(),
            type,
            description: String(it.description || '').trim(),
            acceptance_criteria: String(it.acceptance_criteria || 'Revisão padrão de qualidade Atelier.').trim(),
            estimate_minutes: Math.max(10, Math.min(240, Number(it.estimate_minutes) || ref.p50)),
            day_offset: Math.max(0, Math.min(14, Number(it.day_offset) || 1)),
            suggested_owner_id: owner?.id || context.routingRules[type]?.assigneeId || null,
            suggested_owner_name: owner?.nome || context.routingRules[type]?.assigneeName || null,
            client_visible: Boolean(it.client_visible),
            priority: ['low', 'medium', 'high', 'urgent'].includes(it.priority) ? it.priority : 'medium',
          };
        });

        return { items: validatedItems, brandContextSummary };
      }
    } catch (err) {
      console.warn('[tesseraCopilot] Gemini API error, falling back to heuristic decomposer:', err);
    }
  }

  // Fallback Heurístico Robusto (garante que nunca trava mesmo sem internet ou sem chave)
  const items = heuristicDecompose(context, rawNotes);
  return { items, brandContextSummary };
}

function heuristicDecompose(context: ProjectCopilotContext, notes: string): ProposedWorkItem[] {
  const lines = notes.split('\n').map(l => l.trim()).filter(l => l.length > 5);
  const items: ProposedWorkItem[] = [];

  const defaultAssignee = (type: string) => {
    return context.routingRules[type]?.assigneeId || (context.teamMembers.length > 0 ? context.teamMembers[0].id : null);
  };
  const defaultAssigneeName = (type: string) => {
    return context.routingRules[type]?.assigneeName || (context.teamMembers.length > 0 ? context.teamMembers[0].nome : null);
  };

  let dayOffset = 0;
  for (const line of lines) {
    const cleanLine = line.replace(/^[-*•\d.)\s]+/, '');
    const lower = cleanLine.toLowerCase();

    let type = 'design';
    if (/reuni|alinh|call|conversa/i.test(lower)) type = 'reuniao';
    else if (/v[ií]deo|reels|edi[çc]|corte|motion/i.test(lower)) type = 'video';
    else if (/copy|texto|legenda|roteiro|artigo/i.test(lower)) type = 'copy';
    else if (/planej|grade|calend|pauta/i.test(lower)) type = 'planning';
    else if (/foto|capta|grava|sess[aã]o/i.test(lower)) type = 'captacao';
    else if (/setup|ajuste|config|envio|subir|upload/i.test(lower)) type = 'setup';

    const ref = context.referenceClassEstimates[type] || { p50: 30, p85: 60 };
    const ownerId = defaultAssignee(type);
    const ownerName = defaultAssigneeName(type);

    items.push({
      title: cleanLine.length > 80 ? cleanLine.substring(0, 77) + '...' : cleanLine,
      type,
      description: `Originado de nota do projeto ${context.project.client_name}: "${cleanLine}"`,
      acceptance_criteria: `Verificar conformidade com a identidade visual da marca e requisitos acordados.`,
      estimate_minutes: ref.p50,
      day_offset: dayOffset,
      suggested_owner_id: ownerId,
      suggested_owner_name: ownerName,
      client_visible: type === 'design' || type === 'video',
      priority: 'medium',
    });

    dayOffset = Math.min(dayOffset + 1, 7);
    if (items.length >= 8) break;
  }

  if (items.length === 0) {
    const ref = context.referenceClassEstimates['design'] || { p50: 30, p85: 60 };
    items.push({
      title: `Alinhamento e Entregável: ${context.project.client_name}`,
      type: 'design',
      description: notes || 'Plano de ação derivado de notas de reunião.',
      acceptance_criteria: 'Aprovação visual interna antes do envio.',
      estimate_minutes: ref.p50,
      day_offset: 1,
      suggested_owner_id: defaultAssignee('design'),
      suggested_owner_name: defaultAssigneeName('design'),
      client_visible: true,
      priority: 'medium',
    });
  }

  return items;
}

// ---------------------------------------------------------------------------
// 3. Factual Client Status Brief (Boletim Executivo)
// ---------------------------------------------------------------------------

export async function generateClientStatusBrief(projectId: string): Promise<ClientBriefResult> {
  const sql = getDb();

  // 3.1 Dados do projeto e cliente
  const projRows = await sql.query(
    `SELECT p.id, p.type, p.idv_phase, p.data_limite,
            COALESCE(pr.nome, pr.company_name, 'Cliente Atelier') AS client_name,
            pr.company_name
     FROM public.projects p
     LEFT JOIN public.profiles pr ON pr.id = p.client_id
     WHERE p.id = $1::uuid
     LIMIT 1`,
    [projectId]
  );
  if (projRows.length === 0) {
    throw new Error('Projeto não encontrado para geração de boletim.');
  }
  const proj = projRows[0] as any;

  // 3.2 Entregas concluídas recentemente (últimos 14 dias)
  const completedRows = await sql.query(
    `SELECT w.title, w.completed_at
     FROM public.tessera_work_items w
     WHERE w.project_id = $1::uuid
       AND w.status_id = 'done'
       AND w.completed_at >= NOW() - INTERVAL '14 days'
     ORDER BY w.completed_at DESC
     LIMIT 10`,
    [projectId]
  );
  const completedRecent = completedRows.map((r: any) => ({
    title: r.title,
    completedAt: new Date(r.completed_at).toLocaleDateString('pt-BR'),
  }));

  // 3.3 Demandas em produção agora (in_progress)
  const inProgressRows = await sql.query(
    `SELECT w.title, pr.nome AS owner_name
     FROM public.tessera_work_items w
     LEFT JOIN public.profiles pr ON pr.id = w.owner_id
     WHERE w.project_id = $1::uuid
       AND w.status_id = 'in_progress'
     ORDER BY w.due_at ASC
     LIMIT 5`,
    [projectId]
  );
  const inProgress = inProgressRows.map((r: any) => ({
    title: r.title,
    ownerName: r.owner_name || 'Equipe Atelier',
  }));

  // 3.4 Demandas aguardando aprovação do cliente ou em review
  const awaitingRows = await sql.query(
    `SELECT w.title,
            ROUND(EXTRACT(EPOCH FROM (NOW() - COALESCE(w.updated_at, w.created_at))) / 3600)::int AS waiting_hours
     FROM public.tessera_work_items w
     WHERE w.project_id = $1::uuid
       AND (w.status_id IN ('review', 'blocked') OR (w.client_visible = TRUE AND w.status_id = 'ready'))
     ORDER BY waiting_hours DESC
     LIMIT 5`,
    [projectId]
  );
  const awaitingClient = awaitingRows.map((r: any) => ({
    title: r.title,
    waitingHours: Number(r.waiting_hours) || 0,
  }));

  // 3.5 Total de itens restantes no backlog e cálculo Monte Carlo P85
  const remainingRows = await sql.query(
    `SELECT COUNT(*)::int AS remaining_count
     FROM public.tessera_work_items w
     WHERE w.project_id = $1::uuid
       AND w.status_id NOT IN ('done', 'canceled')`
  );
  const totalRemaining = Number(remainingRows[0]?.remaining_count) || 0;

  // Throughput histórico semanal para Monte Carlo
  const weeklyThroughputRows = await sql.query(
    `SELECT DATE_TRUNC('week', completed_at) AS wk, COUNT(*)::int AS cnt
     FROM public.tessera_work_items
     WHERE status_id = 'done'
       AND completed_at >= NOW() - INTERVAL '12 weeks'
     GROUP BY wk
     ORDER BY wk ASC`
  );
  const weeklySamples = weeklyThroughputRows.map((r: any) => Number(r.cnt)).filter((n: number) => n > 0);
  const forecast = totalRemaining > 0 ? forecastRemainingBacklogDays(totalRemaining, weeklySamples) : { p50Days: 0, p85Days: 0 };
  const p85ForecastDays = forecast.p85Days;

  const facts = {
    projectName: proj.client_name,
    clientName: proj.client_name,
    completedRecent,
    inProgress,
    awaitingClient,
    totalRemaining,
    p85ForecastDays,
  };

  // 3.6 Formatação do Texto com Gemini ou Template Factual
  let briefText = '';
  const apiKey = process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY_BRIEFING || '';

  if (apiKey) {
    try {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({
        model: 'gemini-2.5-flash',
        generationConfig: { temperature: 0.2 },
      });

      const prompt = `
Você é o Gestor de Atendimento de Elite do Atelier.
Escreva um Boletim Executivo de Status para ser enviado via WhatsApp/Sintonia para o cliente: "${proj.client_name}".
O tom deve ser sofisticado, seguro, conciso, respeitoso e 100% ancorado nos fatos reais abaixo (NUNCA invente entregas, datas ou desculpas).

FATOS REAIS AUDITADOS DO SISTEMA:
- Cliente: ${proj.client_name}
- Tipo: ${proj.type}
- Fase IDV: ${proj.idv_phase || 'Operação Regular'}
- Entregas Recentes (Últimos 14 dias): ${completedRecent.length > 0 ? completedRecent.map(c => `• ${c.title} (concluído em ${c.completedAt})`).join('\n  ') : 'Nenhuma entrega fechada nos últimos 14 dias.'}
- Em Produção no Estúdio Agora: ${inProgress.length > 0 ? inProgress.map(i => `• ${i.title} (${i.ownerName})`).join('\n  ') : 'Aguardando início dos próximos itens.'}
- Aguardando Ação/Aprovação do Cliente: ${awaitingClient.length > 0 ? awaitingClient.map(a => `• ${a.title} (aguardando há ~${a.waitingHours}h)`).join('\n  ') : 'Nenhuma pendência com o cliente.'}
- Itens Restantes no Backlog: ${totalRemaining} itens.
- Previsão Probabilística de Conclusão P85 (Monte Carlo): ~${p85ForecastDays} dias corridos.

FORMATO DA MENSAGEM (WhatsApp):
Use formatação elegante para WhatsApp (*negrito*, emojis discretos como 📌, 🚀, ⏳, ✨).
Estrutura:
1. Saudação personalizada com elegância Atelier.
2. 🚀 O que entregamos e avançamos recentemente.
3. 🛠️ O que está na mesa de produção agora.
4. 📌 O que precisamos da sua validação (se houver).
5. 📅 Próximo marco e previsão segura.
6. Fechamento cordial.
`;

      const res = await model.generateContent(prompt);
      briefText = res.response.text().trim();
    } catch (err) {
      console.warn('[tesseraCopilot] Error generating brief with Gemini:', err);
    }
  }

  if (!briefText) {
    // Template Factual Seguro
    const entregasStr = completedRecent.length > 0
      ? completedRecent.map(c => `• *${c.title}* (concluído em ${c.completedAt})`).join('\n')
      : '• Etapas preliminares em andamento.';

    const producaoStr = inProgress.length > 0
      ? inProgress.map(i => `• *${i.title}* (${i.ownerName})`).join('\n')
      : '• Próximas esteiras sendo preparadas.';

    const pendenciasStr = awaitingClient.length > 0
      ? awaitingClient.map(a => `• *${a.title}* (disponível para sua revisão)`).join('\n')
      : '• Nenhuma ação necessária da sua parte no momento.';

    briefText = `Olá, *${proj.client_name}*! Tudo bem?

Seguimos com o acompanhamento do seu projeto aqui no Atelier. Segue o nosso boletim executivo de status:

🚀 *Entregas & Avanços Recentes:*
${entregasStr}

🛠️ *Em Produção no Estúdio Agora:*
${producaoStr}

📌 *Aguardando sua Validação:*
${pendenciasStr}

📅 *Previsão & Próximos Passos:*
Temos *${totalRemaining}* etapas no cronograma com previsão P85 de conclusão em aproximadamente *${p85ForecastDays} dias*.

Qualquer dúvida, estamos à disposição!
_Equipe Atelier_`;
  }

  return { briefText, facts };
}

// ---------------------------------------------------------------------------
// 4. Batch Commit Transacional de Demandas Propostas
// ---------------------------------------------------------------------------

export async function commitProposedItems(
  projectId: string,
  items: ProposedWorkItem[],
  actor: { id: string; role: string }
): Promise<{ createdCount: number; createdIds: string[] }> {
  const sql = getDb();

  // Obter organização padrão
  const orgRows = await sql.query(`SELECT id FROM public.tessera_organizations LIMIT 1`);
  const orgId = (orgRows[0] as any)?.id || '00000000-0000-0000-0000-000000000001';

  const createdIds: string[] = [];

  for (const item of items) {
    const statusId = item.suggested_owner_id ? 'ready' : 'inbox';
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + (item.day_offset || 1));
    dueDate.setHours(18, 0, 0, 0);

    const internalDueDate = new Date(dueDate);
    internalDueDate.setDate(internalDueDate.getDate() - 1);

    const res = await sql.query(
      `WITH created AS (
         INSERT INTO public.tessera_work_items (
           organization_id, project_id, type, title, description,
           status_id, priority, owner_id, created_by,
           start_at, due_at, internal_due_at, estimate_minutes,
           acceptance_criteria, client_visible, metadata
         ) VALUES (
           $1::uuid, $2::uuid, $3::text, $4::text, $5::text,
           $6::text, $7::text, $8::uuid, $9::uuid,
           NOW(), $10::timestamptz, $11::timestamptz, $12::int,
           $13::text, $14::boolean, $15::jsonb
         ) RETURNING id, organization_id, status_id
       ),
       hist AS (
         INSERT INTO public.tessera_status_history (work_item_id, from_status, to_status, changed_by, reason, duration_seconds)
         SELECT id, NULL, status_id, $9::uuid, 'Criado via Copiloto Tessera (Decomposição IA)', 0 FROM created
       ),
       aud AS (
         INSERT INTO public.tessera_audit_events (organization_id, entity_type, entity_id, action, actor_id, changes)
         SELECT organization_id, 'work_item', id, 'copilot_decompose_create', $9::uuid,
                jsonb_build_object('title', $4::text, 'type', $3::text, 'priority', $7::text)
           FROM created
       )
       SELECT id FROM created`,
      [
        orgId,
        projectId,
        item.type,
        item.title,
        item.description || null,
        statusId,
        item.priority || 'medium',
        item.suggested_owner_id || null,
        actor.id,
        dueDate.toISOString(),
        internalDueDate.toISOString(),
        item.estimate_minutes || 45,
        item.acceptance_criteria || null,
        Boolean(item.client_visible),
        JSON.stringify({ source: 'tessera_copilot', created_at: new Date().toISOString() }),
      ]
    );

    const id = (res[0] as any)?.id;
    if (id) createdIds.push(id);
  }

  return { createdCount: createdIds.length, createdIds };
}
