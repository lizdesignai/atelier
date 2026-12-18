import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getDb } from '@/lib/db';
import { ensureBlueprintAndDocsForProject } from '@/lib/launch/launchQueries';
import { isManagementRole } from '@/lib/rbac';
import { isUuid } from '@/lib/tessera/errors';

const VALID_STATUSES = new Set(['pending', 'in_review', 'approved']);

function normalizeOptionalUrl(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  if (!s) return null;
  if (s.startsWith('/api/storage/file/') || /^https?:\/\/\S+$/i.test(s)) return s;
  return null;
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ projectId: string; docCode: string }> },
) {
  try {
    const user = await getAuthUser();
    if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    if (!isManagementRole(user.role)) {
      return NextResponse.json({ error: 'Apenas admin/gestor pode atualizar documentos.' }, { status: 403 });
    }

    const { projectId, docCode } = await context.params;
    if (!isUuid(projectId)) return NextResponse.json({ error: 'ID de projeto inválido.' }, { status: 400 });
    const paddedCode = String(docCode).padStart(2, '0');
    const codeNum = parseInt(paddedCode, 10);
    if (!Number.isFinite(codeNum) || codeNum < 1 || codeNum > 15) {
      return NextResponse.json({ error: 'Código de documento inválido (01..15).' }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    const status = typeof body.status === 'string' && VALID_STATUSES.has(body.status) ? body.status : null;
    if (body.status !== undefined && !status) {
      return NextResponse.json({ error: 'Status inválido.' }, { status: 400 });
    }

    const externalUrl = body.external_url !== undefined ? normalizeOptionalUrl(body.external_url) : undefined;
    if (body.external_url && String(body.external_url).trim() && !externalUrl) {
      return NextResponse.json({ error: 'Link externo deve iniciar com http(s):// ou /api/storage/file/.' }, { status: 400 });
    }

    const fileUrl = body.file_url !== undefined ? normalizeOptionalUrl(body.file_url) : undefined;
    const blueprint = await ensureBlueprintAndDocsForProject(projectId, user.sub);
    const sql = getDb();

    const approvedBy = status === 'approved' ? user.sub : null;
    const approvedAt = status === 'approved' ? new Date().toISOString() : null;

    const rows = await sql`
      UPDATE public.launch_documents
      SET status = COALESCE(${status}, status),
          external_url = CASE WHEN ${externalUrl !== undefined} THEN ${externalUrl ?? null} ELSE external_url END,
          file_url = CASE WHEN ${fileUrl !== undefined} THEN ${fileUrl ?? null} ELSE file_url END,
          notes = CASE WHEN ${body.notes !== undefined} THEN ${typeof body.notes === 'string' ? body.notes.trim() || null : null} ELSE notes END,
          updated_by = ${user.sub}::uuid,
          approved_by = CASE WHEN ${status === 'approved'} THEN ${approvedBy}::uuid WHEN ${status !== null && status !== 'approved'} THEN NULL ELSE approved_by END,
          approved_at = CASE WHEN ${status === 'approved'} THEN ${approvedAt}::timestamptz WHEN ${status !== null && status !== 'approved'} THEN NULL ELSE approved_at END,
          updated_at = NOW()
      WHERE launch_id = ${blueprint.id}::uuid AND doc_code = ${paddedCode}
      RETURNING *
    `;

    if (!rows || rows.length === 0) {
      return NextResponse.json({ error: 'Documento não encontrado.' }, { status: 404 });
    }

    return NextResponse.json({ document: rows[0] });
  } catch (err: any) {
    console.error('[api/launches/[projectId]/documents/[docCode] PATCH]', err);
    return NextResponse.json({ error: err?.message || 'Erro ao atualizar documento.' }, { status: 500 });
  }
}
