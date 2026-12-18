import type {
  LaunchBusinessModel,
  LaunchComplianceItemDef,
  LaunchDocumentDef,
  ReadinessDimensionKey,
} from './launchTypes';

export const LAUNCH_DOCUMENTS_CATALOG: readonly LaunchDocumentDef[] = [
  { docCode: '01', title: '01. Client Intake & Briefing', subtitle: 'Questionário e documentação de entrada.', macrophaseCode: '00' },
  { docCode: '02', title: '02. Launch Readiness Assessment', subtitle: 'Diagnóstico de maturidade, capacidade e prontidão.', macrophaseCode: '00' },
  { docCode: '03', title: '03. Market Intelligence Report', subtitle: 'Pesquisa, concorrentes, público e oportunidades.', macrophaseCode: '01' },
  { docCode: '04', title: '04. Customer Evidence Bank', subtitle: 'Evidências verificáveis, depoimentos, linguagem e objeções.', macrophaseCode: '01' },
  { docCode: '05', title: '05. Offer Blueprint', subtitle: 'Produto, mecanismo único, preço e composição da oferta.', macrophaseCode: '02' },
  { docCode: '06', title: '06. Positioning & Messaging Framework', subtitle: 'Narrativa, Big Idea, mensagens e matriz de provas.', macrophaseCode: '03' },
  { docCode: '07', title: '07. Launch Architecture Blueprint', subtitle: 'Modelo principal, módulos complementares, jornada e funil.', macrophaseCode: '04' },
  { docCode: '08', title: '08. Launch Master Plan', subtitle: 'Cronograma mestre, DACI e dependências críticas.', macrophaseCode: '04' },
  { docCode: '09', title: '09. Campaign Asset Kit', subtitle: 'Páginas, roteiros, anúncios e criativos.', macrophaseCode: '05' },
  { docCode: '10', title: '10. CRM & Automation Specification', subtitle: 'Segmentos por intenção, automações e integrações.', macrophaseCode: '05' },
  { docCode: '11', title: '11. Measurement Framework', subtitle: 'Eventos, UTMs, KPIs e painel analítico.', macrophaseCode: '05' },
  { docCode: '12', title: '12. Launch Operations Manual', subtitle: 'Rotinas de guerra, contingências e comunicação.', macrophaseCode: '07' },
  { docCode: '13', title: '13. Sales Enablement Kit', subtitle: 'Scripts comerciais, propostas, apresentações e FAQ.', macrophaseCode: '08' },
  { docCode: '14', title: '14. Customer Success Playbook', subtitle: 'Onboarding, ativação, entrega, retenção e indicação.', macrophaseCode: '09' },
  { docCode: '15', title: '15. Post-Launch Performance Report', subtitle: 'Resultados financeiros reais, margem, aprendizados e próximo ciclo.', macrophaseCode: '09' },
];

