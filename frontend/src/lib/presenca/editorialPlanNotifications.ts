// src/lib/presenca/editorialPlanNotifications.ts
// Disparos de notificação Push-First para envio, aprovação e feedback de planejamentos editoriais.

import { notifyManagementOnServer, notifyUserOnServer } from '@/lib/serverNotifications';

export interface PlanNotificationContext {
  planId: string;
  projectId: string;
  planTitle: string;
  clientId?: string | null;
  projectTitle?: string | null;
  createdBy?: string | null;
}

function planTabUrl(projectId: string): string {
  return `/admin/gerenciamento?projectId=${projectId}&tab=planejamento`;
}

export async function notifyPlanSubmitted(
  ctx: PlanNotificationContext,
  actorId?: string | null
): Promise<void> {
  const link = planTabUrl(ctx.projectId);
  const projectLabel = ctx.projectTitle || 'Gestão de Marca';

  if (ctx.clientId) {
    try {
      await notifyUserOnServer({
        userId: String(ctx.clientId),
        title: `Planejamento Disponível: ${ctx.planTitle}`,
        message: 'Seu novo calendário editorial está pronto para visualização e aprovação no Atelier.',
        type: 'action',
        actionUrl: '/cockpit',
        emailTemplateType: 'planning_approval',
        extraData: {
          taskName: ctx.planTitle,
          projectName: projectLabel,
          link: '/cockpit',
        },
      });
    } catch {
      /* non-blocking */
    }
  }

  try {
    await notifyManagementOnServer({
      title: `Planejamento enviado para aprovação · ${ctx.planTitle}`,
      message: `A pauta "${ctx.planTitle}" (${projectLabel}) foi enviada e aguarda aprovação do cliente ou aprovação interna para distribuição.`,
      type: 'action',
      actionUrl: link,
      emailTemplateType: 'planning_submitted',
      excludeUserId: actorId || undefined,
      extraData: {
        taskName: ctx.planTitle,
        projectName: projectLabel,
        link,
      },
    });
  } catch {
    /* non-blocking */
  }
}

export async function notifyPlanApproved(params: {
  ctx: PlanNotificationContext;
  actorId: string;
  actorName: string;
  channel: 'client' | 'internal';
  createdCount: number;
  assignedByOwner: Map<string, { count: number; titles: string[] }>;
  approvalNote?: string;
}): Promise<void> {
  const { ctx, actorId, actorName, channel, createdCount, assignedByOwner, approvalNote } = params;
  const link = planTabUrl(ctx.projectId);
  const projectLabel = ctx.projectTitle || 'Gestão de Marca';
  const originLabel = channel === 'internal' ? 'aprovação interna' : 'aprovação do cliente';
  const noteSuffix = approvalNote?.trim() ? ` Nota: ${approvalNote.trim()}` : '';

  try {
    await notifyManagementOnServer({
      title: `Planejamento aprovado · ${ctx.planTitle}`,
      message: `${actorName} concluiu a ${originLabel} de "${ctx.planTitle}" (${projectLabel}). ${createdCount} demanda(s) criada(s) e distribuída(s).${noteSuffix}`,
      type: 'success',
      actionUrl: link,
      emailTemplateType: 'planning_approved',
      extraData: {
        taskName: ctx.planTitle,
        projectName: projectLabel,
        collaboratorName: actorName,
        link,
      },
    });
  } catch {
    /* non-blocking */
  }

  const notifiedUsers = new Set<string>();
  for (const [ownerId, info] of assignedByOwner.entries()) {
    notifiedUsers.add(ownerId);
    try {
      const sample = info.titles.slice(0, 2).join(', ');
      const extra = info.count > 2 ? ` e mais ${info.count - 2}` : '';
      await notifyUserOnServer({
        userId: ownerId,
        title: `${info.count} nova(s) demanda(s) · ${ctx.planTitle}`,
        message: `Planejamento "${ctx.planTitle}" (${projectLabel}) aprovado. Distribuídas para você: ${sample}${extra}.`,
        type: 'action',
        actionUrl: '/tessera/focus',
        emailTemplateType: 'task_assigned',
        extraData: {
          taskName: `${info.count} demanda(s) do planejamento ${ctx.planTitle}`,
          projectName: projectLabel,
          link: '/tessera/focus',
        },
      });
    } catch {
      /* non-blocking */
    }
  }

  if (ctx.createdBy && ctx.createdBy !== actorId && !notifiedUsers.has(ctx.createdBy)) {
    try {
      await notifyUserOnServer({
        userId: String(ctx.createdBy),
        title: `Planejamento aprovado · ${ctx.planTitle}`,
        message: `${actorName} aprovou "${ctx.planTitle}" (${originLabel}). ${createdCount} demanda(s) distribuída(s) no Tessera.`,
        type: 'success',
        actionUrl: link,
        emailTemplateType: 'planning_approved',
        extraData: {
          taskName: ctx.planTitle,
          projectName: projectLabel,
          link,
        },
      });
    } catch {
      /* non-blocking */
    }
  }
}

export async function notifyPlanFeedback(params: {
  ctx: PlanNotificationContext;
  actorId: string;
  actorName: string;
  source: 'client' | 'internal';
  comment: string;
}): Promise<void> {
  const { ctx, actorId, actorName, source, comment } = params;
  const link = planTabUrl(ctx.projectId);
  const projectLabel = ctx.projectTitle || 'Gestão de Marca';
  const sourceLabel = source === 'internal' ? 'registrado internamente' : 'enviado pelo cliente';

  try {
    await notifyManagementOnServer({
      title: `Feedback no planejamento · ${ctx.planTitle}`,
      message: `${actorName} (${sourceLabel}) pediu ajuste em "${ctx.planTitle}" (${projectLabel}): ${comment}`,
      type: 'action',
      actionUrl: link,
      emailTemplateType: 'planning_feedback',
      extraData: {
        taskName: ctx.planTitle,
        projectName: projectLabel,
        extraInfo: comment,
        link,
      },
    });
  } catch {
    /* non-blocking */
  }

  if (ctx.createdBy && ctx.createdBy !== actorId) {
    try {
      await notifyUserOnServer({
        userId: String(ctx.createdBy),
        title: `Feedback no planejamento · ${ctx.planTitle}`,
        message: `${actorName} pediu ajuste em "${ctx.planTitle}" (${projectLabel}): ${comment}`,
        type: 'action',
        actionUrl: link,
        emailTemplateType: 'planning_feedback',
        extraData: {
          taskName: ctx.planTitle,
          projectName: projectLabel,
          extraInfo: comment,
          link,
        },
      });
    } catch {
      /* non-blocking */
    }
  }
}
