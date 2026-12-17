# Estado Atual do Projeto
- Memoria ativa consolidada em `.agents/memory/SHORT.md` (consulte tambem `MEDIUM.md`, `LONG.md`, `INTELLIGENCE.md` e `NEXT_PROMPT.md`).
- Base `main` em `1e4fbaa` com lote local nao commitado: Auth hardening, Home v2 (`022`), Analytics finalizacao de projetos e QG da Liziane v2 (`verify-fast` VERDE 78,6s, 392/392 testes PASS).
- Proximo passo: validacao visual final, `@release-audit`, aplicar `022_booking_tessera_sync.sql` no Neon de producao e publicar em `origin/main` conferindo envs Clerk/JWT na Vercel.
