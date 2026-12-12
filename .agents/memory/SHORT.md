# Memoria de Curto Prazo (Fluxo Imediato)
<!-- Teto rigoroso: 40 linhas | Sobrescreva a cada handoff -->

## Foco Atual
- Concluida a reconstrucao unificada de Analytics (`/admin/analytics`), Focus (`/admin/jtbd` & `/tessera/focus`), Header Pill, Bottom Pill e renomeacao do produto para **Gestão de Marca** (alteracoes pendentes de commit no working tree).

## Feito Nesta Sessao
- **Camada Unificada & Telemetria:** criados `/api/analytics/{live,bulk,meta}`, `/api/auth/activity` (horas do dia + dias ativos reais), `opsBroadcast.ts`, `coverMedia.ts` e `clientVisualMeta.ts`; `decideReview()` aceita `target_status` (`client_approval` | `done`) e propaga `client_visible = TRUE`.
- **Higiene & Banco Neon:** arquivados **127** registros sinteticos/orfaos/vazios (>30d) em `tessera_work_items` com trilha `hygiene_archive` (`311 -> 257` abertas), 54 linhas em `tasks` encerradas (`cancelled`), e tag `presenca` atualizada em `crm_tags` para **`Gestão de Marca`**.
- **Meu Focus no-scroll (4 colunas vivas):** aposentada "Em Foco" (`A Fazer` com gradiente vivo `.focus-active-card` no card em execucao -> `Revisão Interna` -> `Aprovação do Cliente` -> `Concluídas`); retrato limpo sem sombra/carga e sem `"Meu Espaço"`; foto full-edge nas contas; aro de situacao + pilula de produto + `PriorityBadge` so simbolo; filtro unico com busca por icone.
- **Analytics (`/admin/analytics`):** header enxuto sem contadores/eyebrow, Carteira com foto full-edge (`ClientEdgePhoto`), Fila Global redesenhada com pulso **Ao vivo**, triagem rapida e miniatura de capa.
- **Chrome Global & Renomeacao:** `AppHeader` (`843L -> 175L`) compacto + popover com horas/dias em 1 linha, botao **Notificações**, **Trilha & Humor**, **Configurações** e **Desconectar** (sem seletor de tema e sem `lizdesign`); `InstagramClientNavPill` (`558L -> 271L`) sem `B&P`/`Gestão de Marca`/`Studio Veronna` na barra da equipe; produto renomeado para **Gestão de Marca**.

## Arquivos em Jogo
- `frontend/src/components/focus/*`, `frontend/src/components/analytics/*`, `frontend/src/components/layout/{AppHeader.tsx,HeaderAppsPopover.tsx,HeaderProfilePopover.tsx,useHeaderTelemetry.ts,InstagramClientNavPill.tsx}`
- `frontend/src/app/api/analytics/{operational,live,bulk,meta}/route.ts`, `frontend/src/app/api/auth/activity/route.ts`, `frontend/src/app/ClientShell.tsx`, `frontend/src/app/globals.css`
- `frontend/src/lib/tessera/{clientVisualMeta.ts,coverMedia.ts,itemQueries.ts,tesseraItems.ts,tesseraReviews.ts,tesseraSessions.ts,types.ts}`, `frontend/src/components/tessera/PriorityBadge.tsx`, `frontend/src/components/clientes/ClientAvatar.tsx`

## Status de Verificacao
- Vitest (`npx vitest run`): **43/43 arquivos / 261/261 testes PASS** (`9,94s`).
- `verify-fast`: **VERDE (`exit 0`, `110,2s` — Secret Scan PASS, `tsc` `14,1s`, `next build` `95,1s`)**.
- Git: `main` em `89f0665` (`ahead 41` de `origin/main`) + working tree uncommitted (`18` deletados legados, `29` modificados, `13` novos arquivos/pastas).

## Proximo Passo Atomico
- Fatiar commits atomicos do working tree atual (Analytics/Focus/Chrome/Gestão de Marca), rodar `@release-audit` e sincronizar `main` com `origin/main`.
