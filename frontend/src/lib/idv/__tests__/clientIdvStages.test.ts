import { describe, expect, it } from 'vitest';
import {
  CLIENT_IDV_STAGES,
  computeEditorialCountdown,
  computeHonestProgress,
  formatUtcEditorialDate,
  formatUtcShortDate,
  getClientStageStatus,
  normalizeClientIdvPhase,
  resolvePresentationMilestone,
} from '../clientIdvStages';
import { extractStageCoversFromWorkItems, isInternalIdvCoverItem } from '../idvCoverTasks';

describe('clientIdvStages', () => {
  it('define exatamente 7 etapas com Linkpage após Entrega e sem o rótulo Obrigatória', () => {
    expect(CLIENT_IDV_STAGES).toHaveLength(7);
    const deliverIdx = CLIENT_IDV_STAGES.findIndex(s => s.id === 'deliver');
    const linkpageIdx = CLIENT_IDV_STAGES.findIndex(s => s.id === 'linkpage');
    expect(deliverIdx).toBe(5);
    expect(linkpageIdx).toBe(6);

    const linkpage = CLIENT_IDV_STAGES[linkpageIdx];
    expect(linkpage.label).toBe('Linkpage');
    expect(linkpage.subtitle.toLowerCase()).not.toContain('obrigat');
  });

  it('normaliza fases legadas e atuais para o modelo canônico de 7 etapas', () => {
    expect(normalizeClientIdvPhase('onboarding')).toBe('discover');
    expect(normalizeClientIdvPhase('pesquisa')).toBe('discover');
    expect(normalizeClientIdvPhase('qa')).toBe('develop');
    expect(normalizeClientIdvPhase('client_review')).toBe('present');
    expect(normalizeClientIdvPhase('activate')).toBe('deliver');
    expect(normalizeClientIdvPhase('linkpage')).toBe('linkpage');
    expect(normalizeClientIdvPhase(null)).toBe('discover');
  });

  it('calcula progresso honesto (0% quando não há demandas, sem 14% sintético)', () => {
    expect(computeHonestProgress([])).toEqual({ total: 0, done: 0, percent: 0 });
    expect(
      computeHonestProgress([
        { status_id: 'done' },
        { status_id: 'in_progress' },
        { status_id: 'done' },
        { status_id: 'ready' },
      ]),
    ).toEqual({ total: 4, done: 2, percent: 50 });
  });

  it('calcula status relativo da etapa e formata datas em UTC puro', () => {
    expect(getClientStageStatus('discover', 'present')).toBe('completed');
    expect(getClientStageStatus('present', 'present')).toBe('current');
    expect(getClientStageStatus('linkpage', 'present')).toBe('upcoming');

    expect(formatUtcShortDate('2026-11-05T00:00:00Z')).toBe('05/11/2026');
    expect(formatUtcEditorialDate('2026-11-05T23:59:59Z')).toBe('05 de novembro de 2026');
    expect(formatUtcShortDate(null)).toBeNull();
  });

  it('calcula contagem regressiva editorial em UTC puro e resolve marco de Apresentação com responsável', () => {
    const nowUtcMs = Date.UTC(2026, 11, 11);
    expect(
      computeEditorialCountdown({
        meetingDate: '2026-12-15T18:00:00Z',
        nowUtcMs,
      }),
    ).toEqual({
      daysLeft: 4,
      headline: 'Faltam 4 dias para sua Revelação',
      dateFormatted: '15/12/2026',
    });

    expect(
      computeEditorialCountdown({
        presentationTargetDate: '2026-12-12',
        nowUtcMs,
      })?.headline,
    ).toBe('Falta 1 dia para sua Apresentação');

    expect(
      computeEditorialCountdown({
        deliveryTargetDate: '2026-12-11',
        nowUtcMs,
      })?.headline,
    ).toBe('Hoje é dia de Entrega Final');

    expect(
      computeEditorialCountdown({
        meetingDate: '2026-12-01',
        nowUtcMs,
      }),
    ).toBeNull();

    const milestone = resolvePresentationMilestone(
      { meeting_date: '2026-12-20T17:00:00Z' },
      [
        {
          title: 'Apresentação ao Cliente',
          stage_id: 'present',
          owner_name: 'Henrik Gois',
          owner_avatar: 'https://example.com/h.jpg',
        },
      ],
    );
    expect(milestone).toEqual({
      title: 'Apresentação ao Cliente',
      dateFormatted: '20/12/2026',
      ownerName: 'Henrik Gois',
      ownerAvatar: 'https://example.com/h.jpg',
    });
  });

  it('extrai capas verdadeiras 9:16 por etapa (deliverables direto e metadata.deliverables) e oculta demandas internas de capa', () => {
    const items = [
      {
        title: 'Capa Editorial 01 · Descoberta (9:16)',
        stage_id: 'discover',
        metadata: { idv_cover: true, cover_stage: 'discover' },
        deliverables: [{ label: 'Capa', url: 'https://cdn.example.com/capa-01.jpg' }],
      },
      {
        title: 'Capa Editorial 02 · Direcionamento (9:16)',
        stage_id: 'define',
        metadata: {
          idv_cover: true,
          cover_stage: 'define',
          deliverables: [{ label: 'Capa 02', url: 'https://cdn.example.com/capa-02.jpg' }],
        },
      },
      {
        title: 'Capa Editorial 03 · Criação (9:16)',
        stage_id: 'develop',
        metadata: { idv_cover: true, cover_stage: 'develop', cover_url: 'https://cdn.example.com/capa-03.jpg' },
      },
      {
        title: 'Capa Editorial 04 · Apresentação (9:16)',
        stage_id: 'present',
        metadata: { idv_cover: true, cover_stage: 'present' },
      },
      {
        title: 'Reunião de Briefing',
        stage_id: 'discover',
        metadata: { idv_phase: 'discover' },
        deliverables: [{ label: 'Ata', url: 'https://cdn.example.com/ata.pdf' }],
      },
    ];

    expect(extractStageCoversFromWorkItems(items)).toEqual({
      discover: 'https://cdn.example.com/capa-01.jpg',
      define: 'https://cdn.example.com/capa-02.jpg',
      develop: 'https://cdn.example.com/capa-03.jpg',
    });
    expect(items.filter(i => !isInternalIdvCoverItem(i))).toHaveLength(1);
  });
});
