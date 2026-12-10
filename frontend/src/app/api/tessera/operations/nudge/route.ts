import { NextRequest, NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { badRequest, isUuid, readJson, toResponse } from '@/lib/tessera/errors';
import { sqlClient } from '@/lib/tessera/itemQueries';
import { notifyUserOnServer } from '@/lib/serverNotifications';

/** Envia lembrete de acompanhamento em 1 clique a partir de "Intervir hoje", com trava anti-spam de 12h. */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const body = await readJson(request);
    const workItemId = isUuid(body.work_item_id) ? body.work_item_id : null;
    const targetUserId = isUuid(body.target_user_id) ? body.target_user_id : null;
    const alertKind = typeof body.alert_kind === 'string' ? body.alert_kind.trim().slice(0, 60) : 'acompanhamento';
    const itemTitle = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : 'Demanda em atenção';
    const customMessage = typeof body.message === 'string' && body.message.trim()
      ? body.message.trim().slice(0, 300)
      : `A gestão solicitou atualização sobre "${itemTitle}".`;

    if (!targetUserId) {
      throw badRequest('Este alerta não tem um responsável atribuído para receber lembrete.');
    }

    const entityId = workItemId ?? targetUserId;
    const sql = sqlClient();

    const recent = await sql.query(
      `SELECT id FROM public.tessera_audit_events
       WHERE organization_id = $1::uuid
         AND entity_type = 'operational_nudge'
         AND entity_id = $2::uuid
         AND action = 'nudge_sent'
         AND created_at >= NOW() - INTERVAL '12 hours'
       LIMIT 1;`,
      [auth.organization.id, entityId],
    );

    if (recent.length > 0) {
      return NextResponse.json(
        { error: 'Um lembrete já foi enviado para este item nas últimas 12 horas.' },
        { status: 429 },
      );
    }

    await notifyUserOnServer({
      userId: targetUserId,
      title: `Acompanhamento: ${itemTitle}`,
      message: customMessage,
      type: 'action',
      actionUrl: workItemId ? `/tessera/projects?q=${encodeURIComponent(itemTitle)}` : '/tessera/focus',
      skipEmail: true,
    });

    await sql.query(
      `INSERT INTO public.tessera_audit_events (organization_id, entity_type, entity_id, action, actor_id, changes)
       VALUES ($1::uuid, 'operational_nudge', $2::uuid, 'nudge_sent', $3::uuid, $4::jsonb);`,
      [
        auth.organization.id,
        entityId,
        auth.user.id,
        JSON.stringify({
          work_item_id: workItemId,
          target_user_id: targetUserId,
          alert_kind: alertKind,
          title: itemTitle,
        }),
      ],
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    return toResponse(error);
  }
}
