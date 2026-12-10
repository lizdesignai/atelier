---
trigger: model_decision
description: "Carregue ao depurar bugs persistentes, criar suites de teste ou investigar regressao em logica critica."
---
# Protocolo de Debug e Verification Ratchet

1. **Causa Raiz Primeiro:** Antes de editar codigo, formule em 2 linhas a hipotese causal baseada no stack trace e nos arquivos relevantes.
2. **Catraca Red -> Green:** Para bugs de logica/calculo/API, escreva ou ajuste o teste que reproduz a falha antes de aplicar o fix.
3. **Proibicao de Atalhos:** Nunca relaxe assercoes, nunca ignore excecoes silenciosamente e nunca altere dados de teste para forcar aprovacao.
4. **Circuit Breaker:** Apos 2 tentativas sem sucesso, interrompa a execucao, reporte o que foi descartado e solicite decisao do usuario.
