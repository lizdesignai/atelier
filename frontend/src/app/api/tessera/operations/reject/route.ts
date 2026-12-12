import { NextRequest, NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { badRequest, isUuid, readJson, toResponse } from '@/lib/tessera/errors';
import { sqlClient } from '@/lib/tessera/itemQueries';
import { clearOperationalForecastCache } from '@/lib/tessera/operationalForecast';

/** Registra recusa de sugestão para evitar repetição no período de cooldown e alimentar a memória operacional. */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const body = await readJson(request);
    const workItemId = body.work_item_id;
    const suggestedOwnerId = body.suggested_owner_id;
    const workItemTitle = typeof body.work_item_title === 'string' ? body.work_item_title.trim().slice(0, 180) : 'Demanda';
    const suggestedOwnerName = typeof body.suggested_owner_name === 'string' ? body.suggested_owner_name.trim().slice(0, 120) : '';
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 300) : '';

    if (!isUuid(workItemId) || !isUuid(suggestedOwnerId)) {
      throw badRequest('Demanda ou colaborador sugerido inválido.');
    }

    await sqlClient().query(
      `INSERT INTO public.tessera_audit_events (organization_id, entity_type, entity_id, action, actor_id, changes)
       VALUES ($1::uuid, 'operational_recommendation', $2::uuid, 'rejected', $3::uuid, $4::jsonb);`,
      [
        auth.organization.id,
        workItemId,
        auth.user.id,
        JSON.stringify({
          work_item_id: workItemId,
          work_item_title: workItemTitle,
          suggested_owner_id: suggestedOwnerId,
          suggested_owner_name: suggestedOwnerName,
          reason,
        }),
      ],
    );

    clearOperationalForecastCache(auth.organization.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toResponse(error);
  }
}
