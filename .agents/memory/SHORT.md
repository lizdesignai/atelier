# Memoria de Curto Prazo (Fluxo Imediato)
<!-- Teto rigoroso: 40 linhas | Sobrescreva a cada handoff -->

## Foco Atual
- Concluida a onda completa de homogeneizacao operacional e portal do cliente IDV (`/admin/projetos`, `/`, Gestão de Tráfego, `AssigneeBadge` universal e migrations `016`–`018` no Neon).

## Feito Nesta Sessao
- **Commits & Migrations (`016`, `017`, `018`):** fatiados commits atomicos de Presenca/CycleEngine (`13f8964`) e CRM 360° (`55a2919`), propagadas tags globais ao Tessera e removido fallback sintetico `1420` em `/api/sync-instagram` (`b8a4625`).
- **Studio Veronna IDV (`/admin/projetos`) + Gestao de Trafego:** rebuild *Editorial Monograph* no-scroll sincronizado com `tessera_work_items` (`2fd93d4`..`d321f6b`), 7 etapas (`06 Entrega` -> `07 Linkpage`), acordeao na Trilha, `TaskDrawer` popup, deep-links ao projeto no Tessera e add-on Gestao de Trafego com precificacao + demandas mensais (`35b48c5`).
- **AssigneeBadge Universal (`db68fa8`):** foto + nome do responsavel padronizados em `/admin/projetos`, Tessera, Presenca e CRM.
- **Portal do Cliente IDV (`/` — *Atelier Pocket Monograph*, `e247cb6`..`709c967`):** capas editoriais `9:16` por etapa (`Ativo 3-1/4-1/5-1.svg` + 7 demandas internas de capa), Bastidores (`018_idv_studio_updates.sql`), Quick Deck 1-thumb + `SlideToSeal`, Cronograma em acordeao com progresso real e Documentos no bottom pill, CTA sublinhado + seta redonda e destaque exclusivo da demanda em andamento na etapa.
- **Correcao critica do Cronograma (`929e252`):** removida coluna inexistente `w.deliverables` de `clientIdvPortalQueries.ts` (substituida por `deliverablesOf()` via `metadata.deliverables`), restaurando lista, responsaveis e capas `9:16`.

## Arquivos em Jogo
- `frontend/src/components/client-idv/{ClientIdvMagazineCard.tsx,ClientIdvMobileExperience.tsx,ClientIdvMobileSheets.tsx,ClientIdvCronogramaList.tsx,ClientIdvQuickDeck.tsx,ClientIdvSneakPeekCard.tsx,useClientIdvPortal.ts}`
- `frontend/src/lib/idv/{clientIdvPortalQueries.ts,clientIdvStages.ts,idvCoverTasks.ts,idvTrailService.ts,idvWorkspaceQueries.ts,__tests__/clientIdvStages.test.ts}`
- `frontend/src/lib/traffic/{trafficDemandsService.ts,__tests__/trafficDemandsService.test.ts}`
- `frontend/src/components/shared/AssigneeBadge.tsx` e `frontend/src/components/layout/InstagramClientNavPill.tsx`
- `frontend/db/migrations/{016_editorial_planning.sql,017_crm_tags_and_campaigns.sql,018_idv_studio_updates.sql}`

## Status de Verificacao
- Vitest (`npx vitest run`): **40/40 arquivos / 250/250 testes PASS** (`7,51s`, `VITEST_EXIT=0`).
- `verify-fast`: **VERDE (`exit 0`, 99,2s)** — Secret Scan PASS, `tsc` (`9,6s`) PASS, `next build` (`89,2s`) PASS.
- Git: `main` em `709c967` (`ahead 40` de `origin/main`, sem `git push`), working tree limpo (exceto arquivos de memoria atualizados neste handoff); Neon com `001`..`018` aplicadas.

## Proximo Passo Atomico
- Rodar `@release-audit` para revisar e publicar os 40 commits acumulados em `main` (ou fatiar auditoria de `.catch(() => [])` silenciosos + fluxo E2E de Bastidores/Capas 9:16/Gestao de Trafego antes do push).
