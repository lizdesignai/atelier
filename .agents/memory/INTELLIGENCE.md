# Inteligencia Organica & Critica do Projeto
<!-- Teto rigoroso: 70 linhas | Sem elogios vazios; calibrado por @project-pulse -->

## 1. Coerencia Produto x Codigo
- **Sistema Fórmula de Lançamento (SLA) entregue com disciplina modular:** toda a nova arvore (`lib/launch/`, `components/lancamentos/`, `api/launches/`, `admin/lancamentos/`) ficou em 26 arquivos `<=293L`, espelhando a integracao CRM/Tessera/Analytics de Gestao de Trafego e protegendo o Focus contra enxurrada de demandas via liberacao progressiva `inbox -> ready`.
- **Contrastes de acabamento ainda abertos:** o gerador de PDF de formularios do QG (`qgPdfActions.tsx` / `/api/home/forms/export`) ainda nao foi alinhado ao motor Anti-AI Design de `components/pdf/tessera/`.

## 2. Hotspots, Pontos Cegos & Riscos Silenciosos
- **Feature inteira no working tree + producao pendente de auditoria:** a entrega de Fórmula de Lançamento ainda nao foi validada manualmente em localhost nem commitada/pushada, somando-se a pendencia de confirmacao de `022_booking_tessera_sync.sql`, `023_launch_system.sql` e envs Clerk/JWT (`sk_live_`) no ambiente live `atelier.studioveronna.com.br`.
- **Inflacao de modulos de contrato no CRM:** ao acumular Gestao de Trafego + Fórmula de Lançamento, `SettingsContractsTab.tsx` (445L) e `NewProjectModal.tsx` (425L) passaram bem acima de 300L, juntando-se a `homeQueries.ts` (407L), `homeAggregator.ts` (399L), `qgHelpers.ts` (334L), `tesseraSync.ts` (313L), `QgDossierPane.tsx` (304L) e aos 7 modulos de Sintonia/Tessera.
- **Lacuna de overbooking na Agenda + `supabase` legado no chrome:** captacao coletiva ainda nao bloqueia horarios individuais nem conflitos por colaborador selecionado; `DailyJamDropdown.tsx` e `AppSidebar.tsx` seguem acoplados ao cliente `supabase` legado.
- **Upload direto nos 15 documentos de Lancamento:** a coluna `launch_documents.file_url` ja existe no schema e na API `PATCH`, mas a UI v1 (`LaunchDocumentsTab.tsx`) expoe apenas `external_url` + notas (sem botao de upload ao cofre/storage).

## 3. Trade-offs & Dissonancias Abertas
- Optar por criacao completa das macrofases contratadas mantendo `01..09` em `inbox` (`launch_phase_locked: true`) preserva a previsibilidade de datas e evita poluir o Focus, mas exige que `Inbox` no Tessera continue filtrando/distinguindo itens bloqueados por fase de demandas avulsas.
- Conviver com dois estilos de PDF (Tessera Anti-AI Design vs formularios QG) e com `useQgInstagramPulse` dormente em `useQgWorkspace.ts` pede definicao para nao virar peso morto.

## 4. Top 3 Alavancas 80/20
1. **Fechar ciclo de deploy e auditoria live:** validar Fórmula de Lançamento em localhost, commitar/pushar, aplicar `022` + `023` no Neon de prod, checar Clerk/JWT na Vercel e fazer smoke test completo em `atelier.studioveronna.com.br`.
2. **Atacar Agenda anti-overbooking + Google Calendar:** bloqueio de janelas coletivas vs individuais e disponibilidade real por colaborador antes de escalar captacoes.
3. **Desligar `DailyJamDropdown.tsx` do Supabase legado (via `/api/sintonia`) e fatiar `SettingsContractsTab.tsx`, `NewProjectModal.tsx` e os modulos `>300L` de Home/QG.**

## 5. Pulso Atual
- **Saude:** `npm test` **75/75 arquivos, 408/408 testes PASS (`8,91s`)** e `verify-fast` **VERDE (`172,5s`)**; working tree com feature Fórmula de Lançamento pronta para validacao visual manual e commit sobre `31f330c`.
