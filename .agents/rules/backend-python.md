---
trigger: glob
globs: "**/*.py, **/pyproject.toml, **/requirements*.txt"
description: "Arquitetura Python/FastAPI em camadas, contratos Pydantic, higiene de Data Lake e testes direcionados."
---
# Regras de Backend e Dados (Python)

1. **Separacao de Camadas:** Mantenha `router/endpoint` fino, delegando regra de negocio para `service` e persistencia para `repository`.
2. **Contratos na Fronteira:** Toda entrada e saida de API deve usar modelos Pydantic explicitos para eliminar ambiguidade com o frontend.
3. **Higiene de Dados:** Nunca carregue caches, Data Lake, Parquet, DuckDB ou ChromaDB inteiros no contexto; inspecione apenas schemas ou amostras de ate 5 linhas via CLI quando necessario.
4. **Testes Direcionados:** Ao corrigir bugs ou criar engines criticos, execute primeiro apenas o teste afetado (`pytest caminho/teste.py -q --maxfail=3`) antes da bateria completa.
