// POST /api/presenca/approve
// Motor unificado de aprovação contextual do Cockpit:
// Atualiza atomicamente tasks, social_posts, content_feedback_pins e tessera_work_items (ADR-04).

import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { ensurePresencaSchema } from '@/lib/presenca/schema';
import { NotificationEngine } from '@/lib/NotificationEngine';
import { syncClientDecisionToTessera, type ClientDecisionAction } from '@/lib/tessera/clientDecisionBridge';

const VALID_ACTIONS = new Set<ClientDecisionAction>([
  'approve',
  'request_adjust',
  'resolve_adjust',
  'comment',
]);

function parseFeedbackThread(raw: unknown): any[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return [...raw];
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('atelier_session')?.value;
    if (!token) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    const payload = await verifyToken(token);
    if (payload.type !== 'session') return NextResponse.json({ error: 'Invalid token' }, { status: 401 });

    const body = await request.json();
    const { taskId, action, adjustType, comment, actorId, actorName, actorRole } = body;

    if (!taskId || !action || !VALID_ACTIONS.has(action)) {
      return NextResponse.json({ error: 'taskId e action válidos são obrigatórios.' }, { status: 400 });
    }

    const sql = getDb();
    await ensurePresencaSchema(sql);
    const now = new Date().toISOString();
    const effectiveActorId = actorId || payload.sub;
    const effectiveActorName = actorName || 'Cliente';
    const effectiveRole = actorRole || 'client';

    // 1. Tenta localizar em tasks; se não existir, verifica se é um social_post avulso (VisualFlow)
    let [task] = await sql`
      SELECT t.*, p.client_id, p.id as proj_id
      FROM tasks t
      JOIN projects p ON p.id = t.project_id
      WHERE t.id = ${taskId}
    `;

    let standalonePost: any = null;
    if (!task) {
      const [postRow] = await sql`
        SELECT sp.*, p.client_id, p.id as proj_id
        FROM social_posts sp
        JOIN projects p ON p.id = sp.project_id
        WHERE sp.id = ${taskId}
      `;
      if (!postRow) {
        return NextResponse.json({ error: 'Entrega não encontrada.' }, { status: 404 });
      }
      standalonePost = postRow;
      if (postRow.task_id) {
        const [linkedTask] = await sql`
          SELECT t.*, p.client_id, p.id as proj_id
          FROM tasks t
          JOIN projects p ON p.id = t.project_id
          WHERE t.id = ${postRow.task_id}
        `;
        if (linkedTask) task = linkedTask;
      }
    }

    const canonicalTaskId: string | null = task ? String(task.id) : null;
    const projectId: string = task ? task.proj_id : standalonePost.proj_id;
    const clientId: string | null = task ? task.client_id : standalonePost.client_id;
    const itemTitle: string = (task?.title || standalonePost?.title || 'Peça Criativa') as string;

    if (canonicalTaskId) {
      const version = (task.ig_revision_round || 0) + (action === 'request_adjust' ? 1 : 0);
      await sql`
        INSERT INTO ig_approval_events (
          task_id, project_id, cycle_id, actor_id, actor_role, actor_name,
          action, adjust_type, comment, version
        ) VALUES (
          ${canonicalTaskId}, ${projectId}, ${task.cycle_id || null},
          ${effectiveActorId}, ${effectiveRole}, ${effectiveActorName},
          ${action}, ${adjustType || null}, ${comment || null}, ${version}
        )
      `;
    }

    let updatedThread: any[] = task ? parseFeedbackThread(task.admin_feedback) : [];

    switch (action as ClientDecisionAction) {
      case 'approve': {
        updatedThread.push({
          id: `msg-${Date.now()}`,
          authorName: effectiveActorName,
          role: 'client',
          content: comment || 'Aprovado pelo cliente no Cockpit.',
          createdAt: now,
        });

        if (canonicalTaskId) {
          await sql`
            UPDATE tasks SET
              status = 'completed',
              completed_at = ${now},
              ig_publish_status = 'approved',
              ig_approved_at = ${now},
              admin_feedback = ${JSON.stringify(updatedThread)},
              updated_at = ${now}
            WHERE id = ${canonicalTaskId}
          `;
          await sql`
            UPDATE social_posts SET status = 'approved', updated_at = ${now}
            WHERE task_id = ${canonicalTaskId} AND status != 'approved'
          `;
        } else if (standalonePost) {
          await sql`
            UPDATE social_posts SET status = 'approved', updated_at = ${now}
            WHERE id = ${standalonePost.id}
          `;
        }

        try {
          await NotificationEngine.notifyManagement(
            'Entrega Aprovada pelo Cliente',
            `${effectiveActorName} aprovou "${itemTitle}".`,
            'success',
            '/tessera',
          );
        } catch { /* non-blocking */ }
        break;
      }

      case 'request_adjust': {
        updatedThread.push({
          id: `msg-${Date.now()}`,
          authorName: effectiveActorName,
          role: effectiveRole,
          content: comment || 'Ajuste solicitado pelo cliente.',
          adjustType: adjustType || 'visual',
          createdAt: now,
        });

        if (canonicalTaskId) {
          await sql`
            UPDATE tasks SET
              status = 'review',
              ig_publish_status = 'adjust_requested',
              ig_revision_round = COALESCE(ig_revision_round, 0) + 1,
              admin_feedback = ${JSON.stringify(updatedThread)},
              updated_at = ${now}
            WHERE id = ${canonicalTaskId}
          `;
          const updatedPosts = await sql`
            UPDATE social_posts SET status = 'needs_revision', updated_at = ${now}
            WHERE task_id = ${canonicalTaskId}
            RETURNING id
          `;
          if (updatedPosts.length > 0 && comment) {
            await sql`
              INSERT INTO content_feedback_pins (post_id, comment)
              VALUES (${updatedPosts[0].id}, ${comment})
            `.catch(() => {});
          }
        } else if (standalonePost) {
          await sql`
            UPDATE social_posts SET status = 'needs_revision', updated_at = ${now}
            WHERE id = ${standalonePost.id}
          `;
          if (comment) {
            await sql`
              INSERT INTO content_feedback_pins (post_id, comment)
              VALUES (${standalonePost.id}, ${comment})
            `.catch(() => {});
          }
        }

        try {
          await NotificationEngine.notifyManagement(
            'Ajuste Solicitado pelo Cliente',
            `${effectiveActorName} solicitou revisão em "${itemTitle}" (${adjustType || 'Geral'}): ${comment || '(sem detalhe)'}`,
            'action',
            '/tessera',
          );
        } catch { /* non-blocking */ }
        break;
      }

      case 'resolve_adjust': {
        if (comment) {
          updatedThread.push({
            id: `msg-${Date.now()}`,
            authorName: effectiveActorName,
            role: effectiveRole,
            content: comment,
            createdAt: now,
          });
        }
        if (canonicalTaskId) {
          await sql`
            UPDATE tasks SET
              status = 'pending_client_approval',
              ig_publish_status = 'awaiting_approval',
              ig_sent_for_approval_at = ${now},
              admin_feedback = ${JSON.stringify(updatedThread)},
              updated_at = ${now}
            WHERE id = ${canonicalTaskId}
          `;
          await sql`
            UPDATE social_posts SET status = 'pending_approval', updated_at = ${now}
            WHERE task_id = ${canonicalTaskId}
          `;
        }
        break;
      }

      case 'comment': {
        updatedThread.push({
          id: `msg-${Date.now()}`,
          authorName: effectiveActorName,
          role: effectiveRole,
          content: comment || '',
          isCommentOnly: true,
          createdAt: now,
        });

        if (canonicalTaskId) {
          await sql`
            UPDATE tasks SET
              admin_feedback = ${JSON.stringify(updatedThread)},
              updated_at = ${now}
            WHERE id = ${canonicalTaskId}
          `;
        }

        try {
          if (effectiveRole === 'cliente' || effectiveRole === 'client') {
            await NotificationEngine.notifyManagement(
              'Comentário do Cliente no Cockpit',
              `${effectiveActorName} comentou em "${itemTitle}": ${comment || ''}`,
              'info',
              '/tessera',
            );
          } else if (clientId) {
            await NotificationEngine.notifyUser(
              clientId,
              'Novo Comentário do Studio Veronna',
              `A equipe comentou em "${itemTitle}": ${comment || ''}`,
              'info',
              '/cockpit',
            );
          }
        } catch { /* non-blocking */ }
        break;
      }
    }

    const tesseraSync = canonicalTaskId
      ? await syncClientDecisionToTessera({
          workItemId: canonicalTaskId,
          action: action as ClientDecisionAction,
          actorId: effectiveActorId,
          actorName: effectiveActorName,
          adjustType: adjustType || null,
          comment: comment || null,
        })
      : { synced: false };

    return NextResponse.json({
      success: true,
      action,
      taskId: canonicalTaskId || standalonePost?.id,
      tesseraSynced: tesseraSync.synced,
      thread: updatedThread,
    });
  } catch (error: any) {
    console.error('[api/presenca/approve] Error:', error.message);
    return NextResponse.json({ error: error.message || 'Internal error' }, { status: 500 });
  }
}
