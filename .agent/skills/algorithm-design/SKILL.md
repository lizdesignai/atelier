---
name: algorithm-design
description: "Projeta e otimiza algoritmos avancados (complexidade Big-O, grafos, programacao dinamica, otimizacao combinatoria/linear, heuristicas, vetorizacao NumPy/DuckDB e estabilidade numerica). Use ao criar motores de calculo, scoring, alocacao, busca, ranking ou resolver gargalos de performance. NAO use para formularios comuns ou CSS."
---
# Engenharia de Algoritmos e Otimizacao

1. **Orcamento de Complexidade Explicito:** Antes de codar, declare a complexidade alvo de tempo e memoria ($O(N \log N)$, $O(V + E)$, etc.) e o tamanho maximo esperado da entrada. Elimine loops $O(N^2)$ desnecessarios com hash maps, heaps, indices ou sweep-line.
2. **Escolha Estrutural Correta:**
   - Dependencias e rotas -> Grafos (BFS/DFS, Dijkstra, ordenacao topologica).
   - Otimizacao com subproblemas sobrepostos -> Programacao Dinamica com memoizacao ou tabulacao.
   - Alocacao sob restricoes -> Programacao Linear/Inteira (`scipy.optimize`, OR-Tools) ou heuristicas com limite de iteracoes.
   - Dados tabulares pesados -> Vetorizacao em NumPy/Pandas/Polars ou agregacao push-down em DuckDB/SQL em vez de loops linha a linha.
3. **Estabilidade Numerica e Casos de Borda:** Proteja contra divisao por zero, overflow/underflow, NaN/Inf, entradas vazias e empates nao deterministicos (defina criterio de desempate deterministico).
4. **Prova por Testes de Propriedade:** Valide invariantes matematicas (monotonicidade, conservacao de soma, idempotencia, comparacao contra forca bruta em N pequeno) e registre benchmark simples antes/depois.
