import { describe, expect, it } from 'vitest';
import {
  getProductRedirectUrl,
  getProductTypeFromProject,
  hasActiveStudioProduct,
  resolvePostLoginDestination,
} from '../productHelper';

describe('productHelper & Atelier Aberto', () => {
  it('identifica ausencia de produto ativo e redireciona para /agenda', () => {
    expect(hasActiveStudioProduct([])).toBe(false);
    expect(hasActiveStudioProduct([{ service_type: 'O Mapa', status: 'active' }])).toBe(false);
    expect(getProductTypeFromProject(null)).toBe('open');
    expect(getProductRedirectUrl('open')).toBe('/agenda');

    const dest = resolvePostLoginDestination('client', []);
    expect(dest.hasActiveProduct).toBe(false);
    expect(dest.redirectUrl).toBe('/agenda');
    expect(dest.productType).toBe('open');
  });

  it('redireciona clientes com produto ativo para / ou /cockpit', () => {
    const idvDest = resolvePostLoginDestination('client', [
      { id: 'p1', service_type: 'Identidade Visual', status: 'active' },
    ]);
    expect(idvDest.hasActiveProduct).toBe(true);
    expect(idvDest.productType).toBe('idv');
    expect(idvDest.redirectUrl).toBe('/');

    const igDest = resolvePostLoginDestination('client', [
      { id: 'p2', service_type: 'Gestão de Marca', status: 'active' },
    ]);
    expect(igDest.hasActiveProduct).toBe(true);
    expect(igDest.productType).toBe('instagram');
    expect(igDest.redirectUrl).toBe('/cockpit');
  });

  it('redireciona equipe interna e contadora corretamente', () => {
    expect(resolvePostLoginDestination('admin', []).redirectUrl).toBe('/home');
    expect(resolvePostLoginDestination('gestor', []).redirectUrl).toBe('/home');
    expect(resolvePostLoginDestination('colaborador', []).redirectUrl).toBe('/home');
    expect(resolvePostLoginDestination('contador', []).redirectUrl).toBe('/admin/financeiro');
  });
});
