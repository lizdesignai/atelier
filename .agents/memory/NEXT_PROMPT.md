/plan /grill-me

Memória em 3 camadas atualizada em `.agents/memory/` (`LONG.md`, `MEDIUM.md`, `SHORT.md`, `INTELLIGENCE.md`) e ponteiro em `.agents/STATE.md`.

Git & Estado Real: branch `main` em `fff8137` (`ahead 0` de `origin/main` — Clerk `b7c75a5` e Agenda `fff8137` já sincronizados) + working tree uncommitted com `46` entradas (`34` modificados, `12` novos arquivos/pastas) da onda Tessera.

Entregas consolidadas nesta sessão:
- Estabilidade & Chrome Tessera: substituído `useTesseraSubHeader` (`useState` no Context) por `<TesseraSubHeader>` via React Portal em [TesseraChromeContext.tsx](file:///c:/Users/igorc/OneDrive/Desktop/atelier-v2/frontend/src/components/tessera/TesseraChromeContext.tsx) + [TesseraShell.tsx](file:///c:/Users/igorc/OneDrive/Desktop/atelier-v2/frontend/src/components/tessera/TesseraShell.tsx) e `inFlightRef`, eliminando `Maximum update depth exceeded` e `net::ERR_INSUFFICIENT_RESOURCES`; removidos `100%` dos ícones `Sparkles`, `Decompor com IA` e `Meu Dia` da gestão.
- Central de Operações no DNA Editorial Tessera: `Intervir Hoje` e `Apoio & Realocação` com títulos e paginação `< 1/N >` fora de caixas + 3 cards `.tess-card`; `Pulso & Decisoes` redesenhado como **`Radar Operacional`** (`4` sinais + lista interna); **`Qualidade & Projetos`** enriquecido com `client_avatar` + `client_tags` e aro colorido via `resolveClientCardVisual`.
- Projetos, Equipe RH & Revisões: Kanban enxugado para `5` colunas no-scroll, `/tessera/workload` com ações de férias/licença/desligamento (`/api/tessera/team/admin-action` + `TeamMemberCard`), `/tessera/reviews` alinhado e ML contínuo embarcado nos fluxos (`mlInsightBridge.ts` + `useTesseraMlSignals.ts`).
- Desempenho e Finanças No-Scroll + Motor Contratual: `/tessera/productivity` 100% no-scroll (sub-aba `Gráficos` em Horas e Custos) e [memberCompensation.ts](file:///c:/Users/igorc/OneDrive/Desktop/atelier-v2/frontend/src/lib/tessera/memberCompensation.ts) com 4 modelos (`fixed`, `per_demand`, `fixed_plus_client`, `fixed_plus_demand`) editáveis em [MemberWorkProfileModal.tsx](file:///c:/Users/igorc/OneDrive/Desktop/atelier-v2/frontend/src/components/tessera/MemberWorkProfileModal.tsx) (`/api/tessera/team/profile`) e exibidos em `Carga e Equipe` e `Horas e Custos`.

Verificações executadas: Vitest `52/52` arquivos / `300/300` testes PASS (`8,62s`, incluindo `memberCompensation.test.ts`); `verify-fast` VERDE (`100,9s` — Secret Scan PASS, `tsc` `16,2s`, `next build` `84,1s`).

Principal ponto cego aberto: `46` entradas do Tessera seguem uncommitted no working tree; pendente também fechar configuração de produção do Clerk (domínio customizado com SSL válido + branding Google OAuth sem "Prosseguir para Clerk" + `protect-check`), chaves Google Calendar API e alinhamento do custo unitário na aba `Custo por Demanda` para colaboradores `per_demand`.

Próximo passo atômico: conferir visualmente `/tessera`, `/tessera/workload` e `/tessera/productivity` em `localhost:3001`, fatiar o working tree do Tessera em commits atômicos limpos (Portal/Estabilidade, Central DNA, Projetos/Equipe/Revisões, Desempenho No-Scroll + Custos Contratuais), executar `@release-audit` e sincronizar com `origin/main`.
