import { describe, expect, it } from 'vitest';
import {
  computeEmpiricalProjectHealth,
  computePercentiles,
  evaluateAccountEconomics,
  evaluateUtilizationZone,
  forecastRemainingBacklogDays,
} from '../tessera/flowMetrics';

describe('Tessera Onda 3 — Ciência de Fluxo, Monte Carlo e Unit Economics Honesto', () => {
  describe('1. Percentis Empíricos (Daniel Vacanti — P50 / P85 / P95)', () => {
    it('calcula mediana (P50) e percentil 85 (P85) sem distorção por outliers extremos', () => {
      const sampleLeadDays = [1, 1.5, 2, 2.2, 2.5, 3, 3.5, 4, 18, 45];
      const stats = computePercentiles(sampleLeadDays);
      expect(stats.count).toBe(10);
      expect(stats.p50).toBeCloseTo(2.8, 1);
      expect(stats.p85).toBeLessThan(18);
      expect(stats.mean).toBeGreaterThan(stats.p50); // média distorcida pela cauda longa
    });

    it('retorna zeros seguros para amostra vazia', () => {
      expect(computePercentiles([])).toEqual({ count: 0, mean: 0, p50: 0, p85: 0, p95: 0 });
    });
  });

  describe('2. Índice Empírico de Saúde do Projeto (0–100)', () => {
    it('classifica projeto limpo como saudável (green) com score máximo', () => {
      const res = computeEmpiricalProjectHealth({
        openItems: 4,
        overdueItems: 0,
        blockedItems: 0,
        unassignedItems: 0,
        waitingClientItems: 1,
      });
      expect(res.score).toBe(100);
      expect(res.health).toBe('green');
    });

    it('penaliza severamente bloqueios, atrasos e prazo contratual vencido (red)', () => {
      const res = computeEmpiricalProjectHealth({
        openItems: 10,
        overdueItems: 4,
        blockedItems: 1,
        unassignedItems: 3,
        waitingClientItems: 0,
        isContractPastDue: true,
      });
      expect(res.health).toBe('red');
      expect(res.score).toBeLessThan(40);
      expect(res.summary).toContain('impedimento');
      expect(res.summary).toContain('atrasada');
      expect(res.summary).toContain('prazo contratual vencido');
    });
  });

  describe('3. Simulação Estocástica de Monte Carlo para Escopo Restante', () => {
    it('produz previsão determinística coerente P50 <= P85 baseada no throughput semanal', () => {
      const f1 = forecastRemainingBacklogDays(12, [4, 6, 5, 3, 8, 4]);
      const f2 = forecastRemainingBacklogDays(12, [4, 6, 5, 3, 8, 4]);
      expect(f1).toEqual(f2); // determinístico via Mulberry32
      expect(f1.p50Days).toBeGreaterThan(0);
      expect(f1.p85Days).toBeGreaterThanOrEqual(f1.p50Days);
      expect(forecastRemainingBacklogDays(0, [5, 5])).toEqual({ p50Days: 0, p85Days: 0 });
    });
  });

  describe('4. Unit Economics Honesto (Retainers MRR vs. Over-Servicing)', () => {
    it('NUNCA classifica conta com 0h e 0 entregas como Estrela — aponta risco silencioso', () => {
      const ghost = evaluateAccountEconomics({
        fee: 2500,
        hoursWorked: 0,
        operationalCost: 0,
        completedDeliveries: 0,
        referenceHourlyCost: 65,
      });
      expect(ghost.tone).toBe('warn');
      expect(ghost.diagnosis).toContain('Sem apontamento');
    });

    it('detecta over-servicing quando horas estouram o Appetite e corroem a margem abaixo de 35%', () => {
      const bleeding = evaluateAccountEconomics({
        fee: 1500,
        hoursWorked: 20,
        operationalCost: 1300,
        completedDeliveries: 8,
        referenceHourlyCost: 65,
      });
      expect(bleeding.tone).toBe('danger');
      expect(bleeding.marginPct).toBe(13);
      expect(bleeding.burnPct).toBeGreaterThan(110);
    });

    it('reconhece alta rentabilidade quando há entregas reais dentro do Appetite', () => {
      const healthy = evaluateAccountEconomics({
        fee: 3000,
        hoursWorked: 10,
        operationalCost: 650,
        completedDeliveries: 12,
        referenceHourlyCost: 65,
      });
      expect(healthy.tone).toBe('success');
      expect(healthy.marginPct).toBe(78);
      expect(healthy.effectiveHourlyRate).toBe(300);
    });
  });

  describe('5. Zonas de Utilização Sustentável (SPI Research 60%–75%)', () => {
    it('classifica corretamente subutilização, zona ótima SPI, atenção e sobrecarga (>85%)', () => {
      expect(evaluateUtilizationZone(40).zone).toBe('under');
      expect(evaluateUtilizationZone(70).zone).toBe('optimal');
      expect(evaluateUtilizationZone(80).zone).toBe('high');
      expect(evaluateUtilizationZone(92).zone).toBe('burnout');
    });
  });
});
