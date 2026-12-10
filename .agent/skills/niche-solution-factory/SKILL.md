---
name: niche-solution-factory
description: "Estrutura motores reutilizaveis adaptaveis a multiplos nichos e subnichos (taxonomia Macro-Nicho -> Subnicho -> Regras de Dominio, configuracao declarativa, plugins/adapters por vertical e isolamento multi-tenant). Use ao desenhar produtos que precisam atender diferentes mercados sem duplicar codigo. NAO use em fixes isolados."
---
# Fabrica de Solucoes Multi-Nicho e Subnicho

1. **Separacao Motor vs. Cartucho de Nicho:**
   - **Core Engine (imutavel por nicho):** fluxo principal, persistencia, autenticacao, scoring generico e pipeline de execucao.
   - **Niche Pack (declarativo):** taxonomia (`macro_niche -> sub_niche`), vocabulario, pesos de metricas, prompts especializados, regras regulatorias e benchmarks em arquivos JSON/YAML/modelos tipados.
2. **Hierarquia Macro -> Micro:** Sempre herde defaults do Macro-Nicho e permita overrides cirurgicos no Subnicho (e no perfil do cliente), evitando copiar e colar regras entre verticais.
3. **Registry / Strategy Pattern:** Carregue adaptadores de nicho via registro tipado (`NICHE_REGISTRY[slug]`) com contrato base unico (`Protocol`/interface) e validacao na inicializacao.
4. **Prevencao de Vazamento entre Nichos:** Isole caches, embeddings/colecoes vetoriais e datasets com chaves compostas (`macro_niche:sub_niche:version`) para impedir contaminacao semantica.
5. **Onboarding Rapido de Novo Nicho:** Um novo subnicho deve exigir apenas um arquivo de configuracao validado por schema + 1 teste de contrato, sem alterar o core.
