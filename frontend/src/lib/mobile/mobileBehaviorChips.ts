// src/lib/mobile/mobileBehaviorChips.ts
// Chips padronizados de bloqueio e ajuste QA (compatíveis com Tessera).

export interface BlockReasonChip {
  id: string;
  label: string;
  reason: string;
}

export const BLOCK_REASON_CHIPS: readonly BlockReasonChip[] = [
  { id: 'awaiting_client', label: 'Aguardando cliente', reason: 'Aguardando retorno ou aprovação do cliente.' },
  { id: 'missing_asset', label: 'Falta insumo / arquivo', reason: 'Falta insumo, arquivo ou acesso necessário.' },
  { id: 'briefing_doubt', label: 'Dúvida de briefing', reason: 'Dúvida de briefing que precisa de alinhamento.' },
  { id: 'internal_dep', label: 'Dependência interna', reason: 'Aguardando etapa de outro integrante da equipe.' },
  { id: 'pending_approval', label: 'Aprovação pendente', reason: 'Aguardando validação interna para seguir.' },
] as const;

export interface QaAdjustmentChip {
  category: 'info' | 'text' | 'visual' | 'offer' | 'other';
  label: string;
  defaultNote: string;
}

export const QA_ADJUSTMENT_CHIPS: readonly QaAdjustmentChip[] = [
  { category: 'info', label: 'Briefing / Info', defaultNote: 'Conferir alinhamento com o briefing original.' },
  { category: 'visual', label: 'Direção Visual', defaultNote: 'Refinar acabamento e hierarquia visual.' },
  { category: 'text', label: 'Copy / Texto', defaultNote: 'Revisar texto, ortografia ou tom de voz.' },
  { category: 'offer', label: 'Oferta / CTA', defaultNote: 'Ajustar clareza da oferta ou chamada para ação.' },
  { category: 'other', label: 'Outro Ajuste', defaultNote: 'Ajuste pontual solicitado na revisão interna.' },
] as const;
