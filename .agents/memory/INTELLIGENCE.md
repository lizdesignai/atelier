# Inteligencia Organica & Critica do Projeto
<!-- Teto rigoroso: 70 linhas | Sem elogios vazios; calibrado por @project-pulse -->

## 1. Coerencia Produto x Codigo
- **Eixo Unificado (`/cockpit` <-> `/admin/gerenciamento` <-> `/admin/clientes` <-> `/tessera`):** os 3 grandes workspaces ja compartilham linguagem *Editorial Luxury Monograph*, dados reais (B&P, Tessera JTBD, Agenda, Briefing) e tags globais propagadas ate o Presenca.
- **Governanca de Ciclo & Tags:** `CycleEngine.generateCycleDemands` aposentou os placeholders orfaos `Post 1..N` e `clientAutoTags.ts` automatizou 8 tags de negocio com `source` (`auto`|`manual`) + `crm_client_tag_suppressions`, eliminando tanto a classificacao manual repetitiva quanto o sobrescrever de decisoes humanas.

## 2. Hotspots, Pontos Cegos & Riscos Silenciosos
- **Working tree muito grande sem commit:** estao acumulados sobre `2b01c5f` os 12 arquivos do refinamento Presenca, o alinhamento do `CycleEngine` e todo o modulo CRM 360° + Auto-Tags; qualquer refactor adicional antes de fatiar commits atomicos eleva o risco de regressao e dificulta rollback.
- **Dissonancia em `/admin/projetos` (Studio Veronna IDV):** `admin/projetos/page.tsx` (`~1.550L`) segue sendo o ultimo grande modulo operacional fora do padrao, ainda mutando `tasks` direto no cliente Supabase via `VisualFlow.tsx`/`GlobalCalendar.tsx` sem espelhar `tessera_work_items`.
- **Tags globais ainda ausentes no Tessera e em `/admin/projetos`:** as tags ja estao visiveis na Carteira, no Dossie e no Presenca (`PresencaWorkspaceHeader`), mas ainda nao aparecem no `TaskDrawer` do Tessera nem nos cards de `/admin/projetos`, deixando a equipe de execucao parcialmente cega ao contexto comercial (`VIP`, `Atenção / Risco`, `Renovação Próxima`).
- **Fallback sintetico em `/api/sync-instagram`:** `GET /api/sync-instagram` ainda devolve `1420` seguidores / `4.2%` sem sync Apify real, podendo aparecer no `InstagramTelemetryDrawer` do `/cockpit`.
- **Arquivos crescendo acima de 300L no novo CRM:** `clientCampaignService.ts` (~510L), `campanhas/page.tsx` (~415L) e `ClientTagsManagerModal.tsx` (~391L) merecem fatiamento antes de novas features de campanha/automacao.

## 3. Trade-offs & Dissonancias Abertas
- `ensureCrmSchema(sql)` garante idempotencia em runtime mesmo antes de rodar `npm run db:migrate`, mas manter `016_editorial_planning.sql` e `017_crm_tags_and_campaigns.sql` pendentes no runner formal de migrations cria divergencia de historico entre ambientes.
- `syncAutoClientTags()` usa cooldown em memoria de 10s por instancia serverless: evita sobrecarga em leituras consecutivas, mas em ambientes multi-instancia a sincronizacao apos eventos externos (ex.: pagamento no B&P ou atraso no Tessera) ocorre na proxima leitura expirada ou via `POST /api/clients/tags/sync`.
- `VisualFlow.tsx` e `GlobalCalendar.tsx` permanecem em `admin/gerenciamento/views/` apenas por dependencia de `/admin/projetos`.

## 4. Top 3 Alavancas 80/20
1. **Commitar em lotes atomicos + rodar `npm run db:migrate` (`016`/`017`):** consolidar o ganho real da sessao com trilha limpa de git antes de abrir a proxima frente.
2. **Homogeneizar `/admin/projetos` (Studio Veronna IDV) + propagar Tags Globais ao Tessera:** fecha o ultimo silo operacional que ainda escreve direto em `tasks` e leva o contexto comercial (`VIP`, `Atenção / Risco`) para quem executa as demandas.
3. **Eliminar fallback sintetico (`1420` seguidores) em `/api/sync-instagram`:** conclui a politica de 100% honestidade de dados no `/cockpit`.

## 5. Pulso Atual
- **Coesao/Modularidade:** Alta em `lib/tessera/`, `components/cockpit/*`, `components/presenca/*` e maioria de `lib/clients/`; pontos de atencao em `clientCampaignService.ts` (~510L), `ClientTagsManagerModal.tsx` (~391L) e `/admin/projetos` (~1.550L).
- **Saude de Build/Testes:** `36/36` suites (`232/232` testes PASS em `5,99s`) e `verify-fast` verde (`139s`).
