// src/lib/tessera/clientVisualMeta.ts
import type { ClientTagSummary } from './types';

export interface ProductVisual {
  label: string;
  color: string;
}

export interface SituationRingVisual {
  slug: string;
  label: string;
  ringColor: string;
  pulse: boolean;
}

export interface ClientCardVisual {
  product: ProductVisual | null;
  situation: SituationRingVisual | null;
}

const PRODUCT_FALLBACKS: Record<string, ProductVisual> = {
  'identidade-visual': { label: 'Identidade Visual', color: '#1F513F' },
  presenca: { label: 'Gestão de Marca', color: '#142C48' },
  'formula-lancamento': { label: 'Fórmula de Lançamento', color: '#7C2D12' },
  'gestao-trafego': { label: 'Gestão de Tráfego', color: '#0369A1' },
  'o-mapa': { label: 'O Mapa', color: '#0F766E' },
};

const PRODUCT_SLUG_ORDER = ['identidade-visual', 'presenca', 'formula-lancamento', 'gestao-trafego', 'o-mapa'] as const;

const SITUATION_MAP: Record<string, SituationRingVisual> = {
  'atencao-risco': { slug: 'atencao-risco', label: 'Atenção / Risco', ringColor: '#B91C1C', pulse: true },
  'renovacao-proxima': { slug: 'renovacao-proxima', label: 'Renovação Próxima', ringColor: '#D97706', pulse: false },
  vip: { slug: 'vip', label: 'Cliente VIP', ringColor: '#C5A059', pulse: false },
};

const SITUATION_ORDER = ['atencao-risco', 'renovacao-proxima', 'vip'] as const;

function inferProductFromServiceType(serviceType?: string | null): ProductVisual | null {
  if (!serviceType) return null;
  const s = serviceType.toLowerCase();
  if (s.includes('identidade') || s === 'idv') return PRODUCT_FALLBACKS['identidade-visual'];
  if (/lan[cç]amento/.test(s)) return PRODUCT_FALLBACKS['formula-lancamento'];
  if (/tr[aá]fego/.test(s)) return PRODUCT_FALLBACKS['gestao-trafego'];
  if (s.includes('mapa')) return PRODUCT_FALLBACKS['o-mapa'];
  if (s.includes('presen') || s.includes('instagram') || s.includes('gest')) {
    return PRODUCT_FALLBACKS.presenca;
  }
  return null;
}

export function resolveClientCardVisual(
  tags?: ClientTagSummary[] | null,
  serviceType?: string | null,
): ClientCardVisual {
  const bySlug = new Map<string, ClientTagSummary>();
  if (Array.isArray(tags)) {
    for (const t of tags) {
      if (t?.slug) bySlug.set(t.slug, t);
    }
  }

  let product: ProductVisual | null = null;
  for (const slug of PRODUCT_SLUG_ORDER) {
    const tag = bySlug.get(slug);
    if (tag) {
      product = {
        label: tag.name || PRODUCT_FALLBACKS[slug].label,
        color: tag.color || PRODUCT_FALLBACKS[slug].color,
      };
      break;
    }
  }
  if (!product) {
    product = inferProductFromServiceType(serviceType);
  }

  let situation: SituationRingVisual | null = null;
  for (const slug of SITUATION_ORDER) {
    const tag = bySlug.get(slug);
    if (tag) {
      const base = SITUATION_MAP[slug];
      situation = {
        ...base,
        label: tag.name || base.label,
        ringColor: slug === 'atencao-risco' ? '#B91C1C' : tag.color || base.ringColor,
      };
      break;
    }
  }

  return { product, situation };
}
