---
name: complex-systems-architect
description: "Projeta arquiteturas de software complexas e resilientes (maquinas de estado, pipelines assincronos, filas/event-driven, idempotencia, concorrencia, cache multinivel, circuit breakers e observabilidade). Use em sistemas multi-modulo, orquestradores, engines criticos ou refactors estruturais. NAO use para alteracoes triviais de texto ou estilo."
---
# Arquitetura de Sistemas Complexos e Resilientes

1. **Fronteiras Limpas e Contratos Rigidos:** Decomponha o sistema em nucleo de dominio puro (sem I/O), adaptadores externos e orquestracao. Toda fronteira deve ter schema tipado (Pydantic / TypeScript strict) e erro semantico explicito.
2. **Estados Explicitos em vez de Flags Booleanas:** Modele fluxos complexos (jobs, pagamentos, pipelines multi-etapa) como Maquinas de Estado Finitas com transicoes validas declaradas em tabela e rejeicao de transicoes ilegais.
3. **Idempotencia e Concorrencia:** Toda operacao critica ou webhook deve aceitar chave de idempotencia, suportar reexecucao segura sem duplicar efeitos colaterais e usar locks/transacoes adequados em escritas concorrentes.
4. **Resiliencia por Padrao:** Configure timeouts explicitos em toda chamada de rede/LLM, backoff exponencial com jitter, circuit breakers, limites de concorrencia e degradacao graciosa.
5. **Observabilidade Minima Util:** Emita logs estruturados com `correlation_id`, duracao por etapa e causa raiz sem expor dados sensiveis ou segredos.
