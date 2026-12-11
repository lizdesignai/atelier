import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { CycleEngine } from '@/lib/presenca/CycleEngine';
import { loadClientTagsMap } from '@/lib/clients/clientDossierQueries';

export async function GET(_request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('atelier_session')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
    const payload = await verifyToken(token);
    if (payload.type !== 'session') {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    try {
      await CycleEngine.syncAllCycles();
    } catch (syncErr) {
      console.warn('[api/presenca/projects] Erro na sincronização de ciclos:', syncErr);
    }

    const sql = getDb();
    const isClient = payload.role === 'client';

    const projects = isClient
      ? await sql`
          SELECT 
            p.*,
            json_build_object(
              'id', pr.id,
              'nome', pr.nome,
              'email', pr.email,
              'avatar_url', COALESCE(pr.avatar_url, (SELECT avatar_url FROM instagram_profiles WHERE project_id = p.id LIMIT 1)),
              'empresa', pr.empresa,
              'instagram', COALESCE(pr.instagram, (SELECT username FROM instagram_profiles WHERE project_id = p.id LIMIT 1))
            ) as profiles,
            (
              SELECT json_build_object(
                'id', c.id,
                'cycle_number', c.cycle_number,
                'period_start', c.period_start,
                'period_end', c.period_end,
                'status', c.status,
                'objective', c.objective
              )
              FROM ig_cycles c
              WHERE c.project_id = p.id
              ORDER BY c.cycle_number DESC
              LIMIT 1
            ) as current_cycle,
            (
              EXISTS (
                SELECT 1 FROM ig_cycles c
                WHERE c.project_id = p.id
                  AND (
                    LENGTH(TRIM(COALESCE(c.learnings, ''))) > 0
                    OR LENGTH(TRIM(COALESCE(c.next_decision, ''))) > 0
                    OR (jsonb_typeof(c.results) = 'object' AND c.results <> '{}'::jsonb)
                  )
              )
              OR EXISTS (
                SELECT 1 FROM tasks t
                WHERE t.project_id = p.id
                  AND (t.ig_publish_status = 'published' OR t.ig_published_at IS NOT NULL)
              )
            ) as has_cycle_synthesis
          FROM projects p
          LEFT JOIN profiles pr ON p.client_id = pr.id
          WHERE (
            p.service_type = 'Gestão de Instagram'
            OR p.service_type ILIKE '%Instagram%'
            OR (
              (p.service_type IS NULL OR TRIM(p.service_type) = '')
              AND (p.type ILIKE '%Instagram%' OR p.type ILIKE 'Pacote%')
            )
          )
          AND p.status IN ('active', 'delivered', 'archived', 'completed', 'paused')
          AND p.client_id = ${payload.sub}
          ORDER BY 
            CASE WHEN p.status = 'active' THEN 0 WHEN p.status = 'paused' THEN 1 ELSE 2 END,
            COALESCE(pr.nome, pr.empresa, p.id::text) ASC,
            p.created_at DESC
        `
      : await sql`
          SELECT 
            p.*,
            json_build_object(
              'id', pr.id,
              'nome', pr.nome,
              'email', pr.email,
              'avatar_url', COALESCE(pr.avatar_url, (SELECT avatar_url FROM instagram_profiles WHERE project_id = p.id LIMIT 1)),
              'empresa', pr.empresa,
              'instagram', COALESCE(pr.instagram, (SELECT username FROM instagram_profiles WHERE project_id = p.id LIMIT 1))
            ) as profiles,
            (
              SELECT json_build_object(
                'id', c.id,
                'cycle_number', c.cycle_number,
                'period_start', c.period_start,
                'period_end', c.period_end,
                'status', c.status,
                'objective', c.objective
              )
              FROM ig_cycles c
              WHERE c.project_id = p.id
              ORDER BY c.cycle_number DESC
              LIMIT 1
            ) as current_cycle,
            (
              EXISTS (
                SELECT 1 FROM ig_cycles c
                WHERE c.project_id = p.id
                  AND (
                    LENGTH(TRIM(COALESCE(c.learnings, ''))) > 0
                    OR LENGTH(TRIM(COALESCE(c.next_decision, ''))) > 0
                    OR (jsonb_typeof(c.results) = 'object' AND c.results <> '{}'::jsonb)
                  )
              )
              OR EXISTS (
                SELECT 1 FROM tasks t
                WHERE t.project_id = p.id
                  AND (t.ig_publish_status = 'published' OR t.ig_published_at IS NOT NULL)
              )
            ) as has_cycle_synthesis
          FROM projects p
          LEFT JOIN profiles pr ON p.client_id = pr.id
          WHERE (
            p.service_type = 'Gestão de Instagram'
            OR p.service_type ILIKE '%Instagram%'
            OR (
              (p.service_type IS NULL OR TRIM(p.service_type) = '')
              AND (p.type ILIKE '%Instagram%' OR p.type ILIKE 'Pacote%')
            )
          )
          AND p.status IN ('active', 'delivered', 'archived', 'completed', 'paused')
          ORDER BY 
            CASE WHEN p.status = 'active' THEN 0 WHEN p.status = 'paused' THEN 1 ELSE 2 END,
            COALESCE(pr.nome, pr.empresa, p.id::text) ASC,
            p.created_at DESC
        `;

    // Verificar contas com telemetria real do Instagram coletada (isolado para tolerância caso tabela não exista)
    const syncedIgRows = await sql`
      SELECT DISTINCT ip.project_id
      FROM instagram_profiles ip
      INNER JOIN instagram_feed_posts ifp ON ifp.instagram_profile_id = ip.id
      WHERE ip.project_id IS NOT NULL AND ip.last_synced_at IS NOT NULL
    `.catch(() => []);

    const syncedProjectIds = new Set(syncedIgRows.map((r: any) => String(r.project_id)));
    const clientTagsMap = await loadClientTagsMap().catch(() => new Map());

    const enriched = projects.map((p: any) => ({
      ...p,
      has_synthesis_data: Boolean(p.has_cycle_synthesis) || syncedProjectIds.has(String(p.id)),
      client_tags: p.client_id ? (clientTagsMap.get(String(p.client_id)) || []) : [],
    }));

    return NextResponse.json({ data: enriched });
  } catch (error: any) {
    console.error('[api/presenca/projects] Erro:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
