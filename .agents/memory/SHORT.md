# Memoria de Curto Prazo (Fluxo Imediato)
<!-- Teto rigoroso: 40 linhas | Sobrescreva a cada handoff -->

## Foco Atual
- Reconstrucao completa de `/admin/clientes` como CRM 360° integrado (Tessera + B&P + Presenca + Resend), alinhamento de `CycleEngine` ao Tessera e distribuicao automatica de tags globais preservando ajustes manuais.

## Feito Nesta Sessao
- **Alinhamento `CycleEngine` <-> Tessera:** removidos placeholders `Post 1..N`/`Reels 1..N` de `CycleEngine.generateCycleDemands`; 4 marcos de governanca espelhados em `tessera_work_items` (`cycleEngineDemands.test.ts`).
- **Rebuild `/admin/clientes`:** layout fixo *Editorial Monograph* (`Carteira`, `Rentabilidade & Horas`, `Demandas Avulsas`, `Campanhas & Tags`), KPIs/alerta de Briefing fora de caixas, avatar com iniciais/proxy IG, responsavel com foto e Dossie `[clientId]` com PDF vetorial (`ClientReportDocument.tsx`).
- **Cadastro Universal & 360°:** `clientAccountMutations.ts` + `ClientSettingsModal.tsx` editam contratos, produtos (IDV, Gestao de Instagram, O Mapa), roteamento por tipo de tarefa e responsaveis no Tessera.
- **Campanhas & Publicos Inteligentes:** `clientSmartSegments.ts` (6 segmentos + `SmartSegmentsGrid.tsx` com icone `Target`), disparo via Resend e card `Tags Globais` recolhivel/expansivel em `campanhas/page.tsx`.
- **Auto-Tags com Overrides Manuais:** `clientAutoTags.ts` avalia 8 tags (`lead`, `presenca`, `identidade-visual`, `o-mapa`, `upsell`, `renovacao-proxima`, `atencao-risco`, `vip`) via `crm_client_tags.source` (`auto`|`manual`) e `crm_client_tag_suppressions` (`POST /api/clients/tags/sync`).

## Arquivos em Jogo (Working tree sobre `2b01c5f`)
- `frontend/db/migrations/017_crm_tags_and_campaigns.sql`
- `frontend/src/lib/clients/{crmSchema.ts,types.ts,clientEconomics.ts,clientDossierQueries.ts,clientDossierService.ts,adhocDemandService.ts,clientCampaignService.ts,clientSmartSegments.ts,clientAutoTags.ts,clientAccountMutations.ts,crmAuth.ts}`
- `frontend/src/lib/clients/__tests__/{clientEconomics.test.ts,clientCampaigns.test.ts,clientAutoTags.test.ts}`
- `frontend/src/app/api/clients/{overview,adhoc,tags,tags/[tagId],tags/sync,campaigns,campaigns/[campaignId]/send,[clientId]}/route.ts`
- `frontend/src/app/admin/clientes/{layout.tsx,page.tsx,rentabilidade/page.tsx,avulsos/page.tsx,campanhas/page.tsx,[clientId]/page.tsx,views/ClientSettingsModal.tsx}` e `frontend/src/components/clientes/**`
- `frontend/src/lib/presenca/{CycleEngine.ts,synthesisEligibility.ts,__tests__/cycleEngineDemands.test.ts}` + refinamento Presenca sobre `2b01c5f`

## Status de Verificacao
- Vitest (`npx vitest run`): **36/36 arquivos / 232/232 testes PASS** (`5,99s`).
- `verify-fast`: **VERDE (`exit 0`, 139s)** — Secret Scan PASS, `tsc --noEmit` PASS (`50,4s`), `next build` PASS (`88s`).
- Git: `main` ahead 17 de `origin/main` (`HEAD` em `2b01c5f`, sem `git push`), com refinamento Presenca/CycleEngine + CRM 360° no working tree aguardando commits atomicos.

## Proximo Passo Atomico
- Gravar commits atomicos em `main` (1: Presenca + `CycleEngine`; 2: CRM 360° + Campanhas + Auto-Tags), aplicar `npm run db:migrate` (`016` e `017`) e iniciar a homogeneizacao de `/admin/projetos` (Studio Veronna IDV).