export const LAUNCH_COMPLIANCE_ITEMS: readonly LaunchComplianceItemDef[] = [
  { key: 'no_false_scarcity', group: 'integridade', title: 'Zero Escassez Falsa', rule: 'Vagas, lotes, bônus e prazos anunciados refletem limites reais.' },
  { key: 'no_fake_testimonials', group: 'integridade', title: 'Provas & Depoimentos Reais', rule: 'Nenhum depoimento inventado ou resultado sem contexto rastreável.' },
  { key: 'no_unproven_promises', group: 'integridade', title: 'Promessas com Sustentação', rule: 'Alegações objetivas possuem base factual ou evidência documentada.' },
  { key: 'no_fictitious_pricing', group: 'integridade', title: 'Preço Real (Sem Ancoragem Fictícia)', rule: 'Descontos e condições comparam valores efetivamente praticados.' },
  { key: 'no_manipulative_urgency', group: 'integridade', title: 'Sem Urgência Manipulativa', rule: 'Sem contadores reiniciáveis ou encerramentos falsos.' },
  { key: 'capacity_matched_acquisition', group: 'integridade', title: 'Aquisição Compatível com Capacidade', rule: 'Volume de leads e vendas alinhado à capacidade real de atendimento e entrega.' },
  { key: 'lgpd_consent_controls', group: 'integridade', title: 'Dados Protegidos & Base Legal', rule: 'Captação, CRM e automações operam apenas com base legal e privacidade.' },
  { key: 'cdc_clear_info', group: 'regulatorio_br', title: 'CDC (Arts. 30, 31 e 36)', rule: 'Oferta clara, ostensiva e livre de publicidade enganosa ou abusiva.' },
  { key: 'decree_7962_right_withdrawal', group: 'regulatorio_br', title: 'Decreto 7.962/2013 & CDC Art. 49', rule: 'Identificação do fornecedor, atendimento eletrônico e direito de arrependimento (7 dias) garantidos.' },
  { key: 'anpd_legitimate_interest', group: 'regulatorio_br', title: 'LGPD / ANPD (Legítimo Interesse)', rule: 'Comunicações comerciais respeitam finalidade, necessidade, balanceamento e opt-out simples.' },
  { key: 'conar_2026_influencers_ai', group: 'regulatorio_br', title: 'CONAR 2026 (Influenciadores & IA)', rule: 'Identificação publicitária explícita em parcerias/afiliados e transparência no uso de IA.' },
];

export interface ReadinessDimensionMeta {
  key: ReadinessDimensionKey;
  label: string;
  question: string;
  lowLabel: string;
  highLabel: string;
}

export const READINESS_DIMENSIONS_CATALOG: readonly ReadinessDimensionMeta[] = [
  { key: 'product_maturity', label: 'Maturidade do Produto', question: 'O produto/serviço já existe e resolve um problema comprovado?', lowLabel: '1 · Ideia / protótipo', highLabel: '5 · Consolidado e testado' },
  { key: 'commercial_maturity', label: 'Maturidade Comercial', question: 'Já vende com histórico previsível de conversão e objeções mapeadas?', lowLabel: '1 · Sem vendas prévias', highLabel: '5 · Histórico consistente' },
  { key: 'audience', label: 'Audiência & Base Própria', question: 'Existe lista, comunidade, seguidores ou base de leads aquecida?', lowLabel: '1 · Inexistente', highLabel: '5 · Consolidada e engajada' },
  { key: 'authority', label: 'Autoridade & Provas', question: 'O especialista ou empresa possui credenciais e casos verificáveis?', lowLabel: '1 · Em construção', highLabel: '5 · Referência no segmento' },
  { key: 'offer_complexity', label: 'Complexidade da Oferta', question: 'Quanto o comprador precisa ser educado antes de decidir?', lowLabel: '1 · Compra simples/direta', highLabel: '5 · Venda consultiva complexa' },
  { key: 'ticket_level', label: 'Nível de Ticket', question: 'Qual o patamar financeiro da oferta principal?', lowLabel: '1 · Baixo (entrada)', highLabel: '5 · Alto / contrato enterprise' },
  { key: 'delivery_capacity', label: 'Capacidade de Entrega', question: 'Há equipe, estoque, agenda e suporte para absorver as vendas?', lowLabel: '1 · Gargalo crítico', highLabel: '5 · Estrutura pronta e folgada' },
  { key: 'economics', label: 'Economia & Margem', question: 'A margem permite financiar tráfego, taxas, equipe e CAC?', lowLabel: '1 · Margem apertada / incerta', highLabel: '5 · Unit economics saudável' },
];

export const LAUNCH_BUSINESS_MODELS: Array<{ key: LaunchBusinessModel; label: string }> = [
  { key: 'infoproduto', label: 'Especialista / Infoproduto' },
  { key: 'servico_b2b', label: 'Serviço / Consultoria B2B' },
  { key: 'saas', label: 'Software / SaaS / Plataforma' },
  { key: 'produto_fisico', label: 'Produto Físico / E-commerce' },
  { key: 'comunidade', label: 'Comunidade / Assinatura' },
  { key: 'hibrido', label: 'Operação Híbrida' },
];
