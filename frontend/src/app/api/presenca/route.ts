// GET /api/presenca?projectId=xxx[&cycleId=yyy]
// Dashboard completo do módulo Presença para um projeto de Instagram,
// enriquecido com social_posts (espelho exato do Cockpit), tessera_work_items e elegibilidade real de síntese.

import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { CycleEngine } from '@/lib/presenca/CycleEngine';
import { evaluateSynthesisEligibility } from '@/lib/presenca/synthesisEligibility';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('atelier_session')?.value;
    if (!token) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    const payload = await verifyToken(token);
    if (payload.type !== 'session') return NextResponse.json({ error: 'Invalid token' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');
    if (!projectId) return NextResponse.json({ error: 'projectId is required' }, { status: 400 });

    const cycleId = searchParams.get('cycleId') || undefined;
    const sql = getDb();

    // 1. Dashboard do ciclo (motor central)
    const dashboard = await CycleEngine.getCycleDashboard(projectId, cycleId);

    // 2. Dados complementares em paralelo
    const [
      projectRows,
      plannings,
      assets,
      igProfileRows,
      socialPosts,
      tesseraItems,
    ] = await Promise.all([
      sql`
        SELECT p.id, p.billing_date, p.type, p.service_type, p.posts_quantity, p.videos_quantity,
               p.financial_value, p.payment_recurrence, p.contract_start, p.contract_end,
               p.content_release_day, p.current_cycle_id, p.approval_owner_id,
               pr.nome as client_name, pr.avatar_url as client_avatar, pr.empresa as client_empresa,
               pr.instagram as client_instagram, pr.username as client_username
        FROM projects p
        LEFT JOIN profiles pr ON p.client_id = pr.id
        WHERE p.id = ${projectId}
        LIMIT 1
      `,
      sql`
        SELECT * FROM content_planning
        WHERE project_id = ${projectId}
          AND created_at >= ${dashboard.cycle.period_start}::date
          AND created_at <= (${dashboard.cycle.period_end}::date + interval '1 day')
        ORDER BY created_at DESC
      `,
      sql`
        SELECT * FROM project_assets
        WHERE project_id = ${projectId}
        ORDER BY created_at DESC
        LIMIT 100
      `,
      sql`
        SELECT * FROM instagram_profiles
        WHERE project_id = ${projectId}
        ORDER BY updated_at DESC
        LIMIT 1
      `.catch(() => []),
      sql`
        SELECT id, task_id, title, caption, image_url, media_assets, external_links, status, post_type, scheduled_for
        FROM social_posts
        WHERE project_id = ${projectId}
        ORDER BY created_at DESC
        LIMIT 120
      `.catch(() => []),
      sql`
        SELECT w.id, w.status_id, w.priority, w.owner_id, w.due_at, w.internal_due_at, pr.nome as owner_name, pr.avatar_url as owner_avatar
        FROM tessera_work_items w
        LEFT JOIN profiles pr ON pr.id = w.owner_id
        WHERE w.project_id = ${projectId}
          AND w.archived_at IS NULL
      `.catch(() => []),
    ]);

    const igProfile = igProfileRows[0] || null;
    const igFeedPosts =
      igProfile?.id && igProfile?.last_synced_at
        ? await sql`
            SELECT id, post_id_external, caption, image_url, likes_count, comments_count, timestamp
            FROM instagram_feed_posts
            WHERE instagram_profile_id = ${igProfile.id}
            ORDER BY display_order ASC, created_at DESC
            LIMIT 12
          `.catch(() => [])
        : [];

    const hasAnyCycleSynthesis =
      (dashboard.allCycles || []).some(
        (c: any) => Boolean(c.learnings && String(c.learnings).trim()),
      ) || Boolean(dashboard.cycle?.next_decision && String(dashboard.cycle.next_decision).trim());

    const hasSynthesisData =
      hasAnyCycleSynthesis ||
      evaluateSynthesisEligibility({
        cycleResults: dashboard.cycle?.results,
        learnings: dashboard.cycle?.learnings,
        nextDecision: dashboard.cycle?.next_decision,
        publishedPiecesCount: dashboard.metrics?.published,
        hasSyncedIgProfile: Boolean(igProfile?.last_synced_at),
        syncedIgPostsCount: igFeedPosts.length,
      });

    return NextResponse.json({
      ...dashboard,
      project: projectRows[0] || null,
      plannings,
      assets,
      igProfile,
      igFeedPosts,
      socialPosts,
      tesseraItems,
      hasSynthesisData,
    });
  } catch (error: any) {
    console.error('[api/presenca] Error:', error.message);
    return NextResponse.json({ error: error.message || 'Internal error' }, { status: 500 });
  }
}
