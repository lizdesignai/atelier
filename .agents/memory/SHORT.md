# Memoria de Curto Prazo (Fluxo Imediato)
<!-- Teto rigoroso: 40 linhas | Sobrescreva a cada handoff -->

## Foco Atual
- Onda de fechamento Tessera + Planejamento Editorial Integrado + Redesign Editorial do Cockpit concluida e validada; proximo passo e validacao manual em localhost (`localhost:3001`), aplicacao da migration `016` e commits atomicos em `main`.

## Feito Nesta Sessao
- **Commits & Fatiamento Tessera (ADR-01/05):** 4 commits atomicos gravados em `main` (`4f6a345`..`676cbf5`); fatiado `tessera/productivity/page.tsx` (`1.327L` → shell + 6 modulos em `components/tessera/productivity/`); podados `TaskDrawerOverviewTab.tsx` e `useTaskDrawerState.ts`; adicionada telemetria `capture_quality` (`completion_prompt` vs `tessera_focus`) em `operationalGovernance.ts` + `OperationalGovernanceCard.tsx`.
- **Planejamento Editorial Integrado (Presenca -> Cockpit -> Tessera):** criada migration `016_editorial_planning.sql` (`ig_editorial_plans`, `ig_editorial_plan_items`) + bootstrap em `schema.ts`; aba `Planejamento` em `/admin/gerenciamento` (`EditorialPlanningTab.tsx`, `EditorialPlanItemModal.tsx`, `EditorialPlanPDF.tsx`, aprovacao -5d, `ExternalLinksInput.tsx` compartilhado).
- **Travas, Roteamento por Tipo & Sync Unico:** `projectFilter.ts` travando Presenca (Instagram) e Studio Veronna (IDV); `operationalRouting.ts` + `workProfile.ts` + `types.ts` roteando por formato (`texto`, `post_estatico`, `carrossel`, `story`, `reel`); `editorialPlanService.ts` + `lifecycleBridge.ts` + `tesseraItems.ts` mantendo fonte unica em `tessera_work_items` ↔ `tasks`/`social_posts`.
- **Cockpit Editorial (Silicon Valley Precision):** criado `InstagramProfileWidget.tsx` (sem tag `Tempo Real`), `CockpitEditorialTimeline.tsx` (Grade/Lista, filtros, meses anteriores), `ClientEditorialPlanCard.tsx` + `ClientEditorialCalendarModal.tsx` e `ClientReadyArtsWidget.tsx` no lugar de *Governança do Ciclo*; corrigido `CycleEngine.ts` para calcular ciclo inicial sem usar `billing_date` mutavel.

## Arquivos em Jogo
- `frontend/db/migrations/016_editorial_planning.sql`
- `frontend/src/lib/presenca/{editorialPlanTypes,editorialPlanService,projectFilter,schema,CycleEngine}.ts`
- `frontend/src/lib/tessera/{operationalRouting,workProfile,types,lifecycleBridge,tesseraItems,operationalGovernance}.ts`
- `frontend/src/components/shared/ExternalLinksInput.tsx`, `frontend/src/components/presenca/planning/*`, `frontend/src/components/cockpit/*`, `frontend/src/components/tessera/productivity/*`
- `frontend/src/app/{cockpit,admin/gerenciamento,admin/projetos,tessera/productivity}/page.tsx`

## Status de Verificacao
- Vitest (`npm test -- --run`): **28/28 arquivos / 207/207 testes PASS** (apos normalizacao de links; pendente re-rodar apos redesign visual do Cockpit).
- `verify-fast`: **VERDE (`exit 0`, 115,6s)** apos a ultima edicao — Secret Scan PASS, `tsc --noEmit` PASS (`11,5s`), `next build` PASS (`103,3s`).
- Git: working tree com alteracoes locais nao commitadas sobre `main` (`676cbf5`), sem `git push`.

## Proximo Passo Atomico
- Conferir em `localhost:3001` (`/admin/gerenciamento`, `/admin/projetos`, `/cockpit` e `/tessera/productivity`), rodar `npm run db:migrate` + `npm test -- --run` e organizar os commits atomicos desta onda em `main`.
