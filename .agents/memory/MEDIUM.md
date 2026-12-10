# Memoria de Medio Prazo (Ciclo, Sprints & Dividas)
<!-- Teto rigoroso: 60 linhas | Poda obrigatoria: mantenha apenas os ultimos 5-8 marcos -->

## 1. Foco do Ciclo Atual
- Central de Operacoes do Tessera (Fases 0-4) concluida, leituras convergidas (`operationalSnapshot.ts`), `tesseraIntelligence.ts` e `TaskDrawer.tsx` fatiados e captura real de `actual_minutes` habilitada; proximo passo: validacao visual em localhost, commit atomico e fatiamento de `productivity/page.tsx`.

## 2. Marcos e Sprints Concluidos Recentemente
- [Tessera Fase 2 + Pilares] Aprovacao/rejeicao com simulacao antes/depois, lembrete anti-spam 12h, `MemberWorkProfileModal` (`014`), roteamento com trava, `/tessera/workload`, visoes Projeto/Cliente/Colaborador, lexico simples e PDF 3 paginas.
- [Tessera Fase 3] Previsao de duracao (Ridge log-escala + conformal P50/P85) e risco (logistica L2), backtest temporal 75/25 sem leakage, gate de publicacao e previa em Nova Demanda.
- [Hardening Pre-Fase 4] Escritas concorrentes do `AtelierPMEngine` aposentadas (delegando `getOptimalAssignee` para `/api/tessera/operations/route-preview`), `Roboto` migrado para `next/font/local`, `013`/`014` aplicadas no Neon e commits atomicos criados.
- [Tessera Fase 4] Snapshots diarios de backtest (`015_tessera_governance_snapshots.sql`), cache TTL 60s, telemetria de aceitacao agregada no estudio (`OperationalGovernanceCard` + PDF) e testes HTTP de `/api/tessera/operations/*`.
- [Tessera Convergencia & Fatiamento] `operationalSnapshot.ts` unificou leituras de equipe/projetos entre `operationalDesk.ts` e `intelligenceDashboard.ts`; `tesseraIntelligence.ts` (`1.671L`→`12L` barrel) e `TaskDrawer.tsx` (`1.487L`→`196L` shell) fatiados; fechamento de sessao + `CompletionDurationModal` habilitados para `actual_minutes` reais.

## 3. Dividas Tecnicas Abertas (Priorizadas)
1. Fatiar `frontend/src/app/tessera/productivity/page.tsx` (`1.268L`), `CommandCenterView.tsx` (`~615L`) e podar os 2 modulos recem-extraidos acima de `300L` (`TaskDrawerOverviewTab.tsx` `337L`, `useTaskDrawerState.ts` `316L`), alem dos monolitos gerais (`admin/motion-studio/page.tsx` `7.151L`, `cockpit/page.tsx` `3.363L`, etc.).
2. Avaliar aposentadoria gradual dos helpers legados restantes em `AtelierPMEngine` (Grupo B: `prioritizeDailyTriage`, `unlockDependencies`, `syncTaskContent`) conforme migracao para APIs do Tessera/Presenca.
3. Acompanhar adocao do registro de `actual_minutes` reais (>=30 entregas) via Focus/prompt de conclusao para sair de `calibrating` -> `published` na previsao estatistica.

## 4. Licoes Aprendidas & Bugs Recorrentes Resolvidos
- Sempre incluir `version` otimista no payload de recomendacoes da API para que `approve` nao falhe na UI.
- Nunca deixar paginas ou motores legados (`AtelierPMEngine`, `/api/cron/engine`, `/api/jtbd/data`) disputarem atribuicoes ou status diretamente sobre `tasks`.
- Manter gate de publicacao preditiva e telemetria estritamente no nivel do estudio (ADR-05) para proteger a equipe contra previsoes artificiais ou rankings punitivos.
- Em `focus/page.tsx`, `board.today` e `board.upcoming` sao `PlanEntry<TesseraWorkItem>[]` (`.item`), enquanto `board.blocked` e `board.waiting` sao `TesseraWorkItem[]`.
