export interface ProjectFilterCandidate {
  service_type?: string | null;
  type?: string | null;
}

/**
 * Trava PS1 — Presenca exibe exclusivamente clientes de Gestao de Instagram.
 * Fallback legado so vale quando `service_type` ainda esta nulo/vazio.
 */
export function isInstagramPresenceProject(project: ProjectFilterCandidate | null | undefined): boolean {
  if (!project) return false;
  const serviceType = (project.service_type || '').trim();
  if (serviceType) {
    return serviceType === 'Gestão de Instagram' || /instagram/i.test(serviceType);
  }
  const legacyType = (project.type || '').trim();
  return /instagram/i.test(legacyType) || /^pacote/i.test(legacyType);
}

/**
 * Trava PS1 — Studio Veronna exibe exclusivamente clientes de Identidade Visual.
 * Fallback legado so vale quando `service_type` ainda esta nulo/vazio.
 */
export function isVisualIdentityProject(project: ProjectFilterCandidate | null | undefined): boolean {
  if (!project) return false;
  const serviceType = (project.service_type || '').trim();
  if (serviceType) {
    return serviceType === 'Identidade Visual' || /identidade visual/i.test(serviceType);
  }
  const legacyType = (project.type || '').trim();
  return /identidade visual/i.test(legacyType);
}
