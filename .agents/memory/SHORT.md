# Memoria de Curto Prazo (Fluxo Imediato)
<!-- Teto rigoroso: 40 linhas | Sobrescreva a cada handoff -->

## Foco Atual
- Concluidos 3 entregaveis no working tree sobre `783b5c1`: preservacao de `role` no login Clerk/legado + indice unico de e-mail (`020`), comprovante PNG **Studio Veronna** com logo e foto do colaborador, e reconstrucao completa do `/admin/fio` (Sintonia) no banco Neon, API e UI triple-theme.

## Feito Nesta Sessao
- **Login & Preservacao de Role (`020_profiles_unique_email.sql`):** removidos 2 perfis duplicados (`client`) de `admin`/`gestor` no Neon, aplicado indice unico em `LOWER(TRIM(email))`, corrigido `resolveClerkPrincipal()` para revincular por e-mail verificado preservando `role` entre instancias Clerk, e blindados `/api/auth/me` (reemissao/limpeza de cookie stale) e `/api/auth/login`.
- **Comprovante Studio Veronna (`receipt.tsx`):** cabecalho atualizado com simbolo oficial SVG + `STUDIO VERONNA`, assunto/selo de e-mail alinhados e miniatura circular do avatar do colaborador (resolvido de `storage_objects`/disco/HTTP com fallback em iniciais) validada via `receiptRender.test.ts`.
- **Sintonia `/admin/fio` — Banco & API (`021_sintonia_indexes_and_reads.sql`):** deduplicada `channel_reads` e criados indices unicos `uq_channel_reads_channel_user` e `uq_message_reactions_msg_user_emoji` (eliminando erro 500 `42P10`), criada camada `lib/sintonia/` com RBAC por canal, fim do N+1 de nao lidas, filtro de equipe ativa, `create_channel`, `delete_message` e `unread_total`.
- **Sintonia `/admin/fio` — Frontend Modular:** substituido monolito de 1.767L por 7 modulos em `components/sintonia/` no padrao triple-theme (`Light | Dark | Veronna`) sem `bg-white`/`gray-*`, viewport lock no `ClientShell.tsx`, thread responsiva (desktop + drawer mobile), auto-scroll inteligente e badge global real no `InstagramClientNavPill.tsx` (sem RPC morto do Supabase).

## Arquivos em Jogo
- Auth & Banco: `frontend/db/migrations/{020_profiles_unique_email.sql,021_sintonia_indexes_and_reads.sql}`, `frontend/src/lib/identity/principal.ts`, `frontend/src/app/api/auth/{me,login}/route.ts`, `frontend/src/lib/identity/__tests__/principalAndSession.test.ts`
- Comprovante: `frontend/src/lib/bookings/receipt.tsx`, `frontend/src/lib/bookings/__tests__/receiptRender.test.ts`
- Sintonia: `frontend/src/lib/sintonia/{types.ts,server.ts,__tests__/sintoniaAccess.test.ts}`, `frontend/src/app/api/sintonia/{route.ts,client-channel/route.ts}`, `frontend/src/components/sintonia/*`, `frontend/src/app/admin/fio/page.tsx`, `frontend/src/app/ClientShell.tsx`, `frontend/src/components/layout/InstagramClientNavPill.tsx`

## Status de Verificacao
- `verify-fast`: **VERDE (`123,9s` — Secret Scan PASS, `tsc` `10,4s`, `next build` `112,7s`)**.
- Vitest (`sintonia`, `identity`, `bookings`): **7/7 arquivos / 40/40 testes PASS (`2,18s`)** + smoke test real no Neon (`UPSERT_OK: true`, `0` duplicatas em `profiles` e `channel_reads`).
- Git: `main` em `783b5c1` (`main...origin/main`) + 15 entradas uncommitted (10 modificados, 5 novos arquivos/pastas). Validacao visual manual em `localhost:3001` pendente.

## Proximo Passo Atomico
- Validar visualmente em `localhost:3001` o login (`admin`/`gestor`), o comprovante PNG (`/api/bookings/receipt`) e o `/admin/fio` nos 3 temas + mobile; em seguida fatiar commits atomicos (Auth, Comprovante, Sintonia), rodar `@release-audit` e sincronizar `origin/main`.
