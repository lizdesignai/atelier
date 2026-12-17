# Memoria de Curto Prazo (Fluxo Imediato)
<!-- Teto rigoroso: 40 linhas | Sobrescreva a cada handoff -->

## Foco Atual
- Consolidar, auditar (`@release-audit`) e publicar o lote local completo (Auth Clerk/JWT, Home v2, Analytics finalizar projeto, QG da Liziane v2) + validar `022_booking_tessera_sync.sql` e envs de producao.

## Feito Nesta Sessao
- **Auth Clerk/JWT blindado:** guardas de divergencia `pk_live_`/`sk_test_` e `JWT_SECRET` (`503`), retry de race `23505` em `principal.ts`, tratamento de `stale_session` e estado `ClerkSignedInSyncState` eliminando loop `400 session_exists`.
- **Home v2 (`/home`) + Agenda <-> Tessera (`022`):** Vitrine vertical estilo Stories com avatar/Ativo5-1.svg, Agenda de Captacoes fisica/digital sincronizada com Tessera/Focus, Proximas Demandas com scroll horizontal + Veronna ao Vivo abaixo, Central de Notificacoes em 2 colunas (apenas nao vistos).
- **Analytics (`/admin/analytics`) & Fixes P1:** finalizar/reativar projetos preservando clientes (`POST /api/projects/[id]/{close,reactivate}`), `dateInput.ts` corrigindo warnings `"Mon Nov 30"` e `500` em `PATCH /api/clients/[id]`, e `allowManagerDirectComplete` corrigindo `422` ao concluir demandas como gestor.
- **QG da Liziane v2 (`/admin`):** monolito de 2.951L substituido por Master-Detail editorial (`QgMasthead`, `QgAccountsRail`, `QgDossierPane`, `api/qg/bridge`), criacao de projeto direto do briefing (`NewProjectModal` + `FolderPlus`) e Pulso Instagram refatorado sem dados sinteticos e ocultado no menu a pedido do usuario.

## Arquivos em Jogo
- `frontend/src/lib/identity/{principal,clerkOriginGuard}.ts`, `frontend/src/components/auth/{ClerkLoginCard,ClerkSignedInSyncState}.tsx`
- `frontend/src/components/home/**`, `frontend/src/lib/home/**`, `frontend/db/migrations/022_booking_tessera_sync.sql`, `frontend/src/lib/bookings/tesseraSync.ts`
- `frontend/src/app/api/projects/[id]/{close,reactivate}/route.ts`, `frontend/src/lib/dateInput.ts`, `frontend/src/lib/tessera/stateMachine.ts`
- `frontend/src/app/admin/page.tsx`, `frontend/src/components/qg/**`, `frontend/src/app/api/qg/bridge/route.ts`, `frontend/src/lib/instagram/studioPulse*.ts`

## Status de Verificacao
- Git: `main` em `1e4fbaa` com alteracoes locais ainda **nao commitadas** (~67 modificados + modulos novos).
- Vitest (`cd frontend; npm test`): **70/70 arquivos PASS, 392/392 testes PASS (8,02s)**.
- `verify-fast`: **VERDE (78,6s)** — Secret Scan PASS, TypeScript (8,9s) PASS, Build Next.js (68,9s) PASS.

## Proximo Passo Atomico
- Executar validacao visual final em localhost (`/home`, `/admin`, `/admin/analytics`, `/admin/fio`), rodar `@release-audit`, aplicar `022_booking_tessera_sync.sql` no Neon de producao e commitar/publicar o lote em `origin/main` (conferindo `CLERK_SECRET_KEY`/`JWT_SECRET` na Vercel).
