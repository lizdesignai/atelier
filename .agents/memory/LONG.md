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
- [ADR-06] Lexico do Atelier (Tessera, Presenca e CRM) em portugues simples orientado a pessoas comuns.
- [ADR-07] Linguagem visual *Editorial Luxury Monograph* unificada entre `/cockpit`, `/admin/gerenciamento`, `/admin/clientes`, `/admin/projetos` e `/` (Portal IDV): `Awesome Serif`, papel `#FAF7F2`, paleta Studio Veronna (`#142C48` / `#640606` / `#1F513F`), layout no-scroll com scroll interno, UI otimista sem `window.location.reload()`, sync bidirecional com `tessera_work_items` e ocultacao estrita de abas/metricas sem dados reais.
- [ADR-08] CRM `/admin/clientes` e a fonte unica de verdade de contas, tags globais e campanhas (Resend): `crm_client_tags.source` (`auto` | `manual`) + `crm_client_tag_suppressions` garantem distribuicao automatica de tags sem jamais sobrescrever adicoes ou remocoes manuais.
- [ADR-09] Studio Veronna IDV e Portal do Cliente (`/`) operam sobre 7 etapas canonicas (`01 Descoberta` -> `06 Entrega` -> `07 Linkpage` obrigatoria), com entregaveis armazenados em `tessera_work_items.metadata.deliverables` (nunca coluna direta), 7 tarefas internas de capa `9:16` (`Capa Editorial 01..07`) e bastidores em `idv_studio_updates` (`018`).

## 4. Invariantes Inegociaveis
- Estetica autoral e escaneavel (proibido visual generico de IA ou placeholders ficticios `—` / `100%` / `1420` sem amostra real).
- Copy especifica, orientada a mecanismo unico e prova real.
- Nunca expor segredos/chaves de API no codigo, prompts ou logs.
