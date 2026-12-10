---
trigger: glob
globs: "**/*.tsx, **/*.jsx, **/*.css, **/*.scss"
description: "Diretrizes de arquitetura frontend, design autoral, modularidade e validacao enxuta."
---
# Regras de Frontend e UI

1. **Design Autoral (Zero Estetica Generica de IA):** Evite icones cliches (ex.: `Sparkles`), excesso de cards/caixas aninhadas e zonas mortas assimetricas. Priorize hierarquia tipografica clara, margens laterais consistentes e densidade informacional limpa.
2. **Modularidade:** Paginas nao devem concentrar logica de rede, estado complexo e apresentacao no mesmo arquivo; extraia hooks e subcomponentes coesos (<300 linhas).
3. **Contratos Tipados:** Use TypeScript estrito; proibido `any` ou `@ts-ignore` para mascarar incompatibilidade com o backend.
4. **Validacao Economica:** Apos alterar UI, rode apenas `verify-fast` (ou `tsc --noEmit && npm run build`). Nunca abra o navegador automaticamente.
