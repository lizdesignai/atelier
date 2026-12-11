// POST /api/presenca/pieces
// Endpoint unificado de operação de peças no Presença (Admin/Gestor):
// Sincroniza anexos, envio para aprovação (unitário ou lote) e confirmação de publicação
// entre tasks, social_posts e tessera_work_items, notificando o cliente no /cockpit.

import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { ensurePresencaSchema } from '@/lib/presenca/schema';
import {
  executePieceLifecycle,
  type PieceLifecycleAction,
} from '@/lib/presenca/pieceLifecycleService';
import { notifyUserOnServer } from '@/lib/serverNotifications';

const VALID_ACTIONS = new Set<PieceLifecycleAction>([
  'attach_and_send',
  'send_for_approval',
  'mark_published',
]);

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('atelier_session')?.value;
    if (!token) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    const payload = await verifyToken(token);
    if (payload.type !== 'session') return NextResponse.json({ error: 'Sessão inválida.' }, { status: 401 });

    const body = await request.json();
    const action = body?.action as PieceLifecycleAction;
    const taskIds: string[] = Array.isArray(body?.taskIds)
      ? body.taskIds
      : body?.taskId
        ? [String(body.taskId)]
        : [];

    if (!action || !VALID_ACTIONS.has(action) || taskIds.length === 0) {
      return NextResponse.json({ error: 'Informe action e taskId(s) válidos.' }, { status: 400 });
    }

    if (action === 'attach_and_send' && !body?.asset?.url) {
      return NextResponse.json({ error: 'Informe o asset enviado.' }, { status: 400 });
    }

    const sql = getDb();
    await ensurePresencaSchema(sql);

    const result = await executePieceLifecycle({
      action,
      taskIds,
      actorId: payload.sub,
      actorName: body?.actorName || 'Direção Studio Veronna',
      asset: body?.asset || null,
    });

    if (result.notifiedClientIds.length > 0 && result.titles.length > 0) {
      const summary =
        result.titles.length === 1
          ? `A entrega "${result.titles[0]}" está pronta para sua avaliação no Cockpit.`
          : `${result.titles.length} novas peças foram liberadas pela direção de arte para sua avaliação no Cockpit.`;

      await Promise.all(
        result.notifiedClientIds.map(clientId =>
          notifyUserOnServer({
            userId: clientId,
            title: result.titles.length === 1 ? 'Nova Peça em Curadoria' : 'Novas Peças em Curadoria',
            message: summary,
            type: 'action',
            actionUrl: '/cockpit',
          }).catch(() => {}),
        ),
      );
    }

    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    console.error('[api/presenca/pieces] Error:', error?.message || error);
    return NextResponse.json({ error: error?.message || 'Erro interno.' }, { status: 500 });
  }
}
