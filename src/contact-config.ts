/** Settings and honest field descriptions for the US contact generator. No Faker import. */
import { isSafeColumnName } from './generate.js';
import type { FieldType } from './types.js';
export { isSafeColumnName };
export const CONTACT_RULES_VERSION = '1.1.0';
export const CONTACT_PROVIDER_VERSION = '10.6.0';
export const MAX_CONTACT_ROWS = 10000;
export const MAX_CONTACT_FIELDS = 256;
export const MAX_CONTACT_CELLS = 100000;
export const MAX_CONTACT_SEED = 0xffffffff;
/** Keep wide samples within the same practical output budget as narrow samples. */
export function contactRowLimit(fieldCount: number): number {
    return Math.min(MAX_CONTACT_ROWS, Math.floor(MAX_CONTACT_CELLS / Math.max(1, fieldCount)));
}
export type ContactType = Exclude<FieldType, 'ukPhone'> | 'contactId' | 'accountId';
export type ContactScenario = 'everyday' | 'name-variations' | 'missing-phone';
export interface ContactField {
    id: string;
    name: string;
    type: ContactType;
}
export interface ContactSettings {
    fields: ContactField[];
    rows: number;
    seed: number;
    scenario: ContactScenario;
}
export const CONTACT_FIELDS: ReadonlyArray<{
    type: ContactType;
    label: string;
    description: string;
    basis: 'generated' | 'reserved' | 'test-designated' | 'catalog';
    source: string;
}> = [
    { type: 'firstName', label: 'First name', description: 'A realistic generated first name. Name variations include punctuation, accents and longer names.', basis: 'generated', source: 'https://fakerjs.dev/api/person.html' },
    { type: 'lastName', label: 'Last name', description: 'A realistic generated last name, kept consistent with full name and email.', basis: 'generated', source: 'https://fakerjs.dev/api/person.html' },
    { type: 'fullName', label: 'Full name', description: 'The same contact’s first and last names combined.', basis: 'generated', source: 'https://fakerjs.dev/api/person.html' },
    { type: 'email', label: 'Email', description: 'An ASCII email based on the contact’s name with a row suffix, unique within the sample, using example.com, example.net or example.org.', basis: 'reserved', source: 'https://www.iana.org/help/example-domains' },
    { type: 'phone', label: 'US phone', description: 'A US-based phone number using a reviewed area code and the fictional 555-0100–0199 range.', basis: 'reserved', source: 'https://www.nanpa.com/numbering/555-line-numbers' },
    { type: 'contactId', label: 'Contact ID', description: 'A generated ID that is unique within your sample.', basis: 'generated', source: '' },
    { type: 'accountId', label: 'Account ID', description: 'An obvious test account ID, such as TEST_ACCOUNT_ID_000001.', basis: 'generated', source: '' },
    { type: 'opaqueId', label: 'Business ID', description: 'An obvious TEST_ identifier. Its value stays the same when you rename the column.', basis: 'catalog', source: '' },
    { type: 'sha256Email', label: 'Hashed email (SHA-256)', description: 'A digest sampled from 100 published example-email test values. Values repeat and are not derived from this row’s email.', basis: 'catalog', source: '' },
    { type: 'sha256Phone', label: 'Hashed phone (SHA-256)', description: 'A digest sampled from 100 published fictional-phone test values. Values repeat and are not derived from this row’s phone.', basis: 'catalog', source: '' },
    { type: 'marketingUrl', label: 'Marketing URL (UTM)', description: 'An example URL with obvious test campaign parameters.', basis: 'catalog', source: '' },
    { type: 'domain', label: 'Domain', description: 'A generated host name under the reserved .invalid domain.', basis: 'reserved', source: 'https://www.iana.org/assignments/special-use-domain-names/special-use-domain-names.xhtml' },
    { type: 'ipv4', label: 'IPv4 address', description: 'An address from a documentation-only IPv4 block.', basis: 'reserved', source: 'https://www.rfc-editor.org/rfc/rfc5737' },
    { type: 'ipv6', label: 'IPv6 address', description: 'An address from the 2001:db8::/32 documentation block.', basis: 'reserved', source: 'https://www.rfc-editor.org/rfc/rfc3849' },
    { type: 'ssn', label: 'US SSN test value', description: 'An SSN-shaped test value with a deliberately invalid group or serial.', basis: 'catalog', source: '' },
    { type: 'creditCard', label: 'Credit card test number', description: 'A card number from the catalog’s published payment-testing list.', basis: 'test-designated', source: '' },
    { type: 'streetAddress', label: 'Example street address', description: 'An obvious example address, such as 1 Example Way.', basis: 'catalog', source: '' },
    { type: 'freeText', label: 'Obvious test text', description: 'A numbered TEST_Text placeholder.', basis: 'catalog', source: '' },
];
export const CONTACT_SCENARIOS = [
    { id: 'everyday', label: 'Everyday contacts', description: 'Realistic names, example emails and US-based phone numbers for demos, forms and QA.' },
    { id: 'name-variations', label: 'Name variations', description: 'Try names with apostrophes, hyphens, accents and longer spellings.' },
    { id: 'missing-phone', label: 'Missing optional phone', description: 'Every fifth contact has a blank phone number to test optional fields.' },
] as const;
const field = (name: string, type: ContactType): ContactField => ({ id: name, name, type });
export const CONTACT_PRESETS = [
    { id: 'us-contacts', label: 'US contacts', description: 'Realistic names, example emails and US-based phone numbers.', fields: [field('first_name', 'firstName'), field('last_name', 'lastName'), field('email', 'email'), field('phone', 'phone')] },
    { id: 'marketing-attribution', label: 'Marketing attribution', description: 'Existing catalog test values for events, campaigns, URLs and hashed match keys.', fields: [field('event_id', 'opaqueId'), field('cookie_id', 'opaqueId'), field('campaign_id', 'opaqueId'), field('landing_page_url', 'marketingUrl'), field('email_sha256', 'sha256Email'), field('phone_sha256', 'sha256Phone')] },
    { id: 'hashed-audience', label: 'Hashed audience', description: 'Existing catalog test IDs and hashed email/phone values.', fields: [field('audience_member_id', 'opaqueId'), field('email_sha256', 'sha256Email'), field('phone_sha256', 'sha256Phone'), field('campaign_id', 'opaqueId')] },
];
export function contactFieldsFromPreset(id: string): ContactField[] {
    const p = CONTACT_PRESETS.find(p => p.id === id);
    if (!p)
        throw new Error('Choose a supported preset.');
    return p.fields.map(f => ({ ...f }));
}
export function assertContactSettings(value: unknown): asserts value is ContactSettings {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        throw new Error('Choose valid sample settings.');
    const s = value as ContactSettings;
    if (Object.keys(s).some(k => !['fields', 'rows', 'seed', 'scenario'].includes(k)))
        throw new Error('These settings contain unsupported options.');
    if (!Number.isSafeInteger(s.rows) || s.rows < 1 || s.rows > MAX_CONTACT_ROWS)
        throw new Error('Rows must be a whole number from 1 to 10,000.');
    if (!Number.isSafeInteger(s.seed) || s.seed < 0 || s.seed > MAX_CONTACT_SEED)
        throw new Error('Seed must be a whole number from 0 to 4,294,967,295.');
    if (!CONTACT_SCENARIOS.some(x => x.id === s.scenario))
        throw new Error('Choose a supported scenario.');
    if (!Array.isArray(s.fields) || s.fields.length < 1 || s.fields.length > MAX_CONTACT_FIELDS)
        throw new Error('Choose between 1 and 256 fields.');
    if (s.rows > contactRowLimit(s.fields.length))
        throw new Error(`With ${s.fields.length} fields, choose up to ${contactRowLimit(s.fields.length).toLocaleString('en-US')} rows or remove fields. Samples are limited to 100,000 values.`);
    const names = new Set(), ids = new Set();
    for (const f of s.fields) {
        if (!f || typeof f !== 'object' || Array.isArray(f) || Object.keys(f).some(k => !['id', 'name', 'type'].includes(k)))
            throw new Error('Each field needs a name and supported type.');
        if (!isSafeColumnName(f.name) || names.has(f.name))
            throw new Error('Use unique, single-line column names without a formula prefix.');
        if (typeof f.id !== 'string' || !/^\w{1,64}$/.test(f.id) || ids.has(f.id))
            throw new Error('These settings contain an invalid field identifier.');
        if (!CONTACT_FIELDS.some(x => x.type === f.type))
            throw new Error('These settings contain an unsupported field type.');
        names.add(f.name);
        ids.add(f.id);
    }
    if (s.scenario === 'missing-phone' && !s.fields.some(f => f.type === 'phone'))
        throw new Error('Add a US phone field to use Missing optional phone.');
    if (s.scenario === 'name-variations' && !s.fields.some(f => ['firstName', 'lastName', 'fullName', 'email'].includes(f.type)))
        throw new Error('Add a name or email field to use Name variations.');
}
export function saveContactSetup(settings: ContactSettings): string {
    assertContactSettings(settings);
    return JSON.stringify({ format: 'safeseed-setup', version: 1, providerVersion: CONTACT_PROVIDER_VERSION, rulesVersion: CONTACT_RULES_VERSION, settings }, null, 2) + '\n';
}
export function loadContactSetup(input: string): ContactSettings {
    if (input.length > 262144)
        throw new Error('Choose a SafeSeed setup file smaller than 256 KB.');
    let s;
    try {
        s = JSON.parse(input);
    }
    catch {
        throw new Error('Choose a valid SafeSeed setup JSON file.');
    }
    if (!s || typeof s !== 'object' || Array.isArray(s) || s.format !== 'safeseed-setup')
        throw new Error('Choose a saved SafeSeed setup.');
    if (s.version !== 1 || s.providerVersion !== CONTACT_PROVIDER_VERSION || s.rulesVersion !== CONTACT_RULES_VERSION)
        throw new Error('This setup uses a different generator version. Save a new setup with this version.');
    if (Object.keys(s).some(k => !['format', 'version', 'providerVersion', 'rulesVersion', 'settings'].includes(k)))
        throw new Error('This setup contains unsupported data.');
    assertContactSettings(s.settings);
    return structuredClone(s.settings);
}
