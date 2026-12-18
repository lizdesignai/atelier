# Memoria de Curto Prazo (Fluxo Imediato)
<!-- Teto rigoroso: 40 linhas | Sobrescreva a cada handoff -->

## Foco Atual
- Consolidacao do **Sistema Fórmula de Lançamento (SLA)** (pronto e verde no working tree local sobre `31f330c`): validar manualmente em localhost, commitar/pushar, aplicar `022` e `023` em prod e fechar smoke test em `atelier.studioveronna.com.br`.

## Feito Nesta Sessao
- **Schema & Motor SLA (`023_launch_system.sql`, `lib/launch/*`):** 3 tabelas Neon (`launch_blueprints`, `launch_documents`, `launch_kpi_snapshots`), 10 macrofases (`00`–`09`), 17 arquiteturas (6 P1 + 11 P2/P3), 15 docs, gate de conformidade BR (CDC/Dec. 7.962/LGPD/CONAR), motor 8 dimensoes e KPIs reais com alerta `roasMarginWarning`.
- **Gerador Escalonado no Tessera (`launchDemandsService.ts` + `launchWorkItemHelpers.ts`):** cria microetapas das macrofases contratadas (`00` em `ready`, `01`–`09` em `inbox`), promove via gate e injeta anexos idempotentes das arquiteturas.
- **Integracao CRM, Tags, QG & Analytics:** produto `'Fórmula de Lançamento'` avulso ou adicional (`NewProjectModal.tsx`, `SettingsContractsTab.tsx`, `LaunchScopeFields.tsx`), tag auto `formula-lancamento` (`#7C2D12`), badge Tessera e agrupamento por macrofases em `/admin/analytics`.
- **APIs & Mesa `/admin/lancamentos`:** 5 endpoints `/api/launches/**` (trava `409` na Fase `08`), launcher `HeaderAppsPopover.tsx` e 5 abas modulares (`<=279L`) com `TaskDrawer`.
- **Suite & Build:** criados `launchReadinessEngine.test.ts` e `launchDemandsService.test.ts`, ampliados `clientAutoTags.test.ts` e `clientVisualMeta.test.ts`; todos os 26 arquivos novos `<=293L`.

## Arquivos em Jogo
- `frontend/db/migrations/023_launch_system.sql`, `frontend/src/lib/launch/**`, `frontend/src/app/api/launches/**`
- `frontend/src/app/admin/lancamentos/page.tsx`, `frontend/src/components/lancamentos/**`, `frontend/src/components/layout/HeaderAppsPopover.tsx`
- `frontend/src/lib/clients/{clientAccountMutations,clientAutoTags,crmSchema}.ts`, `frontend/src/components/clientes/{NewProjectModal,LaunchScopeFields}.tsx`, `frontend/src/components/clientes/settings/SettingsContractsTab.tsx`, `frontend/src/components/analytics/{analyticsTypes,analyticsGrouping,EntityOperationsPane}.ts*`

## Status de Verificacao
- Git: `main` em `31f330c` com a feature Fórmula de Lançamento inteira modificada/untracked no working tree (ainda **nao commitada/pushada**).
- `cd frontend; npm test` (pos-ultima edicao): **75/75 arquivos, 408/408 testes PASS (8,91s)**.
- `verify-fast` (pos-ultima edicao): **VERDE (172,5s)** — Secret Scan PASS, TypeScript (64,4s) PASS, Build Next.js (107,5s) PASS.

## Proximo Passo Atomico
- Validar `/admin/clientes` e `/admin/lancamentos` em localhost, fazer commit + push, confirmar `022` + `023` + envs Clerk/JWT em producao e iniciar **Agenda anti-overbooking**.
