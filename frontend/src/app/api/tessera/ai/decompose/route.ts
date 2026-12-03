// src/app/api/tessera/ai/decompose/route.ts
import { NextResponse } from 'next/server';
import { requireTessera, authError } from '@/lib/tessera/authHelper';
import {
  fetchProjectCopilotContext,
  decomposeMeetingNotes,
  commitProposedItems,
  ProposedWorkItem,
} from '@/lib/tessera/tesseraCopilot';

export async function GET(req: Request) {
  const auth = await requireTessera('manager');
  if (!auth.ok) {
    return authError(auth);
  }

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get('projectId');
  if (!projectId) {
    return NextResponse.json({ error: 'projectId é obrigatório.' }, { status: 400 });
  }

  try {
    const context = await fetchProjectCopilotContext(projectId);
    if (!context) {
      return NextResponse.json({ error: 'Projeto não encontrado.' }, { status: 404 });
    }
    return NextResponse.json({ context });
  } catch (error: any) {
    console.error('[tessera/ai/decompose] Erro ao buscar contexto:', error);
    return NextResponse.json({ error: error.message || 'Erro interno.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireTessera('manager');
  if (!auth.ok) {
    return authError(auth);
  }

  try {
    const body = await req.json();
    const { projectId, rawNotes } = body;

    if (!projectId || typeof projectId !== 'string') {
      return NextResponse.json({ error: 'projectId é obrigatório.' }, { status: 400 });
    }
    if (!rawNotes || typeof rawNotes !== 'string' || rawNotes.trim().length === 0) {
      return NextResponse.json({ error: 'rawNotes é obrigatório.' }, { status: 400 });
    }

    const context = await fetchProjectCopilotContext(projectId);
    if (!context) {
      return NextResponse.json({ error: 'Projeto não encontrado.' }, { status: 404 });
    }

    const { items, brandContextSummary } = await decomposeMeetingNotes(context, rawNotes);

    return NextResponse.json({
      ok: true,
      items,
      brandContextSummary,
      clientName: context.project.client_name,
    });
  } catch (error: any) {
    console.error('[tessera/ai/decompose] Erro ao decompor notas:', error);
    return NextResponse.json({ error: error.message || 'Erro ao processar com IA.' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const auth = await requireTessera('manager');
  if (!auth.ok) {
    return authError(auth);
  }

  try {
    const body = await req.json();
    const { projectId, items } = body as { projectId: string; items: ProposedWorkItem[] };

    if (!projectId || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'projectId e lista de items são obrigatórios.' }, { status: 400 });
    }

    const res = await commitProposedItems(projectId, items, auth.user);

    return NextResponse.json({
      ok: true,
      createdCount: res.createdCount,
      createdIds: res.createdIds,
    });
  } catch (error: any) {
    console.error('[tessera/ai/decompose] Erro ao criar demandas:', error);
    return NextResponse.json({ error: error.message || 'Erro ao persistir demandas.' }, { status: 500 });
  }
}
