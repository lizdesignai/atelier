import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockAuth,
  mockCurrentUser,
  mockGetDb,
  mockGenerateToken,
  mockVerifyToken,
  mockCookies,
} = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockCurrentUser: vi.fn(),
  mockGetDb: vi.fn(),
  mockGenerateToken: vi.fn(),
  mockVerifyToken: vi.fn(),
  mockCookies: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@clerk/nextjs/server', () => ({
  auth: mockAuth,
  currentUser: mockCurrentUser,
}));
vi.mock('@/lib/db', () => ({ getDb: mockGetDb }));
vi.mock('@/lib/featureFlags', () => ({
  isClerkClientAuthEnabled: () => true,
}));
vi.mock('next/headers', () => ({ cookies: mockCookies }));
vi.mock('@/lib/auth', () => ({
  COOKIE_NAME: 'atelier_session',
  generateToken: mockGenerateToken,
  verifyToken: mockVerifyToken,
  shouldRefreshSessionToken: () => false,
  getSessionCookieOptions: () => ({ httpOnly: true, path: '/' }),
}));

import { resolveClerkPrincipal } from '../principal';
import { POST as clerkSessionPost } from '@/app/api/auth/clerk/session/route';
import { GET as authMeGet } from '@/app/api/auth/me/route';

interface SqlRecord {
  query: string;
  values: unknown[];
}

function makeSql(responder: (query: string, values: unknown[], calls: SqlRecord[]) => unknown[]) {
  const calls: SqlRecord[] = [];
  const fn = async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const query = strings.join(' ').replace(/\s+/g, ' ').trim();
    calls.push({ query, values });
    return responder(query, values, calls);
  };
  return { fn, calls };
}

function makeClerkUser(opts: {
  id?: string;
  email: string;
  verified?: boolean;
  fullName?: string | null;
  imageUrl?: string | null;
  hasImage?: boolean;
}) {
  return {
    id: opts.id ?? 'user_clerk_1',
    primaryEmailAddressId: 'em_1',
    fullName: opts.fullName === undefined ? 'Carla Silva' : opts.fullName,
    firstName: opts.fullName === undefined ? 'Carla' : null,
    lastName: opts.fullName === undefined ? 'Silva' : null,
    imageUrl: opts.imageUrl === undefined ? 'https://img.clerk.com/avatar.jpg' : opts.imageUrl,
    hasImage: opts.hasImage ?? true,
    emailAddresses: [
      {
        id: 'em_1',
        emailAddress: opts.email,
        verification: { status: opts.verified === false ? 'unverified' : 'verified' },
      },
    ],
  };
}

