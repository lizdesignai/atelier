import { describe, expect, it } from 'vitest';
import { toIsoDateOnly, toSafeIsoTimestamp } from '../dateInput';
import { mapRawProject } from '../clients/clientDossierQueries';

describe('dateInput helpers', () => {
  it('converts Date at UTC midnight cleanly to YYYY-MM-DD without timezone drift', () => {
    const d1 = new Date('2026-12-01T00:00:00.000Z');
    const d2 = new Date('2026-12-16T00:00:00.000Z');
    expect(toIsoDateOnly(d1)).toBe('2026-12-01');
    expect(toIsoDateOnly(d2)).toBe('2026-12-16');
  });

  it('normalizes ISO strings and timestamps to YYYY-MM-DD', () => {
    expect(toIsoDateOnly('2026-12-16')).toBe('2026-12-16');
    expect(toIsoDateOnly('2026-12-16T03:00:00.000Z')).toBe('2026-12-16');
  });

  it('rejects truncated JS Date strings like "Mon Nov 30" and "Wed Dec 16"', () => {
    expect(toIsoDateOnly('Mon Nov 30')).toBeNull();
    expect(toIsoDateOnly('Wed Dec 16')).toBeNull();
  });

  it('parses full JS Date strings that contain a 4-digit year', () => {
    expect(toIsoDateOnly('Mon Nov 30 2026 00:00:00 GMT+0000')).toBe('2026-11-30');
  });

  it('rejects impossible calendar dates', () => {
    expect(toIsoDateOnly('2026-02-31')).toBeNull();
    expect(toIsoDateOnly('')).toBeNull();
    expect(toIsoDateOnly(null)).toBeNull();
  });

  it('toSafeIsoTimestamp safely handles valid and invalid dates without throwing', () => {
    expect(toSafeIsoTimestamp(null)).toBeNull();
    expect(toSafeIsoTimestamp('not-a-date')).toBeNull();
    expect(toSafeIsoTimestamp(new Date('invalid'))).toBeNull();
    expect(toSafeIsoTimestamp('2026-12-16T12:00:00.000Z')).toBe('2026-12-16T12:00:00.000Z');
  });

  it('mapRawProject formats Date instances returned by Postgres DATE columns as YYYY-MM-DD', () => {
    const mapped = mapRawProject(
      {
        id: 'proj-1',
        client_id: 'client-1',
        service_type: 'Identidade Visual',
        type: 'Identidade Visual',
        status: 'active',
        billing_date: new Date('2026-12-01T00:00:00.000Z'),
        contract_start: new Date('2026-11-01T00:00:00.000Z'),
        contract_end: new Date('2026-12-16T00:00:00.000Z'),
        financial_value: 2500,
      },
      'Studio Cliente',
    );

    expect(mapped.billingDate).toBe('2026-12-01');
    expect(mapped.contractStart).toBe('2026-11-01');
    expect(mapped.contractEnd).toBe('2026-12-16');
  });
});
