// src/lib/productHelper.ts
// Helper centralizado para identificação e roteamento por tipo de produto no Atelier

export type ProductType = 'instagram' | 'mapa' | 'idv' | 'open';

const ACTIVE_PROJECT_STATUSES = new Set(['active', 'delivered', 'completed']);

export function getProductTypeFromProject(project: any): ProductType {
  if (!project) return 'open';
  const raw = `${project.service_type || ''} ${project.type || ''} ${project.service || ''}`.toLowerCase();

  if (
    raw.includes('instagram') ||
    raw.includes('pacote') ||
    raw.includes('social') ||
    raw.includes('gestão') ||
    raw.includes('gestao')
  ) {
    return 'instagram';
  }

  if (raw.includes('mapa')) {
    return 'mapa';
  }

  return 'idv';
}

/** Verifica se o projeto representa um produto ativo contratado (exclui O Mapa isolado). */
export function isActiveStudioProject(project: any): boolean {
  if (!project) return false;
  if (project.status && !ACTIVE_PROJECT_STATUSES.has(String(project.status).toLowerCase())) {
    return false;
  }
  return getProductTypeFromProject(project) !== 'mapa';
}

export function hasActiveStudioProduct(projects: any[] | null | undefined): boolean {
  if (!Array.isArray(projects) || projects.length === 0) return false;
  return projects.some(isActiveStudioProject);
}

export function getProductRedirectUrl(productType: ProductType): string {
  switch (productType) {
    case 'instagram':
      return '/cockpit';
    case 'mapa':
      return '/mapa';
    case 'open':
      return '/agenda';
    case 'idv':
    default:
      return '/';
  }
}

export function resolvePostLoginDestination(
  role: string | null | undefined,
  projects: any[] | null | undefined
): { redirectUrl: string; productType: ProductType; hasActiveProduct: boolean; activeProject: any | null } {
  if (role === 'contador') {
    return {
      redirectUrl: '/admin/financeiro',
      productType: 'open',
      hasActiveProduct: true,
      activeProject: null,
    };
  }

  if (role && role !== 'client') {
    return {
      redirectUrl: '/admin/jtbd',
      productType: 'open',
      hasActiveProduct: true,
      activeProject: null,
    };
  }

  const list = Array.isArray(projects) ? projects : [];
  const activeProject = list.find(isActiveStudioProject) || null;
  if (!activeProject) {
    return {
      redirectUrl: '/agenda',
      productType: 'open',
      hasActiveProduct: false,
      activeProject: null,
    };
  }

  const productType = getProductTypeFromProject(activeProject);
  return {
    redirectUrl: getProductRedirectUrl(productType),
    productType,
    hasActiveProduct: true,
    activeProject,
  };
}

export function getClientServiceLabel(productType: ProductType): string {
  switch (productType) {
    case 'instagram':
      return 'Gestão de Marca';
    case 'mapa':
      return 'O Mapa';
    case 'open':
      return 'Atelier Aberto';
    case 'idv':
    default:
      return 'Identidade Visual';
  }
}
