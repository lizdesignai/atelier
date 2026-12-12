# Memoria de Medio Prazo (Ciclo, Sprints & Dividas)
<!-- Teto rigoroso: 60 linhas | Poda obrigatoria: mantenha apenas os ultimos 5-8 marcos -->

## 1. Foco do Ciclo Atual
- Consolidacao completa do Tessera (Central de Operacoes no DNA editorial, Projetos 5 colunas no-scroll, Equipe RH, Revisoes, Desempenho e Financas no-scroll + motor contratual de custos por colaborador) concluida no working tree (`46` entradas uncommitted em `main` sobre `fff8137`, sincronizado com `origin/main`). Proximo passo: validacao visual em `localhost:3001`, fatiar commits atomicos do Tessera, rodar `@release-audit` e sincronizar `origin/main`.

## 2. Marcos Concluidos Recentemente
- [Tessera Consolidacao, DNA Visual & Custos Contratuais (uncommitted)] Portal `<TesseraSubHeader>`, 0 `Sparkles`, Central (`Intervir Hoje` e `Apoio & Realocacao` fora de caixas, `Radar Operacional`, `Qualidade & Projetos` com foto/iniciais + aro da tag), Projetos 5 colunas no-scroll, Equipe RH (ferias/licenca/desligamento), Revisoes e Desempenho no-scroll + 4 modelos contratuais (`memberCompensation.ts`).
- [Agenda Funcional (`fff8137`)] Motor Seg-Sab 08h-18h, bloqueio de dia inteiro para captacao, integracao hibrida Google Calendar e UI cliente/admin com testes (`availabilityEngine.test.ts`, `agendaFlows.test.ts`).
- [Clerk Auth & Atelier Aberto (`b7c75a5`)] Sincronizacao de contas legadas (`clerk_user_id`), modal editorial, protecao callback e liberacao de Comunidade/Agenda/O Mapa para contas sem produto ativo.
- [Analytics, Focus & Chrome Unificados (`5d579a6`..`c2d5db4`)] `FocusWorkspace` 4 colunas vivas no-scroll, Carteira full-edge, higiene Neon (127 itens), `/api/auth/activity`, `AppHeader` (`175L`), `InstagramClientNavPill` (`271L`) e renomeacao `Gestão de Marca`.
- [Portal do Cliente IDV (`/`, `e247cb6`..`709c967`)] Mobile no-scroll com capas `9:16`, Bastidores (`018`), `SlideToSeal` e cronograma real.
- [Studio Veronna IDV (`/admin/projetos`, `2fd93d4`..`d321f6b`)] 7 etapas (`06 Entrega` -> `07 Linkpage`), `TaskDrawer` e `AssigneeBadge`.
- [CRM 360° & Gestao de Trafego (`55a2919`..`b8a4625`)] `/admin/clientes`, Resend, 8 auto-tags com supressao manual e fim do fallback `1420`.

## 3. Dividas Tecnicas Abertas (Priorizadas)
1. Validar visualmente em `localhost:3001` (`/tessera`, `/tessera/projects`, `/tessera/workload`, `/tessera/reviews`, `/tessera/productivity`) e fatiar o working tree do Tessera (`46` entradas) em commits atomicos limpos + `@release-audit` + `git push`.
2. Configurar chaves reais de producao do Clerk (trocar instancia dev `pk_test`/`sk_test`, branding Google OAuth "Atelier / Veronna" e checar `protect-check`) e credenciais de API do Google Calendar quando disponiveis.
3. Auditar `.catch(() => [])` silenciosos residuais (`lib/idv/`, `lib/clients/`) e textos secundarios legados de `"Presença"` em `components/presenca/`.
4. Fatiar modulos >300L restantes (`MemberWorkProfileModal.tsx`, `ProductivityTimesheetTab.tsx`, `CommandCenterView.tsx`, `clientCampaignService.ts`, `campanhas/page.tsx`, `ClientTagsManagerModal.tsx`).
5. Validar E2E os fluxos vivos (Focus -> Cliente -> Concluidas, Agenda + Google Calendar, contratos de colaboradores) e acompanhar acumulo de `actual_minutes` (>=30 entregas) para `prediction_ready`.

## 4. Licoes Aprendidas & Bugs Recorrentes Resolvidos
- Nunca passar ReactNode para `useState` via `useEffect` em Context (`TesseraChromeContext`): gera `Maximum update depth exceeded` e rajada `net::ERR_INSUFFICIENT_RESOURCES`. Usar `createPortal` em DOM slot (`<TesseraSubHeader>`) + `inFlightRef`.
- `public.profiles` usa `contract_status` (`active` | `dismissed`), nao coluna `status`; `public.projects` usa `service_type`/`type`, nao `service`.
- Em `operationalSnapshot.ts` e `timesheetBreakdown.ts`, `resolveMemberCompensation(settings)` so deve sobrepor `base_salary` quando `settings.compensation` for salvo explicitamente (preserva fallback `base_salary` + 25%).
- Nao remover margens centralizadas (`max-w-[1500px]` / `max-w-7xl` e padding de `ClientShell`), nao usar icones `Sparkles`, e manter titulos/seletores de `Intervir Hoje` e `Apoio & Realocacao` fora de caixas.
