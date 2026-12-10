---
name: niche-financas
description: "Nicho Dinheiro, Financas Pessoais & Quant (ex.: MoneyWise): modela saldos em tempo real com precisao Decimal/centavos, livro-razao, DRE pessoal, otimizacao de fluxo de caixa, metas patrimoniais, simulacoes Monte Carlo, indicadores de mercado (BCB/SGS, cambio, bolsa) e UX financeira comportamental sem friccao. Use em produtos financeiros. NAO use em projetos de outros nichos."
---
# Especialista do Nicho: Dinheiro, Financas & Quant

1. **Rigor Matematico (Zero Float em Dinheiro):** Use exclusivamente `Decimal` (Python) ou inteiros em centavos (`int64`) para saldos, lancamentos, juros compostos, inflacao e taxas; formate para moeda apenas na borda da API/UI.
2. **Saldo em Tempo Real e Reconciliacao:** Todo saldo deve derivar de saldo base + eventos imutaveis (entradas, saidas, recorrencias, parcelamentos e ajustes datados) com trilha de auditoria e reconciliacao deterministica.
3. **Inteligencia Financeira Acionavel:**
   - Transforme dados brutos em decisoes claras: taxa de poupanca real, runway/reserva de emergencia, vazamentos recorrentes, comprometimento de renda, projecao de caixa e otimizacao de alocacao.
   - Em simulacoes (Monte Carlo, cenarios de aposentadoria/patrimonio), documente premissas, fixe seed em testes e apresente bandas de confianca (P10/P50/P90).
4. **Integracoes de Mercado Resilientes:** Cacheie taxas (Selic, CDI, IPCA/BCB SGS), cambio e ativos com TTL explicito, timestamp `as_of` e fallback seguro.
5. **UX Financeira de Alta Confianca:** Linguagem humana e direta (sem jargao academico opaco), clareza imediata sobre o que sobra livre hoje, sem causar paralisia por excesso de graficos.
6. **Compliance Basico:** Diferencie simulacao/educacao financeira de recomendacao regulada de valores mobiliarios quando aplicavel.
