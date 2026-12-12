import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireTessera, authError } from '@/lib/tessera/authHelper';
import { assertUuid, forbidden, toResponse } from '@/lib/tessera/errors';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const auth = await requireTessera('team');
    if (!auth.ok) return authError(auth);

    const { userId: rawUserId } = await params;
    const userId = assertUuid(rawUserId, 'userId');
    if (userId !== auth.user.id && !auth.isManager) {
      throw forbidden('Você só pode consultar sua própria carteira atribuída.');
    }

    const sql = getDb();
    const assignments = await (sql as any).query(
      `SELECT 
        ca.id,
        ca.project_id,
        ca.subclient_id,
        p.id as project_id_ref,
        p.type as project_type,
        p.service_type,
        COALESCE(NULLIF(TRIM(prof.empresa), ''), prof.nome) as profile_nome,
        prof.avatar_url as profile_avatar,
        subc.name as subclient_name
      FROM collaborator_assignments ca
      LEFT JOIN projects p ON ca.project_id = p.id
      LEFT JOIN profiles prof ON p.client_id = prof.id
      LEFT JOIN agency_subclients subc ON ca.subclient_id = subc.id
      WHERE ca.collaborator_id = $1::uuid`,
      [userId],
    );

    const assignedList = (assignments || []).map((a: any) => {
      if (a.project_id) {
        return {
          assignment_id: a.id,
          id: a.project_id,
          name: a.profile_nome || 'Projeto Sem Cliente',
          avatar_url: a.profile_avatar,
          type: 'project',
          serviceType: a.service_type || 'N/A',
        };
      }
      if (a.subclient_id) {
        return {
          assignment_id: a.id,
          id: a.subclient_id,
          name: a.subclient_name || 'Subcliente',
          avatar_url: null,
          type: 'subclient',
          serviceType: 'Agência',
        };
      }
      return null;
    }).filter(Boolean);

    return NextResponse.json({ data: assignedList });
  } catch (err) {
    return toResponse(err);
  }
}