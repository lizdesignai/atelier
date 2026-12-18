# Estado Atual do Projeto
- Memoria ativa consolidada em `.agents/memory/SHORT.md` (consulte tambem `MEDIUM.md`, `LONG.md`, `INTELLIGENCE.md` e `NEXT_PROMPT.md`).
- Base `main` em `31f330c` + feature **Sistema Fórmula de Lançamento** pronta no working tree (`npm test` 75/75 arquivos / 408/408 testes PASS; `verify-fast` VERDE 172,5s).
- Proximo passo: validar `/admin/clientes` + `/admin/lancamentos` em localhost, commitar/pushar, confirmar `022` + `023` + envs Clerk/JWT em prod (`atelier.studioveronna.com.br`) e atacar Agenda anti-overbooking.
