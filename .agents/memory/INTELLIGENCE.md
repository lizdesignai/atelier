# Inteligencia Organica & Critica do Projeto
<!-- Teto rigoroso: 70 linhas | Sem elogios vazios; calibrado por @project-pulse -->

## 1. Coerencia Produto x Codigo
- **Tessera (Fases 0-3):** consolidou fonte unica de carga, roteamento com trava de seguranca, lexico simples e previsao com validacao temporal sem data leakage.
- **Conflito de motores:** telas legadas (`/admin/jtbd`, `/admin/analytics`, `/admin/projetos`, `MonthlyPlanningDashboard`) ainda executam `AtelierPMEngine` (`distributeUnassignedTasks`, `executeDailyWorkloadAllocation`, `getOptimalAssignee`) no client-side, podendo atropelar aprovacoes, ausencias e limites do Tessera.
- **Dispersao de escopo:** Motion Studio, Comunidade, Booking/Clerk, Cockpit, Financeiro e Tessera dividem o mesmo app Next.js, diluindo foco de manutencao.

## 2. Hotspots, Pontos Cegos & Riscos Silenciosos
- **Monolitos criticos (ADR-01 exige <300L):** `admin/motion-studio/page.tsx` (7.151L), `cockpit/page.tsx` (3.363L), `comunidade/page.tsx` (3.229L), `admin/page.tsx` (2.757L), `lib/motion-studio/svgPipeline.ts` (2.626L), `ProjectsManager.tsx` (2.259L). No Tessera: `tesseraIntelligence.ts` (1.557L), `TaskDrawer.tsx` (1.377L), `productivity/page.tsx` (1.268L).
- **Higiene de Git fragil:** 10 dos ultimos 12 commits tem mensagem `"."` e mega-lotes de ate 122 arquivos / +18.748 linhas (`c8b76c9`, `cefd367`), inviabilizando rollback ou `git bisect`.
- **Build cego:** `Roboto` via `next/font/google` em `frontend/src/app/layout.tsx` quebra `next build` no `verify-fast` sem rede externa.
- **Banco e adocao:** migracoes `013` e `014` pendentes no Neon (falta indice `idx_tessera_audit_ops_decisions`); Fase 3 permanece em `calibrating` ate a equipe registrar `actual_minutes` reais (>=30 entregas) no Focus.

## 3. Trade-offs & Dissonancias Abertas
- Consultas paralelas de capacidade/projetos em `tesseraIntelligence.ts` e `operationalDesk.ts` (~375L) ainda exigem convergencia.
- Treino em memoria da Fase 3 (<600 itens) evita infra extra agora, mas pedira cache/snapshots persistidos na Fase 4; rotas `/api/tessera/operations/*` ainda nao tem testes de integracao HTTP.

## 4. Top 3 Alavancas 80/20
1. **Desligar/redirecionar escritas do `AtelierPMEngine`** em `/admin/jtbd` e `/admin/analytics` para o nucleo do Tessera, eliminando dois motores disputando atribuicoes.
2. **Trocar `Roboto` (`next/font/google` em `layout.tsx`)** por fonte self-hosted/local + aplicar `013` e `014` no Neon para ter `verify-fast` 100% verde e indices ativos.
3. **Adotar commits atomicos descritivos** e aposentar rotas legadas redundantes antes de iniciar a Fase 4.

## 5. Pulso Atual
- **Coesao/Modularidade:** Alta nos novos modulos Tessera Fase 2/3 (<280L); critica nos monolitos legados (ate 7.151L).
- **Risco Principal:** `AtelierPMEngine` legado disputando atribuicoes com o Tessera + `next build` bloqueado por `next/font` + mega-commits `"."`.
