# Inteligencia Organica & Critica do Projeto
<!-- Teto rigoroso: 70 linhas | Sem elogios vazios; calibrado por @project-pulse -->

## 1. Coerencia Produto x Codigo
- **Recuperacao estrutural de Auth e Sintonia:** os dois bloqueios mais graves da operacao (staff caindo como `client` por duplicacao de perfil entre instancias Clerk e `/admin/fio` quebrando em 500 por falta de indice unico em `channel_reads`) foram resolvidos na raiz com travas no banco (`020` e `021`), testes automatizados e build verde.
- **Alinhamento de marca no comprovante e no Sintonia:** o comprovante PNG agora carrega a identidade real (`Studio Veronna` + simbolo oficial + foto do colaborador) e o Sintonia abandonou o visual generico light-only (`bg-white`/`gray-*`) para operar em triple-theme no-scroll.

## 2. Hotspots, Pontos Cegos & Riscos Silenciosos
- **Residuo silencioso do cliente Supabase no chrome global:** o badge do Sintonia em `InstagramClientNavPill` ja foi migrado para Neon, mas `DailyJamDropdown.tsx` (aberto pelo `AppHeader`) e `AppSidebar.tsx` ainda referenciam o cliente `supabase` legado — gerando dissonancia entre o Daily Jam do topo e o do `/admin/fio`.
- **Validacao visual zero em navegador nesta sessao:** tanto o novo comprovante PNG quanto o layout completo do `/admin/fio` nos 3 temas (`Light | Dark | Veronna`) e no mobile foram validados por testes unitarios/build, nao por olho humano em `localhost:3001`.
- **Lacuna funcional na Agenda de Captacao:** eventos de captacao coletiva ainda nao bloqueiam o intervalo para pedidos individuais, e os horarios individuais ainda consultam disponibilidade do estudio sem cruzar conflitos por colaborador especifico.
- **Crescimento acima de 300L (ADR-01):** `lib/sintonia/server.ts` (419L), `SintoniaMessageList.tsx` (340L), `useSintoniaState.ts` (331L) e `api/sintonia/route.ts` (323L) passaram ligeiramente do teto alvo, somando-se aos 3 modulos do Tessera (`MemberWorkProfileModal`, `CommandCenterView`, `ProductivityTimesheetTab`).
- **Ambiente Clerk ainda em chaves `dev` + Google Calendar pendente:** enquanto `pk_test`/`sk_test` estiverem em uso ou coexistirem com producao no mesmo banco Neon, o revinculo automatico (`020` + `principal.ts`) segura a `role`, mas o branding OAuth e a agenda central do Google continuam pendentes para producao real.

## 3. Trade-offs & Dissonancias Abertas
- `Sintonia` usa polling leve de 6s (pausado quando a aba fica oculta) + `BroadcastChannel` em vez de WebSockets/SSE para evitar custo de infraestrutura extra no Vercel/Neon; suficiente para o tamanho atual da equipe, mas exigira SSE/realtime dedicado se a operacao escalar em concorrencia.
- `resolveAvatarDataUri` em `receipt.tsx` embute fotos originais de `storage_objects` (ate ~2,3 MB em PNG) em base64 no Satori; funciona bem hoje, mas fotos muito pesadas aumentam latencia de renderizacao do comprovante (~500ms-1s).

## 4. Top 3 Alavancas 80/20
1. **Validar em `localhost:3001` (`/admin/fio`, login staff e comprovante PNG) e fatiar os 3 commits atomicos (`auth`, `receipt`, `sintonia`) + `@release-audit` + `git push`:** garante que a operacao volte a rodar segura em producao.
2. **Fechar as 2 lacunas reais da Agenda (bloqueio de horario da coletiva + conflito por colaborador + credenciais Google Calendar):** elimina risco de overbooking real quando clientes agendarem.
3. **Desligar o `DailyJamDropdown` do Supabase legado (apontando para `/api/sintonia`) e checar se existem outras chamadas mortas a `supabase.` no chrome global.**

## 5. Pulso Atual
- **Saude de Build/Testes:** `verify-fast` **VERDE (`123,9s`)**; Vitest focal (`sintonia` + `identity` + `bookings`) **7/7 arquivos / 40/40 testes PASS**; Neon sem duplicatas em `profiles` (`020`) nem `channel_reads` (`021`).
