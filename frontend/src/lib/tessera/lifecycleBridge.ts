// src/lib/tessera/lifecycleBridge.ts
// Ponte Unificada de Ciclo de Vida (Tessera <-> Ecossistema Atelier):
// Garante que qualquer upload de entregável, revisão de QA ou conclusão realizada no Tessera
// propague efeitos de domínio reais para Cockpit (social_posts / content_planning),
// Presença (ig_approval_events / ig_publish_status), Dependências e Fases de IDV.
import { sqlClient } from './itemQueries';
import { notifyUserOnServer } from '@/lib/serverNotifications';
import { deliverablesOf, type TesseraWorkItem, type WorkItemStatus } from './types';

const IDV_PHASE_ORDER = [
  'onboarding',
  'discover',
  'define',
  'develop',
  'qa',
  'present',
  'client_review',
  'refine',
  'linkpage',
  'deliver',
  'activate',
] as const;

const IDV_ADMIN_FASE_MAP: Record<string, string> = {
  onboarding: 'onboarding',
  discover: 'pesquisa',
  define: 'direcionamento',
  develop: 'processo',
  qa: 'qa',
  present: 'apresentacao',
  client_review: 'client_review',
  refine: 'refinamento',
  linkpage: 'linkpage',
  deliver: 'entrega',
  activate: 'ativacao',
};

function isStorageMediaUrl(url: string): boolean {
  if (url.startsWith('/api/storage/file/') || url.startsWith('/uploads/')) return true;
  return /\.(png|jpe?g|webp|gif|svg|pdf|mp4|mov)(\?.*)?$/i.test(url);
}

function inferAssetType(url: string): 'pdf' | 'video' | 'image' {
  if (/\.pdf(\?.*)?$/i.test(url)) return 'pdf';
  if (/\.(mp4|mov|webm)(\?.*)?$/i.test(url)) return 'video';
  return 'image';
}

/**
 * Espelha entregáveis e legenda (`metadata.deliverables` / `metadata.caption`) do Tessera
 * diretamente nas colunas de `tasks` e `social_posts` para visibilidade imediata no Cockpit e VisualFlow.
 */
export async function syncDeliverablesToAtelier(item: TesseraWorkItem): Promise<void> {
  try {
    const sql = sqlClient();
    const allDelivs = deliverablesOf(item);
    const mediaDelivs = allDelivs.filter(d => isStorageMediaUrl(d.url));
    const linkDelivs = allDelivs.filter(d => !isStorageMediaUrl(d.url));

    const primaryUrl = mediaDelivs[0]?.url || allDelivs[0]?.url || null;
    const mediaAssets = mediaDelivs.map(d => ({
      type: inferAssetType(d.url),
      url: d.url,
      name: d.label,
    }));
    const externalLinks = linkDelivs.map(d => ({
      title: d.label,
      url: d.url,
    }));
    const caption = typeof (item.metadata as any)?.caption === 'string'
      ? (item.metadata as any).caption
      : null;

    await sql.query(
      `UPDATE public.tasks
          SET title = $2::text,
              description = COALESCE($3::text, description),
              assigned_to = COALESCE($4::uuid, assigned_to),
              deadline = COALESCE($6::timestamptz, deadline),
              internal_deadline = COALESCE($5::timestamptz, internal_deadline),
              ig_scheduled_for = COALESCE($6::timestamptz, ig_scheduled_for),
              ig_format = COALESCE($7::text, ig_format),
              attachment_url = COALESCE($8::text, attachment_url),
              media_assets = CASE WHEN $9::int > 0 THEN $10::jsonb ELSE media_assets END,
              external_links = CASE WHEN $11::int > 0 THEN $12::jsonb ELSE external_links END,
              caption = COALESCE($13::text, caption),
              updated_at = NOW()
        WHERE id = $1::uuid;`,
      [
        item.id,
        item.title,
        item.description || null,
        item.owner_id || null,
        item.internal_due_at || item.due_at || null,
        item.due_at || null,
        item.type || null,
        primaryUrl,
        mediaAssets.length,
        JSON.stringify(mediaAssets),
        externalLinks.length,
        JSON.stringify(externalLinks),
        caption,
      ],
    );

    await sql.query(
      `UPDATE public.social_posts
          SET title = $2::text,
              scheduled_for = COALESCE($3::timestamptz, scheduled_for),
              image_url = COALESCE($4::text, image_url),
              media_assets = CASE WHEN $5::int > 0 THEN $6::jsonb ELSE media_assets END,
              external_links = CASE WHEN $7::int > 0 THEN $8::jsonb ELSE external_links END,
              caption = COALESCE($9::text, caption),
              updated_at = NOW()
        WHERE task_id = $1::uuid;`,
      [
        item.id,
        item.title,
        item.due_at || null,
        primaryUrl,
        mediaAssets.length,
        JSON.stringify(mediaAssets),
        externalLinks.length,
        JSON.stringify(externalLinks),
        caption,
      ],
    );
  } catch (err) {
    console.warn('[Tessera:syncDeliverablesToAtelier] Falha não-bloqueante:', err);
  }
}

