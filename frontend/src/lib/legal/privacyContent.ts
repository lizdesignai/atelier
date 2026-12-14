// src/lib/legal/privacyContent.ts
// Conteúdo oficial da Política de Privacidade do Atelier — Studio Veronna (LGPD + Google API Policy).

import { LEGAL_SITE_CONFIG, type LegalDocumentData } from './legalTypes';

export const PRIVACY_DOCUMENT: LegalDocumentData = {
  slug: '/privacidade',
  eyebrow: 'Documento Institucional · Privacidade e Dados',
  title: 'Política de',
  titleAccent: 'Privacidade.',
  subtitle:
    'Transparência sobre como coletamos, utilizamos, protegemos e compartilhamos dados pessoais no Atelier — Studio Veronna, em conformidade com a LGPD e políticas de integrações oficiais.',
  normativeBadge: 'LGPD (Lei nº 13.709/2018) · Google API Services User Data Policy',
  summary:
    'Tratamos apenas os dados necessários para autenticação segura, execução de projetos criativos, agendamentos e operação da plataforma em https://www.studioveronna.com.br, sem venda ou monetização de dados pessoais.',
  highlights: [
    {
      label: 'Base Legal',
      value: 'LGPD Integral',
      detail:
        'Tratamento fundamentado em execução de contrato, legítimo interesse, obrigação legal e consentimento.',
    },
    {
      label: 'APIs Google',
      value: 'Uso Limitado',
      detail:
        'Dados de login e calendário usados apenas para acesso e sincronização de disponibilidade solicitada.',
    },
    {
      label: 'Encarregado (DPO)',
      value: 'Canal Direto',
      detail: `Solicitações de acesso, correção ou exclusão via ${LEGAL_SITE_CONFIG.privacyEmail}.`,
    },
  ],
  sections: [
    {
      id: 'controlador-e-escopo',
      number: '01',
      title: 'Controlador e Abrangência desta Política',
      paragraphs: [
        `O ${LEGAL_SITE_CONFIG.brandName}, operador da plataforma ${LEGAL_SITE_CONFIG.platformName} (${LEGAL_SITE_CONFIG.baseUrl}), atua como Controlador dos dados pessoais tratados no ambiente digital de gestão de marcas, identidade visual, agendamentos, entregas e comunidade.`,
        'Esta Política aplica-se a visitantes das páginas públicas, usuários cadastrados no modelo Atelier Aberto, clientes com projetos ativos, colaboradores, prestadores e administradores que utilizam o sistema.',
      ],
    },
    {
      id: 'dados-coletados',
      number: '02',
      title: 'Quais Dados Pessoais Coletamos',
      paragraphs: [
        'Coletamos apenas informações compatíveis com cada jornada de uso dentro da plataforma:',
      ],
      bullets: [
        'Dados de identificação e contato: nome, e-mail, telefone/WhatsApp, foto de perfil, empresa, cargo e, quando necessário para faturamento ou contrato, CPF/CNPJ e endereço.',
        'Dados de autenticação e sessão: identificadores de conta vinculados ao provedor de identidade (como e-mail verificado, identificador Clerk e tokens técnicos de sessão em cookies HttpOnly).',
        'Dados de projeto e relacionamento: respostas de briefings estratégicos, feedbacks, aprovações de artes, arquivos enviados ao cofre digital, mensagens no canal do projeto e registros de participação na Comunidade Vêneto (incluindo sua preferência de privacidade de DMs).',
        'Dados de agenda e calendário conectado: data, horário, modalidade de sessão e, quando autorizado por membro ou administrador, disponibilidade (free/busy) e eventos vinculados ao Google Calendar ou Microsoft 365.',
        'Dados técnicos mínimos: endereço IP, agente de navegador, data/hora de requisições e logs de auditoria operacional necessários para segurança, prevenção a fraudes e rastreabilidade administrativa.',
      ],
    },
    {
      id: 'finalidades-e-bases-legais',
      number: '03',
      title: 'Finalidades e Bases Legais do Tratamento (LGPD)',
      paragraphs: [
        'Cada dado pessoal é tratado com finalidade específica, legítima e amparada nas hipóteses do art. 7º da Lei nº 13.709/2018 (LGPD):',
      ],
      bullets: [
        'Execução de contrato ou procedimentos preliminares: autenticar seu acesso, conduzir projetos de Identidade Visual e Gestão de Marca, registrar aprovações, gerenciar agendamentos e emitir documentos contratuais ou fiscais.',
        'Consentimento do titular: conectar calendários externos via OAuth (Google ou Microsoft), receber comunicações de campanhas opcionais e configurar visibilidade de contatos na comunidade.',
        'Cumprimento de obrigação legal ou regulatória: guarda de notas fiscais, registros financeiros e logs de acesso previstos no Marco Civil da Internet.',
        'Legítimo interesse e proteção ao crédito: segurança da plataforma, prevenção a acessos não autorizados, auditoria interna de operações e suporte ao usuário.',
      ],
    },
    {
      id: 'integracao-google-e-calendarios',
      number: '04',
      title: 'Integração com APIs do Google e Uso Limitado de Dados',
      paragraphs: [
        'Quando você entra utilizando sua conta Google (OAuth via Clerk) ou conecta uma agenda do Google Calendar para sincronização de disponibilidade da equipe/estúdio, solicitamos exclusivamente os escopos mínimos necessários para a funcionalidade escolhida (como identificação básica por e-mail/perfil e leitura/escrita de eventos ou disponibilidade de agenda).',
        'Você pode revogar o acesso da integração de calendário a qualquer momento nas configurações da plataforma ou diretamente nas permissões de segurança da sua conta Google.',
      ],
      callout: {
        title: 'Declaração de Uso Limitado (Google API Services User Data Policy)',
        body: 'O uso e a transferência pelo Atelier — Studio Veronna de informações recebidas das APIs do Google para qualquer outro aplicativo observarão rigorosamente a Política de Dados do Usuário dos Serviços da API do Google (Google API Services User Data Policy), incluindo os requisitos de Uso Limitado (Limited Use). Não vendemos dados obtidos via Google, não os utilizamos para publicidade direcionada e não os empregamos para treinar modelos generalizados de inteligência artificial ou aprendizado de máquina.',
      },
    },
    {
      id: 'compartilhamento-e-operadores',
      number: '05',
      title: 'Compartilhamento com Operadores Essenciais',
      paragraphs: [
        'O Studio Veronna não comercializa, aluga ou cede listas de dados pessoais a terceiros. O compartilhamento ocorre apenas com operadores tecnológicos indispensáveis à operação segura do sistema, sob obrigações contratuais de confidencialidade e segurança:',
      ],
      bullets: [
        'Provedor de autenticação e identidade (Clerk) para login seguro via OTP e provedores sociais OAuth.',
        'Infraestrutura de hospedagem, banco de dados relacional em nuvem e armazenamento seguro de arquivos e mídias do projeto.',
        'Serviço de envio de e-mails transacionais e notificações operacionais (Resend) para entrega de códigos de acesso, avisos de aprovação e lembretes de agenda.',
        'Provedores de calendário conectados mediante autorização expressa (Google Calendar / Microsoft Graph) exclusivamente para sincronização de horários e reservas.',
        'Autoridades públicas ou órgãos competentes, quando houver obrigação legal ou ordem judicial válida.',
      ],
    },
    {
      id: 'cookies-e-sessao',
      number: '06',
      title: 'Cookies, Sessão e Armazenamento Local',
      paragraphs: [
        'Utilizamos cookies estritamente necessários e armazenamento local do navegador com finalidade exclusivamente funcional, sem rastreadores publicitários de terceiros.',
      ],
      bullets: [
        'Cookies de sessão e autenticação (incluindo cookie HttpOnly atelier_session e cookies técnicos do Clerk) para manter sua sessão protegida contra acessos indevidos.',
        'Preferência visual de tema (Light, Dark ou Veronna) salva localmente no navegador para preservar sua escolha editorial entre visitas.',
      ],
    },
    {
      id: 'retencao-e-seguranca',
      number: '07',
      title: 'Armazenamento, Retenção e Medidas de Segurança',
      paragraphs: [
        'Adotamos controles técnicos e administrativos proporcionais à criticidade dos dados, incluindo criptografia em trânsito (HTTPS/TLS), isolamento de permissões por perfil (RBAC), proteção de rotas no servidor, assinatura criptográfica de sessões e trilha de auditoria administrativa.',
        'Os dados são mantidos apenas pelo período necessário para cumprir as finalidades informadas, atender prazos contratuais, preservar histórico de entregas autorais contratadas ou cumprir obrigações fiscais e regulatórias aplicáveis.',
      ],
    },
    {
      id: 'direitos-do-titular',
      number: '08',
      title: 'Seus Direitos como Titular de Dados (Art. 18 da LGPD)',
      paragraphs: [
        'Você pode exercer, a qualquer momento e mediante requisição ao nosso canal de privacidade, os direitos garantidos pela LGPD:',
      ],
      bullets: [
        'Confirmação da existência de tratamento e acesso aos seus dados pessoais mantidos na plataforma.',
        'Correção de dados incompletos, inexatos ou desatualizados diretamente em Configurações ou via solicitação.',
        'Anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desconformidade com a lei.',
        'Revogação de consentimentos concedidos (incluindo integrações de calendário) e informação sobre entidades com as quais houve compartilhamento.',
        'Eliminação de dados pessoais tratados com base no consentimento, ressalvadas as hipóteses legais de guarda obrigatória.',
      ],
    },
    {
      id: 'transferencia-internacional-e-menores',
      number: '09',
      title: 'Transferência Internacional e Dados de Menores',
      paragraphs: [
        'Alguns operadores de infraestrutura em nuvem, autenticação e mensageria transacional utilizados pela plataforma podem processar dados em servidores localizados fora do Brasil, sempre com adoção de salvaguardas contratuais e padrões de segurança compatíveis com a LGPD.',
        'A plataforma Atelier — Studio Veronna é voltada a pessoas maiores de 18 anos e representantes empresariais, não sendo destinada à coleta intencional de dados pessoais de crianças ou adolescentes.',
      ],
    },
    {
      id: 'encarregado-e-atualizacoes',
      number: '10',
      title: 'Encarregado (DPO) e Atualizações desta Política',
      paragraphs: [
        `Para exercer direitos previstos na LGPD, esclarecer dúvidas sobre esta Política ou reportar incidentes de privacidade, entre em contato com o Encarregado pelo Tratamento de Dados Pessoais pelo e-mail ${LEGAL_SITE_CONFIG.privacyEmail} ou pelo canal geral ${LEGAL_SITE_CONFIG.contactEmail}.`,
        'Esta Política de Privacidade poderá ser atualizada para acompanhar melhorias na plataforma ou alterações normativas, mantendo-se sempre acessível publicamente neste endereço com indicação da data da última revisão.',
      ],
    },
  ],
};
