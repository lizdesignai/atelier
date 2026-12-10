---
trigger: model_decision
description: "Carregue ao trabalhar com autenticacao (Clerk/JWT/OAuth), chaves de API, integracoes pagas, webhooks, RLS ou migracoes de banco de dados."
---
# Regras de Seguranca, Auth e Migracoes

1. **Segredos:** Leia credenciais exclusivamente via variaveis de ambiente (`.env` local + `.env.example` documentado). Nunca escreva chaves reais no codigo, testes ou logs.
2. **Autenticacao:** Valide tokens, assinaturas e permissoes no backend; nunca confie apenas no estado do frontend.
3. **Migracoes Seguras:** Prefira alteracoes aditivas (expand-and-contract); nunca apague colunas ou tabelas sem plano explicito de rollback.
4. **Limites em APIs Externas e Scrapers:** Configure timeouts explicitos, limite de retries e cache local antes de chamar APIs pagas.
