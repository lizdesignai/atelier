/plan /grill-me

Memória em 3 camadas atualizada em `.agents/memory/` (`LONG.md`, `MEDIUM.md`, `SHORT.md`, `INTELLIGENCE.md`) e ponteiro em `.agents/STATE.md`.

- **Git & Neon (estado real):** branch `main` em `89f0665` (`ahead 41` de `origin/main`) + working tree uncommitted (`18` arquivos legados removidos, `29` modificados e `13` novos módulos/pastas). Neon migrado até `018` (`idv_studio_updates`), com higiene executada (`127` itens sintéticos/órfãos/antigos arquivados em `tessera_work_items`, `311 -> 257` abertas) e tag `presenca` atualizada para `Gestão de Marca`.
- **Entregas consolidadas nesta sessão:**
  - **Camada unificada & Telemetria:** rotas `/api/analytics/{operational,live,bulk,meta}`, `/api/auth/activity` (horas trabalhadas do dia + dias ativos reais por atividade executada), `opsBroadcast.ts`, `coverMedia.ts`, `clientVisualMeta.ts` e `decideReview()` com `target_status` (`client_approval` | `done`).
  - **Meu Focus (`/admin/jtbd`, `/tessera/focus`):** 4 colunas vivas no-scroll (`A Fazer` com gradiente vivo `.focus-active-card` no card em execução -> `Revisão Interna` -> `Aprovação do Cliente` -> `Concluídas`), retrato sem sombra/carga e sem `"Meu Espaço"`, foto full-edge nas contas atribuídas, aro de situação + pílula na cor do produto, `PriorityBadge` só símbolo e filtro único com busca por ícone.
  - **Analytics (`/admin/analytics`):** header enxuto, Carteira full-edge (`ClientEdgePhoto`) e Fila Global redesenhada com pulso `Ao vivo`, triagem rápida e miniatura de capa.
  - **Chrome Global & Renomeação:** `AppHeader.tsx` (`843L -> 175L`) compacto com popover em 1 linha de horas/dias e botão `Notificações`, `InstagramClientNavPill.tsx` (`558L -> 271L`) enxuta e renomeação global do produto `Presença` -> `Gestão de Marca`.
- **Verificações executadas:** Vitest `43/43` arquivos / `261/261` testes PASS (`9,94s`); `verify-fast` VERDE (`110,2s` — Secret Scan PASS, `tsc` `14,1s`, `next build` `95,1s`). Todos os módulos novos/refatorados `<300L` (ADR-01).
- **Principal ponto cego aberto:** working tree grande ainda uncommitted somado a `41` commits locais sem `git push` em `main` enquanto o Neon já recebeu higiene, rename de tag e migrations `016..018`, além de `.catch(() => [])` residuais e testes E2E pendentes.
- **Próximo passo atômico:** fatiar o working tree atual em commits atômicos limpos (Camada de Dados/Higiene, Focus, Analytics, Header/Bottom Pill + Gestão de Marca), executar `@release-audit` e sincronizar `main` com `origin/main`.