describe('identity/principal + /api/auth/clerk/session', () => {
  const originalEnv = {
    JWT_SECRET: process.env.JWT_SECRET,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
    CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.JWT_SECRET = 'test-jwt-secret-atelier-2026';
    delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
    delete process.env.CLERK_SECRET_KEY;
    mockGenerateToken.mockResolvedValue('jwt_atelier_test');
    mockCookies.mockResolvedValue({ get: () => undefined });
  });

  afterEach(() => {
    if (originalEnv.JWT_SECRET === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalEnv.JWT_SECRET;
    if (originalEnv.SUPABASE_SERVICE_ROLE_KEY === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = originalEnv.SUPABASE_SERVICE_ROLE_KEY;
    if (originalEnv.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY === undefined) delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = originalEnv.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
    if (originalEnv.CLERK_SECRET_KEY === undefined) delete process.env.CLERK_SECRET_KEY;
    else process.env.CLERK_SECRET_KEY = originalEnv.CLERK_SECRET_KEY;
  });

  it('vincula conta existente (colaborador/gestor/admin/contador) preservando role e foto/nome do Atelier', async () => {
    mockAuth.mockResolvedValue({ userId: 'user_col_1' });
    mockCurrentUser.mockResolvedValue(
      makeClerkUser({
        id: 'user_col_1',
        email: 'equipe@veronna.com.br',
        fullName: 'Nome do Clerk',
        imageUrl: 'https://img.clerk.com/clerk-photo.jpg',
      })
    );

    const { fn, calls } = makeSql((query) => {
      if (query.includes('WHERE clerk_user_id =')) return [];
      if (query.includes('WHERE LOWER(TRIM(email)) = ANY')) {
        return [{ id: 'prof_col_1', email: 'equipe@veronna.com.br', nome: 'Ana Atelier', avatar_url: '/uploads/ana.png', role: 'colaborador' }];
      }
      if (query.includes('UPDATE profiles SET clerk_user_id =')) {
        return [{ id: 'prof_col_1', email: 'equipe@veronna.com.br', nome: 'Ana Atelier', avatar_url: '/uploads/ana.png', role: 'colaborador' }];
      }
      return [];
    });
    mockGetDb.mockReturnValue(fn);

    const res = await resolveClerkPrincipal();
    expect(res).toEqual({
      kind: 'resolved',
      created: false,
      linked: true,
      principal: {
        provider: 'clerk',
        profileId: 'prof_col_1',
        externalUserId: 'user_col_1',
        email: 'equipe@veronna.com.br',
        role: 'colaborador',
      },
    });
    const updateCall = calls.find((c) => c.query.includes('UPDATE profiles SET clerk_user_id ='));
    expect(updateCall?.query).toContain("COALESCE(NULLIF(TRIM(nome), ''),");
    expect(updateCall?.values).toContain('Ana Atelier');
    expect(updateCall?.values).toContain('/uploads/ana.png');
    expect(calls.some((c) => c.query.includes('INSERT INTO identity_links'))).toBe(true);
  });

  it('revincula perfil staff que ja tinha clerk_user_id de outro ambiente preservando role e redirecionando para /home', async () => {
    mockAuth.mockResolvedValue({ userId: 'user_clerk_new_env' });
    mockCurrentUser.mockResolvedValue(
      makeClerkUser({
        id: 'user_clerk_new_env',
        email: 'admin@veronna.com.br',
        fullName: 'Liziane Oliveira',
        imageUrl: 'https://img.clerk.com/new.jpg',
      })
    );

    const profile = {
      id: 'prof_admin_1',
      email: 'admin@veronna.com.br',
      nome: 'Liziane Oliveira',
      avatar_url: '/api/storage/file/avatars/admin.jpg',
      role: 'admin',
      clerk_user_id: 'user_clerk_old_env',
    };

    const { fn, calls } = makeSql((query) => {
      if (query.includes('WHERE clerk_user_id =')) return [];
      if (query.includes('WHERE LOWER(TRIM(email)) = ANY')) return [profile];
      if (query.includes('UPDATE profiles SET clerk_user_id =')) return [profile];
      if (query.includes('FROM profiles WHERE id =')) return [profile];
      return [];
    });
    mockGetDb.mockReturnValue(fn);

    const res = await clerkSessionPost();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.user.role).toBe('admin');
    expect(json.redirectUrl).toBe('/home');
    expect(calls.some((c) => c.query.includes('INSERT INTO profiles'))).toBe(false);
    expect(calls.some((c) => c.query.includes("SET status = 'superseded'"))).toBe(true);
    expect(calls.some((c) => c.query.includes('INSERT INTO identity_links'))).toBe(true);
  });

  it('herda foto e nome do Clerk ao vincular perfil legado com campos vazios', async () => {
    mockAuth.mockResolvedValue({ userId: 'user_leg_2' });
    mockCurrentUser.mockResolvedValue(
      makeClerkUser({
        id: 'user_leg_2',
        email: 'cliente.legado@marca.com',
        fullName: 'Marina Costa',
        imageUrl: 'https://img.clerk.com/marina.jpg',
      })
    );

    const { fn, calls } = makeSql((query) => {
      if (query.includes('WHERE clerk_user_id =')) return [];
      if (query.includes('WHERE LOWER(TRIM(email)) = ANY')) {
        return [{ id: 'prof_leg_2', email: 'cliente.legado@marca.com', nome: null, avatar_url: '', role: 'client' }];
      }
      if (query.includes('UPDATE profiles SET clerk_user_id =')) {
        return [{ id: 'prof_leg_2', email: 'cliente.legado@marca.com', nome: 'Marina Costa', avatar_url: 'https://img.clerk.com/marina.jpg', role: 'client' }];
      }
      return [];
    });
    mockGetDb.mockReturnValue(fn);

    const res = await resolveClerkPrincipal();
    expect(res?.kind).toBe('resolved');
    const updateCall = calls.find((c) => c.query.includes('UPDATE profiles SET clerk_user_id ='));
    expect(updateCall?.values).toContain('Marina Costa');
    expect(updateCall?.values).toContain('https://img.clerk.com/marina.jpg');
  });

  it('cria novo perfil client (Atelier Aberto) herdando foto e nome do Clerk', async () => {
    mockAuth.mockResolvedValue({ userId: 'user_new_3' });
    mockCurrentUser.mockResolvedValue(
      makeClerkUser({
        id: 'user_new_3',
        email: 'novo@prospect.com',
        fullName: 'Lucas Andrade',
        imageUrl: 'https://img.clerk.com/lucas.jpg',
      })
    );

    const { fn, calls } = makeSql((query) => {
      if (query.includes('INSERT INTO profiles')) {
        return [{ id: 'prof_new_3', email: 'novo@prospect.com', nome: 'Lucas Andrade', avatar_url: 'https://img.clerk.com/lucas.jpg', role: 'client' }];
      }
      return [];
    });
    mockGetDb.mockReturnValue(fn);

    const res = await resolveClerkPrincipal();
    expect(res).toEqual({
      kind: 'resolved',
      created: true,
      linked: true,
      principal: {
        provider: 'clerk',
        profileId: 'prof_new_3',
        externalUserId: 'user_new_3',
        email: 'novo@prospect.com',
        role: 'client',
      },
    });
    expect(calls.some((c) => c.query.includes('INSERT INTO identity_links'))).toBe(true);
  });

  it('retorna link_required para e-mail nao verificado ou e-mail ambiguo', async () => {
    mockAuth.mockResolvedValue({ userId: 'user_unv' });
    mockCurrentUser.mockResolvedValue(makeClerkUser({ email: 'x@test.com', verified: false }));
    mockGetDb.mockReturnValue(makeSql(() => []).fn);

    expect(await resolveClerkPrincipal()).toEqual({ kind: 'link_required', reason: 'unverified_email' });

    mockCurrentUser.mockResolvedValue(makeClerkUser({ email: 'dup@test.com', verified: true }));
    mockGetDb.mockReturnValue(
      makeSql((query) => {
        if (query.includes('WHERE LOWER(TRIM(email)) = ANY')) {
          return [
            { id: '1', email: 'dup@test.com', nome: 'A', role: 'client' },
            { id: '2', email: 'dup@test.com', nome: 'B', role: 'client' },
          ];
        }
        return [];
      }).fn
    );
    expect(await resolveClerkPrincipal()).toEqual({ kind: 'link_required', reason: 'ambiguous_email' });
  });

  it('POST /api/auth/clerk/session retorna 401 sem sessao e 409 quando link_required', async () => {
    mockAuth.mockResolvedValue({ userId: null });
    const unauthRes = await clerkSessionPost();
    expect(unauthRes.status).toBe(401);

    mockAuth.mockResolvedValue({ userId: 'user_unv' });
    mockCurrentUser.mockResolvedValue(makeClerkUser({ email: 'u@test.com', verified: false }));
    mockGetDb.mockReturnValue(makeSql(() => []).fn);
    const conflictRes = await clerkSessionPost();
    expect(conflictRes.status).toBe(409);
  });

  it.each([
    { role: 'client', projects: [], expectedUrl: '/agenda', expectedType: 'open', hasProduct: false },
    { role: 'client', projects: [{ id: 'p1', type: 'idv', status: 'active' }], expectedUrl: '/', expectedType: 'idv', hasProduct: true },
    { role: 'client', projects: [{ id: 'p2', type: 'instagram', status: 'active' }], expectedUrl: '/cockpit', expectedType: 'instagram', hasProduct: true },
    { role: 'colaborador', projects: [], expectedUrl: '/home', expectedType: 'open', hasProduct: true },
    { role: 'gestor', projects: [], expectedUrl: '/home', expectedType: 'open', hasProduct: true },
    { role: 'admin', projects: [], expectedUrl: '/home', expectedType: 'open', hasProduct: true },
    { role: 'contador', projects: [], expectedUrl: '/admin/financeiro', expectedType: 'open', hasProduct: true },
  ])('roteia role=$role (hasProduct=$hasProduct) para $expectedUrl com cookie', async ({ role, projects, expectedUrl, expectedType, hasProduct }) => {
    mockAuth.mockResolvedValue({ userId: `clerk_${role}` });
    mockCurrentUser.mockResolvedValue(makeClerkUser({ id: `clerk_${role}`, email: `${role}@atelier.com` }));

    const profile = {
      id: `prof_${role}`,
      email: `${role}@atelier.com`,
      nome: `User ${role}`,
      role,
      avatar_url: 'https://img.clerk.com/avatar.jpg',
      empresa: null,
      cargo: null,
      mfa_enabled: false,
      current_status: null,
      instagram: null,
      skills: null,
      cover_url: null,
      nif: null,
      endereco: null,
      created_at: '2026-01-01T00:00:00Z',
    };

    const { fn } = makeSql((query) => {
      if (query.includes('WHERE clerk_user_id =')) return [profile];
      if (query.includes('FROM profiles WHERE id =')) return [profile];
      if (query.includes('FROM projects')) return projects;
      return [];
    });
    mockGetDb.mockReturnValue(fn);

    const res = await clerkSessionPost();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.redirectUrl).toBe(expectedUrl);
    expect(json.productType).toBe(expectedType);
    expect(json.hasActiveProduct).toBe(hasProduct);
    expect(res.cookies.get('atelier_session')?.value).toBe('jwt_atelier_test');
  });

  it('recupera de race condition 23505 no INSERT INTO profiles paralelo via re-select idempotente', async () => {
    mockAuth.mockResolvedValue({ userId: 'user_race_ins' });
    mockCurrentUser.mockResolvedValue(
      makeClerkUser({ id: 'user_race_ins', email: 'race@atelier.com' })
    );

    let insertAttempted = false;
    const winner = {
      id: 'prof_race_1',
      email: 'race@atelier.com',
      nome: 'Carla Silva',
      avatar_url: 'https://img.clerk.com/avatar.jpg',
      role: 'client',
    };

    const { fn } = makeSql((query) => {
      if (query.includes('WHERE clerk_user_id =')) {
        return insertAttempted ? [winner] : [];
      }
      if (query.includes('WHERE LOWER(TRIM(email)) = ANY')) return [];
      if (query.includes('INSERT INTO profiles')) {
        insertAttempted = true;
        throw Object.assign(new Error('duplicate key value violates unique constraint'), { code: '23505' });
      }
      if (query.includes('FROM profiles WHERE id =')) return [winner];
      return [];
    });
    mockGetDb.mockReturnValue(fn);

    const res = await clerkSessionPost();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.user.id).toBe('prof_race_1');
  });

  it('recupera de race condition 23505 no UPDATE profiles SET clerk_user_id paralelo', async () => {
    mockAuth.mockResolvedValue({ userId: 'user_race_upd' });
    mockCurrentUser.mockResolvedValue(
      makeClerkUser({ id: 'user_race_upd', email: 'staff@atelier.com' })
    );

    let updateAttempted = false;
    const legacy = {
      id: 'prof_staff_race',
      email: 'staff@atelier.com',
      nome: 'Ana Staff',
      avatar_url: '/a.png',
      role: 'gestor',
      clerk_user_id: null,
    };

    const { fn } = makeSql((query) => {
      if (query.includes('WHERE clerk_user_id =')) {
        return updateAttempted ? [legacy] : [];
      }
      if (query.includes('WHERE LOWER(TRIM(email)) = ANY')) return [legacy];
      if (query.includes('UPDATE profiles SET clerk_user_id =')) {
        updateAttempted = true;
        throw Object.assign(new Error('duplicate key value'), { code: '23505' });
      }
      if (query.includes('FROM profiles WHERE id =')) return [legacy];
      return [];
    });
    mockGetDb.mockReturnValue(fn);

    const res = await clerkSessionPost();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.user.role).toBe('gestor');
  });

  it('trata sessao Clerk obsoleta (404/null) sem 500 e limpa cookie com code clerk_session_stale', async () => {
    mockAuth.mockResolvedValue({ userId: 'user_orphan' });
    mockCurrentUser.mockResolvedValue(null);

    const resNull = await clerkSessionPost();
    expect(resNull.status).toBe(401);
    expect((await resNull.json()).code).toBe('clerk_session_stale');
    expect(resNull.cookies.get('atelier_session')?.value).toBe('');

    mockCurrentUser.mockRejectedValue({
      status: 404,
      errors: [{ code: 'resource_not_found' }],
    });
    const resErr = await clerkSessionPost();
    expect(resErr.status).toBe(401);
    expect((await resErr.json()).code).toBe('clerk_session_stale');
  });

  it('retorna 503 key_mode_mismatch quando pk_live_ diverge de sk_test_', async () => {
    const livePk = `pk_live_${Buffer.from('clerk.studioveronna.com.br$', 'utf8').toString('base64')}`;
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = livePk;
    process.env.CLERK_SECRET_KEY = 'sk_test_wrong_env';

    const res = await clerkSessionPost();
    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe('key_mode_mismatch');
    expect(mockAuth).not.toHaveBeenCalled();
  });

  it('retorna 503 jwt_secret_missing quando JWT_SECRET esta ausente', async () => {
    delete process.env.JWT_SECRET;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    const res = await clerkSessionPost();
    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe('jwt_secret_missing');
  });

  it('GET /api/auth/me trata stale_session como 200 authenticated=false, protege JWT_SECRET (503) e oculta erro SQL no 500', async () => {
    mockAuth.mockResolvedValue({ userId: 'user_orphan' });
    mockCurrentUser.mockResolvedValue(null);
    const staleMe = await authMeGet();
    expect(staleMe.status).toBe(200);
    expect(await staleMe.json()).toMatchObject({
      authenticated: false,
      code: 'clerk_session_stale',
    });

    delete process.env.JWT_SECRET;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    mockCookies.mockResolvedValue({ get: () => ({ value: 'some.jwt.token' }) });
    const noJwtMe = await authMeGet();
    expect(noJwtMe.status).toBe(503);
    expect((await noJwtMe.json()).code).toBe('jwt_secret_missing');

    process.env.JWT_SECRET = 'test-jwt-secret-atelier-2026';
    mockCookies.mockResolvedValue({ get: () => ({ value: 'valid.jwt' }) });
    mockVerifyToken.mockResolvedValue({ type: 'session', sub: 'p1', role: 'admin', email: 'a@b.com' });
    mockGetDb.mockImplementation(() => {
      throw new Error('relation "secret_table" does not exist');
    });
    const errMe = await authMeGet();
    expect(errMe.status).toBe(500);
    const errBody = await errMe.json();
    expect(errBody.code).toBe('auth_internal_error');
    expect(errBody.error).not.toContain('secret_table');
  });
});
