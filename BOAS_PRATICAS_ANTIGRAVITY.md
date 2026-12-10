# Playbook Operacional - Antigravity Pro Kit

Padrao obrigatorio para maxima inteligencia e economia de cota em todos os projetos.

## 1. Fluxo de Trabalho por Feature / Sprint
1. **Planejar antes de codar:** Abra um chat limpo e comece com `/plan /grill-me <descricao da feature>`.
2. **Escolher o modelo certo e nao trocar no meio do chat:**
   - Features / arquitetura / multi-arquivo: **Orchestrator** (planejador + executor Hydrogen).
   - Ajustes pontuais de UI, copy, testes ou pequenos fixes: **Gemini 4 Hydrogen** (Fast Mode).
   - Revisao critica de copy, seguranca ou code review: **Claude Sonnet/Opus** (equilibra o 2o pool de cota).
3. **Cirurgia de erro:** Se o agente errar o rumo, use `/rewind` imediatamente em vez de discutir por 10 turnos.
4. **Duvida paralela:** Use `/btw <pergunta>` para nao sujar o historico da tarefa principal.
5. **Encerramento limpo:** Ao finalizar o sprint ou chegar perto de 120 passos, rode a skill `handoff` e abra um novo chat.

## 2. Regras de Ouro Anti-Vazamento
- **Nunca** empilhe dois sprints no mesmo chat.
- **Nunca** faca microajustes de CSS no fim de uma thread de arquitetura.
- **Nunca** aprove subagente `browser` para conferencias visuais simples que voce ve em 5 segundos no `localhost`.
- **Sempre** rode `agy-audit` semanalmente: qualquer arquivo `.db` acima de 25 MB e sinal de thread que ja deveria ter sido encerrada.
