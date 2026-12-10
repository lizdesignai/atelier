---
name: scraping-data-lake
description: "Projeta pipelines Medallion Bronze/Silver/Gold com DuckDB, Parquet, PyArrow, ChromaDB e extratores/scrapers resilientes com cache e deduplicacao. Use em sistemas de inteligencia de mercado e dados (ex.: Orion/PRISMA). NAO use em telas simples de frontend."
---
# Data Lake, Vetores e Extracao Resiliente

1. **Arquitetura Medallion (Bronze -> Silver -> Gold):**
   - **Bronze:** payload bruto imutavel com `source`, `fetched_at`, `niche_slug` e hash de conteudo.
   - **Silver:** dados limpos, normalizados, deduplicados e tipados em Parquet com schema explicito.
   - **Gold:** visoes analiticas/agregacoes prontas para consulta rapida em DuckDB e embeddings indexados em ChromaDB.
2. **Scrapers Resilientes e Economicos:** Consulte sempre cache local com TTL antes de disparar requisicoes externas/Apify; aplique rate limit, timeouts, checkpoint por lote e isolamento de falhas por item.
3. **DuckDB e Parquet Eficientes:** Empurre filtros, joins e agregacoes para o DuckDB sobre arquivos Parquet particionados por `niche`/`date` em vez de carregar tabelas gigantes na RAM do Python.
4. **Higiene de Contexto:** Nunca imprima dumps ou tabelas inteiras no terminal do agente; valide schemas com `DESCRIBE` e amostras de no maximo 5 linhas.
