# Memoria de Medio Prazo (Ciclo, Sprints & Dividas)
<!-- Teto rigoroso: 60 linhas | Poda obrigatoria: mantenha apenas os ultimos 5-8 marcos -->

## 1. Foco do Ciclo Atual
- Homogeneizacao *Editorial Luxury Monograph* e convergencia `tessera_work_items` concluidas nas 5 frentes principais (`/cockpit`, `/admin/gerenciamento`, `/admin/clientes`, `/admin/projetos` e `/` Portal IDV); proximo foco: `@release-audit` + sincronizacao dos 40 commits locais com `origin/main`, auditoria de `.catch(() => [])` silenciosos e validacao E2E dos fluxos novos (Bastidores, Capas 9:16, Gestao de Trafego).

## 2. Marcos e Sprints Concluidos Recentemente
- [Cockpit Monografia Editorial (`ebeee0f`)] `cockpit/page.tsx` `2.912L` -> `45L`, `CockpitCreativeLightbox`, UI otimista e `clientDecisionBridge.ts`.
- [Presenca & CycleEngine (`2b01c5f`, `13f8964`, `4b94076`)] `PresencaDashboard` `188L`, `<TaskDrawer />`, `Pre-Vigencia` UTC, `synthesisEligibility.ts` e 4 marcos de governanca no Tessera.
- [CRM 360° & Auto-Tags (`55a2919`, `35b48c5`)] `/admin/clientes` completo + Resend + 8 auto-tags com supressao manual + add-on **Gestao de Trafego** (soma de pacote + demandas mensais automaticas no Tessera).
- [Tags no Tessera & Honestidade IG (`b8a4625`)] Propagacao de tags globais do CRM ao Tessera e remocao do fallback sintetico (`1420`) em `/api/sync-instagram` (`syncInstagramHonesty.test.ts`).
- [Studio Veronna IDV (`/admin/projetos`, `2fd93d4`..`d321f6b`)] Rebuild *Editorial Monograph* no-scroll, sync total com `tessera_work_items`, aposentadoria de `VisualFlow.tsx`/`GlobalCalendar.tsx`, 7 etapas (`06 Entrega` -> `07 Linkpage`), acordeao na Trilha, `TaskDrawer` popup e deep-links diretos ao projeto no Tessera.
- [AssigneeBadge Universal (`db68fa8`)] Miniatura com foto + nome do responsavel padronizada em `/admin/projetos`, Tessera, Presenca e CRM Dossie.
- [Portal do Cliente IDV (`/`, `e247cb6`..`709c967`)] *Atelier Pocket Monograph* mobile no-scroll: capas `9:16` editoriais com `Ativo 3-1/4-1/5-1.svg` + 7 tarefas internas de capa, Bastidores (`018_idv_studio_updates.sql`), Quick Deck 1-thumb + `SlideToSeal`, Cronograma em acordeao com progresso real e Documentos no bottom pill (sempre ativo no mobile), CTA sublinhado + seta redonda e destaque exclusivo da demanda em andamento na etapa.

## 3. Dividas Tecnicas Abertas (Priorizadas)
1. Executar `@release-audit` e sincronizar os 40 commits locais em `main` com `origin/main` (Neon ja recebeu migrations `016`, `017` e `018`).
2. Auditar e eliminar `.catch(() => [])` silenciosos em queries criticas (`lib/idv/`, `lib/clients/`, `lib/tessera/`) para impedir telas vazias sem log de erro.
3. Validar E2E os fluxos operacionais recem-criados: publicacao de Bastidores pela equipe, upload de Capas `9:16` em tarefas internas e renovacao recorrente mensal de Gestao de Trafego.
4. Refatorar arquivos acima de 300L (`InstagramClientNavPill.tsx` ~558L, `clientCampaignService.ts` ~510L, `campanhas/page.tsx` ~415L, `ClientTagsManagerModal.tsx` ~391L e monolitos legados `CommandCenterView.tsx`, `admin/motion-studio/page.tsx`, `comunidade/page.tsx`, `admin/page.tsx`).
5. Acompanhar acumulo de `actual_minutes` reais (>=30 entregas) para liberar `prediction_ready` no Tessera.

## 4. Licoes Aprendidas & Bugs Recorrentes Resolvidos
- `public.tessera_work_items` nao possui coluna `deliverables`: entregaveis ficam em `metadata.deliverables` (lidos via `deliverablesOf()`); selecionar `w.deliverables` com `.catch(() => [])` zerava todo o Cronograma do cliente silenciosamente (`929e252`).
- No Tailwind v4, utilitarios customizados como `.scrollbar-none` devem ficar fora de `@layer` (unlayered) em `globals.css` para nao perder especificidade.
- Nunca chamar `setState` de outro provider durante render (ex.: `GlobalStoreProvider` em `useIdvWorkspace.tsx` -> mover para `useEffect`).
- Datas `DATE` (`YYYY-MM-DD`) do Postgres devem ser parseadas em UTC puro (`toUtcMidnightMs`) para nao recuarem 1 dia em `UTC-3`.
- Auto-tagging precisa de `source` (`auto`|`manual`) + `crm_client_tag_suppressions`; URLs IG devem passar por `/api/proxy-image`.
