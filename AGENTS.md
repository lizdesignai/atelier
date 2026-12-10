# AGENTS.md - atelier-v2

## 1. Identidade e Memoria
- **Projeto:** atelier-v2
- **Stack:** Node.js / TypeScript
- **Estado vivo:** leia @.agents/STATE.md antes de iniciar qualquer sprint ou feature.

## 2. Mapa Rapido do Repositorio
- `backend/` (config/, integrations/, jobs/, repositories/, services/, src/)
- `frontend/` (db/, docs/, public/, scripts/, src/)
- `scripts/` (archive/, lib/)
- Pastas de dados, caches, builds e dependencias estao bloqueadas em `.antigravityignore`.

## 3. Verificacao e Controle de Qualidade
- Apos editar codigo, execute a skill `verify-fast` (typecheck, build, lint/pytest e secret scan).
- Validacao visual e manual em localhost; nao dispare subagente `browser` sem pedido explicito.
- Respeite o Circuit Breaker: 2 falhas seguidas no mesmo erro -> pare e apresente diagnostico.

## 4. Protocolo Operacional
1. Features novas ou refactors: iniciar com `/plan /grill-me` em chat limpo.
2. Erro de direcao no chat: usar `/rewind` em vez de acumular correcoes no historico.
3. Fim de sprint ou ~120 passos: rodar a skill `handoff` e abrir nova conversa.
4. Antes de commit/push relevante: invocar `@release-audit`.

## Memoria Hierarquica e Inteligencia Critica
- Ao iniciar um chat novo, leia nesta ordem: @.agents/memory/LONG.md -> @.agents/memory/MEDIUM.md -> @.agents/memory/SHORT.md -> @.agents/memory/INTELLIGENCE.md.
- Use @project-pulse para auditoria critica do projeto e handoff ao encerrar cada sessao.
