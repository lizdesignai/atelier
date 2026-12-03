import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth-server';
import { createAuthorizationUrl, disconnectCalendar, listConnections, type CalendarProvider } from '@/lib/calendar/service';

function canConnect(role?: string) { return role === 'admin' || role === 'gestor' || role === 'colaborador'; }
function validProvider(value: unknown): value is CalendarProvider { return value === 'google' || value === 'microsoft'; }
export async function GET() { const user = await getAuthUser(); if (!user || !canConnect(user.role)) return NextResponse.json({ error: 'Acesso restrito à equipe.' }, { status: 403 }); return NextResponse.json({ connections: await listConnections(user.sub) }); }
export async function POST(request: NextRequest) { const user = await getAuthUser(); if (!user || !canConnect(user.role)) return NextResponse.json({ error: 'Acesso restrito à equipe.' }, { status: 403 }); const { provider } = await request.json(); if (!validProvider(provider)) return NextResponse.json({ error: 'Provedor inválido.' }, { status: 400 }); try { return NextResponse.json({ authorizationUrl: await createAuthorizationUrl(provider, user.sub) }); } catch (error: any) { return NextResponse.json({ error: error.message }, { status: 503 }); } }
export async function DELETE(request: NextRequest) { const user = await getAuthUser(); if (!user || !canConnect(user.role)) return NextResponse.json({ error: 'Acesso restrito à equipe.' }, { status: 403 }); const provider = request.nextUrl.searchParams.get('provider'); if (!validProvider(provider)) return NextResponse.json({ error: 'Provedor inválido.' }, { status: 400 }); await disconnectCalendar(user.sub, provider); return NextResponse.json({ disconnected: true }); }
