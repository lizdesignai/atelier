import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getAuthUser } from '@/lib/auth-server';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getAuthUser();
    if (!user || (user.role !== 'admin' && user.role !== 'gestor')) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 403 });
    }

    const { id: agencyId } = await params;
    if (!agencyId || !UUID_REGEX.test(agencyId)) {
      return NextResponse.json({ error: 'ID da agência inválido.' }, { status: 400 });
    }

    const sql = getDb();

    // Reativar agência: status = 'active'
    const updatedAgencies = await sql`
      UPDATE public.agencies
      SET status = 'active'
      WHERE id = ${agencyId}::uuid
      RETURNING id, name, status, trello_url
    `;

    if (!updatedAgencies || updatedAgencies.length === 0) {
      return NextResponse.json({ error: 'Agência não encontrada' }, { status: 404 });
    }

    // Limpar cache do backend se existir
    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8001';
    try {
      await fetch(`${backendUrl}/api/v1/analytics/clear-cache`, { method: 'POST' }).catch(() => {});
    } catch {}

    return NextResponse.json({
      success: true,
      message: 'Projeto com agência reativado com sucesso.',
      data: {
        agency: updatedAgencies[0],
      },
    });
  } catch (error: any) {
    console.error('[api/agencies/reactivate] Erro:', error);
    return NextResponse.json(
      { error: error.message || 'Erro ao reativar projeto com agência' },
      { status: 500 },
    );
  }
}
