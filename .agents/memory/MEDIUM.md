# Memoria de Medio Prazo (Ciclo, Sprints & Dividas)
<!-- Teto rigoroso: 60 linhas | Poda obrigatoria: mantenha apenas os ultimos 5-8 marcos -->

## 1. Foco do Ciclo Atual
- Publicar o pacote local validado (Auth hardening, Home v2, Analytics finalizacao de projetos, QG da Liziane v2), aplicar `022_booking_tessera_sync.sql` e validar login + telas criticas em producao (`atelier.studioveronna.com.br`).

## 2. Marcos Concluidos Recentemente
- [QG da Liziane v2 & Pulso Instagram Limpo (local, pendente commit)] Master-Detail editorial em `/admin` (`components/qg/*`, `/api/qg/bridge`), criacao de projeto direto do briefing, remocao de 100% de dados sinteticos no Pulso e ocultacao da aba no menu (`QgMasthead.tsx`).
- [Analytics Finalizacao de Projetos & Fixes Console (local, pendente commit)] `POST /api/projects/[id]/{close,reactivate}` sem apagar clientes, `lib/dateInput.ts` (`yyyy-MM-dd` + ISO seguro) e `allowManagerDirectComplete` (`422` resolvido).
- [Home v2 + Sync Agenda <-> Tessera (local, pendente commit)] Vitrine vertical Stories, Agenda fisica/digital (`022_booking_tessera_sync.sql`), Proximas Demandas com scroll horizontal + Veronna ao Vivo e Central de Notificacoes em 2 colunas.
- [Auth Hardening Clerk/JWT (local, pendente commit)] Guardas `503` para `pk_live_`/`sk_test_` e `JWT_SECRET`, retry `23505` em `principal.ts`, tratamento de `stale_session` e `ClerkSignedInSyncState`.
- [Deploy Auth Role Fix + Comprovante Studio Veronna + Sintonia `/admin/fio` (`1e4fbaa`)] `020_profiles_unique_email.sql`, `021_sintonia_indexes_and_reads.sql`, RBAC por canal e UI modular triple-theme em `origin/main`.
- [Agenda Presencial/Coletiva & Tessera Consolidacao (`4980c6c`..`783b5c1`)] Jornada editorial de agendamento, `<TesseraSubHeader>`, 4 regimes contratuais e Focus 4 colunas.

## 3. Dividas Tecnicas Abertas (Priorizadas)
1. **P0 Release/Producao:** revisar diff local (`@release-audit`), commitar/pushar para `origin/main`, aplicar `022_booking_tessera_sync.sql` em producao e validar `CLERK_SECRET_KEY` (`sk_live_`) / `JWT_SECRET` + login staff em `atelier.studioveronna.com.br`.
2. Validar visualmente `/admin/fio` (3 temas + mobile), `/home`, `/admin` (QG) e comprovante PNG real; configurar credenciais Google Calendar (agenda central do Studio + OAuth individual).
3. Agenda anti-overbooking: captacao coletiva ainda nao bloqueia pedidos individuais no mesmo horario e seletor individual nao filtra por agenda do colaborador escolhido.
4. Enxugar modulos acima de 300L (`lib/sintonia/server.ts`, `SintoniaMessageList.tsx`, `useSintoniaState.ts`, `api/sintonia/route.ts`, `lib/home/homeAggregator.ts`, `lib/home/homeQueries.ts`, `MemberWorkProfileModal.tsx`, `CommandCenterView.tsx`, `ProductivityTimesheetTab.tsx`).
5. Migrar `DailyJamDropdown.tsx` (ainda usa `supabase.from('profiles')`) para `/api/sintonia` (Neon) e auditar `.catch(() => [])` silenciosos residuais em `lib/idv/` e `lib/clients/`.

## 4. Licoes Aprendidas & Bugs Recorrentes Resolvidos
- `public.social_posts` usa `scheduled_date` (nunca `scheduled_for`); `.catch(() => [])` mascara erros SQL silenciosamente — sempre logar falhas de query.
- `profiles.username` e o slug de login do Atelier, nao handle de Instagram; integracoes IG devem ler apenas `profiles.instagram` e `instagram_profiles.username` de projetos ativos.
- Datas formatadas como `"Mon Nov 30"` quebram `<input type="date">` e `PATCH /api/clients/[id]` (`500`): normalizar sempre via `toIsoDateOnly` / `toSafeIsoTimestamp` (`lib/dateInput.ts`).
- Gestores concluindo demandas direto no Analytics exigem `allowManagerDirectComplete` na maquina de estados (`stateMachine.ts`) para evitar `422`.
- `resolveClerkPrincipal()` exige retry em `23505` paralelo entre `/api/auth/me` e `/api/auth/clerk/session`, e `ClerkLoginCard` nao deve reabrir form quando `isSignedIn === true` (`400 session_exists`).
