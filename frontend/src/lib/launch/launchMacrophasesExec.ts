import { LAUNCH_MACROPHASES_CORE } from './launchMacrophasesCore';
import {
  LAUNCH_PACKAGE_SCOPES,
  type LaunchMacrophaseCode,
  type LaunchMacrophaseDef,
  type LaunchPackageScope,
} from './launchTypes';

export const LAUNCH_MACROPHASES_EXEC: readonly LaunchMacrophaseDef[] = [
  {
    code: '05',
    title: 'Infraestrutura e Produção',
    subtitle: 'Construir identidade, páginas, checkout, CRM, automações, tracking e kit comercial.',
    mandatory: false,
    passageCriteria: 'Fluxo completo de captura até checkout homologado sem perda de eventos ou inconsistência.',
    progressStart: 0.56,
    progressEnd: 0.72,
    steps: [
      { code: '05.01', title: '05.01 Direção Visual da Campanha', deliverable: 'Sistema visual', workItemType: 'design', estMinutes: 120, clientVisible: true, daciRole: 'designer' },
      { code: '05.02', title: '05.02 Landing Pages de Captura & Aplicação', deliverable: 'Páginas publicadas', workItemType: 'design', estMinutes: 150, clientVisible: true, daciRole: 'dev' },
      { code: '05.03', title: '05.03 Construção da Página de Vendas', deliverable: 'Página de vendas', workItemType: 'design', estMinutes: 180, clientVisible: true, daciRole: 'copywriter' },
      { code: '05.04', title: '05.04 Fluxo de Checkout & Recuperação', deliverable: 'Fluxo de compra', workItemType: 'setup', estMinutes: 90, clientVisible: false, daciRole: 'dev' },
      { code: '05.05', title: '05.05 Configuração de CRM, Tags & Segmentos', deliverable: 'CRM configurado', workItemType: 'setup', estMinutes: 90, clientVisible: false, daciRole: 'dev' },
      { code: '05.06', title: '05.06 Automações de E-mail & WhatsApp', deliverable: 'Fluxos automatizados', workItemType: 'setup', estMinutes: 120, clientVisible: false, daciRole: 'dev' },
      { code: '05.07', title: '05.07 Plano de Tracking, Pixels & UTMs', deliverable: 'Plano de tracking', workItemType: 'setup', estMinutes: 90, clientVisible: false, daciRole: 'data' },
      { code: '05.08', title: '05.08 Produção de Roteiros, Vídeos & Criativos', deliverable: 'Biblioteca de campanha', workItemType: 'video', estMinutes: 180, clientVisible: true, daciRole: 'designer' },
      { code: '05.09', title: '05.09 Kit Comercial, Scripts & Objeções', deliverable: 'Kit comercial', workItemType: 'copy', estMinutes: 90, clientVisible: false, daciRole: 'sales' },
      { code: '05.10', title: '05.10 Homologação Ponta a Ponta', deliverable: 'Checklist aprovado', workItemType: 'aprovacao', estMinutes: 60, clientVisible: true, daciRole: 'pm' },
    ],
  },
  {
    code: '06',
    title: 'Aquisição e Formação de Demanda',
    subtitle: 'Atrair audiência qualificada multicanal, segmentar intenção e nutrir leads.',
    mandatory: false,
    passageCriteria: 'Base de leads captada, classificada por intenção e com canais comparados.',
    progressStart: 0.72,
    progressEnd: 0.82,
    steps: [
      { code: '06.01', title: '06.01 Conteúdo Orgânico de Descoberta', deliverable: 'Calendário editorial', workItemType: 'copy', estMinutes: 90, clientVisible: true, daciRole: 'copywriter' },
      { code: '06.02', title: '06.02 Estrutura de Mídia Paga & Remarketing', deliverable: 'Estrutura de mídia', workItemType: 'management', estMinutes: 120, clientVisible: false, daciRole: 'media' },
      { code: '06.03', title: '06.03 Ativação de Parceiros & Afiliados', deliverable: 'Plano de parcerias', workItemType: 'management', estMinutes: 60, clientVisible: false, daciRole: 'strategist' },
      { code: '06.04', title: '06.04 Plano de Descoberta & Busca (SEO)', deliverable: 'Plano de descoberta', workItemType: 'planning', estMinutes: 60, clientVisible: false, daciRole: 'copywriter' },
      { code: '06.05', title: '06.05 Captação & Geração de Base de Leads', deliverable: 'Base de leads', workItemType: 'management', estMinutes: 90, clientVisible: true, daciRole: 'media' },
      { code: '06.06', title: '06.06 Qualificação & Scoring Comportamental', deliverable: 'Leads classificados', workItemType: 'setup', estMinutes: 60, clientVisible: false, daciRole: 'data' },
      { code: '06.07', title: '06.07 Fluxos de Nutrição por Intenção', deliverable: 'Fluxos de relacionamento', workItemType: 'copy', estMinutes: 60, clientVisible: false, daciRole: 'copywriter' },
      { code: '06.08', title: '06.08 Relatório & Otimização de Aquisição', deliverable: 'Relatório de aquisição', workItemType: 'relatorio', estMinutes: 60, clientVisible: true, daciRole: 'data' },
    ],
  },
  {
    code: '07',
    title: 'Pré-Lançamento e Ativação',
    subtitle: 'Educar, demonstrar valor na prática e preparar a decisão de compra.',
    mandatory: false,
    passageCriteria: 'Audiência entende a solução, objeções mapeadas e ponte comercial construída.',
    progressStart: 0.82,
    progressEnd: 0.9,
    steps: [
      { code: '07.01', title: '07.01 Antecipação & Bastidores', deliverable: 'Sequência de antecipação', workItemType: 'copy', estMinutes: 60, clientVisible: true, daciRole: 'copywriter' },
      { code: '07.02', title: '07.02 Engajamento & Enquetes de Interesse', deliverable: 'Mapa de sinais de interesse', workItemType: 'planning', estMinutes: 45, clientVisible: false, daciRole: 'strategist' },
      { code: '07.03', title: '07.03 Educação 1: Oportunidade & Perspectiva', deliverable: 'Peça educativa 1', workItemType: 'video', estMinutes: 90, clientVisible: true, daciRole: 'copywriter' },
      { code: '07.04', title: '07.04 Educação 2: Método & Transformação', deliverable: 'Peça educativa 2', workItemType: 'video', estMinutes: 90, clientVisible: true, daciRole: 'copywriter' },
      { code: '07.05', title: '07.05 Bloco de Provas & Estudos de Caso', deliverable: 'Dossiê de provas ativo', workItemType: 'design', estMinutes: 60, clientVisible: false, daciRole: 'designer' },
      { code: '07.06', title: '07.06 Experiência Prática (Aula / Desafio / Demo)', deliverable: 'Experiência executada', workItemType: 'reuniao', estMinutes: 120, clientVisible: true, daciRole: 'client' },
      { code: '07.07', title: '07.07 Antecipação da Oferta & Condições', deliverable: 'Comunicação pré-abertura', workItemType: 'copy', estMinutes: 45, clientVisible: false, daciRole: 'copywriter' },
      { code: '07.08', title: '07.08 Qualificação de Alta Intenção', deliverable: 'Lista priorizada comercial', workItemType: 'management', estMinutes: 60, clientVisible: false, daciRole: 'sales' },
    ],
  },
  {
    code: '08',
    title: 'Conversão e Execução Comercial',
    subtitle: 'Abrir oferta conforme conformidade, operar atendimento e fechar vendas.',
    mandatory: false,
    passageCriteria: 'Checklist de conformidade aprovado, vendas fechadas, pagamentos e atribuição conferidos.',
    progressStart: 0.9,
    progressEnd: 0.96,
    steps: [
      { code: '08.01', title: '08.01 Abertura Oficial da Oferta', deliverable: 'Comunicação de abertura', workItemType: 'management', estMinutes: 60, clientVisible: true, daciRole: 'pm' },
      { code: '08.02', title: '08.02 Apresentação de Oferta & Propostas', deliverable: 'Oferta publicada/enviada', workItemType: 'deliverable', estMinutes: 60, clientVisible: true, daciRole: 'sales' },
      { code: '08.03', title: '08.03 Demonstrações, Lives ou Reuniões', deliverable: 'Sessões comerciais', workItemType: 'reuniao', estMinutes: 90, clientVisible: true, daciRole: 'sales' },
      { code: '08.04', title: '08.04 Tratamento Ativo de Objeções (FAQ)', deliverable: 'FAQ e respostas ativas', workItemType: 'copy', estMinutes: 60, clientVisible: false, daciRole: 'copywriter' },
      { code: '08.05', title: '08.05 Atendimento Consultivo (WhatsApp / CRM)', deliverable: 'Atendimento operacional', workItemType: 'management', estMinutes: 120, clientVisible: false, daciRole: 'sales' },
      { code: '08.06', title: '08.06 Recuperação de Carrinho & Follow-up', deliverable: 'Fluxo de recuperação', workItemType: 'management', estMinutes: 90, clientVisible: false, daciRole: 'sales' },
      { code: '08.07', title: '08.07 Encerramento Verdadeiro da Campanha', deliverable: 'Fechamento de janela', workItemType: 'management', estMinutes: 45, clientVisible: true, daciRole: 'pm' },
      { code: '08.08', title: '08.08 Conferência de Pedidos, Contratos & Atribuição', deliverable: 'Fechamento conferido', workItemType: 'relatorio', estMinutes: 60, clientVisible: false, daciRole: 'data' },
    ],
  },
  {
    code: '09',
    title: 'Entrega, Retenção e Crescimento',
    subtitle: 'Ativar compradores, medir margem real, aprender com o ciclo e planejar flywheel.',
    mandatory: true,
    passageCriteria: 'Onboarding concluído, KPIs reais registrados, retrospectiva feita e próximo ciclo definido.',
    progressStart: 0.96,
    progressEnd: 1.0,
    steps: [
      { code: '09.01', title: '09.01 Onboarding & Boas-Vindas ao Comprador', deliverable: 'Customer Success onboarding', workItemType: 'setup', estMinutes: 60, clientVisible: true, daciRole: 'client' },
      { code: '09.02', title: '09.02 Ativação ao Primeiro Valor', deliverable: 'Acompanhamento de ativação', workItemType: 'management', estMinutes: 60, clientVisible: false, daciRole: 'client' },
      { code: '09.03', title: '09.03 Suporte & Garantia de Qualidade', deliverable: 'Rotina de suporte', workItemType: 'management', estMinutes: 45, clientVisible: false, daciRole: 'client' },
      { code: '09.04', title: '09.04 Cumprimento de Escopo & Entrega', deliverable: 'Entrega validada', workItemType: 'deliverable', estMinutes: 60, clientVisible: true, daciRole: 'pm' },
      { code: '09.05', title: '09.05 Coleta de Feedback & Satisfação', deliverable: 'Pesquisa pós-compra', workItemType: 'relatorio', estMinutes: 45, clientVisible: false, daciRole: 'data' },
      { code: '09.06', title: '09.06 Retenção, Renovação & Expansão', deliverable: 'Plano de retenção/LTV', workItemType: 'planning', estMinutes: 60, clientVisible: false, daciRole: 'strategist' },
      { code: '09.07', title: '09.07 Captação de Casos & Indicações Legítimas', deliverable: 'Banco de depoimentos reais', workItemType: 'copy', estMinutes: 60, clientVisible: true, daciRole: 'copywriter' },
      { code: '09.08', title: '09.08 Análise Financeira & Margem Pós-Lançamento', deliverable: 'Relatório pós-lançamento', workItemType: 'relatorio', estMinutes: 90, clientVisible: true, daciRole: 'data' },
      { code: '09.09', title: '09.09 Retrospectiva & Hipóteses Próximo Ciclo', deliverable: 'Ata de retrospectiva', workItemType: 'reuniao', estMinutes: 60, clientVisible: true, daciRole: 'pm' },
      { code: '09.10', title: '09.10 Planejamento de Relançamento / Perpétuo', deliverable: 'Roadmap do próximo ciclo', workItemType: 'planning', estMinutes: 60, clientVisible: true, daciRole: 'strategist' },
    ],
  },
];

export const LAUNCH_MACROPHASES: readonly LaunchMacrophaseDef[] = [
  ...LAUNCH_MACROPHASES_CORE,
  ...LAUNCH_MACROPHASES_EXEC,
];

export function getLaunchMacrophase(code: LaunchMacrophaseCode): LaunchMacrophaseDef | undefined {
  return LAUNCH_MACROPHASES.find((m) => m.code === code);
}

export function getMacrophasesForScope(scope: LaunchPackageScope): readonly LaunchMacrophaseDef[] {
  const allowed = new Set(LAUNCH_PACKAGE_SCOPES[scope]?.macrophases || LAUNCH_PACKAGE_SCOPES.full_cycle.macrophases);
  return LAUNCH_MACROPHASES.filter((m) => allowed.has(m.code));
}
