import { describe, expect, it } from 'vitest';
import {
  CREATIVE_DELIVERABLE_TYPES,
  deliverablesOf,
  isValidDeliverableUrl,
  normalizeWorkItemType,
  type TesseraWorkItem,
} from '../tessera/types';
import { legacyFeedbackCommentsOf } from '../tessera/itemQueries';
import { evaluateEligibility } from '../tessera/tesseraReviews';
import { validateTransition } from '../tessera/stateMachine';
import { planFocus } from '../tessera/focusPlanner';

function makeWorkItem(overrides: Partial<TesseraWorkItem> = {}): TesseraWorkItem {
  return {
    id: '11111111-2222-3333-4444-555555555555',
    organization_id: '9e4d0261-e26d-4d92-8097-bb1850c1d958',
    type: 'design',
    title: 'Post 1 · Ciclo #4',
    status_id: 'internal_review',
    priority: 'high',
    owner_id: 'aaaa1111-2222-3333-4444-555555555555',
    estimate_minutes: 60,
    actual_minutes: 25,
    urgency_override: false,
    client_visible: true,
    metadata: {},
    version: 1,
    created_at: '2026-11-20T12:00:00.000Z',
    updated_at: '2026-11-25T15:00:00.000Z',
    ...overrides,
  };
}

describe('Tessera Onda 1 — Paridade de Domínio, Entregáveis e Revisão QA', () => {
  describe('1. Normalização de Tipos Operacionais Reais do Studio', () => {
    it('normaliza capitalização e aliases legados (Design, Copywriting, Agendamento)', () => {
      expect(normalizeWorkItemType('Design')).toBe('design');
      expect(normalizeWorkItemType('  Copywriting  ')).toBe('copy');
      expect(normalizeWorkItemType('Agendamento')).toBe('agendamento');
      expect(normalizeWorkItemType('video')).toBe('video');
      expect(normalizeWorkItemType('reuniao')).toBe('reuniao');
      expect(normalizeWorkItemType('')).toBe('task');
      expect(normalizeWorkItemType('tipo_inexistente_xyz')).toBeNull();
    });

    it('exige entregável apenas para naturezas criativas (design, video, copy, deliverable)', () => {
      expect(CREATIVE_DELIVERABLE_TYPES.has('design')).toBe(true);
      expect(CREATIVE_DELIVERABLE_TYPES.has('video')).toBe(true);
      expect(CREATIVE_DELIVERABLE_TYPES.has('copy')).toBe(true);
      expect(CREATIVE_DELIVERABLE_TYPES.has('reuniao')).toBe(false);
      expect(CREATIVE_DELIVERABLE_TYPES.has('setup')).toBe(false);
    });
  });

  describe('2. Extração e Desduplicação de Entregáveis (Tessera + Atelier Legado)', () => {
    it('aceita URLs https e rotas internas seguras /api/storage/file/', () => {
      expect(isValidDeliverableUrl('https://figma.com/file/abc')).toBe(true);
      expect(isValidDeliverableUrl('/api/storage/file/deliverables/post1.png')).toBe(true);
      expect(isValidDeliverableUrl('javascript:alert(1)')).toBe(false);
    });

    it('unifica metadata.deliverables com attachment_url, media_assets e external_links sem duplicar', () => {
      const item = makeWorkItem({
        metadata: {
          deliverables: [{ label: 'Figma Oficial', url: 'https://figma.com/file/123' }],
          legacy_attachment_url: 'https://xyz.supabase.co/storage/v1/object/public/task-assets/arte.png',
          legacy_media_assets: [
            { url: '/api/storage/file/task-assets/arte.png', name: 'Arte Duplicada' },
            { url: '/api/storage/file/task-assets/slide2.png', name: 'Slide 2' },
          ],
          legacy_external_links: [{ title: 'Drive', url: 'https://drive.google.com/abc' }],
        },
      });

      const list = deliverablesOf(item);
      expect(list).toEqual([
        { label: 'Figma Oficial', url: 'https://figma.com/file/123' },
        { label: 'Material Principal Anexado', url: '/api/storage/file/task-assets/arte.png' },
        { label: 'Slide 2', url: '/api/storage/file/task-assets/slide2.png' },
        { label: 'Drive', url: 'https://drive.google.com/abc' },
      ]);
    });
  });

  describe('3. Elegibilidade na Inbox de QA & Feedbacks do Portal', () => {
    it('reprova elegibilidade de peça de design sem entregável, mas aprova assim que há anexo legado', () => {
      const withoutArt = makeWorkItem({ type: 'design', metadata: {} });
      expect(evaluateEligibility(withoutArt).eligible).toBe(false);
      expect(evaluateEligibility(withoutArt).reasons).toContain('Entregável sem link/arquivo anexado.');

      const withLegacyArt = makeWorkItem({
        type: 'design',
        metadata: { legacy_attachment_url: '/api/storage/file/posts/carrossel.png' },
      });
      expect(evaluateEligibility(withLegacyArt)).toEqual({ eligible: true, reasons: [] });
    });

    it('permite aprovar reunião/setup em QA mesmo sem anexo de arquivo', () => {
      const meeting = makeWorkItem({ type: 'reuniao', metadata: {} });
      expect(evaluateEligibility(meeting).eligible).toBe(true);
    });

    it('converte JSON de admin_feedback do Cockpit/Presença em comentários estruturados', () => {
      const item = makeWorkItem({
        metadata: {
          admin_feedback: JSON.stringify([
            {
              id: 'msg-1',
              authorName: 'Camille Sobral',
              role: 'client',
              adjustType: 'visual',
              content: 'Trocar a cor do fundo para creme.',
              createdAt: '2026-11-26T14:00:00.000Z',
            },
          ]),
        },
      });
      const comments = legacyFeedbackCommentsOf(item);
      expect(comments).toHaveLength(1);
      expect(comments[0].author_name).toContain('Camille Sobral');
      expect(comments[0].author_name).toContain('Cliente');
      expect(comments[0].body).toBe('[visual] Trocar a cor do fundo para creme.');
    });
  });

  describe('4. Invariantes da Máquina de Estados e Planejador por Capacidade', () => {
    it('impede mover para Pronto (ready) sem responsável atribuído', () => {
      const res = validateTransition('inbox', 'ready', { hasOwner: false });
      expect(res.allowed).toBe(false);
      expect(validateTransition('inbox', 'ready', { hasOwner: true }).allowed).toBe(true);
    });

    it('planeja fila diária respeitando capacidade restante e destaca sobrecarga de itens forçados', () => {
      const now = new Date('2026-11-27T12:00:00.000Z'); // Sexta-feira
      const res = planFocus(
        [
          makeWorkItem({
            id: 'a',
            title: 'Urgente Forçada',
            status_id: 'ready',
            estimate_minutes: 240,
            actual_minutes: 0,
            urgency_override: true,
          }),
          makeWorkItem({
            id: 'b',
            title: 'Normal',
            status_id: 'ready',
            estimate_minutes: 120,
            actual_minutes: 0,
          }),
        ],
        {
          now,
          timezone: 'America/Sao_Paulo',
          workdayMinutes: 360,
          workDays: [1, 2, 3, 4, 5],
          workedTodayMinutes: 180, // sobram 180m hoje
        }
      );

      expect(res.todayCapacityMinutes).toBe(180);
      expect(res.overloadMinutes).toBe(60); // 240m forçados - 180m disponíveis
      expect(res.today.map(e => e.item.id)).toEqual(['a']);
      expect(res.upcoming.map(e => e.item.id)).toEqual(['b']);
    });
  });
});
