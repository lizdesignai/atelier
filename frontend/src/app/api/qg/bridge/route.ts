// src/app/api/qg/bridge/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { loadActiveStaffTeam } from '@/lib/clients/clientDossierQueries';
import { authError, requireTessera } from '@/lib/tessera/authHelper';
import { badRequest, isUuid, readJson, toResponse } from '@/lib/tessera/errors';
import { createItem } from '@/lib/tessera/tesseraItems';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const sql = getDb();
    const orgId = auth.organization.id;

    const [team, prospectMeetings, commercialTasks, upcomingBookings] = await Promise.all([
      loadActiveStaffTeam(),
      sql`
        SELECT pm.id, pm.lead_id, pm.title, pm.meeting_date, pm.notes,
               l.nome AS lead_name, l.email AS lead_email, l.telefone AS lead_phone
        FROM public.prospect_meetings pm
        LEFT JOIN public.leads l ON l.id = pm.lead_id
        ORDER BY pm.meeting_date DESC
        LIMIT 80
      `.catch(() => []),
      sql`
        SELECT w.id, w.title, w.type, w.status_id, w.priority, w.due_at, w.project_id,
               w.owner_id, p.nome AS owner_name, p.avatar_url AS owner_avatar,
               w.metadata, w.created_at
        FROM public.tessera_work_items w
        LEFT JOIN public.profiles p ON p.id = w.owner_id
        WHERE w.organization_id = ${orgId}::uuid
          AND w.archived_at IS NULL
          AND w.metadata->>'source_origin' = 'qg_liziane'
        ORDER BY w.created_at DESC
        LIMIT 100
      `.catch(() => []),
      sql`
        SELECT b.id, b.booking_code, b.service_code, bst.name AS service_name,
               b.status, b.starts_at, b.ends_at, b.location_name, b.meeting_url,
               pr.nome AS client_name, pr.email AS client_email, st.nome AS staff_name
        FROM public.bookings b
        LEFT JOIN public.booking_service_types bst ON bst.code = b.service_code
        LEFT JOIN public.profiles pr ON pr.id = b.profile_id
        LEFT JOIN public.profiles st ON st.id = b.assigned_staff_id
        WHERE b.starts_at >= NOW() - INTERVAL '3 days'
          AND b.status <> 'cancelled'
        ORDER BY b.starts_at ASC
        LIMIT 60
      `.catch(() => []),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        team,
        prospectMeetings,
        commercialTasks,
        upcomingBookings,
        viewer: { id: auth.user.id, nome: auth.user.nome || 'Gestor' },
      },
    });
  } catch (err) {
    return toResponse(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireTessera('manager');
    if (!auth.ok) return authError(auth);

    const body = (await readJson(request)) as Record<string, unknown>;
    const kind = body.kind === 'meeting' ? 'meeting' : 'task';
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (title.length < 3 || title.length > 200) {
      throw badRequest('O título deve ter entre 3 e 200 caracteres.');
    }

    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const dueAt = typeof body.due_at === 'string' && body.due_at.trim() ? body.due_at.trim() : null;
    const priority = typeof body.priority === 'string' ? body.priority : 'medium';
    const ownerId = isUuid(body.owner_id) ? body.owner_id : auth.user.id;
    const projectId = isUuid(body.project_id) ? body.project_id : null;
    const leadId = isUuid(body.lead_id) ? body.lead_id : null;
    const meetingLink = typeof body.meeting_link === 'string' ? body.meeting_link.trim() : '';
    const contactName = typeof body.contact_name === 'string' ? body.contact_name.trim() : '';
    const contactEmail = typeof body.contact_email === 'string' ? body.contact_email.trim() : '';

    const notesParts = [contactName, contactEmail, description].filter(Boolean);
    const metadata: Record<string, string> = {
      source_origin: 'qg_liziane',
      ...(notesParts.length ? { notes: notesParts.join(' · ') } : {}),
      ...(meetingLink ? { meeting_link: meetingLink } : {}),
    };

    const item = await createItem(
      auth.organization.id,
      {
        title,
        type: kind === 'meeting' ? 'reuniao' : 'setup',
        priority,
        owner_id: ownerId,
        project_id: projectId,
        due_at: dueAt,
        estimate_minutes: kind === 'meeting' ? 45 : 30,
        description: description || null,
        metadata,
      },
      { id: auth.user.id, isManager: auth.isManager },
    );

    if (kind === 'meeting' && leadId && dueAt) {
      try {
        const sql = getDb();
        const leadRows = await sql`SELECT 1 FROM public.leads WHERE id = ${leadId}::uuid LIMIT 1`;
        if (leadRows.length > 0) {
          await sql`
            INSERT INTO public.prospect_meetings (lead_id, title, meeting_date, notes)
            VALUES (${leadId}::uuid, ${title}, ${new Date(dueAt).toISOString()}, ${description || meetingLink || null})
          `;
        }
      } catch (err) {
        console.warn('[qg/bridge] Falha opcional ao espelhar prospect_meetings:', err);
      }
    }

    return NextResponse.json({ success: true, item }, { status: 201 });
  } catch (err) {
    return toResponse(err);
  }
}
