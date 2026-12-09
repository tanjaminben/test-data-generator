import { describe, expect, it } from 'vitest';
import { generateContacts, contactCsv, rowEffects } from './contacts.js';
import { ASSURANCE_LEVELS, CONTACT_FIELDS, CONTACT_PRESETS, CONTACT_SCENARIOS, contactFieldsFromPreset, loadContactSetup, saveContactSetup, scenarioAvailable, type ContactSettings } from './contact-config.js';
import { getEntry } from './catalog.js';
import { registerUsPlaces } from './extras.js';
import { US_PLACES } from './us-places.js';
registerUsPlaces(US_PLACES);

const people = () => contactFieldsFromPreset('us-contacts').concat([{ id: 'full_name', name: 'full_name', type: 'fullName' }, { id: 'contact_id', name: 'contact_id', type: 'contactId' }]);
const run = (scenario: ContactSettings['scenario'], rows = 60, seed = 7) => generateContacts({ fields: people(), rows, seed, scenario });
const col = (d: ReturnType<typeof run>, name: string) => d.columns.indexOf(name);

describe('assurance metadata', () => {
  it('gives every field a level, what it looks like, why it is fake and a caveat', () => {
    for (const f of CONTACT_FIELDS) {
      expect(ASSURANCE_LEVELS.some(l => l.id === f.level), f.type).toBe(true);
      expect(f.how.length, f.type).toBeGreaterThan(10);
      expect(f.why.length, f.type).toBeGreaterThan(10);
      expect(f.caveat.length, f.type).toBeGreaterThan(5);
      for (const s of f.sources) expect(s.url).toMatch(/^https:\/\//);
      expect(f.source).toBe(f.sources[0]?.url ?? '');
    }
  });
  it('matches each catalog field to its catalog tier', () => {
    for (const f of CONTACT_FIELDS) {
      if (['firstName', 'lastName', 'fullName', 'contactId', 'accountId'].includes(f.type) || ['real-place', 'made-up-value', 'realistic'].includes(f.level)) continue;
      const tier = getEntry(f.type as Parameters<typeof getEntry>[0]).tier;
      expect(ASSURANCE_LEVELS.find(l => l.id === f.level)!.catalogTier, f.type).toBe(tier);
    }
  });
  it('never calls generated names reserved', () => {
    for (const t of ['firstName', 'lastName', 'fullName']) expect(CONTACT_FIELDS.find(f => f.type === t)!.level).toBe('realistic');
  });
});

describe('presets', () => {
  it('builds every preset with known field types and unique column names', () => {
    for (const p of CONTACT_PRESETS) {
      const fields = contactFieldsFromPreset(p.id);
      expect(new Set(fields.map(f => f.name)).size).toBe(fields.length);
      const d = generateContacts({ fields, rows: 25, seed: 3, scenario: 'everyday' });
      expect(d.rows).toHaveLength(25);
      expect(p.audience.length).toBeGreaterThan(5);
    }
  });
});

describe('scenarios', () => {
  it('keeps earlier scenarios byte-identical to rules 1.1.0 behaviour for unaffected rows', () => {
    const a = run('everyday'), b = run('missing-email');
    a.rows.forEach((row, i) => { if ((i + 1) % 5) expect(b.rows[i]).toEqual(row); });
  });
  it('blanks every fifth email only', () => {
    const d = run('missing-email'), e = col(d, 'email');
    d.rows.forEach((row, i) => expect(row[e] === '').toBe((i + 1) % 5 === 0));
  });
  it('repeats an earlier person every tenth row with a new contact ID', () => {
    const d = run('repeat-people'), e = col(d, 'email'), id = col(d, 'contact_id'), ph = col(d, 'phone');
    for (let i = 9; i < d.rows.length; i += 10) {
      expect(d.rows[i]![e]).toBe(d.rows[i - 5]![e]);
      expect(d.rows[i]![ph]).toBe(d.rows[i - 5]![ph]);
      expect(d.rows[i]![id]).not.toBe(d.rows[i - 5]![id]);
    }
    expect(new Set(d.rows.map(r => r[id])).size).toBe(d.rows.length);
  });
  it('makes every third row messy but still inside the reserved ranges', () => {
    const d = run('messy-typing', 120), e = col(d, 'email'), ph = col(d, 'phone'), fn = col(d, 'first_name');
    d.rows.forEach((row, i) => {
      const messy = (i + 1) % 3 === 0;
      expect(row[fn]!.startsWith('  ')).toBe(messy);
      expect(row[e]!.toLowerCase()).toMatch(/@example\.(com|net|org)$/);
      expect(row[ph]!.replace(/\D/g, '')).toMatch(/^\d{3}55501\d{2}$/);
      expect(row[ph]).not.toMatch(/^[=+@-]/);
    });
    expect(contactCsv(d)).toContain('Example.');
  });
  it('offers a scenario only when its fields are present', () => {
    const ids = contactFieldsFromPreset('network-logs');
    expect(scenarioAvailable('everyday', ids)).toBe(true);
    for (const s of CONTACT_SCENARIOS.filter(s => s.id !== 'everyday')) expect(scenarioAvailable(s.id, ids)).toBe(false);
    expect(() => generateContacts({ fields: ids, rows: 5, seed: 1, scenario: 'missing-email' })).toThrow(/Add an email field to use Some emails blank/);
  });
  it('reports row effects consistently', () => {
    expect(rowEffects('missing-phone', 4).blankPhone).toBe(true);
    expect(rowEffects('repeat-people', 9).repeatOf).toBe(4);
    expect(rowEffects('messy-typing', 2).messy).toBe(true);
  });
});

describe('setups', () => {
  it('still loads a setup saved under rules 1.1.0', () => {
    const settings: ContactSettings = { fields: contactFieldsFromPreset('us-contacts'), rows: 10, seed: 42, scenario: 'missing-phone' };
    const saved = JSON.parse(saveContactSetup(settings)); saved.rulesVersion = '1.1.0';
    expect(loadContactSetup(JSON.stringify(saved))).toEqual(settings);
  });
});
