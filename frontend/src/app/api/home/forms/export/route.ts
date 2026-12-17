import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getDb } from '@/lib/db';
import type { HomeFormSourceKey } from '@/lib/home/types';

export const dynamic = 'force-dynamic';

type PdfKind = 'formulario' | 'briefing' | 'mapa';

const SOURCE_TABLE_MAP: Record<
  HomeFormSourceKey,
  { table: string; pdfKind: PdfKind; formType: string }
> = {
  'orc-insta': {
    table: 'orcamentos_gerenciamento_instagram',
    pdfKind: 'formulario',
    formType: 'Gerenciamento de Instagram',
  },
  'orc-idv': {
    table: 'orcamentos_identidade_visual',
    pdfKind: 'formulario',
    formType: 'Identidade Visual',
  },
  'brief-idv': {
    table: 'briefings_identidade_visual',
    pdfKind: 'briefing',
    formType: 'Briefing IDV',
  },
  onb: {
    table: 'onboarding_respostas',
    pdfKind: 'briefing',
    formType: 'Onboarding',
  },
  cons: {
    table: 'consultorias_posicionamento',
    pdfKind: 'formulario',
    formType: 'Consultoria de Posicionamento',
  },
  'pesq-idv': {
    table: 'pesquisa_satisfacao_idv',
    pdfKind: 'formulario',
    formType: 'Pesquisa de Satisfação IDV',
  },
  'pesq-insta': {
    table: 'pesquisa_satisfacao_instagram',
    pdfKind: 'formulario',
    formType: 'Pesquisa de Satisfação Gestão',
  },
  raiox: {
    table: 'raiox_instagram',
    pdfKind: 'mapa',
    formType: 'Raio-X Instagram',
  },
};

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function buildBriefingPayload(
  source: HomeFormSourceKey,
  table: string,
  row: Record<string, unknown>,
) {
  const d = isObjectRecord(row.dados_completos) ? row.dados_completos : {};
  const nome = String(
    row.Nome_Cliente ||
      d.Nome_Cliente ||
      row.Nome ||
      d.Nome ||
      row.nome ||
      d.nome ||
      'Cliente',
  ).trim();
  const email = String(row.Email || d.Email || row.email || d.email || '').trim();
  const empresa = String(
    row.Nome_Marca ||
      d.Nome_Marca ||
      row.nome_marca ||
      d.nome_marca ||
      row.Nome_Logotipo ||
      d.Nome_Logotipo ||
      row.Empresa ||
      d.Empresa ||
      row.empresa ||
      d.empresa ||
      '',
  ).trim();

  return {
    id: row.id,
    briefing_type: source === 'onb' ? 'ONBOARDING' : 'IDV',
    created_at: row.created_at,
    profiles: { nome, email, empresa },
    answers: { ...row, ...d },
    raw: row,
    source_table: table,
  };
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user || (user.role !== 'admin' && user.role !== 'gestor')) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const sourceRaw = (searchParams.get('source') || '').trim() as HomeFormSourceKey;
    const id = (searchParams.get('id') || '').trim();

    const cfg = Object.prototype.hasOwnProperty.call(SOURCE_TABLE_MAP, sourceRaw)
      ? SOURCE_TABLE_MAP[sourceRaw]
      : null;

    if (!cfg || !id || id.length > 80) {
      return NextResponse.json({ error: 'Parâmetros de formulário inválidos.' }, { status: 400 });
    }

    const sql = getDb();
    const rows = (await sql.query(
      `SELECT * FROM ${cfg.table} WHERE id::text = $1 LIMIT 1;`,
      [id],
    )) as Record<string, unknown>[];

    if (!rows || rows.length === 0) {
      return NextResponse.json({ error: 'Resposta de formulário não encontrada.' }, { status: 404 });
    }

    const row = rows[0];
    if (cfg.pdfKind === 'briefing') {
      return NextResponse.json({
        pdfKind: 'briefing',
        payload: buildBriefingPayload(sourceRaw, cfg.table, row),
      });
    }

    if (cfg.pdfKind === 'mapa') {
      return NextResponse.json({
        pdfKind: 'mapa',
        payload: row,
      });
    }

    return NextResponse.json({
      pdfKind: 'formulario',
      payload: {
        ...row,
        tipo: row.tipo || cfg.formType,
        dados_completos: isObjectRecord(row.dados_completos) ? row.dados_completos : row,
      },
    });
  } catch (err: unknown) {
    console.error('[api/home/forms/export] Erro:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao carregar resposta do formulário.' },
      { status: 500 },
    );
  }
}
