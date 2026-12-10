# Inteligencia Organica & Critica do Projeto
<!-- Teto rigoroso: 70 linhas | Sem elogios vazios; calibrado por @project-pulse -->

## 1. Coerencia Produto x Codigo
- **Tessera (Fases 0-4):** fonte unica de carga e roteamento no servidor (`ADR-04`), previsao temporal validada sem data leakage (`ADR-05`), telemetria de aceitacao agregada por estudio sem ranking individual e historico diario de backtest persistido em `tessera_forecast_snapshots`.
- **Integracao legada saneada:** `/admin/analytics`, `/admin/jtbd`, `/admin/projetos`, Presenca e Studio Veronna seguem integrados sem escritas concorrentes do `AtelierPMEngine`; novas demandas legadas consultam `/api/tessera/operations/route-preview` e respeitam `hold_for_review`.
- **Dispersao de escopo:** Motion Studio, Comunidade, Booking/Clerk, Cockpit, Financeiro e Tessera ainda dividem o mesmo app Next.js, exigindo fronteiras rigidas por dominio.

## 2. Hotspots, Pontos Cegos & Riscos Silenciosos
- **Monolitos criticos (ADR-01 exige <300L):** `admin/motion-studio/page.tsx` (7.151L), `cockpit/page.tsx` (3.363L), `comunidade/page.tsx` (3.229L), `admin/page.tsx` (2.757L), `lib/motion-studio/svgPipeline.ts` (2.626L), `ProjectsManager.tsx` (2.259L), `admin/analytics/page.tsx` (~1.560L). No Tessera: `tesseraIntelligence.ts` (1.557L), `TaskDrawer.tsx` (1.377L), `productivity/page.tsx` (1.268L), `CommandCenterView.tsx` (~615L).
- **Adocao de apontamento:** previsao estatistica permanece em `calibrating` ate a equipe registrar `actual_minutes` reais (>=30 entregas concluidas) no Focus; o snapshot diario ja registra essa evolucao.
- **Helpers legados restantes (Grupo B):** `AtelierPMEngine` ainda executa `prioritizeDailyTriage` e `unlockDependencies` via proxy client-side em `tasks`; manter observacao para migracao futura ao backend.

## 3. Trade-offs & Dissonancias Abertas
- Consultas paralelas de capacidade/projetos em `tesseraIntelligence.ts` e `operationalDesk.ts` (~375L) ainda devem convergir para reduzir duplicacao de leitura.
- Cache em memoria (TTL 60s) em `operationalForecast.ts` evita re-treino repetido em sessoes quentes de serverless, mas nao e compartilhado entre instancias distintas (aceitavel na escala atual <600 amostras).
- Rotas `/api/tessera/operations/*` agora tem testes unitarios/HTTP com mocks; testes end-to-end contra Neon real ficam para a proxima onda.

## 4. Top 3 Alavancas 80/20
1. **Fatiar os 3 monolitos do Tessera** (`tesseraIntelligence.ts`, `TaskDrawer.tsx`, `productivity/page.tsx`) e convergir leituras com `operationalDesk.ts`.
2. **Validar fluxo completo em localhost** e incentivar registro de tempo real no Focus para destravar publicacao das previsoes (`calibrating` -> `published`).
3. **Migrar Grupo B restante de `AtelierPMEngine`** (`prioritizeDailyTriage`, `unlockDependencies`, `syncTaskContent`) para endpoints tipados do Tessera/Presenca.

## 5. Pulso Atual
- **Coesao/Modularidade:** Alta nos modulos Tessera Fases 0-4 (<290L cada); critica nos monolitos legados.
- **Risco Principal:** divida de modularidade nos monolitos (ate 7.151L) e baixa taxa inicial de `actual_minutes` reais no Focus.
