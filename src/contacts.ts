/** US contact generation. Independent from legacy integrity records. */
import { faker } from '@faker-js/faker/locale/en_US';
import { generate } from './generate.js';
import { getEntry, isReserved } from './catalog.js';
import { toCsv } from './csv.js';
import { assertContactSettings, CONTACT_RULES_VERSION, CONTACT_PROVIDER_VERSION, DEFAULT_REFERENCE_DATE, KEY_TYPES, PLACE_TYPES, parentKeyField, type ContactField, type ContactScenario, type ContactSettings, type ContactType } from './contact-config.js';
import type { FieldType } from './types.js';
import { EXTRA_TYPES, isExtraValue, placeByZip, POINT_JITTER_DEGREES, refTime, rowExtras, signupTime, STATUS_FOR_STAGE, usPlacesLoaded } from './extras.js';
import { US_AREA_CODES, US_AREA_CODES_DATE } from './us-area-codes.js';
export * from './contact-config.js';
export { US_AREA_CODES, US_AREA_CODES_DATE } from './us-area-codes.js';
export { registerUsPlaces, usPlacesLoaded, placeByZip, LEAD_SOURCES, LIFECYCLE_STAGES, LEAD_STATUSES, ORDER_STATUSES, STATUS_FOR_STAGE } from './extras.js';
export interface ContactDataset {
    columns: string[];
    rows: string[][];
    settings: ContactSettings;
    seed: number;
    rulesVersion: string;
    providerVersion: string;
    /** The linked table, when settings.related is set. Its first column is the main table's key. */
    related?: { name: string; columns: string[]; rows: string[][] };
}
const areaCodes = new Set<string>(US_AREA_CODES);
const emailDomains = ['example.com', 'example.net', 'example.org'] as const;
function emailName(value: string): string {
    const replacements: Record<string, string> = { 'ø': 'o', 'ł': 'l', 'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'ð': 'd', 'þ': 'th' };
    return value.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
        .replace(/[øłßæœðþ]/g, c => replacements[c]!)
        .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '');
}
const CONTACT_TYPES = new Set<ContactType>(['firstName', 'lastName', 'fullName', 'email', 'phone', 'contactId', 'accountId']);
export const NAME_VARIATIONS: ReadonlyArray<readonly [
    string,
    string
]> = [
    ['Anne-Marie', "O'Neill"], ['José', 'Muñoz'], ['Renée', 'Ng'], ['D’Andre', 'Williams'], ['Jean-Luc', 'Martinez-García'],
    ['Zoë', 'Lee'], ['María Elena', 'de la Cruz'], ['Alexandria-Catherine', 'Montgomery-Worthington'], ['Chloë', 'O’Connor'], ['Søren', 'Andersen'],
];
function roleSeed(seed: number, id: string): number { let n = 2166136261 ^ seed; for (const c of id) {
    n = Math.imul(n ^ c.charCodeAt(0), 16777619);
} return n >>> 0; }
function validName(value: string): boolean { return value.length > 0 && value.length <= 256 && !/[\u0000-\u001f\u007f]/.test(value) && !/^[=+@-]/.test(value.trimStart()); }
/** Row-level scenario effects that checks must allow. */
export interface RowAllowance { blankPhone?: boolean; blankEmail?: boolean; messy?: boolean }
/** Which scenario effects apply to a zero-based row. */
export function rowEffects(scenario: ContactSettings['scenario'], i: number): { blankPhone: boolean; blankEmail: boolean; repeatOf: number; messy: boolean } {
    return {
        blankPhone: scenario === 'missing-phone' && (i + 1) % 5 === 0,
        blankEmail: scenario === 'missing-email' && (i + 1) % 5 === 0,
        repeatOf: scenario === 'repeat-people' && (i + 1) % 10 === 0 ? i - 5 : -1,
        messy: scenario === 'messy-typing' && (i + 1) % 3 === 0,
    };
}
const PHONE_FORMATS = [
    (a: string, l: string) => `${a}-555-${l}`,
    (a: string, l: string) => `${a}.555.${l}`,
    (a: string, l: string) => `${a}555${l}`,
    (a: string, l: string) => `(${a})555-${l}`,
] as const;
function messyEmail(email: string): string {
    const [local, domain] = email.split('@') as [string, string];
    return local.split('.').map(p => p.charAt(0).toUpperCase() + p.slice(1)).join('.') + '@' + domain.charAt(0).toUpperCase() + domain.slice(1);
}
export function isContactValue(type: ContactType, value: string, allow: boolean | RowAllowance = false, ref: number = refTime(DEFAULT_REFERENCE_DATE)): boolean {
    const a: RowAllowance = typeof allow === 'boolean' ? { blankPhone: allow } : allow;
    if (typeof value !== 'string')
        return false;
    if (EXTRA_TYPES.has(type))
        return isExtraValue(type, value, ref);
    if (['firstName', 'lastName', 'fullName'].includes(type))
        return validName(value);
    if (type === 'email') {
        if (a.blankEmail && value === '')
            return true;
        return a.messy ? /^[a-z0-9._+-]{1,64}@example\.(com|net|org)$/i.test(value) : /^[a-z0-9._+-]{1,64}@example\.(com|net|org)$/.test(value);
    }
    if (type === 'phone') {
        if (a.blankPhone && value === '')
            return true;
        const m = /^\((\d{3})\) 555-01\d{2}$/.exec(value);
        if (m)
            return areaCodes.has(m[1]!);
        if (!a.messy)
            return false;
        const d = /^(?:\((\d{3})\)555-01\d{2}|(\d{3})([.-]?)555\3(01\d{2}))$/.exec(value);
        return !!d && areaCodes.has((d[1] ?? d[2])!);
    }
    if (type === 'contactId')
        return /^CONTACT_[0-9A-F]{8}_\d{6}$/.test(value);
    if (type === 'accountId')
        return /^TEST_ACCOUNT_ID_\d{6}$/.test(value);
    return isReserved(getEntry(type as FieldType), value);
}
type Settingsish = { scenario: ContactScenario; nameStyle?: ContactSettings['nameStyle'] };
/** Checks one table's cells and the relations between its columns. */
function checkTable(fields: readonly ContactField[], rows: readonly string[][], s: Settingsish, ref: number): void {
    const uniqueIds = new Map<number, Set<string>>();
    fields.forEach((f, i) => { if (f.type === 'contactId' || f.type === 'email' || KEY_TYPES.includes(f.type))
        uniqueIds.set(i, new Set()); });
    const col = (t: ContactType) => fields.findIndex(f => f.type === t);
    const first = col('firstName'), last = col('lastName');
    const zipI = col('zip'), cityI = col('city'), stateI = col('state'), latI = col('latitude'), lonI = col('longitude');
    const signupI = col('signupDate'), stageI = col('lifecycleStage'), statusI = col('leadStatus'), convI = col('converted'), convDateI = col('conversionDate');
    const fail = (name: string) => { throw new Error(`The generated ${name} field failed its data checks. Generate it again.`); };
    rows.forEach((row, i) => {
        if (row.length !== fields.length)
            throw new Error('A generated row is incomplete. Generate it again.');
        const fx = rowEffects(s.scenario, i);
        fields.forEach((f, j) => {
            const v = row[j]!;
            if (!isContactValue(f.type, v, fx, ref) || (f.type === 'phone' && fx.blankPhone && v !== '') || (f.type === 'email' && fx.blankEmail && v !== ''))
                fail(f.name);
            if (s.nameStyle === 'marked' && (f.type === 'lastName' || f.type === 'fullName') && !/-test$/i.test(v.trim()))
                fail(f.name);
            if (f.type === 'fullName' && first >= 0 && last >= 0 && v !== `${row[first]} ${row[last]}`)
                throw new Error('A generated full name is inconsistent. Generate it again.');
            if (f.type === 'activityDate' && signupI >= 0 && v < row[signupI]!)
                throw new Error('A generated activity date comes before its signup date. Generate it again.');
            const seen = uniqueIds.get(j);
            if (seen && !(f.type === 'email' && (v === '' || s.scenario === 'repeat-people'))) {
                if (seen.has(v))
                    throw new Error(`Generated ${f.type === 'email' ? 'emails' : 'IDs'} must be unique within the sample.`);
                seen.add(v);
            }
        });
        if (zipI >= 0 && usPlacesLoaded()) {
            const p = placeByZip(row[zipI]!);
            if (!p || (cityI >= 0 && row[cityI] !== p.city) || (stateI >= 0 && row[stateI] !== p.state))
                throw new Error('A generated city, state and ZIP don’t match. Generate it again.');
            if ((latI >= 0 && Math.abs(Number(row[latI]) - p.lat) > POINT_JITTER_DEGREES + 0.001) || (lonI >= 0 && Math.abs(Number(row[lonI]) - p.lon) > 0.2))
                throw new Error('A generated map point is too far from its ZIP. Generate it again.');
        }
        if (stageI >= 0 && statusI >= 0 && !STATUS_FOR_STAGE[row[stageI]!]!.includes(row[statusI]!))
            throw new Error('A generated lead status doesn’t fit its stage. Generate it again.');
        if (stageI >= 0 && convI >= 0 && (row[convI] === 'Yes') !== (row[stageI] === 'Customer'))
            throw new Error('A generated converted value doesn’t fit its stage. Generate it again.');
        if (convDateI >= 0) {
            const d = row[convDateI]!;
            if ((convI >= 0 && (d !== '') !== (row[convI] === 'Yes')) || (stageI >= 0 && (d !== '') !== (row[stageI] === 'Customer')) || (d && signupI >= 0 && d < row[signupI]!))
                throw new Error('A generated conversion date doesn’t fit its row. Generate it again.');
        }
    });
}
export function checkContactDataset(dataset: ContactDataset): void {
    assertContactSettings(dataset.settings);
    const s = dataset.settings;
    const { fields, rows, seed } = s;
    if (dataset.rulesVersion !== CONTACT_RULES_VERSION || dataset.providerVersion !== CONTACT_PROVIDER_VERSION || dataset.seed !== seed || dataset.rows.length !== rows || dataset.columns.length !== fields.length || dataset.columns.some((n, i) => n !== fields[i]!.name))
        throw new Error('The generated sample does not match your settings. Generate it again.');
    const ref = refTime(s.referenceDate ?? DEFAULT_REFERENCE_DATE);
    checkTable(fields, dataset.rows, s, ref);
    if (!s.related) {
        if (dataset.related)
            throw new Error('The generated sample does not match your settings. Generate it again.');
        return;
    }
    const r = s.related, t = dataset.related;
    const key = parentKeyField(fields)!;
    const keyIndex = fields.indexOf(key);
    if (!t || t.name !== r.name || t.columns.length !== r.fields.length + 1 || t.columns[0] !== key.name || t.columns.slice(1).some((n, i) => n !== r.fields[i]!.name) || t.rows.length > rows * r.maxPerParent)
        throw new Error('The generated linked table does not match your settings. Generate it again.');
    const parents = new Map(dataset.rows.map(row => [row[keyIndex]!, row]));
    const parentSignup = fields.findIndex(f => f.type === 'signupDate');
    const childActivity = r.fields.findIndex(f => f.type === 'activityDate');
    const perParent = new Map<string, number>();
    for (const row of t.rows) {
        const parent = parents.get(row[0]!);
        if (!parent)
            throw new Error('A linked row points to a main row that doesn’t exist. Generate it again.');
        perParent.set(row[0]!, (perParent.get(row[0]!) ?? 0) + 1);
        if (parentSignup >= 0 && childActivity >= 0 && row[childActivity + 1]! < parent[parentSignup]!)
            throw new Error('A linked date comes before its main row’s signup date. Generate it again.');
    }
    if ([...perParent.values()].some(n => n > r.maxPerParent))
        throw new Error('The generated linked table does not match your settings. Generate it again.');
    checkTable(r.fields, t.rows.map(row => row.slice(1)), { scenario: 'everyday', nameStyle: s.nameStyle }, ref);
}
/** Builds one table's rows. Anchors give each row a signup time to count later dates from. */
function buildRows(fields: readonly ContactField[], count: number, seed: number, scenario: ContactScenario, nameStyle: ContactSettings['nameStyle'], ref: number, anchors?: readonly number[]): string[][] {
    // Existing non-contact fields retain their catalog rules, with a stream per stable field ID.
    const other = new Map<string, string[][]>();
    for (const f of fields)
        if (!CONTACT_TYPES.has(f.type) && !EXTRA_TYPES.has(f.type))
            other.set(f.id, generate({ schema: [{ name: f.id, type: f.type as FieldType }], rows: count, seed: roleSeed(seed, f.id) }).rows);
    const wanted = new Set(fields.map(f => f.type).filter(t => EXTRA_TYPES.has(t)));
    const rows: string[][] = [];
    const people: Array<{ firstName: string; lastName: string; email: string; phone: string }> = [];
    for (let i = 0; i < count; i++) {
        const fx = rowEffects(scenario, i);
        faker.seed([seed, i, 1]);
        const pair = scenario === 'name-variations' ? NAME_VARIATIONS[(i + seed % NAME_VARIATIONS.length) % NAME_VARIATIONS.length]! : undefined;
        const firstName = pair?.[0] ?? faker.person.firstName();
        const lastName = (pair?.[1] ?? faker.person.lastName()) + (nameStyle === 'marked' ? '-Test' : '');
        faker.seed([seed, i, 2]);
        const emailStem = [emailName(firstName), emailName(lastName)].filter(Boolean).join('.') || 'contact';
        const email = `${emailStem.slice(0, 57).replace(/\.+$/g, '')}.${i + 1}@${emailDomains[faker.number.int({ min: 0, max: 2 })]}`;
        faker.seed([seed, i, 3]);
        const area = US_AREA_CODES[faker.number.int({ min: 0, max: US_AREA_CODES.length - 1 })]!;
        const line = String(faker.number.int({ min: 100, max: 199 })).padStart(4, '0');
        let person = { firstName, lastName, email, phone: `(${area}) 555-${line}` };
        people.push(person);
        if (fx.repeatOf >= 0)
            person = people[fx.repeatOf]!;
        if (fx.messy)
            person = { firstName: `  ${person.firstName.toLowerCase()}`, lastName: `${person.lastName.toUpperCase()} `, email: messyEmail(person.email), phone: PHONE_FORMATS[Math.floor(i / 3) % PHONE_FORMATS.length]!(area, line) };
        if (fx.blankPhone)
            person = { ...person, phone: '' };
        if (fx.blankEmail)
            person = { ...person, email: '' };
        const extras = wanted.size ? rowExtras(seed, i, ref, wanted, anchors?.[i]) : {};
        const values: Partial<Record<ContactType, string>> = { ...extras, ...person, fullName: `${person.firstName} ${person.lastName}`, contactId: `CONTACT_${seed.toString(16).toUpperCase().padStart(8, '0')}_${String(i + 1).padStart(6, '0')}`, accountId: `TEST_ACCOUNT_ID_${String(i + 1).padStart(6, '0')}` };
        rows.push(fields.map(f => values[f.type] ?? other.get(f.id)![i]![0]!));
    }
    return rows;
}
/** True when the settings use a field that needs the US place table. */
export function needsUsPlaces(settings: Pick<ContactSettings, 'fields' | 'related'>): boolean {
    return [...settings.fields, ...(settings.related?.fields ?? [])].some(f => PLACE_TYPES.includes(f.type));
}
export function generateContacts(settings: ContactSettings): ContactDataset {
    assertContactSettings(settings);
    const s = structuredClone(settings);
    if (needsUsPlaces(s) && !usPlacesLoaded())
        throw new Error('Place data is still loading. Try again in a moment.');
    const ref = refTime(s.referenceDate ?? DEFAULT_REFERENCE_DATE);
    const rows = buildRows(s.fields, s.rows, s.seed, s.scenario, s.nameStyle, ref);
    let related: ContactDataset['related'];
    if (s.related) {
        const r = s.related;
        const key = parentKeyField(s.fields)!;
        const keyIndex = s.fields.indexOf(key);
        const childSeed = roleSeed(s.seed, 'related:' + r.name);
        const owners: number[] = [];
        for (let i = 0; i < s.rows; i++) {
            faker.seed([s.seed, i, 40]);
            const n = faker.number.int({ min: 0, max: r.maxPerParent });
            for (let k = 0; k < n; k++) owners.push(i);
        }
        const anchors = owners.map(i => signupTime(s.seed, i, ref));
        const childRows = buildRows(r.fields, owners.length, childSeed, 'everyday', s.nameStyle, ref, anchors);
        related = { name: r.name, columns: [key.name, ...r.fields.map(f => f.name)], rows: childRows.map((row, j) => [rows[owners[j]!]![keyIndex]!, ...row]) };
    }
    const dataset: ContactDataset = { columns: s.fields.map(f => f.name), rows, settings: s, seed: s.seed, rulesVersion: CONTACT_RULES_VERSION, providerVersion: CONTACT_PROVIDER_VERSION, ...(related ? { related } : {}) };
    checkContactDataset(dataset);
    return dataset;
}
/** Serialization rechecks the sample; no run record or fingerprint is created. */
export function contactCsv(dataset: ContactDataset, options: { bom?: boolean; table?: 'main' | 'related' } = {}): string {
    checkContactDataset(dataset);
    const t = options.table === 'related' ? dataset.related : dataset;
    if (!t)
        throw new Error('This sample has no linked table.');
    return (options.bom === false ? '' : '﻿') + toCsv(t.columns, t.rows);
}
/** GeoJSON points for rows with latitude and longitude; other columns become properties. */
export function contactGeoJson(dataset: ContactDataset): string {
    checkContactDataset(dataset);
    const lat = dataset.settings.fields.findIndex(f => f.type === 'latitude'), lon = dataset.settings.fields.findIndex(f => f.type === 'longitude');
    if (lat < 0 || lon < 0)
        throw new Error('Add Latitude and Longitude fields to export map points.');
    const features = dataset.rows.map(row => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [Number(row[lon]), Number(row[lat])] },
        properties: Object.fromEntries(dataset.columns.map((c, i) => [c, row[i]]).filter((_, i) => i !== lat && i !== lon)),
    }));
    // The ZIP centers come from GeoNames (CC BY 4.0), so the file carries the credit with it.
    // (Written out here: the place table itself loads separately and is large.)
    const source = { name: 'GeoNames US postal codes', url: 'https://www.geonames.org/', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/', note: 'Cities, states, ZIP codes and ZIP-area centers from GeoNames, filtered. Points are made up near each center.' };
    return JSON.stringify({ type: 'FeatureCollection', source, features }, null, 1) + '\n';
}
