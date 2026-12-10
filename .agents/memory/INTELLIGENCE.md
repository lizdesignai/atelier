# Inteligencia Organica & Critica do Projeto
<!-- Teto rigoroso: 70 linhas | Sem elogios vazios; calibrado por @project-pulse -->

## 1. Coerencia Produto x Codigo
- **Tessera (Fases 0-4 + Convergencia):** fonte SQL unica (`operationalSnapshot.ts`) agora alimenta capacidade planejada, WIP, atrasos e catalogo de projetos tanto no `OperationalDesk` quanto no `intelligenceDashboard`; previsao temporal segue validada sem data leakage (`ADR-05`) e governanca agregada por estudio sem ranking individual.
- **Captura de tempo real:** fechamento automatico de sessoes abertas ao ir para `done`/`internal_review` + `CompletionDurationModal` opcional de 1 clique reduzem o atrito para acumular >=30 amostras reais em `actual_minutes` sem fabricar sessoes sinteticas.
- **Integracao legada saneada:** `/admin/analytics`, `/admin/jtbd`, `/admin/projetos`, Presenca e Studio Veronna seguem integrados sem escritas concorrentes do `AtelierPMEngine`.

## 2. Hotspots, Pontos Cegos & Riscos Silenciosos
- **Monolitos criticos (ADR-01 exige <300L):** fora do nucleo fatiado do Tessera, seguem `admin/motion-studio/page.tsx` (7.151L), `cockpit/page.tsx` (3.363L), `comunidade/page.tsx` (3.229L), `admin/page.tsx` (2.757L), `lib/motion-studio/svgPipeline.ts` (2.626L), `ProjectsManager.tsx` (2.259L), `admin/analytics/page.tsx` (~1.560L). No Tessera restam `productivity/page.tsx` (1.268L) e `CommandCenterView.tsx` (~615L); no `drawer/`, `TaskDrawerOverviewTab.tsx` (337L) e `useTaskDrawerState.ts` (316L) ainda passam ~16-37L do teto.
- **Adocao & qualidade do apontamento:** `CompletionDurationModal` grava `actual_minutes` via `completion_prompt` quando o item estava em `0m`; se a equipe usar estimativas arredondadas em excesso nos chips rapidos em vez do cronometro, o erro de calibracao do Ridge pode ficar artificialmente baixo para "chutes" e distorcer o P50/P85 real.
- **Helpers legados restantes (Grupo B):** `AtelierPMEngine` ainda executa `prioritizeDailyTriage` e `unlockDependencies` via proxy client-side em `tasks`.

## 3. Trade-offs & Dissonancias Abertas
- `tesseraIntelligence.ts` virou um barrel de 12L mantendo compatibilidade de imports; os callers atuais podem migrar gradualmente para os modulos especificos (`intelligenceDashboard`, `memberCalibration`, `timesheetBreakdown`) em refactors futuros.
- Cache em memoria (TTL 60s) em `operationalForecast.ts` nao e compartilhado entre instancias serverless distintas (aceitavel na escala atual <600 amostras).
- Rotas `/api/tessera/operations/*` e `transitionItem`/`operationalSnapshot` tem testes unitarios com mocks; testes end-to-end contra Neon real seguem pendentes.

## 4. Top 3 Alavancas 80/20
1. **Fatiar `productivity/page.tsx` (`1.268L`)** (e ajustar `TaskDrawerOverviewTab.tsx` / `useTaskDrawerState.ts` abaixo de `300L`) para fechar a divida ADR-01 dentro do Tessera.
2. **Validar fluxo completo em localhost e commitar** a onda atual de convergencia + fatiamento em commits atomicos no `main`.
3. **Migrar Grupo B restante de `AtelierPMEngine`** (`prioritizeDailyTriage`, `unlockDependencies`, `syncTaskContent`) para endpoints tipados do Tessera/Presenca.

## 5. Pulso Atual
- **Coesao/Modularidade:** Alta nos modulos `lib/tessera/` (`12L`–`280L`) e `TaskDrawer` shell (`196L`); pendente apenas `productivity/page.tsx` (`1.268L`) no Tessera e monolitos legados externos.
- **Risco Principal:** `working tree` local ainda sem commit apos 2 fatiamentos grandes, e risco de vies nos chips rapidos se substituirem o cronometro em vez de apenas cobrirem esquecimentos.
