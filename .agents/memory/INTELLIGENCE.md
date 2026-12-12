# Inteligencia Organica & Critica do Projeto
<!-- Teto rigoroso: 70 linhas | Sem elogios vazios; calibrado por @project-pulse -->

## 1. Coerencia Produto x Codigo
- **Tessera consolidado como cockpit de operacao rentavel:** uniu ML continuo embarcado, 5 colunas enxutas no Kanban, RH de equipe, `Radar Operacional`, `Qualidade & Projetos` com aro de tag e apuracao real de custos nos 4 regimes contratuais (`fixed`, `per_demand`, `fixed_plus_client`, `fixed_plus_demand`), eliminando ruido visual (`Sparkles`, caixas aninhadas e widgets de Forecast/Governanca soltos).
- **Convergencia Auth + Agenda + Atelier Aberto:** Clerk e agenda Seg-Sab (`b7c75a5`, `fff8137`) ja estao em `origin/main`, abrindo a porta de aquisicao para usuarios sem produto ativo (Comunidade, Agenda e O Mapa).

## 2. Hotspots, Pontos Cegos & Riscos Silenciosos
- **46 entradas uncommitted no working tree:** toda a reconstrucao do Tessera (Portal `<TesseraSubHeader>`, DNA editorial, Projetos 5 colunas, Equipe RH, Revisoes, Desempenho no-scroll e motor contratual) ainda esta sem commit local sobre `fff8137`.
- **Ambiente Clerk ainda em chaves de desenvolvimento + Google OAuth generico:** instancia `pk_test`/`sk_test` limita producao, exibe branding "Prosseguir para Clerk" no Google OAuth e disparou redirecionamento `protect-check`; exige configuracao final no painel Clerk (SSL dominio proprio / app name) + credenciais Google Calendar API em `.env`.
- **Crescimento acima do teto ADR-01 em 3 modulos do Tessera:** `MemberWorkProfileModal.tsx`, `CommandCenterView.tsx` e `ProductivityTimesheetTab.tsx` ultrapassam ~300L com filtros e formulario contratual e merecem extracao cirurgica no proximo refactor.
- **Custo por demanda no regime `per_demand`:** `timesheetAggregator.ts` ja aplica o regime contratual ao total de cada colaborador, mas a visao detalhada linha-a-linha em `Custo por Demanda` ainda calcula cada demanda por `horas x taxa-hora`; vale alinhar o custo unitario quando o colaborador for `per_demand`.
- **Residuos conhecidos fora do Tessera:** `.catch(() => [])` silenciosos em `lib/idv/` e `lib/clients/`, strings secundarias `"Presença"` em `components/presenca/` e validacao E2E pendente em localhost.

## 3. Trade-offs & Dissonancias Abertas
- `compensation` foi persistida em `tessera_memberships.settings` (`jsonb`) sem migration SQL nova para manter compatibilidade total com `fin_cost_rates` e `base_salary`; consultas SQL externas que ignorem `settings` nao refletirao contratos `per_demand` / `fixed_plus_client`.
- `actual_minutes` reais (<30 entregas) seguem retendo `prediction_ready` (ADR-05); os sinais de ML usam fallback seguro sem inventar confianca.

## 4. Top 3 Alavancas 80/20
1. **Validar em `localhost:3001` e fatiar commits atomicos do Tessera + `@release-audit` + `git push`:** protege 46 arquivos/pastas ja verdes em build e testes.
2. **Fechar configuracao de producao Clerk (custom domain SSL + OAuth Google "Atelier / Veronna") e chaves Google Calendar:** destrava abertura real do Atelier Aberto em producao.
3. **Alinhar custo unitario em `Custo por Demanda` para `per_demand` e extrair a secao contratual de `MemberWorkProfileModal.tsx` (<300L).**

## 5. Pulso Atual
- **Saude de Build/Testes:** `52/52` suites (`300/300` testes PASS em `8,62s`) e `verify-fast` VERDE (`100,9s`).
