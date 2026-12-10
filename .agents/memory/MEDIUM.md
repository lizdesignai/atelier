# Memoria de Medio Prazo (Ciclo, Sprints & Dividas)
<!-- Teto rigoroso: 60 linhas | Poda obrigatoria: mantenha apenas os ultimos 5-8 marcos -->

## 1. Foco do Ciclo Atual
- Consolidar Central de Operacoes do Tessera (Fases 0-3 prontas no codigo): validar em localhost, eliminar conflito com `AtelierPMEngine`, destravar `next build` e iniciar Fase 4.

## 2. Marcos e Sprints Concluidos Recentemente
- [Inicial] Implantacao do Antigravity Pro Kit, skills de nicho e Memoria em 3 Camadas.
- [Tessera Fase 0-1] Politica operacional versionada, prontidao de dados, painel inicial e PDF basico.
- [Tessera Fase 2 + Pilares] Aprovacao/rejeicao com simulacao antes/depois, lembrete anti-spam 12h, Perfil de Trabalho (clientes/projetos/ausencias/WIP), roteamento automatico com trava, unificacao de `/tessera/workload`, visoes Projeto/Cliente/Colaborador, lexico simples e PDF executivo em 3 paginas.
- [Tessera Fase 3] Modelos preditivos de duracao (Ridge log-escala + conformal P50/P85) e risco (logistica L2), backtest temporal 75/25 sem leakage, gate de publicacao, painel e previa em Nova Demanda.
- [Pulse] Calibracao de `INTELLIGENCE.md` identificando `AtelierPMEngine` legado, monolitos >1.200L e mega-commits `"."`.

## 3. Dividas Tecnicas Abertas (Priorizadas)
1. Neutralizar/redirecionar escritas automaticas de `AtelierPMEngine` (`/admin/jtbd`, `/admin/analytics`, `/admin/projetos`) para o nucleo do Tessera.
2. Trocar `Roboto` (`next/font/google` em `frontend/src/app/layout.tsx`) por fonte local/self-hosted para destravar `next build` no `verify-fast`.
3. Aplicar migracoes aditivas `013_tessera_operational_policy.sql` e `014_tessera_operational_profiles_and_decisions.sql` no Neon apos confirmacao.
4. Quebrar commits em lotes atomicos descritivos e fatiar monolitos criticos (`tesseraIntelligence.ts` 1.557L, `TaskDrawer.tsx` 1.377L, `productivity/page.tsx` 1.268L).
5. Persistir snapshots de backtest e taxa de aceitacao de sugestoes (Fase 4).

## 4. Licoes Aprendidas & Bugs Recorrentes Resolvidos
- Sempre incluir `version` otimista no payload de recomendacoes da API para que `approve` nao falhe na UI.
- Nunca deixar paginas do Tessera consumirem endpoints legados (`/api/jtbd/data`); manter fonte unica no servidor.
- Manter gate de publicacao preditiva para impedir previsoes artificiais enquanto o apontamento real for baixo.
