/**
 * Contrato puro do Perfil de Trabalho do colaborador no Tessera.
 * Armazenado em `tessera_memberships.settings.work_profile` sem exigir alterações destrutivas no banco.
 */

export type MemberAbsenceCategory = 'ferias' | 'licenca' | 'folga' | 'atestado' | 'administrativo';

export const ABSENCE_CATEGORY_LABELS: Record<MemberAbsenceCategory, string> = {
  ferias: 'Férias',
  licenca: 'Licença',
  folga: 'Folga',
  atestado: 'Atestado',
  administrativo: 'Demanda Administrativa',
};

export interface MemberAbsenceWindow {
  id: string;
  start_date: string; // YYYY-MM-DD
  end_date: string;   // YYYY-MM-DD
  reason: string;
  category?: MemberAbsenceCategory;
}

export interface MemberWorkProfile {
  max_wip: number;
  work_days: number[];
  assigned_project_ids: string[];
  assigned_client_ids: string[];
  restricted_project_ids: string[];
  absences: MemberAbsenceWindow[];
  notes: string;
}

export interface WorkSpecialtyOption {
  id: string;
  label: string;
}

export const WORK_SPECIALTY_OPTIONS: WorkSpecialtyOption[] = [
  { id: 'post_estatico', label: 'Post Estático' },
  { id: 'carrossel', label: 'Carrossel' },
  { id: 'reel', label: 'Reel / Vídeo Curto' },
  { id: 'story', label: 'Story' },
  { id: 'texto', label: 'Texto / Legenda' },
  { id: 'design', label: 'Design e Peças' },
  { id: 'video', label: 'Vídeo e Reels' },
  { id: 'copy', label: 'Texto e Legendas' },
  { id: 'roteiro', label: 'Roteiros' },
  { id: 'planning', label: 'Planejamento' },
  { id: 'calendario_editorial', label: 'Calendário Editorial' },
  { id: 'estudo_marca', label: 'Identidade e Marca' },
  { id: 'alinhamento_visual', label: 'Direção Visual' },
  { id: 'captacao', label: 'Captação e Mídia' },
  { id: 'presentation', label: 'Apresentações' },
  { id: 'reuniao', label: 'Reuniões' },
  { id: 'agendamento', label: 'Postagem e Agenda' },
  { id: 'relatorio', label: 'Relatórios' },
  { id: 'aprovacao', label: 'Aprovações' },
  { id: 'setup', label: 'Onboarding' },
  { id: 'management', label: 'Gestão de Conta' },
];

export const DEFAULT_MEMBER_WORK_PROFILE: MemberWorkProfile = {
  max_wip: 3,
  work_days: [1, 2, 3, 4, 5],
  assigned_project_ids: [],
  assigned_client_ids: [],
  restricted_project_ids: [],
  absences: [],
  notes: '',
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function cleanUuidList(raw: unknown, maxItems = 100): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().toLowerCase();
    if (!UUID_RE.test(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= maxItems) break;
  }
  return out;
}

function cleanWorkDays(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [...DEFAULT_MEMBER_WORK_PROFILE.work_days];
  const valid = Array.from(
    new Set(
      raw
        .map(Number)
        .filter(d => Number.isInteger(d) && d >= 0 && d <= 6),
    ),
  ).sort((a, b) => a - b);
  return valid.length > 0 ? valid : [...DEFAULT_MEMBER_WORK_PROFILE.work_days];
}

function isValidIsoDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const parsed = Date.parse(`${value}T12:00:00Z`);
  return Number.isFinite(parsed);
}

const VALID_CATEGORIES = new Set<MemberAbsenceCategory>([
  'ferias',
  'licenca',
  'folga',
  'atestado',
  'administrativo',
]);

