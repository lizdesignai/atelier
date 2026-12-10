# Memoria de Curto Prazo (Fluxo Imediato)
<!-- Teto rigoroso: 40 linhas | Sobrescreva a cada handoff -->

## Foco Atual
- Convergência operacional, fatiamento de `tesseraIntelligence.ts` e `TaskDrawer.tsx` (ADR-01) e captura de `actual_minutes` concluídos; próximo passo é validação em localhost e fatiamento de `productivity/page.tsx`.

## Feito Nesta Sessao
- Criado `operationalSnapshot.ts` (`157L`) como fonte SQL única de equipe, capacidade planejada, WIP, atrasos (`COALESCE(internal_due_at, due_at) < NOW()`) e projetos ativos, convergindo `operationalDesk.ts` (`254L`) + `operationalDeskRecommendations.ts` (`142L`) e `intelligenceDashboard.ts` (`262L`).
- Fatiado `tesseraIntelligence.ts` (`1.671L` → `12L` barrel) em 7 módulos `<300L`: `intelligenceTypes.ts` (`277L`), `intelligenceEconomics.ts` (`277L`), `intelligenceDashboard.ts` (`262L`), `intelligenceMetrics.ts` (`100L`), `memberCalibration.ts` (`105L`), `timesheetAggregator.ts` (`280L`) e `timesheetBreakdown.ts` (`192L`).
- Destravada captura real de `actual_minutes` (ADR-05): `transitionItem` agora fecha sessões abertas ao mover para `done`/`internal_review` e aceita `actual_minutes` opcional (5–2400 min, sem sobrescrever cronômetro) via `CompletionDurationModal.tsx` (`113L`) em `focus/page.tsx` e `TaskDrawer.tsx`.
- Fatiado `TaskDrawer.tsx` (`1.487L` → `196L` shell) em `drawer/`: `drawerTypes.ts` (`46L`), `useTaskDrawerState.ts` (`316L`), `TaskDrawerHeader.tsx` (`271L`), `TaskDrawerOverviewTab.tsx` (`337L`), `TaskDrawerCollabTabs.tsx` (`153L`) e `TaskDrawerLogTabs.tsx` (`184L`).
- Adicionada suíte `operationalSnapshotParity.test.ts` (3 testes) cobrindo paridade de snapshot e captura de `actual_minutes`.

## Arquivos em Jogo
- `frontend/src/lib/tessera/{operationalSnapshot,operationalDesk,operationalDeskRecommendations,tesseraIntelligence,tesseraItems}.ts`
- `frontend/src/lib/tessera/{intelligenceTypes,intelligenceEconomics,intelligenceDashboard,intelligenceMetrics,memberCalibration,timesheetAggregator,timesheetBreakdown}.ts`
- `frontend/src/app/api/tessera/work-items/[id]/transition/route.ts`
- `frontend/src/app/tessera/focus/page.tsx`
- `frontend/src/components/tessera/{CompletionDurationModal,TaskDrawer}.tsx` e `frontend/src/components/tessera/drawer/*`
- `frontend/src/lib/__tests__/operationalSnapshotParity.test.ts`

## Status de Verificacao
- Vitest (`npm test -- --run`): **27/27 arquivos / 204/204 testes PASS**.
- `verify-fast`: **VERDE (`exit 0`, 103,7s)** — Secret Scan PASS, `tsc --noEmit` PASS (`16,3s`), `next build` PASS (`86,8s`).
- Git: working tree com alterações locais não commitadas sobre `main` (`733b26f`), sem `git push`.

## Proximo Passo Atomico
- Conferir em localhost (`/tessera`, `/tessera/workload`, `/tessera/productivity`, `/tessera/focus` e `TaskDrawer`), revisar/commitar as alterações desta sessão e iniciar o fatiamento de `frontend/src/app/tessera/productivity/page.tsx` (`1.268L`).
