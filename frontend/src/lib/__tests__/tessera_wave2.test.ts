import { describe, expect, it } from 'vitest';
import { addBusinessDaysUtc, executeBulkTriage } from '../tessera/tesseraTriage';
import { instantiateWorkflowTemplate } from '../tessera/tesseraTemplates';

describe('Tessera Onda 2 — Triage em Lote, RBAC de Escopo e Instanciação de Templates', () => {
  describe('1. Cálculo de Prazos em Dias Úteis (addBusinessDaysUtc)', () => {
    it('pula sábado e domingo ao somar dias úteis a partir de sexta-feira', () => {
      const friday = new Date('2026-11-27T12:00:00.000Z'); // Sexta-feira
      const plus1 = addBusinessDaysUtc(friday, 1);
      expect(plus1.toISOString().slice(0, 10)).toBe('2026-11-30'); // Segunda-feira

      const plus5 = addBusinessDaysUtc(friday, 5);
      expect(plus5.toISOString().slice(0, 10)).toBe('2026-12-04'); // Sexta seguinte
    });

    it('mantém a própria data quando o deslocamento é D+0', () => {
      const wed = new Date('2026-11-25T12:00:00.000Z');
      expect(addBusinessDaysUtc(wed, 0).toISOString().slice(0, 10)).toBe('2026-11-25');
    });
  });

  describe('2. Guarda de Autorização na Fila Triage e nos Templates', () => {
    it('bloqueia colaboradores (não-gestores) de executar operações de Triage em lote', async () => {
      await expect(
        executeBulkTriage(
          '9e4d0261-e26d-4d92-8097-bb1850c1d958',
          { action: 'archive_stale', ids: ['11111111-2222-3333-4444-555555555555'] },
          { id: 'aaaa1111-2222-3333-4444-555555555555', isManager: false }
        )
      ).rejects.toThrow(/Apenas gestores/);
    });

    it('rejeita payloads vazios ou com IDs inválidos na Triage', async () => {
      await expect(
        executeBulkTriage(
          '9e4d0261-e26d-4d92-8097-bb1850c1d958',
          { action: 'assign', ids: ['nao-e-uuid'] },
          { id: 'aaaa1111-2222-3333-4444-555555555555', isManager: true }
        )
      ).rejects.toThrow(/Nenhum ID válido/);
    });

    it('bloqueia colaboradores de instanciar templates de workflow', async () => {
      await expect(
        instantiateWorkflowTemplate(
          '9e4d0261-e26d-4d92-8097-bb1850c1d958',
          { template_id: '11111111-2222-3333-4444-555555555555' },
          { id: 'aaaa1111-2222-3333-4444-555555555555', isManager: false }
        )
      ).rejects.toThrow(/Apenas gestores/);
    });
  });
});
