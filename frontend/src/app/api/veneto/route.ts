import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getAppPrincipal } from '@/lib/identity/principal';
import { loadVenetoWorkspace } from '@/lib/veneto/queries';
import {
  handleVenetoPostMutation,
  isVenetoPostAction,
} from '@/lib/veneto/postMutations';
import { handleVenetoNetworkMutation } from '@/lib/veneto/networkMutations';

type SqlClient = {
  query: (text: string, values?: unknown[]) => Promise<Array<Record<string, any>>>;
};

export async function GET() {
  try {
    const principal = await getAppPrincipal();
    if (!principal?.profileId) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }
    const payload = await loadVenetoWorkspace(principal.profileId);
    return NextResponse.json(payload);
  } catch (error) {
    console.error('[api/veneto GET]', error);
    return NextResponse.json({ error: 'Erro interno no Vêneto.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const principal = await getAppPrincipal();
    if (!principal?.profileId) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const action = String(body.action || '');
    if (!action) {
      return NextResponse.json({ error: 'Ação obrigatória.' }, { status: 400 });
    }

    const sql = getDb() as unknown as SqlClient;
    const meRes = await sql.query(`SELECT * FROM profiles WHERE id = $1 LIMIT 1`, [
      principal.profileId,
    ]);
    const currentUser = meRes[0] || null;
    const isAdminOrGestor = ['admin', 'gestor'].includes(currentUser?.role || principal.role || '');

    const ctx = {
      sql,
      userId: principal.profileId,
      currentUser,
      isAdminOrGestor,
      body,
    };

    if (isVenetoPostAction(action)) {
      return await handleVenetoPostMutation(ctx);
    }
    return await handleVenetoNetworkMutation(ctx);
  } catch (error) {
    console.error('[api/veneto POST]', error);
    return NextResponse.json({ error: 'Erro ao executar ação no Vêneto.' }, { status: 500 });
  }
}
