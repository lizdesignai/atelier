# Memoria de Longo Prazo - atelier-v2
<!-- Teto rigoroso: 80 linhas | Atualize apenas em mudancas estruturais definitivas -->

## 1. Identidade e Tese do Produto
- **Projeto:** atelier-v2
- **Nicho / Vertical:** Marketing, Branding & Producao Criativa
- **Proposta de Valor Central:** Sistema de marketing e criacao autoral orientado a posicionamento forte, copy estrategica e entrega de alto padrao visual.

## 2. Arquitetura Raiz
- **Stack:** Frontend Next.js/TypeScript + Neon PostgreSQL + Backend/Automacoes
- **Higiene de Repo:** codigo separado de dados/caches/builds (ver `.antigravityignore`).

## 3. Decisoes Arquiteturais Definitivas (ADRs)
- [ADR-01] Modulos e componentes coesos (<300 linhas), contratos tipados na fronteira.
- [ADR-02] Validacao via `verify-fast`; conferencias visuais feitas manualmente em localhost.
- [ADR-03] Chats descartaveis (~100-150 passos) ancorados em `.agents/memory/`.
- [ADR-04] Central de Operacoes (Tessera) e a fonte unica de verdade no servidor para carga, alertas de fluxo, saude de projetos e sugestoes; toda alteracao de atribuicao/prazo exige aprovacao humana ou trava de seguranca auditavel em `tessera_audit_events`.
- [ADR-05] Previsoes estatisticas (Ridge em log-escala + intervalos conformais P50/P85 + logistica L2) exigem validacao temporal estrita sem data leakage (`completed_at ASC`, split 75/25) e gate de publicacao (`prediction_ready && should_publish`); proibido ranking punitivo individual.
- [ADR-06] Lexico do Atelier (Tessera, Gestao de Marca e CRM) em portugues simples orientado a pessoas comuns; o produto recorrente chama-se oficialmente **Gestão de Marca** (mantendo slug legado `presenca` e rota `/admin/gerenciamento` para compatibilidade de banco/links).
- [ADR-07] Linguagem visual *Editorial Luxury Monograph* unificada entre `/cockpit`, `/admin/gerenciamento`, `/admin/clientes`, `/admin/projetos`, `/`, `/admin/analytics`, `/admin/jtbd` (Focus) e chrome global (`AppHeader` + `InstagramClientNavPill`): `Awesome Serif`, triple-theme via variaveis CSS (`Light | Dark | Veronna`), layout no-scroll com scroll interno, UI otimista sem reload, sync bidirecional com `tessera_work_items` e ocultacao estrita de abas/metricas sem dados reais.
- [ADR-08] CRM `/admin/clientes` e a fonte unica de verdade de contas, tags globais e campanhas (Resend): `crm_client_tags.source` (`auto` | `manual`) + `crm_client_tag_suppressions` garantem distribuicao automatica de tags sem jamais sobrescrever adicoes ou remocoes manuais.
- [ADR-09] Studio Veronna IDV e Portal do Cliente (`/`) operam sobre 7 etapas canonicas (`01 Descoberta` -> `06 Entrega` -> `07 Linkpage` obrigatoria), com entregaveis armazenados em `tessera_work_items.metadata.deliverables` (nunca coluna direta), 7 tarefas internas de capa `9:16` (`Capa Editorial 01..07`) e bastidores em `idv_studio_updates` (`018`).
- [ADR-10] Focus (`/admin/jtbd` e `/tessera/focus`) opera em 4 colunas vivas no-scroll (`A Fazer` com execucao ao vivo e gradiente dinamico no card -> `Revisão Interna` -> `Aprovação do Cliente` -> `Concluídas` via `decideReview`/`applyLifecycleSideEffects` + `BroadcastChannel('atelier-ops-sync')`), enquanto `GET /api/auth/activity` computa horas trabalhadas do dia e dias ativos exclusivamente por dias com atividade real executada no banco.
- [ADR-11] Autenticacao unificada via Clerk (`profiles.clerk_user_id` + indice unico `idx_profiles_email_unique` `020`) com revinculo automatico por e-mail verificado preservando `role` entre ambientes, politica **Atelier Aberto** e Agenda do cliente focada em captacao presencial (individual foto/video ocupando apenas o proprio horario + coletiva 10x40min), feriados nacionais bloqueados, tags de captacao em `tessera_memberships.settings.capture` e comprovante PNG Studio Veronna.
- [ADR-12] Tessera opera sob cabecalho unico (`TesseraShell` + `<TesseraSubHeader>` via React Portal, proibido `setState(ReactNode)` em Context), ML continuo embarcado nos fluxos (recalibracao apos transicoes/decisoes, sem widgets isolados de Forecast/Governanca e sem `Decompor com IA` ou `Meu Dia` na gestao), telas no-scroll com scroll interno (`Central`, `Projetos` 5 colunas, `Equipe` RH, `Revisoes`, `Desempenho e Financas`), DNA visual `.tess-card`/`.tess-surface`/`--tess-accent`/`--tess-bordo` sem icones `Sparkles`, e modelo contratual por colaborador em `tessera_memberships.settings.compensation` (`fixed` | `per_demand` | `fixed_plus_client` | `fixed_plus_demand`).
- [ADR-13] Sintonia (`/admin/fio` e `/api/sintonia`) opera integralmente sobre Neon PostgreSQL com indices unicos em `channel_reads (channel_id, user_id)` e `message_reactions` (`021`), RBAC estrito por tipo de canal (`dm` restrita aos participantes, `fio_cliente` apenas `admin`/`gestor`, equipe ativa sem `dismissed`), UI modular triple-theme no-scroll e sincronia via `BroadcastChannel('atelier-sintonia-sync')`.
- [ADR-14] Home (`/home`) e QG da Liziane (`/admin`) seguem arquitetura editorial modular integrada ao Tessera/CRM: Home reune Vitrine vertical Stories, Agenda fisica/digital minimalista (`022`), Proximas Demandas sem degrade com Veronna ao Vivo e Central de Notificacoes com acoes rapidas WhatsApp/PDF (`GET /api/home/forms/export`) restritas a `admin`/`gestor`; QG opera em Master-Detail (`/api/qg/bridge`) com criacao de projeto direto do briefing; encerramento de projetos em `/admin/analytics` usa `POST /api/projects/[id]/{close,reactivate}` e `POST /api/agencies/[id]/{close,reactivate}` preservando clientes e agencias na base.
- [ADR-15] Documentos executivos em PDF (`components/pdf/tessera/`) e evolucoes de UI seguem estritamente diretrizes *Anti-AI Design* e tipografia editorial suica sobre papel algodao (`#FAF7F2`), hierarquia assimetrica alinhada a esquerda, tabelas com filetes finos, sem cartoes/pilulas/badges decorativos, sem gradientes/metricas ficticias e com modulos `<=300` linhas.
- [ADR-16] Sistema **Fórmula de Lançamento** (SLA) opera como produto oficial no CRM/Tessera/Analytics (`formula-lancamento`, `#7C2D12`, migration `023_launch_system.sql` + `ensureLaunchSchema`), contratavel avulso ou adicional (escopos `full_cycle` 00–09 ou 4 blocos, cronogramas 6/8/12 sem), com 1a macrofase em `ready` e seguintes em `inbox` (`launch_phase_locked`) promovidas via gates na Mesa `/admin/lancamentos`, trava `409` de conformidade (CDC/Dec. 7.962/LGPD/CONAR) antes da Fase `08`, motor 8 dimensoes -> 17 arquiteturas e KPIs reais com alerta se `ROAS > 1` e `Margem <= 0`.

## 4. Invariantes Inegociaveis
- Estetica autoral e escaneavel (proibido visual generico de IA ou placeholders ficticios `—` / `100%` / `1420` sem amostra real).
- Copy especifica, orientada a mecanismo unico e prova real.
- Nunca expor segredos/chaves de API no codigo, prompts ou logs.
