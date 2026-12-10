---
name: niche-sports-betting
description: "Nicho Modelagem Probabilistica Esportiva & Quant Betting (ex.: BetGenius): projeta modelos estatisticos esportivos (Dixon-Coles, Poisson Bivariado, Elo/Glicko, xG), devigging (Shin/Power/Proporcional), calibracao de probabilidades (Brier/Log-Loss/ECE), calculo de EV+ e CLV, gestao de banca via Criterio de Kelly Fracionario/Simultaneo e backtesting walk-forward estritamente livre de data leakage. Use ao desenvolver engines de previsao, precificacao de odds, staking ou simulacao no BetGenius. NAO use em projetos sem escopo esportivo/probabilistico ou para ajustes triviais de CSS."
---
# Especialista Quant: Modelagem Probabilistica Esportiva & EV+ (BetGenius)

## 1. Modelagem Probabilistica e Coerencia de Mercados
- **Fundacao Estatistica:** Priorize modelos explicaveis e auditaveis antes de caixas-pretas: Dixon-Coles (correcao $\rho$ para placares baixos + decaimento temporal exponencial $\xi$), Poisson Bivariado, Skellam (margem de gols), ratings dinamicos (Elo/Glicko-2 com fator mando) e metricas subjacentes (`xG`, `npxG`, `PSxG`) para separar habilidade real de variancia de finalizacao.
- **Matriz Unica de Placares:** Derive mercados correlacionados (1X2, Over/Under, BTTS, Double Chance, Draw No Bet e Handicap Asiatico incluindo linhas `.25`/`.75`) a partir da mesma distribuicao conjunta $P(X=i, Y=j)$ com truncamento controlado e renormalizacao, garantindo consistencia sem arbitragem interna.
- **Cold-Start e Promocao/Rebaixamento:** Aplique shrinkage bayesiano (regressao a media da liga) para equipes recem-promovidas ou inicios de temporada com poucas rodadas.

## 2. Devigging (Remocao de Margem) e Calibracao de Odds
- **Benchmark Limpo (Sem Vig):** Nunca compare probabilidades do modelo contra odds brutas com overround. Implemente devigging explicito (Metodo de Shin, Power Method, Multiplicativo ou Odds Ratio) sobre linhas sharp de referencia (ex.: Pinnacle/closing lines) para estimar a probabilidade implicita real de mercado $p_{\text{mkt}}$.
- **Calibracao Obrigatoria:** Avalie todo modelo por **Log-Loss**, **Brier Score**, **ECE** e curvas de confiabilidade -- nunca apenas acuracia. Quando calibrar (Platt Scaling, Isotonic ou Temperature Scaling), ajuste o calibrador exclusivamente em predicoes *out-of-fold* temporais.
- **Protecao contra Optimizer's Curse:** Evite apostar cegamente nos maiores desvios do modelo (frequentemente erros de estimacao). Aplique combinacao/shrinkage com o mercado ($p_{\text{blend}} = w \cdot p_{\text{mod}} + (1 - w) \cdot p_{\text{mkt}}$) ou intervalo de confianca conservador antes de sinalizar EV+.

## 3. Valor Esperado Positivo (EV+) e Closing Line Value (CLV)
- **Definicao Rigorosa:** Para odd decimal $O$ e probabilidade calibrada $p$: $\text{EV} = p \cdot (O - 1) - (1 - p) = p \cdot O - 1$. Exija margem minima de seguranca (*edge threshold*) configuravel por liquidez do mercado.
- **CLV como Metrica Lider:** Meca sistematicamente o **CLV** comparando a odd tomada contra a odd de fechamento *devigged*. Em amostras curtas/medias, CLV consistente tem muito menos ruido do que ROI realizado.

## 4. Gestao de Banca e Criterio de Kelly Rigoroso
- **Zero Float em Dinheiro:** Use `Decimal` (Python) ou inteiros em centavos (`int64`) para saldo de banca, stakes, PnL e liquidacao (incluindo `win`, `loss`, `void`, `half_win` e `half_loss` de linhas asiaticas).
- **Kelly Fracionario Obrigatorio:** Nunca use Kelly completo $f^* = \frac{p \cdot b - q}{b}$ ($b = O - 1$) em producao devido a incerteza em $p$. Aplique Kelly fracionario (padrao `0.25x` a `0.50x`), teto duro por aposta (ex.: `1%` a `3%` da banca) e teto de exposicao total simultanea por rodada.
- **Apostas Simultaneas e Correlacionadas:** Quando houver multiplos eventos no mesmo horario ou mercados correlacionados no mesmo jogo, reduza stakes proporcionalmente ou resolva a otimizacao convexa de crescimento logaritmico $\max \mathbb{E}[\log(1 + \sum f_i r_i)]$ para evitar superexposicao.

## 5. Backtesting Walk-Forward Estritamente Sem Data Leakage
- **Regra Temporal Absoluta (`event_time < decision_time < kickoff_utc`):** Toda feature pre-jogo (forma, Elo, xG acumulado, suspensoes, tabela, descanso) deve ser calculada exclusivamente com informacoes disponiveis ANTES do horario da decisao. Proibido `KFold` aleatorio ou medias globais de temporada inteira.
- **Fidelidade de Execucao:** Simule entradas usando a odd real registrada no `decision_time` (jamais odd futura ou maxima do dia), modelando *slippage*, limites de liquidez e custos/comissoes de exchange quando aplicavel.
- **Prova Estatistica Contra Sorte:** Todo relatorio de backtest deve apresentar: numero de apostas ($N$), Yield/ROI, CLV medio, Max Drawdown, p-value (t-stat/bootstrap por bloco de rodada) e bandas de Monte Carlo (P5/P50/P95).

## 6. Arquitetura, Higiene de Contexto e Responsabilidade
- **Modulos Separados:** Isole `ingestion/`, `features/`, `models/`, `calibration/`, `devig/`, `staking/` e `backtest/`, com contratos Pydantic na fronteira.
- **Testes Economicos:** Valide invariantes (soma de probabilidades = 1, devig sem arbitragem, Kelly = 0 quando $\text{EV} \le 0$, zero leakage temporal) com `pytest` em amostra sintetica (<100 jogos) antes de rodar historicos grandes.
- **Transparencia:** Nunca apresente edge estatistico como lucro garantido na UI; exiba variancia, tamanho amostral e alertas de gestao de risco responsavel.
