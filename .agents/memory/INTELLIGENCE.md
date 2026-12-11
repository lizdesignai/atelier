# Inteligencia Organica & Critica do Projeto
<!-- Teto rigoroso: 70 linhas | Sem elogios vazios; calibrado por @project-pulse -->

## 1. Coerencia Produto x Codigo
- **Nucleo Tessera (ADR-01 & ADR-05):** `tesseraIntelligence.ts`, `TaskDrawer.tsx` e `tessera/productivity/page.tsx` estao fatiados em modulos `<300L`; `OperationalGovernanceCard` agora monitora a proporcao `completion_prompt` vs `tessera_focus` para proteger o modelo Ridge contra chutes retroativos.
- **Fluxo Editorial Integrado (Presenca -> Cockpit -> Tessera):** planejamento criado uma unica vez em `ig_editorial_plans`, aprovado via Cockpit (calendario ludico) ou PDF/manual no Presenca, gerando demandas roteadas por formato (`reel`, `post_estatico`, `carrossel`, `story`, `texto`) com fonte unica em `tessera_work_items` ↔ `tasks`/`social_posts`.
- **Cockpit do Cliente:** saiu do visual template com badges pulsantes para um sistema editorial com filtros, seletor de ciclos anteriores e vitrine de artes prontas ao lado do Instagram.

## 2. Hotspots, Pontos Cegos & Riscos Silenciosos
- **Monolitos criticos ainda abertos (ADR-01):** `cockpit/page.tsx` caiu ~440L com a extracao de `InstagramProfileWidget` e `CockpitEditorialTimeline`, mas ainda tem `~2.850L` (modais inline + view IDV/Mapa); seguem `admin/motion-studio/page.tsx` (7.151L), `comunidade/page.tsx` (3.229L), `admin/page.tsx` (2.757L), `ProjectsManager.tsx` (2.259L) e `CommandCenterView.tsx` (~615L).
- **Edicao reversa Presenca -> Tessera:** edicoes no Tessera sincronizam para `tasks` e `social_posts` via `lifecycleBridge.ts`, mas edicoes pontuais feitas em telas legadas diretamente sobre `tasks` (sem passar por `/api/tessera/work-items/[id]`) ainda nao propagam de volta para `tessera_work_items`.
- **Estado local de reload no Cockpit:** acoes de aprovar/ajustar arte no `ClientReadyArtsWidget` usam `window.location.reload()` por acoplamento com `fetchCockpitData` dentro de `useEffect` em `cockpit/page.tsx`.
- **Cobertura de testes:** `editorialPlanningAndRouting.test.ts` cobre roteamento por formato, calculo `-5d` e travas Presenca/Veronna em memoria; fluxos SQL de `editorialPlanService.ts` e `CycleEngine.ts` ainda nao tem teste de integracao contra Neon real.

## 3. Trade-offs & Dissonancias Abertas
- `016_editorial_planning.sql` existe como migration formal e tambem como bootstrap idempotente em `schema.ts` (garante resiliencia caso a migration nao tenha sido rodada manualmente antes do deploy).
- `AnalyticsModals.tsx` normaliza novos links para `{ title, url }`, mas ainda nao usa o componente `ExternalLinksInput.tsx` compartilhado (mantido layout local para evitar regressao fora de escopo).

## 4. Top 3 Alavancas 80/20
1. **Validar em `localhost:3001`, rodar `npm run db:migrate` e commitar em blocos atomicos** toda a onda atual antes de abrir nova frente.
2. **Fatiar os modais/views restantes de `cockpit/page.tsx` (`~2.850L` -> `<300L`)** e substituir `window.location.reload()` por `refetchCockpitData`.
3. **Unificar escritas de `tasks` nas telas legadas (Focus/Analytics/VisualFlow)** para chamar `/api/tessera/work-items/[id]` ou helper unico, fechando 100% da simetria bidirecional.

## 5. Pulso Atual
- **Coesao/Modularidade:** Excelente no nucleo `lib/tessera/`, `components/cockpit/*`, `components/presenca/planning/*` e `tessera/productivity/`; ainda baixa no shell restante de `cockpit/page.tsx` e monolitos externos.
- **Risco Principal:** working tree grande ainda sem commit apos 3 entregas encadeadas (Tessera productivity, Planejamento Editorial e Redesign Cockpit).
