# Memoria de Curto Prazo (Fluxo Imediato)
<!-- Teto rigoroso: 40 linhas | Sobrescreva a cada handoff -->

## Foco Atual
- Concluida a consolidacao completa do Tessera (Portal `<TesseraSubHeader>`, DNA visual editorial, Projetos 5 colunas no-scroll, Equipe RH, Revisoes, Desempenho no-scroll e motor contratual de custos por colaborador); pendente validacao visual em `localhost:3001` e fatiamento em commits atomicos.

## Feito Nesta Sessao
- **Auth Clerk & Agenda (`b7c75a5`, `fff8137`):** login editorial com Clerk + Atelier Aberto + agenda funcional Seg-Sab 08h-18h, bloqueio de captacao e Google Calendar hibrido, ja sincronizados com `origin/main`.
- **Estabilidade & Chrome Tessera:** eliminado `Maximum update depth exceeded` e `ERR_INSUFFICIENT_RESOURCES` trocando `useTesseraSubHeader` por `<TesseraSubHeader>` via `createPortal` + `inFlightRef`; removidos 100% dos icones `Sparkles`, `Decompor com IA` e `Meu Dia` da gestao.
- **Central de Operacoes no DNA Tessera:** `Intervir Hoje` e `Apoio & Realocacao` fora de caixas (titulo e `< 1/N >` no canvas + 3 cards `.tess-card`), `Pulso & Decisoes` refeito como **`Radar Operacional`** (4 sinais + lista interna), e **`Qualidade & Projetos`** com foto/iniciais + aro na cor da tag (`resolveClientCardVisual`).
- **Projetos, Equipe RH & Revisoes:** Kanban reduzido a 5 colunas no-scroll, `/tessera/workload` com ferias/licenca/desligamento (`/api/tessera/team/admin-action`) e insights ML embarcados sem widgets isolados.
- **Desempenho No-Scroll & Motor Contratual:** `/tessera/productivity` 100% no-scroll (sub-aba `Graficos` em Horas e Custos) + `memberCompensation.ts` com 4 modelos (`fixed`, `per_demand`, `fixed_plus_client`, `fixed_plus_demand`) configuraveis no `MemberWorkProfileModal` e exibidos em `Carga e Equipe` e `Horas e Custos`.

## Arquivos em Jogo
- `frontend/src/components/tessera/{TesseraChromeContext.tsx,TesseraShell.tsx,CommandCenterView.tsx,MemberWorkProfileModal.tsx}`, `command/*`, `projects/*`, `team/*`, `reviews/*`, `productivity/*`
- `frontend/src/app/tessera/{projects,workload,reviews,productivity}/page.tsx`, `frontend/src/app/api/tessera/team/{profile,admin-action}/route.ts`, `frontend/src/hooks/useTesseraMlSignals.ts`
- `frontend/src/lib/tessera/{memberCompensation.ts,mlInsightBridge.ts,operationalSnapshot.ts,operationalInsights.ts,operationalDesk.ts,intelligenceEconomics.ts,intelligenceMetrics.ts,intelligenceTypes.ts,timesheetAggregator.ts,timesheetBreakdown.ts}`

## Status de Verificacao
- Vitest (`npm --prefix frontend run test`): **52/52 arquivos / 300/300 testes PASS (`8,62s`)**.
- `verify-fast`: **VERDE (`100,9s` — Secret Scan PASS, `tsc` `16,2s`, `next build` `84,1s`)**.
- Git: `main` em `fff8137` (`ahead 0` de `origin/main`) + `46` entradas uncommitted (34 modificados, 12 novos arquivos/pastas).

## Proximo Passo Atomico
- Conferir visualmente `/tessera`, `/tessera/workload` e `/tessera/productivity` em `localhost:3001`, fatiar o working tree do Tessera em commits atomicos limpos e rodar `@release-audit` antes do `git push`.
