# Memoria de Medio Prazo (Ciclo, Sprints & Dividas)
<!-- Teto rigoroso: 60 linhas | Poda obrigatoria: mantenha apenas os ultimos 5-8 marcos -->

## 1. Foco do Ciclo Atual
- Fechamento de estabilidade operacional apos lancamento de Auth Clerk, Agenda de Captacao e Sintonia: working tree atual (`15` entradas sobre `783b5c1`) corrige preservacao de `role` no login (`020`), refina o comprovante PNG Studio Veronna e reconstroi integralmente `/admin/fio` (`021`). Proximo passo: validacao visual manual em `localhost:3001`, fatiar commits atomicos, `@release-audit` e `git push`.

## 2. Marcos Concluidos Recentemente
- [Sintonia `/admin/fio` Reconstruido (uncommitted sobre `783b5c1`)] `021_sintonia_indexes_and_reads.sql` (fim do 500 `42P10` em `channel_reads`), RBAC por canal, fim do N+1, 7 modulos triple-theme (`components/sintonia/*`), thread responsiva e badge global no `InstagramClientNavPill` sem Supabase legado.
- [Preservacao de Role no Login & Comprovante Studio Veronna (uncommitted sobre `783b5c1`)] Limpeza de duplicatas `admin`/`gestor` no Neon + `020_profiles_unique_email.sql`, revinculo Clerk preservando `role`, renovacao de cookie em `/api/auth/me` e comprovante PNG com logo oficial + miniatura do colaborador.
- [Agenda de Captacao Presencial & Coletiva (`783b5c1`)] Formulario editorial passo-a-passo (`components/agenda/journey/*`), tags de captacao no Tessera, bloqueio automatico de feriados, lead automatico e envio de comprovante por e-mail.
- [Tessera Consolidacao & Custos Contratuais (`4980c6c`..`783b5c1`)] Portal `<TesseraSubHeader>`, Central no DNA editorial, Projetos 5 colunas, Equipe RH, Revisoes, Desempenho no-scroll e 4 regimes contratuais (`memberCompensation.ts`).
- [Analytics, Focus & Chrome Unificados (`5d579a6`..`c2d5db4`)] `FocusWorkspace` 4 colunas, `/api/auth/activity`, `AppHeader` (`175L`) e `InstagramClientNavPill`.
- [Portal do Cliente IDV & CRM 360° (`55a2919`..`709c967`)] 7 etapas IDV, Bastidores (`018`), `/admin/clientes` com 8 auto-tags e campanhas Resend.

## 3. Dividas Tecnicas Abertas (Priorizadas)
1. Validar visualmente em `localhost:3001` (`/admin/fio` nos 3 temas + mobile, login staff e comprovante PNG) e fatiar as 15 entradas uncommitted em commits atomicos + `@release-audit` + `git push`.
2. Configurar chaves de producao Clerk (`pk_live`/`sk_live` + dominio proprio SSL) e credenciais reais do Google Calendar (agenda central do Studio + OAuth individual de equipe).
3. Captacao coletiva ainda nao bloqueia o dia/janela para pedidos individuais, e o seletor de horarios individuais ainda nao filtra por disponibilidade individual do colaborador escolhido.
4. Enxugar modulos acima de 300L (`lib/sintonia/server.ts` 419L, `SintoniaMessageList.tsx` 340L, `useSintoniaState.ts` 331L, `api/sintonia/route.ts` 323L, `MemberWorkProfileModal.tsx`, `CommandCenterView.tsx`, `ProductivityTimesheetTab.tsx`).
5. Migrar `DailyJamDropdown.tsx` no `AppHeader` (ainda usa `supabase.from('profiles')`) para `/api/sintonia` (Neon) e auditar `.catch(() => [])` silenciosos residuais em `lib/idv/` e `lib/clients/`.

## 4. Licoes Aprendidas & Bugs Recorrentes Resolvidos
- `resolveClerkPrincipal()` nunca deve filtrar `AND clerk_user_id IS NULL` na busca por e-mail verificado nem cair em `INSERT role='client'` quando o e-mail ja existe; `idx_profiles_email_unique` (`020`) agora blinda o banco contra duplicatas entre instancias Clerk dev/prod.
- `ON CONFLICT (col1, col2)` no PostgreSQL exige indice unico explicito (`42P10` silencioso): `channel_reads` e `message_reactions` estavam sem indice unico ate `021`.
- `ImageResponse` (Satori) nao resolve URLs relativas (`/api/storage/file/...`) nem `<style>` dentro de SVG: avatares devem ser lidos de `storage_objects`/disco para `data:image/...;base64` e SVGs devem usar `fill` inline direto no `<path>`.
- `public.profiles` usa `contract_status` (`active` | `dismissed`), nunca coluna `status`; `public.projects` usa `service_type`/`type`, nao `service`.
- Nunca passar ReactNode para `useState` em Context (`TesseraChromeContext`): usar `createPortal` + `inFlightRef`.
