# Memoria de Curto Prazo (Fluxo Imediato)
<!-- Teto rigoroso: 40 linhas | Sobrescreva a cada handoff -->

## Foco Atual
- Validar Fases 2-3 em localhost, decidir `013`/`014` no Neon, neutralizar `AtelierPMEngine` legado + `Roboto` em `layout.tsx` e iniciar Fase 4.

## Feito Nesta Sessao
- Fechamento da Fase 2 + pilares: aprovacao/rejeicao com simulacao antes/depois, lembrete 12h, `MemberWorkProfileModal`, roteamento automatico com trava, `/tessera/workload` unificada, visoes Projeto/Cliente/Colaborador, lexico simples e PDF executivo 3 paginas.
- Fase 3 completa: modelos Ridge/conformal + logistica L2 (`forecastFeatures`, `forecastModels`, `forecastValidation`, `operationalForecast`), APIs `forecast` / `forecast-preview`, `OperationalForecastPanel` e previa em `NewWorkItemModal`.
- `@project-pulse` executado: `INTELLIGENCE.md` calibrado com hotspots reais (monolitos, mega-commits `"."`, conflito `AtelierPMEngine` e bloqueio `Roboto`).

## Arquivos em Jogo
- `frontend/src/lib/tessera/{workProfile,simpleLexicon,operationalPolicy,operationalRouting,operationalInsights,operationalDesk,operationalForecast,forecastFeatures,forecastModels,forecastValidation,tesseraItems,stateMachine}.ts`
- `frontend/src/app/api/tessera/{team/profile,operations/{approve,reject,nudge,route-preview,forecast,forecast-preview}}/route.ts`
- `frontend/src/components/tessera/{OperationalDeskPanel,OperationalSuggestionCard,OperationalForecastPanel,MemberWorkProfileModal,ProjectHealthModal,PortfolioViewsSection,CommandCenterView,NewWorkItemModal,TesseraShell}.tsx`
- `frontend/src/app/tessera/{workload,projects,productivity}/page.tsx`, `frontend/src/components/pdf/OperationalReportPDF.tsx`, `frontend/db/migrations/013..014`

## Status de Verificacao
- Vitest: 6 arquivos / 26 testes PASS (`forecastModels`, `operationalRouting`, `workProfile`, `operationalReadiness`, `operationalDesk`, `tessera_wave1`).
- `tsc --noEmit`: PASS (`0` erros).
- `verify-fast`: Secret Scan PASS, TypeScript PASS; Build FAIL apenas por falha preexistente `next/font` (`Roboto` em `frontend/src/app/layout.tsx`).
- `git diff --check`: PASS (`0`).

## Proximo Passo Atomico
- Testar `/tessera`, `/tessera/workload` e `/tessera/projects` em localhost, confirmar migracoes `013`/`014` e abrir `/plan /grill-me` para neutralizar `AtelierPMEngine` + `Roboto` antes da Fase 4.