export interface LifecycleEffectOptions {
  actorId?: string;
  actorName?: string | null;
  reviewDecision?: 'approved' | 'request_changes';
  reviewCategory?: string | null;
  reviewComment?: string | null;
}

/**
 * Aplica os efeitos colaterais de domínio no Atelier após mudança de status ou decisão de revisão no Tessera.
 */
export async function applyLifecycleSideEffects(
  item: TesseraWorkItem,
  _fromStatus: WorkItemStatus,
  toStatus: WorkItemStatus,
  opts: LifecycleEffectOptions = {},
): Promise<void> {
  const sql = sqlClient();

  try {
    // 1. Entrada em Revisão Interna
    if (toStatus === 'internal_review') {
      await sql.query(
        `UPDATE public.social_posts SET status = 'internal_review', updated_at = NOW() WHERE task_id = $1::uuid;`,
        [item.id],
      );
      return;
    }

    // 2. Pedido de Ajustes no QA -> espelha no histórico admin_feedback para paridade com Focus legado
    if (opts.reviewDecision === 'request_changes' && opts.reviewComment) {
      const taskRows = await sql.query(`SELECT admin_feedback FROM public.tasks WHERE id = $1::uuid LIMIT 1;`, [item.id]);
      let thread: any[] = [];
      try {
        const parsed = taskRows[0]?.admin_feedback ? JSON.parse(taskRows[0].admin_feedback) : [];
        if (Array.isArray(parsed)) thread = parsed;
      } catch {
        thread = [];
      }
      thread.push({
        id: `tess-rev-${Date.now()}`,
        authorName: opts.actorName || 'Revisão QA · Tessera',
        role: 'admin',
        adjustType: opts.reviewCategory || 'other',
        content: opts.reviewComment,
        createdAt: new Date().toISOString(),
      });
      await sql.query(
        `UPDATE public.tasks SET admin_feedback = $2::text WHERE id = $1::uuid;`,
        [item.id, JSON.stringify(thread)],
      );
      return;
    }

    // 3. Liberação para Aprovação do Cliente (Cockpit / Presença / Curadoria)
    if (toStatus === 'client_approval') {
      await syncDeliverablesToAtelier(item);

      await sql.query(
        `UPDATE public.tasks
            SET ig_publish_status = 'awaiting_approval',
                ig_sent_for_approval_at = NOW()
          WHERE id = $1::uuid;`,
        [item.id],
      );

      await sql.query(
        `UPDATE public.social_posts
            SET status = 'pending_approval', updated_at = NOW()
          WHERE task_id = $1::uuid;`,
        [item.id],
      );

      if (item.project_id) {
        const projRows = await sql.query(
          `SELECT pr.id, pr.client_id, pr.service_type, pr.type, pr.current_cycle_id, pc.nome AS client_name
             FROM public.projects pr
             LEFT JOIN public.profiles pc ON pc.id = pr.client_id
            WHERE pr.id = $1::uuid LIMIT 1;`,
          [item.project_id],
        );
        const proj = projRows[0] as any;

        if (proj) {
          // Registrar evento auditável no módulo Presença
          await sql
            .query(
              `INSERT INTO public.ig_approval_events (task_id, project_id, cycle_id, actor_id, actor_role, actor_name, action, comment, version)
               VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 'gestor', $5::text, 'send_to_client', $6::text, 1);`,
              [
                item.id,
                proj.id,
                item.cycle_id || proj.current_cycle_id || null,
                opts.actorId || null,
                opts.actorName || 'Gestão Tessera',
                opts.reviewComment || 'Liberado no QA do Tessera para validação do cliente.',
              ],
            )
            .catch(() => {});

          // Se for documento de Planejamento com arquivo anexado, garante entrada em content_planning
          const lowerTitle = (item.title || '').toLowerCase();
          const delivs = deliverablesOf(item);
          const isPlanningDoc =
            (lowerTitle.includes('planejamento') || lowerTitle.includes('estratégia')) && delivs.length > 0;

          if (isPlanningDoc && proj.client_id) {
            await sql
              .query(
                `INSERT INTO public.content_planning (project_id, client_id, hook, planning_file_url, status, is_avulso, created_at)
                 SELECT $1::uuid, $2::uuid, $3::text, $4::text, 'awaiting_approval', true, NOW()
                  WHERE NOT EXISTS (
                    SELECT 1 FROM public.content_planning
                     WHERE project_id = $1::uuid AND hook = $3::text AND status = 'awaiting_approval'
                  );`,
                [proj.id, proj.client_id, item.title, delivs[0].url],
              )
              .catch(() => {});
          }

          // Notificar cliente apontando para o portal correto
          if (proj.client_id) {
            const isIg = String(proj.service_type || proj.type || '').toLowerCase().includes('instagram');
            const portalLink = isIg ? '/cockpit' : '/curadoria';
            await notifyUserOnServer({
              userId: proj.client_id,
              title: `🎨 Entrega pronta para sua avaliação: ${item.title}`,
              message: `A entrega "${item.title}" passou pela nossa curadoria de qualidade e aguarda seu olhar no portal.`,
              type: 'action',
              actionUrl: portalLink,
              emailTemplateType: 'planning_approval',
              extraData: {
                taskName: item.title,
                projectName: item.project_title || proj.client_name || 'Studio Veronna',
                clientName: proj.client_name || undefined,
                link: portalLink,
              },
            }).catch(() => {});
          }
        }
      }
      return;
    }

    // 4. Conclusão definitiva (done): destrava dependências, aprova social_post e avança fase de IDV sem regressão
    if (toStatus === 'done') {
      await sql.query(
        `UPDATE public.tessera_work_items
            SET status_id = 'ready', version = version + 1, updated_at = NOW()
          WHERE depends_on_id = $1::uuid
            AND archived_at IS NULL
            AND status_id = 'inbox'
            AND owner_id IS NOT NULL;`,
        [item.id],
      );

      await sql.query(
        `UPDATE public.tasks
            SET status = 'pending', updated_at = NOW()
          WHERE depends_on = $1::uuid AND status = 'draft';`,
        [item.id],
      );

      await sql.query(
        `UPDATE public.tasks
            SET ig_publish_status = CASE WHEN ig_is_piece IS TRUE THEN 'approved' ELSE ig_publish_status END,
                ig_approved_at = CASE WHEN ig_is_piece IS TRUE THEN COALESCE(ig_approved_at, NOW()) ELSE ig_approved_at END
          WHERE id = $1::uuid;`,
        [item.id],
      );

      await sql.query(
        `UPDATE public.social_posts
            SET status = 'approved', updated_at = NOW()
          WHERE task_id = $1::uuid AND status <> 'approved';`,
        [item.id],
      );

      if (item.project_id) {
        await advanceIdvPhaseIfEligible(item.project_id);
      }
    }
  } catch (err) {
    console.warn('[Tessera:applyLifecycleSideEffects] Falha não-bloqueante:', err);
  }
}

