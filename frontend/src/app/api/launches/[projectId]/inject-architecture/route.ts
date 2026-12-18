import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getDb } from '@/lib/db';
import { getLaunchArchitecture } from '@/lib/launch/launchArchitecturesCatalog';
import { injectArchitectureAnnexDemands } from '@/lib/launch/launchDemandsService';
import { ensureBlueprintAndDocsForProject, loadLaunchDossier } from '@/lib/launch/launchQueries';
import type { LaunchArchitectureKey } from '@/lib/launch/launchTypes';
import { isManagementRole } from '@/lib/rbac';
import { isUuid } from '@/lib/tessera/errors';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ projectId: string }> },
) {
  try {
    const user = await getAuthUser();
    if (!user) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    if (!isManagementRole(user.role)) {
      return NextResponse.json({ error: 'Apenas admin/gestor pode confirmar arquitetura.' }, { status: 403 });
    }

    const { projectId } = await context.params;
    if (!isUuid(projectId)) return NextResponse.json({ error: 'ID de projeto inválido.' }, { status: 400 });

    const body = await req.json().catch(() => ({}));
    const primary = typeof body.primary_architecture === 'string' ? body.primary_architecture : '';
    if (!getLaunchArchitecture(primary)) {
      return NextResponse.json({ error: 'Selecione uma arquitetura principal válida.' }, { status: 400 });
    }

    const complementary = Array.isArray(body.complementary_architectures)
      ? body.complementary_architectures.filter((k: unknown) => typeof k === 'string' && getLaunchArchitecture(k) && k !== primary)
      : [];

    await ensureBlueprintAndDocsForProject(projectId, user.sub);
    const sql = getDb();

    await sql`
      UPDATE public.launch_blueprints
      SET primary_architecture = ${primary},
          complementary_architectures = ${complementary}::text[],
          updated_at = NOW()
      WHERE project_id = ${projectId}::uuid
    `;

    const keys = [primary, ...complementary] as LaunchArchitectureKey[];
    const injectResult = await injectArchitectureAnnexDemands({
      projectId,
      architectureKeys: keys,
      actorId: user.sub,
    });

    const dossier = await loadLaunchDossier(projectId, user.sub);
    return NextResponse.json({
      ...dossier,
      injectResult,
      viewer: { id: user.sub, role: user.role, isManager: true },
    });
  } catch (err: any) {
    console.error('[api/launches/[projectId]/inject-architecture POST]', err);
    return NextResponse.json({ error: err?.message || 'Erro ao injetar anexos.' }, { status: 500 });
  }
}
