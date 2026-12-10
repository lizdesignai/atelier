---
description: "Encerra a sessao atualizando a memoria em 3 camadas (.agents/memory/) + INTELLIGENCE.md, salva .agents/memory/NEXT_PROMPT.md e devolve o prompt denso pronto para abrir o proximo chat limpo."
---
# Workflow /handoff

Execute a skill `handoff` (v3) sem alterar codigo de producao:

1. Atualize e pode `.agents/memory/SHORT.md` (<=40 linhas), `MEDIUM.md` (<=60 linhas se fechou marco/divida), `LONG.md` (<=80 linhas apenas em ADR permanente) e `INTELLIGENCE.md` (<=70 linhas com leitura critica real).
2. Colete evidencias reais da sessao (verificacoes rodadas, status do Git, caminhos/contratos-chave e principal ponto cego) e grave o prompt denso de continuidade (iniciando com `/plan /grill-me`) em `.agents/memory/NEXT_PROMPT.md`.
3. Retorne no chat apenas:
   - Confirmacao em 1 linha dos arquivos atualizados;
   - O bloco `markdown` copiavel identico ao salvo em `NEXT_PROMPT.md`;
   - 1 Provocacao Critica (max 2 linhas) para a proxima sessao.
