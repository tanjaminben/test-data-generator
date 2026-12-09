/** Settings and honest field descriptions for the US contact generator. No Faker import. */
import { isSafeColumnName } from './generate.js';
import type { FieldType } from './types.js';
export { isSafeColumnName };
export const CONTACT_RULES_VERSION = '1.2.0';
/** Setups saved by these earlier rule versions still load: their scenarios generate the same values. */
export const COMPATIBLE_CONTACT_RULES_VERSIONS: readonly string[] = ['1.1.0', '1.2.0'];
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
export type ContactScenario = 'everyday' | 'name-variations' | 'missing-phone' | 'missing-email' | 'repeat-people' | 'messy-typing';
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
/**
 * How a field's values are kept fake, strongest first. These are plain-language names for the
 * catalog tiers (protocol-reserved, authority-reserved, designated-test-only, structurally-fake)
 * plus "realistic" for generated names, which nothing reserves.
 */
export type AssuranceLevel = 'standard-reserved' | 'authority-reserved' | 'test-designated' | 'obviously-fake' | 'realistic';
export const ASSURANCE_LEVELS: ReadonlyArray<{ id: AssuranceLevel; rank: number; label: string; catalogTier: string; meaning: string }> = [
    { id: 'standard-reserved', rank: 1, label: 'Reserved by a standard', catalogTier: 'protocol-reserved', meaning: 'An internet standard sets these values aside for examples and testing.' },
    { id: 'authority-reserved', rank: 2, label: 'Set aside by the issuer', catalogTier: 'authority-reserved', meaning: 'The body that issues these numbers sets this range aside or never issues it. That is a policy, so the range is rechecked when sources are reviewed.' },
    { id: 'test-designated', rank: 3, label: 'Published test value', catalogTier: 'designated-test-only', meaning: 'Companies publish these for testing. They look valid on purpose.' },
    { id: 'obviously-fake', rank: 4, label: 'Fake on sight', catalogTier: 'structurally-fake', meaning: 'Nothing reserves this kind of value, so it is made to look fake, with labels like TEST_ or Example Way.' },
    { id: 'realistic', rank: 5, label: 'Realistic, not reserved', catalogTier: 'none', meaning: 'Nothing reserves names. They come from name lists, not real records, but a generated name can match a real person.' },
];
export interface FieldSource { label: string; url: string }
export interface ContactFieldInfo {
    type: ContactType;
    label: string;
    description: string;
    basis: 'generated' | 'reserved' | 'test-designated' | 'catalog';
    /** First source URL, kept for older callers. */
    source: string;
    level: AssuranceLevel;
    /** What the values look like. */
    how: string;
    /** Why that makes them fake, in plain words. */
    why: string;
    /** What the level does not promise. */
    caveat: string;
    sources: readonly FieldSource[];
}
const NAMES: FieldSource = { label: 'Faker name lists', url: 'https://fakerjs.dev/api/person.html' };
const IANA: FieldSource = { label: 'IANA example domains', url: 'https://www.iana.org/help/example-domains' };
const RFC2606: FieldSource = { label: 'RFC 2606', url: 'https://www.rfc-editor.org/rfc/rfc2606' };
const NANPA: FieldSource = { label: 'NANPA 555 numbers', url: 'https://www.nanpa.com/numbering/555-line-numbers' };
const NAME_CAVEAT = 'Any name can belong to someone. Don’t present a name with real-looking details, like a city and an illness, as a real record.';
const info = (type: ContactType, label: string, description: string, basis: ContactFieldInfo['basis'], level: AssuranceLevel, how: string, why: string, caveat: string, sources: FieldSource[] = []): ContactFieldInfo =>
    ({ type, label, description, basis, source: sources[0]?.url ?? '', level, how, why, caveat, sources });
