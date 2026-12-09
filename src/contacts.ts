/** US contact generation. Independent from legacy integrity records. */
import { faker } from '@faker-js/faker/locale/en_US';
import { generate } from './generate.js';
import { getEntry, isReserved } from './catalog.js';
import { toCsv } from './csv.js';
import { assertContactSettings, CONTACT_RULES_VERSION, CONTACT_PROVIDER_VERSION, type ContactSettings, type ContactType } from './contact-config.js';
import { US_AREA_CODES, US_AREA_CODES_DATE } from './us-area-codes.js';
export * from './contact-config.js';
export { US_AREA_CODES, US_AREA_CODES_DATE } from './us-area-codes.js';
export interface ContactDataset {
    columns: string[];
    rows: string[][];
    settings: ContactSettings;
    seed: number;
    rulesVersion: string;
    providerVersion: string;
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
export function isContactValue(type: ContactType, value: string, allow: boolean | RowAllowance = false): boolean {
    const a: RowAllowance = typeof allow === 'boolean' ? { blankPhone: allow } : allow;
    if (typeof value !== 'string')
        return false;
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
    return isReserved(getEntry(type as Exclude<ContactType, 'contactId' | 'accountId'>), value);
}
export function checkContactDataset(dataset: ContactDataset): void {
    assertContactSettings(dataset.settings);
    const { fields, rows, seed, scenario } = dataset.settings;
    if (dataset.rulesVersion !== CONTACT_RULES_VERSION || dataset.providerVersion !== CONTACT_PROVIDER_VERSION || dataset.seed !== seed || dataset.rows.length !== rows || dataset.columns.length !== fields.length || dataset.columns.some((n, i) => n !== fields[i]!.name))
        throw new Error('The generated sample does not match your settings. Generate it again.');
    const uniqueIds = new Map<number, Set<string>>();
    fields.forEach((f, i) => { if (f.type === 'contactId' || f.type === 'email')
        uniqueIds.set(i, new Set()); });
    const first = fields.findIndex(f => f.type === 'firstName'), last = fields.findIndex(f => f.type === 'lastName');
    dataset.rows.forEach((row, i) => {
        if (row.length !== fields.length)
            throw new Error('A generated row is incomplete. Generate it again.');
        fields.forEach((f, j) => {
            const fx = rowEffects(scenario, i);
            if (!isContactValue(f.type, row[j]!, fx) || (f.type === 'phone' && fx.blankPhone && row[j] !== '') || (f.type === 'email' && fx.blankEmail && row[j] !== ''))
                throw new Error(`The generated ${f.name} field failed its data checks. Generate it again.`);
            if (f.type === 'fullName' && first >= 0 && last >= 0 && row[j] !== `${row[first]} ${row[last]}`)
                throw new Error('A generated full name is inconsistent. Generate it again.');
            const seen = uniqueIds.get(j);
            if (seen && !(f.type === 'email' && (row[j] === '' || scenario === 'repeat-people'))) {
                if (seen.has(row[j]!))
                    throw new Error(`Generated ${f.type === 'email' ? 'emails' : 'contact IDs'} must be unique within the sample.`);
                seen.add(row[j]!);
            }
        });
    });
}
export function generateContacts(settings: ContactSettings): ContactDataset {
    assertContactSettings(settings);
    const s = structuredClone(settings);
    // Existing non-contact fields retain their catalog rules, with a stream per stable field ID.
    const other = new Map<string, string[][]>();
    for (const f of s.fields)
        if (!CONTACT_TYPES.has(f.type))
            other.set(f.id, generate({ schema: [{ name: f.id, type: f.type as Exclude<ContactType, 'contactId' | 'accountId'> }], rows: s.rows, seed: roleSeed(s.seed, f.id) }).rows);
    const rows: string[][] = [];
    const people: Array<{ firstName: string; lastName: string; email: string; phone: string }> = [];
    for (let i = 0; i < s.rows; i++) {
        const fx = rowEffects(s.scenario, i);
        faker.seed([s.seed, i, 1]);
        const pair = s.scenario === 'name-variations' ? NAME_VARIATIONS[(i + s.seed % NAME_VARIATIONS.length) % NAME_VARIATIONS.length]! : undefined;
        const firstName = pair?.[0] ?? faker.person.firstName(), lastName = pair?.[1] ?? faker.person.lastName();
        faker.seed([s.seed, i, 2]);
        const emailStem = [emailName(firstName), emailName(lastName)].filter(Boolean).join('.') || 'contact';
        const email = `${emailStem.slice(0, 57).replace(/\.+$/g, '')}.${i + 1}@${emailDomains[faker.number.int({ min: 0, max: 2 })]}`;
        faker.seed([s.seed, i, 3]);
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
        const values: Partial<Record<ContactType, string>> = { ...person, fullName: `${person.firstName} ${person.lastName}`, contactId: `CONTACT_${s.seed.toString(16).toUpperCase().padStart(8, '0')}_${String(i + 1).padStart(6, '0')}`, accountId: `TEST_ACCOUNT_ID_${String(i + 1).padStart(6, '0')}` };
        rows.push(s.fields.map(f => values[f.type] ?? other.get(f.id)![i]![0]!));
    }
    const dataset = { columns: s.fields.map(f => f.name), rows, settings: s, seed: s.seed, rulesVersion: CONTACT_RULES_VERSION, providerVersion: CONTACT_PROVIDER_VERSION };
    checkContactDataset(dataset);
    return dataset;
}
/** Serialization rechecks the sample; no run record or fingerprint is created. */
export function contactCsv(dataset: ContactDataset, options: { bom?: boolean } = {}): string {
    checkContactDataset(dataset);
    return (options.bom === false ? '' : '\uFEFF') + toCsv(dataset.columns, dataset.rows);
}