function cleanAbsences(raw: unknown): MemberAbsenceWindow[] {
  if (!Array.isArray(raw)) return [];
  const out: MemberAbsenceWindow[] = [];
  for (let i = 0; i < raw.length && out.length < 20; i++) {
    const entry = raw[i] as Record<string, unknown> | null;
    if (!entry || typeof entry !== 'object') continue;
    const start = typeof entry.start_date === 'string' ? entry.start_date.trim() : '';
    const end = typeof entry.end_date === 'string' ? entry.end_date.trim() : '';
    if (!isValidIsoDate(start) || !isValidIsoDate(end) || start > end) continue;
    const reason = typeof entry.reason === 'string' && entry.reason.trim()
      ? entry.reason.trim().slice(0, 120)
      : 'Ausência programada';
    const id = typeof entry.id === 'string' && entry.id.trim()
      ? entry.id.trim().slice(0, 60)
      : `abs-${start}-${end}-${i}`;
    const rawCat = typeof entry.category === 'string' ? entry.category.trim().toLowerCase() : '';
    const category = VALID_CATEGORIES.has(rawCat as MemberAbsenceCategory)
      ? (rawCat as MemberAbsenceCategory)
      : undefined;
    out.push(category ? { id, start_date: start, end_date: end, reason, category } : { id, start_date: start, end_date: end, reason });
  }
  return out.sort((a, b) => a.start_date.localeCompare(b.start_date));
}

export function resolveMemberWorkProfile(rawSettings: unknown): MemberWorkProfile {
  const settings = rawSettings && typeof rawSettings === 'object' && !Array.isArray(rawSettings)
    ? (rawSettings as Record<string, unknown>)
    : {};
  const wp = settings.work_profile && typeof settings.work_profile === 'object' && !Array.isArray(settings.work_profile)
    ? (settings.work_profile as Record<string, unknown>)
    : {};

  const maxWipRaw = Number(wp.max_wip);
  const max_wip = Number.isInteger(maxWipRaw) && maxWipRaw >= 1 && maxWipRaw <= 10
    ? maxWipRaw
    : DEFAULT_MEMBER_WORK_PROFILE.max_wip;

  const restricted_project_ids = cleanUuidList(wp.restricted_project_ids);
  const restrictedSet = new Set(restricted_project_ids);
  const assigned_project_ids = cleanUuidList(wp.assigned_project_ids).filter(id => !restrictedSet.has(id));

  return {
    max_wip,
    work_days: cleanWorkDays(wp.work_days),
    assigned_project_ids,
    assigned_client_ids: cleanUuidList(wp.assigned_client_ids),
    restricted_project_ids,
    absences: cleanAbsences(wp.absences),
    notes: typeof wp.notes === 'string' ? wp.notes.trim().slice(0, 500) : '',
  };
}

export function sanitizeWorkProfilePatch(raw: unknown): Partial<MemberWorkProfile> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const input = raw as Record<string, unknown>;
  const patch: Partial<MemberWorkProfile> = {};

  if (input.max_wip !== undefined) {
    const parsed = Number(input.max_wip);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 10) {
      patch.max_wip = parsed;
    }
  }
  if (input.work_days !== undefined) {
    patch.work_days = cleanWorkDays(input.work_days);
  }
  if (input.restricted_project_ids !== undefined) {
    patch.restricted_project_ids = cleanUuidList(input.restricted_project_ids);
  }
  if (input.assigned_project_ids !== undefined) {
    const restrictedSet = new Set(patch.restricted_project_ids ?? []);
    patch.assigned_project_ids = cleanUuidList(input.assigned_project_ids).filter(id => !restrictedSet.has(id));
  }
  if (input.assigned_client_ids !== undefined) {
    patch.assigned_client_ids = cleanUuidList(input.assigned_client_ids);
  }
  if (input.absences !== undefined) {
    patch.absences = cleanAbsences(input.absences);
  }
  if (input.notes !== undefined && typeof input.notes === 'string') {
    patch.notes = input.notes.trim().slice(0, 500);
  }

  return patch;
}

export function toIsoDayInSaoPaulo(refDate = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(refDate);
  const year = parts.find(p => p.type === 'year')?.value ?? '2026';
  const month = parts.find(p => p.type === 'month')?.value ?? '01';
  const day = parts.find(p => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function getActiveAbsence(
  profile: Pick<MemberWorkProfile, 'absences'>,
  refDate = new Date(),
): MemberAbsenceWindow | null {
  const todayIso = toIsoDayInSaoPaulo(refDate);
  return profile.absences.find(a => a.start_date <= todayIso && todayIso <= a.end_date) ?? null;
}

export function isMemberAbsentOn(
  profile: Pick<MemberWorkProfile, 'absences'>,
  refDate = new Date(),
): boolean {
  return getActiveAbsence(profile, refDate) !== null;
}
