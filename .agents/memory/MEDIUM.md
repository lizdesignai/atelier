# Memoria de Medio Prazo (Ciclo, Sprints & Dividas)
<!-- Teto rigoroso: 60 linhas | Poda obrigatoria: mantenha apenas os ultimos 5-8 marcos -->

## 1. Foco do Ciclo Atual
- Central de Operacoes do Tessera (Fases 0-4) concluida, build offline destravado e banco Neon sincronizado (`001`–`015`); proximo ciclo: validacao visual em localhost e fatiamento dos monolitos legados (ADR-01).

## 2. Marcos e Sprints Concluidos Recentemente
- [Inicial] Implantacao do Antigravity Pro Kit, skills de nicho e Memoria em 3 Camadas.
- [Tessera Fase 0-1] Politica operacional versionada (`013`), prontidao de dados, painel inicial e PDF basico.
- [Tessera Fase 2 + Pilares] Aprovacao/rejeicao com simulacao antes/depois, lembrete anti-spam 12h, `MemberWorkProfileModal` (`014`), roteamento com trava, `/tessera/workload`, visoes Projeto/Cliente/Colaborador, lexico simples e PDF 3 paginas.
- [Tessera Fase 3] Previsao de duracao (Ridge log-escala + conformal P50/P85) e risco (logistica L2), backtest temporal 75/25 sem leakage, gate de publicacao e previa em Nova Demanda.
- [Hardening Pre-Fase 4] Escritas concorrentes do `AtelierPMEngine` aposentadas (delegando `getOptimalAssignee` para `/api/tessera/operations/route-preview`), `Roboto` migrado para `next/font/local`, `013`/`014` aplicadas no Neon e commits atomicos criados.
- [Tessera Fase 4] Snapshots diarios de backtest (`015_tessera_governance_snapshots.sql`), cache TTL 60s, telemetria de aceitacao agregada no estúdio (`OperationalGovernanceCard` + PDF) e testes HTTP de `/api/tessera/operations/*`.

## 3. Dividas Tecnicas Abertas (Priorizadas)
1. Fatiar monolitos criticos acima de 300L (ADR-01), priorizando Tessera (`tesseraIntelligence.ts` 1.557L, `TaskDrawer.tsx` 1.377L, `productivity/page.tsx` 1.268L) e convergencia com `operationalDesk.ts` (~375L).
2. Avaliar aposentadoria gradual dos helpers legados restantes em `AtelierPMEngine` (Grupo B: `prioritizeDailyTriage`, `unlockDependencies`, `syncTaskContent`) conforme migracao para APIs do Tessera/Presenca.
3. Acompanhar adocao do registro de `actual_minutes` reais (>=30 entregas) no Focus para sair de `calibrating` -> `published` na previsao estatistica.

## 4. Licoes Aprendidas & Bugs Recorrentes Resolvidos
- Sempre incluir `version` otimista no payload de recomendacoes da API para que `approve` nao falhe na UI.
- Nunca deixar paginas ou motores legados (`AtelierPMEngine`, `/api/cron/engine`, `/api/jtbd/data`) disputarem atribuicoes ou status diretamente sobre `tasks`.
- Manter gate de publicacao preditiva e telemetria estritamente no nivel do estudio (ADR-05) para proteger a equipe contra previsoes artificiais ou rankings punitivos.
