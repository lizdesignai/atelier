# Inteligencia Organica & Critica do Projeto
<!-- Teto rigoroso: 70 linhas | Sem elogios vazios; calibrado por @project-pulse -->

## 1. Coerencia Produto x Codigo
- **Salto real de identidade vs risco de entrega em lote:** Home v2, QG da Liziane v2, finalizacao de projetos no Analytics e blindagem Auth elevaram muito a coerencia editorial do Atelier, mas todo esse volume (~67 arquivos modificados + novos modulos + migration `022`) esta acumulado sem commit na working tree local — quanto maior o lote nao publicado, maior o risco de regressao no deploy.
- **Pulso Instagram saneado e ocultado:** toda fabricacao de dados (`views = likes * 8.4`, insights prontos, handles de login) foi removida e a aba ocultada em `QgMasthead.tsx`; se reativada no futuro, lembrar que 52 posts antigos no Neon ainda tem URLs expiradas da CDN Meta e exigem 1 clique em "Sincronizar Apify" para gravacao permanente em `storage_objects`.

## 2. Hotspots, Pontos Cegos & Riscos Silenciosos
- **Migration `022_booking_tessera_sync.sql` ainda pendente no banco de producao:** se o codigo subir para Vercel antes de rodar a migration `022` no Neon de producao, o sync Agenda <-> Tessera pode falhar nas colunas/indices novos.
- **Confirmacao pendente das envs de producao na Vercel:** o codigo agora falha de forma explicita (`503` com codigo `key_mode_mismatch` / `jwt_secret_missing`) em vez de estourar `500` cego, mas o ambiente `atelier.studioveronna.com.br` ainda precisa ter `CLERK_SECRET_KEY` (`sk_live_`) e `JWT_SECRET` confirmados apos o deploy.
- **Crescimento silencioso acima de 300L na Home e Sintonia:** `homeAggregator.ts` e `homeQueries.ts` cresceram durante as iteracoes rapidas da Home, somando-se aos 7 modulos >300L em Sintonia/Tessera.
- **Lacuna de overbooking na Agenda + Supabase legado no chrome:** captacao coletiva ainda nao bloqueia horarios individuais nem conflitos por colaborador; `DailyJamDropdown.tsx` e `AppSidebar.tsx` ainda carregam referencia ao cliente `supabase` legado.
- **Codigo preservado mas inativo do Pulso:** `useQgWorkspace.ts` ainda instancia `useQgInstagramPulse(activeView)` (que e lazy e nao faz fetch porque `activeView` nunca entra em `'instagram'`), o que e seguro hoje mas vira codigo morto se a aba ficar oculta permanentemente.

## 3. Trade-offs & Dissonancias Abertas
- Manter os arquivos de Pulso Instagram (`lib/instagram/studioPulse*`, `QgProductivityView.tsx`) no repositorio preserva reativacao rapida sem retrabalho, mas exige decisao explicita em 1-2 sprints: reativar com Apify rodando ou arquivar/remover.
- `Sintonia` opera com polling leve de 6s (pausado em aba oculta) + `BroadcastChannel` para evitar custo de WebSockets/SSE; revisitar se concorrencia crescer.

## 4. Top 3 Alavancas 80/20
1. **Fechar o release com disciplina (`@release-audit` -> migration `022` -> commit/push -> smoke test em producao):** destrava valor real imediatamente e reduz o risco de um diff gigante local.
2. **Fechar anti-overbooking na Agenda + Google Calendar:** bloqueio de janelas coletivas vs individuais e disponibilidade real por colaborador antes de escalar captacoes.
3. **Desligar `DailyJamDropdown.tsx` do Supabase legado (apontando para `/api/sintonia`) e fatiar `homeAggregator.ts` / `homeQueries.ts` para voltar ao teto de 300L.**

## 5. Pulso Atual
- **Saude:** codigo local validado com Vitest **70/70 arquivos (392/392 testes PASS)** e `verify-fast` **VERDE (`78,6s`)**; **pendente commit/push, aplicacao da migration `022` e validacao de envs/login em producao**.
