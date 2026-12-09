import { describe, it, expect } from 'vitest';
import { generateContacts, contactCsv, checkContactDataset, US_AREA_CODES, isContactValue, NAME_VARIATIONS } from './contacts.js';
import { contactFieldsFromPreset, loadContactSetup, saveContactSetup, assertContactSettings, CONTACT_FIELDS, type ContactSettings } from './contact-config.js';
import { parseCsv } from './csv.js';
import { registerUsPlaces } from './extras.js';
import { US_PLACES } from './us-places.js';
registerUsPlaces(US_PLACES);
const settings = (rows = 100, seed = 42): ContactSettings => ({ fields: [...contactFieldsFromPreset('us-contacts'), { id: 'full_name', name: 'full_name', type: 'fullName' }, { id: 'contact_id', name: 'contact_id', type: 'contactId' }], rows, seed, scenario: 'everyday' });
describe('US contact generator', () => {
    for (const seed of [0, 42, 0xffffffff])
        for (const count of [1, 100, 10000])
            it(`checks and round-trips ${count} rows at seed ${seed}`, () => {
                const ds = generateContacts(settings(count, seed));
                expect(() => checkContactDataset(ds)).not.toThrow();
                expect(parseCsv(contactCsv(ds))).toEqual({ columns: ds.columns, rows: ds.rows });
                expect(new Set(ds.rows.map(r => r[5])).size).toBe(count);
                ds.rows.forEach(r => { expect(r[0]).not.toContain('TEST_'); expect(r[4]).toBe(`${r[0]} ${r[1]}`); expect(r[2]).toMatch(/@example\.(com|net|org)$/); expect(r[3]).toMatch(/^\(\d{3}\) 555-01\d{2}$/); });
            }, 15000);
    it('has only the reviewed US snapshot and checks every fictional combination', () => {
        expect(US_AREA_CODES).toHaveLength(372);
        expect(new Set(US_AREA_CODES).size).toBe(372);
        for (const code of ['416', '800', '451', '565', '761', '340', '670', '671', '684', '787', '939'])
            expect(US_AREA_CODES as readonly string[]).not.toContain(code);
        for (const code of US_AREA_CODES)
            for (let n = 100; n < 200; n++)
                expect(isContactValue('phone', `(${code}) 555-0${n}`)).toBe(true);
        for (const value of ['(202) 555-0099', '(202) 555-0200', '(202) 000-0000', '(416) 555-0100'])
            expect(isContactValue('phone', value)).toBe(false);
    });
    for (const seed of [42, 2026, 8675309])
        it(`retains fields across edits, selection, expansion and reload at seed ${seed}`, () => {
            const s = settings(100, seed), base = generateContacts(s);
            expect(generateContacts(s)).toEqual(base);
            const modified = { ...s, fields: [...s.fields].reverse().filter(f => f.type !== 'phone').map(f => ({ ...f, name: 'renamed_' + f.name })) };
            const changed = generateContacts(modified);
            modified.fields.forEach((f, j) => { const original = s.fields.findIndex(x => x.id === f.id); expect(changed.rows.map(r => r[j])).toEqual(base.rows.map(r => r[original])); });
            const extended = generateContacts({ ...s, rows: 103, fields: [...s.fields, { id: 'extra', name: 'extra', type: 'freeText' }] });
            expect(extended.rows.slice(0, 100).map(r => r.slice(0, -1))).toEqual(base.rows);
            expect(generateContacts(loadContactSetup(saveContactSetup(s)))).toEqual(base);
            const names = generateContacts({ ...s, fields: s.fields.filter(f => ['firstName', 'lastName'].includes(f.type)) });
            expect(names.rows).toEqual(base.rows.map(r => r.slice(0, 2)));
            const onlyEmail = generateContacts({ ...s, fields: s.fields.filter(f => f.type === 'email') });
            expect(onlyEmail.rows).toEqual(base.rows.map(r => [r[2]]));
        });
    it('provides deliberate name cases with intact Unicode and coherent emails/names', () => {
        const s = { ...settings(100), scenario: 'name-variations' as const };
        const ds = generateContacts(s);
        for (const [first, last] of NAME_VARIATIONS)
            expect(ds.rows.some(r => r[0] === first && r[1] === last)).toBe(true);
        expect(parseCsv(contactCsv(ds)).rows).toEqual(ds.rows);
    });
    it('keeps exactly every fifth phone missing and preserves prefixes', () => {
        const s = { ...settings(103), scenario: 'missing-phone' as const };
        const all = generateContacts(s);
        for (const rows of [1, 4, 5, 6, 9, 10, 99, 100, 101, 103]) {
            const ds = generateContacts({ ...s, rows });
            expect(ds.rows.filter(r => r[3] === '')).toHaveLength(Math.floor(rows / 5));
            expect(ds.rows).toEqual(all.rows.slice(0, rows));
        }
        expect(() => generateContacts({ ...s, fields: s.fields.filter(f => f.type !== 'phone') })).toThrow(/Add a phone field to use Some phones blank/);
    });
    it('checks every supported non-contact field without altering its catalog contract', () => {
        const s = settings(100);
        s.fields = CONTACT_FIELDS.map((f, i) => ({ id: 'field_' + i, name: 'field_' + i, type: f.type }));
        expect(() => generateContacts(s)).not.toThrow();
    });
    it('rejects bad output before serialization', () => {
        const original = generateContacts(settings(10));
        for (const [col, value] of [[2, 'reject-05@fixture.home.arpa'], [3, '(416) 555-0100'], [3, '(202) 000-0000'], [4, 'Unrelated Person']] as const) {
            const ds = structuredClone(original);
            ds.rows[0]![col] = value;
            expect(() => contactCsv(ds)).toThrow();
        }
        const ds = structuredClone(original);
        ds.rows[1]![5] = ds.rows[0]![5]!;
        expect(() => contactCsv(ds)).toThrow(/unique/);
    });
    it('rejects ambiguous IPv4 and invalid IPv6 values before export', () => {
        for (const [type, valid, invalid] of [
            ['ipv4', '198.51.100.1', '198.051.100.1'],
            ['ipv6', '2001:db8:1:2:3:4:5:6', '2001:db8:1:2:3:4:5:6::'],
        ] as const) {
            expect(isContactValue(type, valid)).toBe(true);
            expect(isContactValue(type, invalid)).toBe(false);
            const ds = generateContacts({ ...settings(1), fields: [{ id: 'ip', name: 'ip', type }] });
            ds.rows[0]![0] = invalid;
            expect(() => contactCsv(ds)).toThrow();
        }
        expect(isContactValue('ipv4', '192.0.2.0')).toBe(true);
        expect(isContactValue('ipv6', '2001:db8::1')).toBe(true);
    });
    it('enforces the output budget for generation and saved setups', () => {
        for (const [fieldCount, rows] of [[10, 10000], [100, 1000], [256, 390]]) {
            const s = { ...settings(rows), fields: Array.from({ length: fieldCount! }, (_, i) => ({ id: `f${i}`, name: `f${i}`, type: 'contactId' as const })) };
            expect(() => assertContactSettings(s)).not.toThrow();
            expect(loadContactSetup(saveContactSetup(s))).toEqual(s);
            const oversized = { ...s, rows: rows! + 1 };
            expect(() => generateContacts(oversized)).toThrow();
            expect(() => saveContactSetup(oversized)).toThrow();
            const file = JSON.parse(saveContactSetup(s));
            file.settings = oversized;
            expect(() => loadContactSetup(JSON.stringify(file))).toThrow();
        }
        const fields = Array.from({ length: 10 }, (_, i) => ({ id: `f${i}`, name: `f${i}`, type: CONTACT_FIELDS[i]!.type }));
        const ds = generateContacts({ ...settings(10000), fields });
        expect(parseCsv(contactCsv(ds)).rows).toHaveLength(10000);
    }, 15000);
    it('rejects malformed, incompatible or data-bearing setups and unsafe headers', () => {
        const s = settings();
        for (const name of ['=SUM(1,2)', ' +1', '@command', '\t-1', 'line\nbreak', ''])
            expect(() => assertContactSettings({ ...s, fields: [{ id: 'x', name, type: 'email' }] })).toThrow();
        expect(() => loadContactSetup('{')).toThrow();
        const obj = JSON.parse(saveContactSetup(s));
        obj.providerVersion = '999';
        expect(() => loadContactSetup(JSON.stringify(obj))).toThrow(/different generator/);
        obj.providerVersion = '10.6.0';
        obj.data = [['a']];
        expect(() => loadContactSetup(JSON.stringify(obj))).toThrow(/unsupported data/);
        expect(() => assertContactSettings({ ...s, fields: [{ id: 'x', name: 'phone', type: 'ukPhone' }] })).toThrow();
        expect(() => assertContactSettings({ ...s, rows: 10001 })).toThrow();
        expect(() => assertContactSettings({ ...s, seed: 1.5 })).toThrow();
    });
});
