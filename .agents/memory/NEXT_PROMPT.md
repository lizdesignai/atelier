/plan /grill-me

Contexto carregado via `.agents/memory/` (`LONG.md`, `MEDIUM.md`, `SHORT.md`, `INTELLIGENCE.md` atualizados).

**Estado real da sessao anterior (working tree local em `main` sobre `1e4fbaa`, ainda sem commit):**
- **Verificacoes verdes:** Vitest **70/70 arquivos / 392/392 testes PASS (8,02s)** e `verify-fast` **VERDE (78,6s: Secret Scan, TypeScript 8,9s, Build Next.js 68,9s)**.
- **Entregas prontas localmente:**
  1. **Auth Clerk/JWT hardening:** guardas `503` (`key_mode_mismatch` / `jwt_secret_missing`), retry `23505` em `principal.ts`, tratamento `stale_session` e `ClerkSignedInSyncState` sem loop `400 session_exists`.
  2. **Home v2 (`/home`) + Agenda <-> Tessera (`022_booking_tessera_sync.sql`):** Vitrine Stories vertical com `Ativo5-1.svg`, Agenda fisica/digital sincronizada com Tessera, Proximas Demandas com scroll horizontal + Veronna ao Vivo abaixo e Central de Notificacoes em 2 colunas (somente nao vistos).
  3. **Analytics (`/admin/analytics`) & Fixes P1:** finalizar/reativar projetos sem excluir clientes (`POST /api/projects/[id]/{close,reactivate}`), `lib/dateInput.ts` (`PATCH /api/clients/[id]` 500 + inputs `yyyy-MM-dd`) e `allowManagerDirectComplete` (`422` resolvido).
  4. **QG da Liziane v2 (`/admin`):** Master-Detail editorial (`/api/qg/bridge`), criacao de projeto direto do briefing (`NewProjectModal` + `FolderPlus`) e Pulso Instagram saneado (zero dados sinteticos) e ocultado em `QgMasthead.tsx` / `admin/page.tsx`.

**Proximo objetivo imediato:**
1. Rodar `@release-audit` no diff local acumulado (~67 modificados + novos modulos), revisar/organizar commits limpos e publicar em `origin/main` garantindo a aplicacao de `frontend/db/migrations/022_booking_tessera_sync.sql` no Neon de producao.
2. Confirmar envs `CLERK_SECRET_KEY` (`sk_live_`) e `JWT_SECRET` na Vercel e validar login + `/home`, `/admin`, `/admin/analytics` e `/admin/fio` em producao (`atelier.studioveronna.com.br`).
3. Na sequencia, atacar as pendencias de `MEDIUM.md` (Agenda anti-overbooking + `DailyJamDropdown.tsx` no Neon).

**Provocacao Critica:** Todo o pacote desta sessao (Auth, Home v2, Analytics, QG v2 e migration `022`) esta validado localmente mas ainda sem commit nem migration aplicada em producao — subir o codigo na Vercel sem aplicar `022_booking_tessera_sync.sql` e conferir `CLERK_SECRET_KEY`/`JWT_SECRET` quebra o sync da Agenda e mantem o login de producao barrado.
