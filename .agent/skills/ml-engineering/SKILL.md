---
name: ml-engineering
description: "Projeta, treina e valida pipelines de Machine Learning de producao (feature engineering, prevencao de data leakage, baseline -> modelo, validacao temporal/agrupada, calibracao e MLOps). Use ao construir modelos preditivos, classificadores, clustering, recomendadores ou motores estatisticos. NAO use para CRUD simples ou ajustes de UI."
---
# Engenharia de Machine Learning de Producao

1. **Enquadramento e Metrica de Negocio Primeiro:** Defina target, unidade de decisao, horizonte temporal e metrica primaria alinhada ao custo real do erro (ex.: PR-AUC, F1 ponderado, RMSE/MAE, calibracao Brier) antes de escolher algoritmos.
2. **Blindagem contra Data Leakage:**
   - Em series temporais ou eventos de usuario, use split temporal estrito (`TimeSeriesSplit` / cutoff por data) ou `GroupKFold` por entidade/cliente. Nunca use split aleatorio quando houver dependencia temporal ou de grupo.
   - Todo scaler, encoder, imputer e feature selector deve ser ajustado (`fit`) exclusivamente no conjunto de treino dentro de um `Pipeline` deterministico.
3. **Escada de Complexidade (Baseline -> SOTA):**
   - Construa primeiro um baseline simples e auditavel (heuristica ou modelo linear/LightGBM) com seed fixa e benchmark registrado.
   - So avance para ensembles, redes neurais ou arquiteturas hibridas quando houver ganho mensuravel validado fora da amostra.
4. **Contratos e Inferencia Segura:**
   - Separe treino (`train.py`), features (`features.py`) e inferencia (`predict.py`), com schemas explicitos (Pydantic/dataclasses) e versionamento de artefatos.
   - Garanta paridade treino-inferencia, tratamento explicito de nulos/categorias desconhecidas e fallback seguro quando a confianca estiver abaixo do limiar.
5. **Verificacao Economica:** Valide o pipeline em amostra sintetica pequena (<200 linhas) via `pytest` antes de rodar em datasets grandes.
