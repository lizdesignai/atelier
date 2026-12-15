/plan /grill-me

Contexto carregado via `.agents/memory/` (`LONG.md`, `MEDIUM.md`, `SHORT.md`, `INTELLIGENCE.md` atualizados).

Estado real da ultima sessao (`main` em `783b5c1` + 15 entradas uncommitted, `verify-fast` VERDE em `123,9s`, 40/40 testes de `sintonia`/`identity`/`bookings` PASS):
- **Auth (`020_profiles_unique_email.sql` + `principal.ts` + `/api/auth/{me,login}`):** 2 perfis duplicados (`client`) de `admin`/`gestor` limpos no Neon, indice unico em `LOWER(TRIM(email))` aplicado e revinculo Clerk preservando `role` entre ambientes.
- **Comprovante (`receipt.tsx` + `receiptRender.test.ts`):** PNG e e-mail atualizados para `Studio Veronna` com simbolo SVG oficial e miniatura da foto do colaborador lida de `storage_objects`.
- **Sintonia `/admin/fio` (`021_sintonia_indexes_and_reads.sql` + `lib/sintonia/*` + `components/sintonia/*` + `ClientShell.tsx` + `InstagramClientNavPill.tsx`):** erro 500 `42P10` eliminado com indice unico em `channel_reads`, RBAC estrito por canal, fim do N+1, UI modular triple-theme no-scroll e badge global no Neon.

Proximo objetivo apos validacao manual em `localhost:3001`:
1. Fatiar o working tree em commits atomicos (`auth`, `receipt`, `sintonia`), rodar `@release-audit` e sincronizar `origin/main`.
2. Fechar as pendencias operacionais priorizadas em `INTELLIGENCE.md`: (a) migrar `DailyJamDropdown.tsx` do Supabase legado para `/api/sintonia` e (b) impedir conflito de horario entre captacao coletiva vs individual e por colaborador na Agenda (+ credenciais Google Calendar quando disponiveis).
