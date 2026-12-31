import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { getDb } from '@/lib/db';
import { TEAM_ROLES } from '@/lib/sintonia/server';

const ALLOWED_MOODS = new Set(['focado', 'cansado', 'criativo', 'animado', 'caotico', 'zen']);

export async function GET() {
  try {
    const authUser = await getAuthUser();
    if (!authUser?.sub) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }
    if (!TEAM_ROLES.has(authUser.role)) {
      return NextResponse.json({ error: 'Área restrita à equipe.' }, { status: 403 });
    }

    const sql = getDb();
    const members = await sql`
      SELECT id, nome, cargo, role, avatar_url, current_mood, current_song_id
        FROM public.profiles
       WHERE role IN ('admin', 'gestor', 'colaborador', 'contador')
         AND COALESCE(contract_status, 'active') <> 'dismissed'
         AND (current_mood IS NOT NULL OR current_song_id IS NOT NULL)
       ORDER BY nome ASC NULLS LAST
    `;
    return NextResponse.json({ members });
  } catch (err) {
    console.error('[api/sintonia/jam GET]', err);
    return NextResponse.json({ error: 'Erro ao carregar Daily Jam.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const authUser = await getAuthUser();
    if (!authUser?.sub) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }
    if (!TEAM_ROLES.has(authUser.role)) {
      return NextResponse.json({ error: 'Área restrita à equipe.' }, { status: 403 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      mood?: string | null;
      songId?: string | null;
    };

    const rawMood = typeof body.mood === 'string' ? body.mood.trim() : null;
    const mood = rawMood && ALLOWED_MOODS.has(rawMood) ? rawMood : null;
    const rawSongId = typeof body.songId === 'string' ? body.songId.trim() : null;
    const songId =
      rawSongId && /^[a-zA-Z0-9]{10,40}$/.test(rawSongId) ? rawSongId : null;

    const sql = getDb();
    const updated = await sql`
      UPDATE public.profiles
         SET current_mood = ${mood},
             current_song_id = ${songId}
       WHERE id = ${authUser.sub}::uuid
       RETURNING id, current_mood, current_song_id
    `;
    return NextResponse.json({ profile: updated[0] || null });
  } catch (err) {
    console.error('[api/sintonia/jam POST]', err);
    return NextResponse.json({ error: 'Erro ao salvar sua vibe.' }, { status: 500 });
  }
}
