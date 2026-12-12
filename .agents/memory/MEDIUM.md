# Memoria de Medio Prazo (Ciclo, Sprints & Dividas)
<!-- Teto rigoroso: 60 linhas | Poda obrigatoria: mantenha apenas os ultimos 5-8 marcos -->

## 1. Foco do Ciclo Atual
- Homogeneizacao *Editorial Luxury Monograph*, convergencia `tessera_work_items` e refactor de chrome global concluidos em Analytics (`/admin/analytics`), Focus (`/admin/jtbd`), Header Pill e Bottom Pill, com renomeacao do produto para **Gestão de Marca**; proximo foco: fatiar commits atomicos do working tree atual, rodar `@release-audit` e sincronizar `main` (`ahead 41` + uncommitted) com `origin/main`.

## 2. Marcos e Sprints Concluidos Recentemente
- [Analytics, Focus & Chrome Unificados (uncommitted)] `FocusWorkspace` 4 colunas vivas no-scroll com gradiente vivo no card, foto full-edge na Carteira/Focus, aro de situacao + pilula de produto, `PriorityBadge` so simbolo, higiene Neon (127 itens sinteticos/antigos arquivados `311->257`), `/api/auth/activity`, `AppHeader` (`843L->175L`) e `InstagramClientNavPill` (`558L->271L`), alem da renomeacao `Presença` -> `Gestão de Marca`.
- [Portal do Cliente IDV (`/`, `e247cb6`..`709c967`)] *Atelier Pocket Monograph* mobile no-scroll com capas `9:16`, Bastidores (`018`), Quick Deck + `SlideToSeal`, Cronograma em acordeao com progresso real (`929e252`) e CTA editorial.
- [Studio Veronna IDV (`/admin/projetos`, `2fd93d4`..`d321f6b`) + AssigneeBadge (`db68fa8`)] Rebuild no-scroll em 7 etapas (`06 Entrega` -> `07 Linkpage`), sync com `tessera_work_items`, `TaskDrawer` popup e miniatura universal de responsavel.
- [CRM 360° & Gestao de Trafego (`55a2919`, `35b48c5`, `b8a4625`)] `/admin/clientes`, Resend, 8 auto-tags com supressao manual, add-on Gestao de Trafego, propagacao de tags ao Tessera e fim do fallback sintetico `1420` no IG.
- [Presenca & CycleEngine (`13f8964`, `4b94076`)] `PresencaDashboard` `188L`, `<TaskDrawer />`, `Pre-Vigencia` UTC e `synthesisEligibility.ts`.
- [Cockpit Monografia Editorial (`ebeee0f`)] `cockpit/page.tsx` `2.912L` -> `45L`, `CockpitCreativeLightbox` e `clientDecisionBridge.ts`.

## 3. Dividas Tecnicas Abertas (Priorizadas)
1. Fatiar e commitar atomicamente o working tree atual (Analytics/Focus/Chrome/Gestão de Marca), executar `@release-audit` e sincronizar `main` (`ahead 41` + uncommitted) com `origin/main` (Neon ja recebeu `016..018`, higiene de 127 itens e rename da tag `presenca`).
2. Auditar e eliminar `.catch(() => [])` silenciosos residuais em queries (`lib/idv/`, `lib/clients/`, `lib/tessera/`) para impedir telas vazias sem log de erro.
3. Validar E2E em localhost/producao os fluxos vivos: Focus -> Revisao Interna -> Aprovacao Cliente -> Concluidas, Bastidores, Capas `9:16` e renovacao mensal de Gestao de Trafego.
4. Fatiar modulos remanescentes >300L (`clientCampaignService.ts` ~510L, `campanhas/page.tsx` ~415L, `ClientTagsManagerModal.tsx` ~391L, `DailyJamDropdown.tsx` ~328L e monolitos legados `CommandCenterView.tsx`, `motion-studio`, `comunidade`, `admin/page.tsx`).
5. Acompanhar acumulo de `actual_minutes` reais (>=30 entregas) para liberar `prediction_ready` no Tessera.

## 4. Licoes Aprendidas & Bugs Recorrentes Resolvidos
- `public.agency_subclients` nao possui coluna `trello_sync_list_ids` (removida de `/api/analytics/operational` e `/api/analytics/meta` para sanar HTTP 500).
- Colunas Kanban com bordas arredondadas exigem `overflow-hidden` e rotas no-scroll do Focus exigem travar `/admin/jtbd`, `/admin/jtbd/` e `/tessera/focus` em `ClientShell.isViewportLockedRoute`.
- `public.tessera_work_items` guarda entregaveis em `metadata.deliverables` (`deliverablesOf()`), nao em coluna direta (`929e252`).
- Utilitarios CSS customizados no Tailwind v4 (`.scrollbar-none`) devem ficar fora de `@layer`; URLs IG devem passar por proxy (`/api/storage/instagram-photo` ou `/api/proxy-image`).
