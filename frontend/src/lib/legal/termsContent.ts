// src/lib/legal/termsContent.ts
// Conteúdo oficial dos Termos de Uso do Atelier — Studio Veronna.

import { LEGAL_SITE_CONFIG, type LegalDocumentData } from './legalTypes';

export const TERMS_DOCUMENT: LegalDocumentData = {
  slug: '/termos',
  eyebrow: 'Documento Institucional · Termos de Uso',
  title: 'Termos e Condições de',
  titleAccent: 'Uso.',
  subtitle:
    'Regras de acesso, utilização, propriedade intelectual, integrações e responsabilidades aplicáveis à plataforma Atelier e aos serviços digitais do Studio Veronna.',
  normativeBadge: 'Marco Civil (Lei nº 12.965/2014) · Código Civil Brasileiro',
  summary:
    'Ao acessar ou utilizar os ambientes digitais do Studio Veronna em https://www.studioveronna.com.br, você concorda com estes Termos de Uso e com a nossa Política de Privacidade.',
  highlights: [
    {
      label: 'Escopo Digital',
      value: 'Atelier & Serviços',
      detail:
        'Acesso a Identidade Visual, Gestão de Marca, Agenda de Sessões, O Mapa e Comunidade Vêneto.',
    },
    {
      label: 'Autoria & Direitos',
      value: 'Proteção Integral',
      detail:
        'Direitos autorais sobre layouts, metodologias, briefings e entregáveis seguem contratos específicos.',
    },
    {
      label: 'Canais Oficiais',
      value: 'Suporte Direto',
      detail: `Atendimento contratual e dúvidas jurídicas via ${LEGAL_SITE_CONFIG.contactEmail}.`,
    },
  ],
  sections: [
    {
      id: 'aceitacao-e-escopo',
      number: '01',
      title: 'Aceitação e Escopo da Plataforma',
      paragraphs: [
        `Estes Termos de Uso regulam a navegação e a utilização da plataforma ${LEGAL_SITE_CONFIG.platformName}, disponibilizada no domínio ${LEGAL_SITE_CONFIG.baseUrl} e subdomínios oficiais vinculados ao ${LEGAL_SITE_CONFIG.brandName}.`,
        'O ambiente reúne fluxos de acompanhamento de Identidade Visual, Gestão de Marca, agendamento de sessões e captações (Agenda), trilhas estratégicas (O Mapa), central de arquivos (Cofre) e espaços de relacionamento profissional (Comunidade Vêneto).',
        'A utilização contínua da plataforma após eventuais atualizações caracteriza ciência e concordância com a versão vigente publicada nesta página.',
      ],
    },
    {
      id: 'cadastro-e-acesso',
      number: '02',
      title: 'Cadastro, Autenticação e Segurança da Conta',
      paragraphs: [
        'O ingresso na plataforma ocorre mediante convite, solicitação de agendamento ou autenticação via código de uso único (OTP) por e-mail e provedores sociais autorizados (como Google, Apple e Microsoft, gerenciados por infraestrutura de identidade dedicada).',
        'O usuário compromete-se a fornecer informações verdadeiras, completas e atualizadas, mantendo o sigilo sobre links de acesso, códigos de verificação e sessões ativas em seus dispositivos.',
      ],
      bullets: [
        'As credenciais de acesso são pessoais e intransferíveis, vedado o compartilhamento com terceiros não autorizados.',
        'Em caso de suspeita de acesso indevido ou comprometimento de conta, o usuário deve notificar imediatamente a equipe pelo canal oficial.',
        'O Studio Veronna reserva-se o direito de exigir verificação adicional (MFA) para perfis administrativos, financeiros ou com acesso a dados sensíveis.',
      ],
    },
    {
      id: 'niveis-de-acesso',
      number: '03',
      title: 'Atelier Aberto e Áreas Contratadas',
      paragraphs: [
        'A plataforma distingue entre recursos de acesso aberto — disponibilizados no modelo Atelier Aberto para visitantes e usuários cadastrados sem produto ativo (como Comunidade, Agenda e O Mapa, conforme elegibilidade) — e módulos exclusivos de clientes com projeto ou plano ativo.',
        'Condições comerciais, cronogramas, valores, número de revisões, escopo de entregáveis e prazos de entrega de projetos específicos são regidos pelo respectivo contrato de prestação de serviços ou proposta comercial formalizada entre as partes.',
        'Em caso de divergência entre estes Termos gerais e cláusulas expressas de contrato bilateral assinado com o cliente, prevalecerão as disposições específicas do contrato firmado.',
      ],
    },
    {
      id: 'propriedade-intelectual',
      number: '04',
      title: 'Propriedade Intelectual e Licenciamento',
      paragraphs: [
        'Todo o código-fonte, arquitetura visual, design system, marcas, logotipos, tipografias licenciadas, fluxos editoriais, textos institucionais e ferramentas do Atelier pertencem exclusivamente ao Studio Veronna ou a seus respectivos licenciantes.',
        'Os entregáveis criativos finais produzidos para clientes contratantes têm sua titularidade ou licença de uso transferida nos exatos termos previstos no contrato comercial após a quitação das obrigações acordadas.',
      ],
      bullets: [
        'É proibido copiar, realizar engenharia reversa, extrair dados de forma automatizada (scraping) ou redistribuir componentes da plataforma sem autorização prévia por escrito.',
        'O usuário garante que textos, imagens, marcas e arquivos enviados por meio de briefings, aprovações ou cofres digitais não violam direitos autorais, marcas registradas ou privacidade de terceiros.',
      ],
    },
    {
      id: 'conduta-e-comunidade',
      number: '05',
      title: 'Conduta na Comunidade Vêneto e Uso Aceitável',
      paragraphs: [
        'Os espaços interativos da plataforma, incluindo publicações, comentários, conexões B2B e mensagens privadas da Comunidade Vêneto, devem ser utilizados com urbanidade, ética profissional e boa-fé.',
      ],
      bullets: [
        'É vedada a publicação de conteúdo ilícito, difamatório, discriminatório, fraudulento, spam comercial não solicitado ou material que exponha dados confidenciais de terceiros.',
        'Cada participante pode configurar suas preferências de privacidade para mensagens diretas (todos, apenas conexões ou ninguém) diretamente no seu perfil.',
        'O Studio Veronna poderá moderar, ocultar ou remover conteúdos e restringir contas que violem estas regras ou comprometam a integridade da comunidade.',
      ],
    },
    {
      id: 'integracoes-e-terceiros',
      number: '06',
      title: 'Integrações Externas e Serviços de Terceiros',
      paragraphs: [
        'A plataforma pode conectar-se a serviços de terceiros mediante autorização explícita do usuário ou da equipe, incluindo Google Calendar, Microsoft 365 / Outlook, provedores de autenticação social e APIs de métricas ou envio de e-mails transacionais.',
        'O funcionamento de integrações externas depende da disponibilidade e das políticas dos respectivos provedores. A autorização de acesso ao calendário pode ser revogada a qualquer momento nas configurações de integração ou diretamente na conta Google/Microsoft do titular.',
        'O tratamento de dados oriundos dessas integrações segue estritamente a nossa Política de Privacidade e as exigências de Uso Limitado das APIs aplicáveis.',
      ],
    },
    {
      id: 'disponibilidade-e-limitacao',
      number: '07',
      title: 'Disponibilidade, Manutenção e Limitação de Responsabilidade',
      paragraphs: [
        'O Studio Veronna emprega boas práticas de engenharia, monitoramento e cópias de segurança para manter o Atelier disponível de forma contínua e segura.',
        'Eventuais interrupções temporárias decorrentes de manutenção programada, atualizações de segurança, falhas de provedores de nuvem ou força maior não caracterizam descumprimento contratual, sem prejuízo dos esforços razoáveis para pronto restabelecimento.',
        'Na máxima extensão permitida pela legislação brasileira, o Studio Veronna não responde por danos indiretos, lucros cessantes decorrentes de indisponibilidade de redes externas ou decisões tomadas pelo usuário sem observância das orientações técnicas acordadas.',
      ],
    },
    {
      id: 'suspensao-e-encerramento',
      number: '08',
      title: 'Suspensão e Encerramento de Acesso',
      paragraphs: [
        'O usuário pode solicitar o encerramento de sua conta ou a revogação de acessos a qualquer momento pelos canais oficiais de atendimento, observadas as obrigações contratuais vigentes e os prazos legais de guarda de documentos fiscais e registros obrigatórios.',
        'O Studio Veronna poderá suspender temporariamente ou encerrar contas em casos de violação grave destes Termos, fraude, tentativa de acesso não autorizado a áreas restritas ou inadimplemento contratual nos termos do contrato aplicável.',
      ],
    },
    {
      id: 'alteracoes-e-foro',
      number: '09',
      title: 'Atualizações, Legislação Aplicável e Foro',
      paragraphs: [
        'Estes Termos podem ser atualizados periodicamente para refletir evoluções funcionais da plataforma, novas integrações ou exigências legais. A data da última revisão constará sempre no topo deste documento.',
        'Estes Termos são regidos pelas leis da República Federativa do Brasil, incluindo o Código Civil, o Marco Civil da Internet (Lei nº 12.965/2014) e, quando cabível, o Código de Defesa do Consumidor.',
        'Para dirimir controvérsias oriundas deste instrumento, fica eleito o foro do domicílio do Studio Veronna no Brasil, ressalvada a competência legal aplicável às relações de consumo.',
      ],
    },
    {
      id: 'contato',
      number: '10',
      title: 'Canais de Atendimento e Contato',
      paragraphs: [
        `Dúvidas sobre estes Termos de Uso, solicitações contratuais ou comunicações formais devem ser enviadas para ${LEGAL_SITE_CONFIG.contactEmail}.`,
        `Questões relacionadas especificamente ao tratamento de dados pessoais e direitos previstos na LGPD podem ser encaminhadas diretamente para ${LEGAL_SITE_CONFIG.privacyEmail}.`,
      ],
    },
  ],
};
