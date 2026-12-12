# Inteligencia Organica & Critica do Projeto
<!-- Teto rigoroso: 70 linhas | Sem elogios vazios; calibrado por @project-pulse -->

## 1. Coerencia Produto x Codigo
- **Unificacao Real de Operacao e Chrome:** `/admin/analytics`, `/admin/jtbd`, `/tessera/focus`, Header Pill e Bottom Pill agora rodam sobre `tessera_work_items`, tokens triple-theme e fluxos vivos (`BroadcastChannel`), eliminando 18 arquivos legados e reduzindo `AppHeader` (`843L -> 175L`) e `InstagramClientNavPill` (`558L -> 271L`).
- **Aderencia a Marca Gestao de Marca:** a nomenclatura antiga ("Presenca") foi substituida na UI, menus, Analytics e tag `presenca` no Neon por **Gestão de Marca**, alinhando produto vendido e operacao.

## 2. Hotspots, Pontos Cegos & Riscos Silenciosos
- **Working tree massivo + 41 commits locais sem `git push`:** alem de `ahead 41` em `main`, toda a onda Analytics/Focus/Chrome/Gestao de Marca esta uncommitted no working tree enquanto o Neon ja tem `016..018`, higiene de 127 itens e tag renomeada. Risco alto de conflito ou perda se nao for fatiado em commits atomicos ja.
- **Armadilha de `.catch(() => [])` silenciosos:** ainda existem blocos com `.catch(() => [])` em `lib/idv/` e `lib/clients/` (`clientAutoTags.ts` etc.) capazes de mascarar falhas de schema ou coluna ausente como dados vazios.
- **Residuos textuais profundos de `"Presença"`:** os cabecalhos, menus, Analytics e CRM foram atualizados, mas sub-componentes internos de `components/presenca/` (ex.: textos secundarios de planejamento, modal ou templates de email) podem ainda citar "Presença".
- **Desalinhamento Desktop vs Mobile no Portal IDV (`/`):** versao desktop (`ClientIdvStageCanvas` + `ClientIdvStudioPanel`) e `stagePending` ainda precisam do mesmo refinamento aplicado no mobile.
- **Fluxos sem teste E2E em localhost:** ciclo completo `Focus (card vivo) -> Revisao Interna -> Aprovacao do Cliente -> Concluidas` com cross-sync no Cockpit, alem de Bastidores (`018`), Capas `9:16` e Gestao de Trafego mes 2+.

## 3. Trade-offs & Dissonancias Abertas
- Slug `presenca` no banco, pasta `components/presenca/` e rota `/admin/gerenciamento` foram preservados de proposito para evitar quebra de URLs e migrations antigas.
- `DailyJamDropdown.tsx` (`328L`) permaneceu acima de 300L por estar fora do escopo pedido; `actual_minutes` reais (<30 entregas) seguem travando `prediction_ready` (ADR-05).

## 4. Top 3 Alavancas 80/20
1. **Fatiar commits atomicos do working tree + rodar `@release-audit` + `git push`:** alinha repo local, remoto e Neon (`018`).
2. **Auditar `.catch(() => [])` silenciosos e limpar eventuais strings `"Presença"` residuais em `components/presenca/`.**
3. **Validar E2E em localhost o fluxo Focus -> Cliente -> Concluidas e fatiar os ultimos 3 modulos >300L do CRM.**

## 5. Pulso Atual
- **Coesao/Modularidade:** Todos os 18+ modulos novos/refatorados de Analytics, Focus e Layout estao entre `69L` e `282L` (ADR-01); focos residuais >300L isolados em CRM campanhas/tags e `DailyJamDropdown.tsx`.
- **Saude de Build/Testes:** `43/43` suites (`261/261` testes PASS em `9,94s`) e `verify-fast` VERDE (`110,2s`).
