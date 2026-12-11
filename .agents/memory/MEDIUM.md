# Memoria de Medio Prazo (Ciclo, Sprints & Dividas)
<!-- Teto rigoroso: 60 linhas | Poda obrigatoria: mantenha apenas os ultimos 5-8 marcos -->

## 1. Foco do Ciclo Atual
- Homogeneizacao *Editorial Luxury Monograph* concluida em `/cockpit`, `/admin/gerenciamento` (Presenca) e `/admin/clientes` (CRM 360°, Rentabilidade, Avulsos, Campanhas & Tags Automaticas); proximo foco: commits atomicos da onda atual em `main`, migrations `016`/`017` no Neon e homogeneizacao de `/admin/projetos` (Studio Veronna IDV).

## 2. Marcos e Sprints Concluidos Recentemente
- [Tessera Fase 4 & Convergencia] Snapshots diarios (`015`), cache TTL 60s, `operationalSnapshot.ts`, fatiamento `<300L` e telemetria `capture_quality`.
- [Planejamento Editorial & Roteamento PS1-PS3] Migration `016`, `EditorialPlanningTab`, trava Presenca (IG) vs Studio Veronna (IDV) e roteamento por formato no Tessera.
- [Cockpit Monografia Editorial (`ebeee0f`)] `cockpit/page.tsx` `2.912L` -> `45L` (+16 modulos `<300L`), `CockpitCreativeLightbox`, UI otimista e ponte reversa `clientDecisionBridge.ts`.
- [Presenca Homogeneizado (`2b01c5f` + refinamento)] `PresencaDashboard.tsx` `1.162L` -> `188L`, `<TaskDrawer />` nativo, `pieceLifecycleService.ts`, widget de ciclo em 3 camadas com `Pre-Vigencia` UTC e gate `synthesisEligibility.ts`.
- [CycleEngine Alinhado ao Tessera] Aposentados placeholders `Post 1..N` / `Reels 1..N` em `CycleEngine.generateCycleDemands`; gerados apenas os 4 marcos de governanca espelhados em `tessera_work_items`.
- [CRM 360° & Tags Globais Automaticas (`/admin/clientes`)] Hub *Editorial Monograph* (`Carteira`, `Rentabilidade & Horas`, `Demandas Avulsas`, `Campanhas & Tags`, Dossie `[clientId]` com PDF vetorial `@react-pdf/renderer`, Cadastro universal de conta/produtos/roteamento, alertas de Briefing pendente, 6 Publicos Inteligentes estilo ActiveCampaign e motor `clientAutoTags.ts` com 8 regras automaticas + `source`/`suppressions` para preservar overrides manuais).

## 3. Dividas Tecnicas Abertas (Priorizadas)
1. Gravar commits atomicos no working tree atual (refinamento Presenca/CycleEngine + rebuild completo de `/admin/clientes`) e aplicar migrations `016_editorial_planning.sql` e `017_crm_tags_and_campaigns.sql` no Neon via `npm run db:migrate`.
2. Homogeneizar `/admin/projetos` (`~1.550L`, Studio Veronna IDV) no padrao *Editorial Monograph* + sync reverso com `tessera_work_items`, aposentando `VisualFlow.tsx` e `GlobalCalendar.tsx` legados.
3. Remover fallback sintetico (`1420` seguidores / `4.2%`) em `GET /api/sync-instagram` para alinhar o `InstagramTelemetryDrawer` do Cockpit a trava de dados reais.
4. Refatorar arquivos do CRM acima do teto alvo de 300L (`clientCampaignService.ts` ~510L, `ClientTagsManagerModal.tsx` ~391L, `campanhas/page.tsx` ~415L) e monolitos externos (`CommandCenterView.tsx`, `admin/motion-studio/page.tsx`, `comunidade/page.tsx`, `admin/page.tsx`).
5. Acompanhar acumulo de `actual_minutes` reais (>=30 entregas) para liberar `prediction_ready` no Tessera.

## 4. Licoes Aprendidas & Bugs Recorrentes Resolvidos
- Datas `DATE` (`YYYY-MM-DD`) do Postgres devem ser parseadas em UTC puro (`toUtcMidnightMs`) para nao recuarem 1 dia em `UTC-3`.
- Auto-tagging sem rastrear `source` (`auto` | `manual`) e tabela de `suppressions` sobrescreve remocoes/adicoes manuais no sync seguinte; diff explicito + supressao resolve definitivamente.
- URLs assinadas do CDN do Instagram (`scontent-*.cdninstagram.com`) expiram com `403`: sempre rotear pelo proxy interno `/api/proxy-image` com fallback para iniciais reais da marca (`ClientAvatar.tsx`).
- Nunca usar classes dinamicas interpoladas do Tailwind (`lg:grid-cols-${n}`): mapear classes literais completas para o scanner JIT.
