import { NextRequest, NextResponse } from 'next/server';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { badRequest, isUuid, readJson, toResponse } from '@/lib/tessera/errors';
import { getOperationalDesk } from '@/lib/tessera/operationalDesk';
import { updateItem } from '@/lib/tessera/tesseraItems';
import { sqlClient } from '@/lib/tessera/itemQueries';
import { clearOperationalForecastCache } from '@/lib/tessera/operationalForecast';

/** Aplica apenas sugestão ainda válida, com versão otimista e trilha de auditoria. */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);
    const body = await readJson(request);
    const workItemId = body.work_item_id, targetOwnerId = body.suggested_owner_id, version = body.version;
    if (!isUuid(workItemId) || !isUuid(targetOwnerId)) throw badRequest('Demanda ou responsável inválido.');
    if (!Number.isInteger(version)) throw badRequest('A versão atual da demanda é obrigatória.');
    const desk = await getOperationalDesk(auth.organization.id);
    const recommendation = desk.recommendations.find(item => item.work_item_id === workItemId && item.suggested_owner_id === targetOwnerId);
    if (!recommendation) throw badRequest('Esta sugestão expirou ou não é mais segura. Atualize a Central de Operações antes de aprovar.');
    const item = await updateItem(auth.organization.id, workItemId, { owner_id: targetOwnerId }, version, { id: auth.user.id, isManager: true, role: auth.user.role });
    await sqlClient().query(`INSERT INTO public.tessera_audit_events (organization_id, entity_type, entity_id, action, actor_id, changes) VALUES ($1::uuid, 'operational_recommendation', $2::uuid, 'accepted', $3::uuid, $4::jsonb);`, [auth.organization.id, item.id, auth.user.id, JSON.stringify(recommendation)]);
    clearOperationalForecastCache(auth.organization.id);
    return NextResponse.json({ item, recommendation });
  } catch (error) { return toResponse(error); }
}