async function advanceIdvPhaseIfEligible(projectId: string): Promise<void> {
  const sql = sqlClient();
  const projRows = await sql.query(
    `SELECT id, client_id, service_type, type, idv_phase FROM public.projects WHERE id = $1::uuid LIMIT 1;`,
    [projectId],
  );
  const proj = projRows[0] as any;
  if (!proj) return;

  const isIdv =
    proj.service_type === 'Identidade Visual' ||
    String(proj.type || '').toLowerCase().includes('identidade visual');
  if (!isIdv) return;

  const nextStageRows = await sql.query(
    `SELECT stage_id FROM public.tessera_work_items
      WHERE project_id = $1::uuid
        AND archived_at IS NULL
        AND status_id NOT IN ('done', 'canceled')
        AND stage_id = ANY($2::text[])
      ORDER BY internal_due_at ASC NULLS LAST, created_at ASC
      LIMIT 1;`,
    [projectId, IDV_PHASE_ORDER as unknown as string[]],
  );

  const candidatePhase = nextStageRows[0]?.stage_id || 'deliver';
  const currentIdx = IDV_PHASE_ORDER.indexOf((proj.idv_phase || 'onboarding') as any);
  const nextIdx = IDV_PHASE_ORDER.indexOf(candidatePhase as any);

  // Avança somente para frente na jornada IDV (impede regressão por tarefas antigas fora de ordem)
  if (nextIdx <= currentIdx) return;

  const nextAdminFase = IDV_ADMIN_FASE_MAP[candidatePhase] || candidatePhase;
  await sql.query(
    `UPDATE public.projects SET idv_phase = $2::text, fase = $3::text WHERE id = $1::uuid;`,
    [projectId, candidatePhase, nextAdminFase],
  );

  if (proj.client_id) {
    await notifyUserOnServer({
      userId: proj.client_id,
      title: '✨ Seu projeto avançou de fase!',
      message: `Concluímos mais um marco e sua Identidade Visual avançou para ${nextAdminFase.toUpperCase()}.`,
      type: 'success',
      actionUrl: '/',
    }).catch(() => {});
  }
}
