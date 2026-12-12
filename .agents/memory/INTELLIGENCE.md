# Inteligencia Organica & Critica do Projeto
<!-- Teto rigoroso: 70 linhas | Sem elogios vazios; calibrado por @project-pulse -->

## 1. Coerencia Produto x Codigo
- **Convergencia Real nas 5 Frentes:** `/cockpit`, `/admin/gerenciamento`, `/admin/clientes`, `/admin/projetos` e `/` (Portal IDV) agora compartilham *Editorial Luxury Monograph*, `tessera_work_items` como fonte unica de verdade, `AssigneeBadge` com foto/nome e zero fallback sintetico no Instagram (`syncInstagramHonesty.test.ts`).
- **Portal do Cliente IDV como Produto:** a migracao de uma pagina carregada para capas editoriais `9:16` no-scroll (com Bastidores, Quick Deck, Cronograma em acordeao no bottom pill e foco apenas na demanda em andamento da etapa) aproximou a UX mobile da tese de marca de luxo.

## 2. Hotspots, Pontos Cegos & Riscos Silenciosos
- **Backlog de 40 commits locais sem `git push`:** `main` esta `ahead 40` de `origin/main` enquanto o Neon ja recebeu migrations `016`, `017` e `018`. Qualquer deploy antigo ou falha local gera risco de divergencia banco x codigo e perda de rastreabilidade de release.
- **Armadilha de `.catch(() => [])` silencioso em queries SQL:** o bug da coluna inexistente `w.deliverables` em `clientIdvPortalQueries.ts` (`929e252`) zerou Cronograma, responsaveis e capas por varias iteracoes sem erro visivel; outras queries com `.catch(() => [])` em `lib/idv/` e `lib/clients/` carregam o mesmo risco oculto.
- **Desalinhamento Desktop vs Mobile no Portal IDV (`/`):** a experiencia mobile recebeu 7 rodadas de refinamento (sem tag de status, demanda ativa da etapa, CTA editorial), mas a versao desktop (`ClientIdvStageCanvas` + `ClientIdvStudioPanel`) ainda preserva a estrutura antiga e `stagePending` em `page.tsx`/`ClientIdvMobileExperience.tsx` ainda faz fallback para `pendingActions[0]` mesmo ao navegar em outra etapa.
- **Loop operacional ainda nao validado em producao real:** publicacao de Bastidores (`idv_studio_updates`) pela equipe, upload de imagens nas 7 demandas internas `Capa Editorial 01..07 (9:16)` e renovacao recorrente do mes 2+ da Gestao de Trafego precisam de validacao E2E.
- **Arquivos obesos (>300L):** `InstagramClientNavPill.tsx` (~558L), `clientCampaignService.ts` (~510L), `campanhas/page.tsx` (~415L) e `ClientTagsManagerModal.tsx` (~391L) violam ADR-01 e dificultam manutencao.

## 3. Trade-offs & Dissonancias Abertas
- `ClientIdvMagazineStageCard` mantem props opcionais nao desestruturadas (`currentStageId`, `presentationMilestone`) para compatibilidade imediata com `page.tsx` e `ClientIdvMobileExperience.tsx`.
- `syncAutoClientTags()` usa cooldown em memoria de 10s por instancia serverless (convergencia eventual em multi-instancia ou manual via `POST /api/clients/tags/sync`).
- `actual_minutes` reais (<30 entregas ainda) seguem travando `prediction_ready` no motor estatistico do Tessera (honestidade preservada pelo ADR-05).

## 4. Top 3 Alavancas 80/20
1. **Executar `@release-audit` e sincronizar `main` com `origin/main`:** zera o risco de 40 commits apenas locais com banco Neon ja na migration `018`.
2. **Auditar `.catch(() => [])` silenciosos + fechar loop E2E de Bastidores / Capas `9:16` / Gestao de Trafego:** transforma features prontas no codigo em rotina operacional a prova de falhas silenciosas.
3. **Fatiar `InstagramClientNavPill.tsx` (`558L`) + 3 modulos >300L do CRM e alinhar `stagePending` estritamente a etapa selecionada.**

## 5. Pulso Atual
- **Coesao/Modularidade:** Alta em `components/client-idv/*` (todos `<280L`), `lib/idv/*`, `lib/tessera/*`, `components/cockpit/*` e `components/presenca/*`; hotspots em `InstagramClientNavPill.tsx` (~558L) e 3 arquivos de campanhas/tags no CRM.
- **Saude de Build/Testes:** `40/40` suites (`250/250` testes PASS em `7,51s`) e `verify-fast` VERDE (`99,2s`).