export const CONTACT_FIELDS: ReadonlyArray<ContactFieldInfo> = [
    info('firstName', 'First name', 'A realistic generated first name. Name variations include punctuation, accents and longer names.', 'generated', 'realistic',
        'A first name from Faker’s US English lists.', 'Names look real on purpose, so forms and layouts behave normally. No real records are used.', NAME_CAVEAT, [NAMES]),
    info('lastName', 'Last name', 'A realistic generated last name, kept consistent with full name and email.', 'generated', 'realistic',
        'A last name from Faker’s US English lists.', 'Names look real on purpose, so forms and layouts behave normally. No real records are used.', NAME_CAVEAT, [NAMES]),
    info('fullName', 'Full name', 'The same contact’s first and last names combined.', 'generated', 'realistic',
        'The row’s first and last name joined.', 'Names look real on purpose, so forms and layouts behave normally. No real records are used.', NAME_CAVEAT, [NAMES]),
    info('email', 'Email', 'An ASCII email based on the contact’s name with a row suffix, unique within the sample, using example.com, example.net or example.org.', 'reserved', 'standard-reserved',
        'The contact’s name and row number at example.com, example.net or example.org.', 'These three domains are reserved for documentation, so nobody can register them and mail is never delivered to a real inbox.', 'The part before the @ can still match a real person’s name.', [IANA, RFC2606]),
    info('phone', 'US phone', 'A US-based phone number using a reviewed area code and the fictional 555-0100–0199 range.', 'reserved', 'authority-reserved',
        'A real US area code plus a line from 555-0100 to 555-0199.', 'NANPA, which runs US phone numbering, sets these 100 lines aside for fictional use in films, TV and ads.', 'This is NANPA policy, rechecked when sources are reviewed. Area codes were last reviewed October 19, 2026.', [NANPA, { label: 'NANPA area codes', url: 'https://www.nanpa.com/reports/npa-reports' }]),
    info('contactId', 'Contact ID', 'A generated ID that is unique within your sample.', 'generated', 'obviously-fake',
        'CONTACT_, then the seed, then the row number.', 'No range is reserved for contact IDs, so this one is labeled and numbered to stand out.', 'Unique within your sample only.'),
    info('accountId', 'Account ID', 'An obvious test account ID, such as TEST_ACCOUNT_ID_000001.', 'generated', 'obviously-fake',
        'TEST_ACCOUNT_ID_ and the row number.', 'No range is reserved for account IDs, so the TEST_ label makes them easy to spot and filter out.', 'A system that accepts any text could still store it as if it were real.'),
    info('opaqueId', 'Business ID', 'An obvious TEST_ identifier. Its value stays the same when you rename the column.', 'catalog', 'obviously-fake',
        'TEST_, the field’s name and the row number, like TEST_ORDER_ID_000001.', 'No range is reserved for order, event or employee IDs, so the TEST_ label makes them easy to spot and filter out.', 'A system that accepts any text could still store it as if it were real.'),
    info('sha256Email', 'Hashed email (SHA-256)', 'A digest sampled from 100 published example-email test values. Values repeat and are not derived from this row’s email.', 'catalog', 'standard-reserved',
        'The SHA-256 hash of one of 100 test emails at the reserved example domains.', 'The email that was hashed is on a reserved domain. The hash itself looks like any other hash, so only this tool’s published list of 100 values counts as test data.', 'Hashing is not anonymization. Values repeat and don’t match this row’s email.', [IANA]),
    info('sha256Phone', 'Hashed phone (SHA-256)', 'A digest sampled from 100 published fictional-phone test values. Values repeat and are not derived from this row’s phone.', 'catalog', 'authority-reserved',
        'The SHA-256 hash of one of 100 fictional 555-01xx phone numbers.', 'The phone that was hashed is in NANPA’s fictional range. The hash itself looks like any other hash, so only this tool’s published list of 100 values counts as test data.', 'Hashing is not anonymization. Values repeat and don’t match this row’s phone.', [NANPA]),
    info('marketingUrl', 'Marketing URL (UTM)', 'An example URL with obvious test campaign parameters.', 'catalog', 'obviously-fake',
        'https://campaign.example.com/landing with TEST_ campaign tags.', 'The site is on a reserved example domain and every tag starts with TEST_.', 'Only this exact pattern counts. Other links on example.com are not checked.', [IANA, RFC2606]),
    info('domain', 'Domain', 'A generated host name under the reserved .invalid domain.', 'reserved', 'standard-reserved',
        'A host name ending in .invalid, like host1.invalid.', '.invalid is reserved so it can never become a real top-level domain.', 'Reserved for the name only. It says nothing about what a test system does with it.', [RFC2606]),
    info('ipv4', 'IPv4 address', 'An address from a documentation-only IPv4 block.', 'reserved', 'standard-reserved',
        'An address in 192.0.2.0/24, 198.51.100.0/24 or 203.0.113.0/24.', 'These blocks are reserved for documentation and are never assigned to anyone on the internet.', 'A private test network could still route them.', [{ label: 'RFC 5737', url: 'https://www.rfc-editor.org/rfc/rfc5737' }]),
    info('ipv6', 'IPv6 address', 'An address from the 2001:db8::/32 documentation block.', 'reserved', 'standard-reserved',
        'An address in 2001:db8::/32.', 'This block is reserved for documentation and is never assigned to anyone on the internet.', 'A private test network could still route them.', [{ label: 'RFC 3849', url: 'https://www.rfc-editor.org/rfc/rfc3849' }]),
    info('ssn', 'US SSN test value', 'An SSN-shaped test value with group 00 or serial 0000, which the SSA never issues.', 'catalog', 'authority-reserved',
        'Shaped like an SSN, with 00 in the middle or 0000 at the end, like 223-81-0000.', 'The Social Security Administration never issues group 00 or serial 0000. The first three digits stay below 900, away from the 9XX range the IRS uses for real taxpayer IDs (ITINs).', 'It passes a format check. A validator that knows SSA rules will reject it, which is the point.', [{ label: 'SSA randomization FAQ', url: 'https://www.ssa.gov/employer/randomizationfaqs.html' }, { label: 'IRS ITIN', url: 'https://www.irs.gov/individuals/individual-taxpayer-identification-number' }]),
    info('creditCard', 'Credit card test number', 'A card number from the catalog’s published payment-testing list.', 'test-designated', 'test-designated',
        'A card number payment companies publish for testing, like 4242 4242 4242 4242.', 'Processors publish these numbers for test mode. They pass the card checksum so checkout forms accept them.', 'Use them in test mode only. They are fake because they are published as test cards, not because they are impossible.', [{ label: 'Stripe test cards', url: 'https://docs.stripe.com/testing' }]),
    info('streetAddress', 'Example street address', 'An obvious example address, such as 1 Example Way.', 'catalog', 'obviously-fake',
        'A row number on Example Way, St, Ave, Rd or Blvd.', 'No street addresses are reserved, so the street is called Example.', 'Street line only. There is no city, state or ZIP, and some towns may have an Example Street.'),
    info('freeText', 'Obvious test text', 'A numbered TEST_Text placeholder.', 'catalog', 'obviously-fake',
        'TEST_Text_ and the row number.', 'Placeholder text that no one would mistake for a real note.', 'Short placeholder only. It doesn’t test long or unusual text.'),
];
export const CONTACT_SCENARIOS: ReadonlyArray<{ id: ContactScenario; label: string; description: string; needs: readonly ContactType[]; needsLabel: string }> = [
    { id: 'everyday', label: 'Complete', description: 'Every field is filled in.', needs: [], needsLabel: '' },
    { id: 'name-variations', label: 'Tricky names', description: 'Names with accents, apostrophes, hyphens and long spellings.', needs: ['firstName', 'lastName', 'fullName', 'email'], needsLabel: 'a name or email field' },
    { id: 'missing-phone', label: 'Some phones blank', description: 'Every fifth phone is empty.', needs: ['phone'], needsLabel: 'a phone field' },
    { id: 'missing-email', label: 'Some emails blank', description: 'Every fifth email is empty.', needs: ['email'], needsLabel: 'an email field' },
    { id: 'repeat-people', label: 'Repeat people', description: 'Every tenth row repeats an earlier person’s name, email and phone.', needs: ['firstName', 'lastName', 'fullName', 'email', 'phone'], needsLabel: 'a name, email or phone field' },
    { id: 'messy-typing', label: 'Messy typing', description: 'Every third row has extra spaces, odd capitals and mixed phone formats.', needs: ['firstName', 'lastName', 'fullName', 'email', 'phone'], needsLabel: 'a name, email or phone field' },
];
const field = (name: string, type: ContactType): ContactField => ({ id: name, name, type });
export const CONTACT_PRESETS = [
    { id: 'us-contacts', label: 'Contacts', audience: 'demos, sign-up forms and CSV imports', description: 'Names, emails and phone numbers.', fields: [field('first_name', 'firstName'), field('last_name', 'lastName'), field('email', 'email'), field('phone', 'phone')] },
    { id: 'customer-accounts', label: 'Customer accounts', audience: 'CRM, support and account screens', description: 'Account IDs with a name, email, phone and street address.', fields: [field('account_id', 'accountId'), field('full_name', 'fullName'), field('email', 'email'), field('phone', 'phone'), field('street_address', 'streetAddress')] },
    { id: 'online-orders', label: 'Online orders', audience: 'checkout and payment tests', description: 'Orders with a buyer, shipping street and test card number.', fields: [field('order_id', 'opaqueId'), field('full_name', 'fullName'), field('email', 'email'), field('shipping_street', 'streetAddress'), field('card_number', 'creditCard')] },
    { id: 'employee-records', label: 'Employee records', audience: 'HR, payroll and privacy training', description: 'Employees with contact details and an SSN test value.', fields: [field('employee_id', 'opaqueId'), field('first_name', 'firstName'), field('last_name', 'lastName'), field('work_email', 'email'), field('phone', 'phone'), field('ssn', 'ssn')] },
    { id: 'network-logs', label: 'Website and network logs', audience: 'IT, security and log tools', description: 'Events with host names, IP addresses and visitor IDs.', fields: [field('event_id', 'opaqueId'), field('visitor_id', 'opaqueId'), field('host', 'domain'), field('ipv4', 'ipv4'), field('ipv6', 'ipv6'), field('page_url', 'marketingUrl')] },
    { id: 'marketing-attribution', label: 'Marketing attribution', audience: 'campaign and analytics tools', description: 'Test event IDs, campaign links and hashed match keys.', fields: [field('event_id', 'opaqueId'), field('cookie_id', 'opaqueId'), field('campaign_id', 'opaqueId'), field('landing_page_url', 'marketingUrl'), field('email_sha256', 'sha256Email'), field('phone_sha256', 'sha256Phone')] },
    { id: 'hashed-audience', label: 'Hashed audience', audience: 'ad audience uploads', description: 'Test audience IDs with hashed email and phone values.', fields: [field('audience_member_id', 'opaqueId'), field('email_sha256', 'sha256Email'), field('phone_sha256', 'sha256Phone'), field('campaign_id', 'opaqueId')] },
];
/** The scenario's required fields are present, or it needs none. */
export function scenarioAvailable(scenario: ContactScenario, fields: readonly ContactField[]): boolean {
    const s = CONTACT_SCENARIOS.find(x => x.id === scenario);
    return !!s && (!s.needs.length || fields.some(f => s.needs.includes(f.type)));
}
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
    if (!scenarioAvailable(s.scenario, s.fields)) {
        const sc = CONTACT_SCENARIOS.find(x => x.id === s.scenario)!;
        throw new Error(`Add ${sc.needsLabel} to use ${sc.label}.`);
    }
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
    if (s.version !== 1 || s.providerVersion !== CONTACT_PROVIDER_VERSION || !COMPATIBLE_CONTACT_RULES_VERSIONS.includes(s.rulesVersion))
        throw new Error('This setup uses a different generator version. Save a new setup with this version.');
    if (Object.keys(s).some(k => !['format', 'version', 'providerVersion', 'rulesVersion', 'settings'].includes(k)))
        throw new Error('This setup contains unsupported data.');
    assertContactSettings(s.settings);
    return structuredClone(s.settings);
}
