# Memoria de Medio Prazo (Ciclo, Sprints & Dividas)
<!-- Teto rigoroso: 60 linhas | Poda obrigatoria: mantenha apenas os ultimos 5-8 marcos -->

## 1. Foco do Ciclo Atual
- Fluxo integrado Presenca -> Cockpit -> Tessera + Redesign Editorial do Cockpit concluidos; proximo passo: validacao visual em localhost, migration `016` no Neon, commits atomicos e reducao dos monolitos restantes fora do nucleo Tessera (`cockpit/page.tsx`, `admin/projetos/page.tsx`).

## 2. Marcos e Sprints Concluidos Recentemente
- [Tessera Fase 3 & Hardening] Previsao de duracao (Ridge + P50/P85) e risco (logistica L2), backtest temporal 75/25 sem leakage, gate de publicacao e aposentadoria de escritas concorrentes do `AtelierPMEngine`.
- [Tessera Fase 4] Snapshots diarios (`015_tessera_governance_snapshots.sql`), cache TTL 60s, telemetria agregada (`OperationalGovernanceCard`) e testes HTTP de `/api/tessera/operations/*`.
- [Tessera Convergencia & Fatiamento] `operationalSnapshot.ts` unificou leituras; `tesseraIntelligence.ts`, `TaskDrawer.tsx` e `tessera/productivity/page.tsx` fatiados `<300L` (ADR-01); captura real de `actual_minutes` + telemetria `capture_quality` (`completion_prompt` vs `tessera_focus`).
- [Planejamento Editorial & Roteamento PS1-PS3] Migration `016`, aba `Planejamento` no Presenca (com PDF, aprovacao -5d e `ExternalLinksInput`), trava estrita Presenca (IG) vs Studio Veronna (IDV), roteamento por formato (`texto`, `post_estatico`, `carrossel`, `story`, `reel`) e sync unico via `lifecycleBridge`.
- [Cockpit Editorial Precision] Novo `InstagramProfileWidget.tsx` (sem `Tempo Real`), `CockpitEditorialTimeline.tsx` (Grade/Lista, filtros, meses anteriores), `ClientReadyArtsWidget.tsx` no lugar de *Governança do Ciclo*, `ClientEditorialCalendarModal.tsx` e correcao de contagem historica em `CycleEngine.ts`.

## 3. Dividas Tecnicas Abertas (Priorizadas)
1. Fatiar `cockpit/page.tsx` (`~2.850L`), `admin/projetos/page.tsx` (`~1.550L`), `CommandCenterView.tsx` (`~615L`) e os monolitos legados (`admin/motion-studio/page.tsx` `7.151L`, `comunidade/page.tsx` `3.229L`, `admin/page.tsx` `2.757L`).
2. Aplicar `016_editorial_planning.sql` no Neon via `npm run db:migrate` e validar em producao/localhost se clientes antigos corrigiram `cycle_number`.
3. Aposentar helpers legados restantes em `AtelierPMEngine` (Grupo B: `prioritizeDailyTriage`, `unlockDependencies`, `syncTaskContent`).
4. Acompanhar adocao de `actual_minutes` reais (>=30 entregas) e proporcao `completion_prompt` vs `tessera_focus` no `OperationalGovernanceCard`.

## 4. Licoes Aprendidas & Bugs Recorrentes Resolvidos
- Nunca usar `projects.billing_date` como data inicial do cliente em `CycleEngine`: `advanceCycle` atualiza `billing_date` mensalmente e fazia clientes antigos voltarem para `Ciclo #1`.
- Sempre incluir `allPosts` (`social_posts` em `pending_approval`) junto com `monthTasks` no Cockpit para evitar que artes prontas vindas do VisualFlow fiquem invisiveis.
- Centralizar inputs de links externos em `ExternalLinksInput` + `resolveExternalLink` evita divergencia de formato (`string` vs `{ title, url }`) entre Presenca, Analytics, Focus e Tessera.
- Em `createItem(orgId, input, actor)`, o terceiro parametro e `actor` e `metadata` deve ser gravada em seguida ou via patch tipado.
