# Memoria de Medio Prazo (Ciclo, Sprints & Dividas)
<!-- Teto rigoroso: 60 linhas | Poda obrigatoria: mantenha apenas os ultimos 5-8 marcos -->

## 1. Foco do Ciclo Atual
- Validar manualmente em localhost, commitar e publicar o **Sistema Fórmula de Lançamento (SLA)** (`023_launch_system.sql`); fechar verificacao real em producao (`022` + `023`, envs Clerk/JWT e smoke test em `atelier.studioveronna.com.br`) e atacar Agenda anti-overbooking + desligamento do `supabase` legado em `DailyJamDropdown.tsx`.

## 2. Marcos Concluidos Recentemente
- [Sistema Fórmula de Lançamento (SLA) — local, uncommitted] Migration `023`, motor 8 dimensoes -> 17 arquiteturas, 10 macrofases (`00`–`09`), 15 docs, trava de conformidade BR na Fase `08`, KPIs reais, integracao CRM/Tags/QG/Analytics e Mesa `/admin/lancamentos` (26 arquivos novos `<=293L`; `npm test` 75/75 e `verify-fast` VERDE).
- [PDF Mensal Tessera Anti-AI Design (`3cc6c73`, `31f330c`)] Reconstrucao do motor `components/pdf/tessera/` (5 modulos `<=298L`) com tipografia suica, papel algodao `#FAF7F2` e zero ornamentos genericos.
- [Home Acoes Rapidas QG (`9de63b9`)] Cards de formularios do QG em `/home` com botoes diretos de WhatsApp e PDF restritos a `admin`/`gestor` (`GET /api/home/forms/export`).
- [Analytics Agencias (`2895a3f`)] Finalizacao e reativacao de projetos com agencias via `POST /api/agencies/[id]/{close,reactivate}`.
- [Home Minimalista + Focus Cards & Avatares (`371ca26`, `5fe4b39`)] Remocao de linhas da Agenda e degrade das Demandas; Focus em `Awesome Serif` e `ClientAvatar.tsx` enquadrado.
- [Auth Hardening + Home v2 + Analytics Clientes + QG v2 (`a138878`)] Guardas `503` Clerk/JWT, Vitrine Stories + Agenda <-> Tessera (`022`), `close/reactivate` de projetos e Master-Detail `/admin`.

## 3. Dividas Tecnicas Abertas (Priorizadas)
1. **P0 Commit/Deploy Lançamentos + Producao:** validar manualmente `/admin/lancamentos` em localhost, commitar/pushar a feature, confirmar aplicacao de `022` e `023` no Neon de producao + envs `CLERK_SECRET_KEY` (`sk_live_`)/`JWT_SECRET` na Vercel e rodar smoke test em `atelier.studioveronna.com.br` (`/home`, `/admin`, `/admin/analytics`, `/admin/lancamentos`, `/admin/jtbd`, `/admin/fio`, PDF Tessera). *(Nota: suite Vitest `npm test` ja foi validada em 75/75 e 408/408 PASS).*
2. **P1 Agenda Anti-Overbooking & Google Calendar:** captacao coletiva bloquear pedidos individuais no mesmo horario, filtro por agenda do colaborador selecionado e credenciais OAuth/Studio do Google Calendar.
3. **P1 Desligar Supabase Legado & Alinhar PDF de Formularios:** migrar `DailyJamDropdown.tsx` (e checar `AppSidebar.tsx`) para `/api/sintonia` (Neon); alinhar PDF de formularios do QG (`qgPdfActions.tsx` / `/api/home/forms/export`) ao novo motor Anti-AI Design.
4. **P2 Enxugar Modulos >300L:** `SettingsContractsTab.tsx` (445L), `NewProjectModal.tsx` (425L), `homeQueries.ts` (407L), `homeAggregator.ts` (399L), `qgHelpers.ts` (334L), `tesseraSync.ts` (313L), `QgDossierPane.tsx` (304L) + 7 modulos anteriores de Sintonia/Tessera.
5. **P2 Pulso Instagram Dormente & Upload Docs Lançamento:** decidir futuro de `studioPulse*`/`QgProductivityView.tsx`; adicionar upload direto (`file_url`) na aba Documentos (15) de Lançamentos; auditar `.catch(() => [])` em `lib/idv/` e `lib/clients/`.

## 4. Licoes Aprendidas & Bugs Recorrentes Resolvidos
- `WorkItemStatus` canonico do Tessera nao possui `'backlog'` — o estado pre-execucao e `'inbox'` (usado para bloquear macrofases futuras `launch_phase_locked: true` ate promocao para `'ready'`).
- Na matriz de recomendacao de arquiteturas (`launchReadinessEngine`), `business_model` explicito (`saas`, `servico_b2b`, `produto_fisico`, `comunidade`) deve ter precedencia sobre heuristicas genericas de ticket/complexidade.
- `public.social_posts` usa `scheduled_date` (nunca `scheduled_for`); `profiles.username` e slug de login do Atelier (IG real vem de `profiles.instagram` / `instagram_profiles.username`).
- Datas nao-ISO quebram `<input type="date">` e `PATCH /api/clients/[id]` (`500`): normalizar sempre via `toIsoDateOnly` / `toSafeIsoTimestamp` (`lib/dateInput.ts`).
- `resolveClerkPrincipal()` exige retry em `23505` paralelo entre `/api/auth/me` e `/api/auth/clerk/session`, e `ClerkLoginCard` nao deve reabrir form quando `isSignedIn === true` (`400 session_exists`).
