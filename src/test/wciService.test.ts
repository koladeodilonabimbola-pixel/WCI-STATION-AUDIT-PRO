import { describe, it, expect } from 'vitest';
import { migrateData, validateAuditData, mergeAuditData, SCHEMA_VERSION } from '../services/wciService';

describe('migrateData', () => {
  it('fills missing arrays', () => {
    const out = migrateData({ stations: [{ id: 's1', name: 'S' }] });
    expect(Array.isArray(out.bankAccounts)).toBe(true);
    expect(Array.isArray(out.auditTasks)).toBe(true);
    expect(out.schemaVersion).toBe(SCHEMA_VERSION);
  });
});

describe('validateAuditData', () => {
  it('accepts valid data', () => {
    const data = migrateData({ stations: [{ id: 's1', name: 'S', station_id: 's1' }].map((s) => ({ ...s })) });
    // minimal valid shape requires arrays; build full
    const full = {
      auditTasks: [],
      stations: [{ id: 's1', name: 'S' }],
      bankAccounts: [{ id: 'a1', station_id: 's1' }],
      documents: [{ id: 'd1', station_id: 's1' }],
      collections: [{ id: 'c1', station_id: 's1' }],
      expenses: [{ id: 'e1', station_id: 's1' }],
      specialTransactions: [{ id: 't1', station_id: 's1' }],
      reconciliations: [{ id: 'r1', station_id: 's1' }],
      statementLines: [{ id: 'l1', station_id: 's1' }],
      stationOfficers: [{ id: 'o1', station_id: 's1' }],
      assets: [{ id: 'as1', station_id: 's1' }],
      assetConfirmations: [{ id: 'ac1', station_id: 's1' }],
      auditRemarks: [{ id: 'rm1', station_id: 's1' }],
    };
    expect(validateAuditData(full)).toBe(true);
  });
  it('rejects missing arrays', () => {
    expect(validateAuditData({})).toBe(false);
  });
});

describe('mergeAuditData', () => {
  it('upserts by id', () => {
    const base = { stations: [{ id: 's1', name: 'Old' }], auditTasks: [] };
    const incoming = { stations: [{ id: 's1', name: 'New' }], auditTasks: [] };
    const out = mergeAuditData(base, incoming);
    expect(out.stations).toHaveLength(1);
    expect(out.stations[0].name).toBe('New');
  });
});