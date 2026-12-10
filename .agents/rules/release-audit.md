---
trigger: manual
description: "Checklist manual de auditoria pre-commit e pre-deploy. Invoque com @release-audit."
---
# Checklist de Release (@release-audit)

1. Execute a skill `verify-fast` e confirme exit code `0` (build, typecheck, lint/testes e secret scan limpos).
2. Revise `git status` para confirmar que nenhum `.db`, `.parquet`, log, cache ou `.env` esta staged.
3. Confirme se `.agents/STATE.md` reflete o estado real antes de encerrar a sessao.
4. Proponha mensagem de commit convencional curta e objetiva.
