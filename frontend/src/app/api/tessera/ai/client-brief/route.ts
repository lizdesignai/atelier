// src/app/api/tessera/ai/client-brief/route.ts
import { NextResponse } from 'next/server';
import { requireTessera, authError } from '@/lib/tessera/authHelper';
import { generateClientStatusBrief } from '@/lib/tessera/tesseraCopilot';

export async function POST(req: Request) {
  const auth = await requireTessera('manager');
  if (!auth.ok) {
    return authError(auth);
  }

  try {
    const body = await req.json();
    const { projectId } = body;

    if (!projectId || typeof projectId !== 'string') {
      return NextResponse.json({ error: 'projectId é obrigatório.' }, { status: 400 });
    }

    const result = await generateClientStatusBrief(projectId);

    return NextResponse.json({
      ok: true,
      briefText: result.briefText,
      facts: result.facts,
    });
  } catch (error: any) {
    console.error('[tessera/ai/client-brief] Erro ao gerar boletim:', error);
    return NextResponse.json({ error: error.message || 'Erro ao gerar boletim factual.' }, { status: 500 });
  }
}
