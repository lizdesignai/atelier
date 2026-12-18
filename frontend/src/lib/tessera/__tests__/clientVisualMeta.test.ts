import { describe, it, expect } from 'vitest';
import { resolveClientCardVisual } from '../clientVisualMeta';
import type { ClientTagSummary } from '../types';

function tag(slug: string, name: string, color: string): ClientTagSummary {
  return { id: slug, slug, name, color };
}

describe('clientVisualMeta', () => {
  it('resolve cor do produto via tag CRM e usa fallback de project_service_type quando ausente', () => {
    const viaTag = resolveClientCardVisual([tag('identidade-visual', 'Identidade Visual', '#1F513F')]);
    expect(viaTag.product).toEqual({ label: 'Identidade Visual', color: '#1F513F' });

    const viaService = resolveClientCardVisual([], 'Gestão de Tráfego Pago');
    expect(viaService.product).toEqual({ label: 'Gestão de Tráfego', color: '#0369A1' });

    const viaLaunch = resolveClientCardVisual([], 'Fórmula de Lançamento');
    expect(viaLaunch.product).toEqual({ label: 'Fórmula de Lançamento', color: '#7C2D12' });

    const viaPresenca = resolveClientCardVisual([], 'Gestão de Instagram (Presença)');
    expect(viaPresenca.product).toEqual({ label: 'Gestão de Marca', color: '#142C48' });
  });

  it('prioriza aro de atenção/risco sobre renovação próxima e vip', () => {
    const riskOverVip = resolveClientCardVisual([
      tag('vip', 'VIP', '#640606'),
      tag('atencao-risco', 'Atenção / Risco', '#991B1B'),
    ]);
    expect(riskOverVip.situation).toEqual({
      slug: 'atencao-risco',
      label: 'Atenção / Risco',
      ringColor: '#B91C1C',
      pulse: true,
    });

    const renewalOnly = resolveClientCardVisual([tag('renovacao-proxima', 'Renovação Próxima', '#B45309')]);
    expect(renewalOnly.situation).toEqual({
      slug: 'renovacao-proxima',
      label: 'Renovação Próxima',
      ringColor: '#B45309',
      pulse: false,
    });

    expect(resolveClientCardVisual([])).toEqual({ product: null, situation: null });
  });
});
