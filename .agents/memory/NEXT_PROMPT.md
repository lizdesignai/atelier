/plan /grill-me

Memória em 3 camadas atualizada em `.agents/memory/` (`LONG.md`, `MEDIUM.md`, `SHORT.md`, `INTELLIGENCE.md`) e ponteiro em `.agents/STATE.md`.

- **Feito nesta sessão:**
  - Convergência de leituras entre `operationalDesk.ts` (`254L`) e `intelligenceDashboard.ts` (`262L`) via `operationalSnapshot.ts` (`157L`, fonte SQL única de equipe, capacidade planejada, WIP, atrasos com `COALESCE(internal_due_at, due_at) < NOW()` e catálogo de projetos) + `operationalDeskRecommendations.ts` (`142L`).
  - Fatiamento de `tesseraIntelligence.ts` (`1.671L` → `12L` barrel) em 7 módulos `<300L` (`intelligenceTypes`, `intelligenceEconomics`, `intelligenceDashboard`, `intelligenceMetrics`, `memberCalibration`, `timesheetAggregator`, `timesheetBreakdown`).
  - Destravada captura real de `actual_minutes` (ADR-05): `transitionItem` fecha sessões abertas ao mover para `done`/`internal_review` e aceita `actual_minutes` opcional (5–2400 min, sem sobrescrever cronômetro) via `CompletionDurationModal.tsx` (`113L`) em `focus/page.tsx` e `TaskDrawer.tsx`.
  - Fatiado `TaskDrawer.tsx` (`1.487L` → `196L` shell) em `frontend/src/components/tessera/drawer/` (`drawerTypes.ts` `46L`, `useTaskDrawerState.ts` `316L`, `TaskDrawerHeader.tsx` `271L`, `TaskDrawerOverviewTab.tsx` `337L`, `TaskDrawerCollabTabs.tsx` `153L`, `TaskDrawerLogTabs.tsx` `184L`).
- **Evidências de verificação:** `npm test -- --run` (Vitest) **27/27 arquivos / 204/204 testes PASS** (incluindo `operationalSnapshotParity.test.ts`); `verify-fast` **VERDE (`exit 0`, 103,7s)** com Secret Scan PASS, `tsc --noEmit` PASS (`16,3s`) e `next build` PASS (`86,8s`).
- **Git & Banco:** alterações locais ainda não commitadas no working tree sobre `main` (`733b26f`), sem `git push`; migrações `001`–`015` aplicadas no Neon.
- **Principal ponto cego:** no Tessera, `frontend/src/app/tessera/productivity/page.tsx` (`1.268L`) e `CommandCenterView.tsx` (`~615L`) ainda violam ADR-01 (`<300L`), além de `TaskDrawerOverviewTab.tsx` (`337L`) e `useTaskDrawerState.ts` (`316L`) passarem ligeiramente do teto; também há risco de viés se os chips do `CompletionDurationModal` substituírem o cronômetro em vez de apenas cobrirem esquecimentos.
- **Próximo passo atômico:** validar manualmente em localhost (`/tessera`, `/tessera/workload`, `/tessera/productivity`, `/tessera/focus` e `TaskDrawer`), organizar os commits atômicos desta sessão em `main` e planejar/executar o fatiamento de `productivity/page.tsx` (`1.268L`).
