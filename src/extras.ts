/**
 * Places, dates, sales fields and realistic streets for the contact generator.
 * Every value uses its own seeded stream (seed, row, stream), so adding or removing
 * a field never changes the values of other fields.
 */
import { faker } from '@faker-js/faker/locale/en_US';
import type { ContactType } from './contact-config.js';

export interface Place { zip: string; city: string; state: string; lat: number; lon: number }
let places: Place[] | null = null;
let byZip = new Map<string, Place>();
/** Register the US place table (zip|city|state|lat|lon per line). Browsers load it only when needed. */
export function registerUsPlaces(table: string): void {
    const list: Place[] = [];
    for (const line of table.split('\n')) {
        const [zip, city, state, lat, lon] = line.split('|');
        if (!zip || !city || !state) continue;
        list.push({ zip, city, state, lat: Number(lat), lon: Number(lon) });
    }
    if (list.length < 1000) throw new Error('The place table looks incomplete.');
    places = list;
    byZip = new Map(list.map(p => [p.zip, p]));
}
export function usPlacesLoaded(): boolean { return places !== null; }
export function placeByZip(zip: string): Place | undefined { return byZip.get(zip); }
export const US_STATE_CODES: readonly string[] = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');

export const DAY_MS = 86400000;
export const SIGNUP_WINDOW_DAYS = 1095;
export const POINT_JITTER_DEGREES = 0.018;
export const refTime = (ref: string): number => Date.parse(ref + 'T00:00:00Z');
export const isoDay = (t: number): string => new Date(t).toISOString().slice(0, 10);

export const STREET_NAMES: readonly string[] = ['Main', 'Oak', 'Maple', 'Pine', 'Cedar', 'Elm', 'Washington', 'Lake', 'Hill', 'Park', 'Walnut', 'Sunset', 'Lincoln', 'Jackson', 'Church', 'River', 'Highland', 'Center', 'Mill', 'Spring'];
export const STREET_TYPES: readonly string[] = ['St', 'Ave', 'Rd', 'Dr', 'Ln', 'Blvd', 'Ct', 'Way'];
export const LEAD_SOURCES: readonly string[] = ['Website', 'Referral', 'Event', 'Paid search', 'Email', 'Partner'];
export const LIFECYCLE_STAGES: readonly string[] = ['Subscriber', 'Lead', 'Marketing qualified', 'Sales qualified', 'Opportunity', 'Customer'];
const STAGE_WEIGHTS = [25, 30, 18, 12, 7, 8];
export const LEAD_STATUSES: readonly string[] = ['New', 'Working', 'Qualified', 'Unqualified', 'Converted'];
/** Which lead statuses fit each lifecycle stage. */
export const STATUS_FOR_STAGE: Readonly<Record<string, readonly string[]>> = {
    Subscriber: ['New'], Lead: ['New', 'Working', 'Unqualified'], 'Marketing qualified': ['Working', 'Unqualified'],
    'Sales qualified': ['Qualified'], Opportunity: ['Qualified'], Customer: ['Converted'],
};
export const ORDER_STATUSES: readonly string[] = ['Placed', 'Paid', 'Shipped', 'Delivered', 'Returned', 'Cancelled'];
const ORDER_WEIGHTS = [8, 10, 15, 55, 7, 5];
export const AMOUNT_MIN = 5, AMOUNT_MAX = 25000;

export const EXTRA_TYPES: ReadonlySet<ContactType> = new Set<ContactType>(['city', 'state', 'zip', 'latitude', 'longitude', 'realStreet', 'birthDate', 'signupDate', 'activityDate', 'leadSource', 'lifecycleStage', 'leadStatus', 'converted', 'conversionDate', 'amount', 'orderStatus']);

function stream(seed: number, row: number, id: number): void { faker.seed([seed, row, id]); }
const int = (min: number, max: number): number => faker.number.int({ min, max });
function weighted<T>(items: readonly T[], weights: readonly number[]): T {
    let n = int(0, weights.reduce((a, b) => a + b, 0) - 1);
    for (let i = 0; i < items.length; i++) { n -= weights[i]!; if (n < 0) return items[i]!; }
    return items.at(-1)!;
}

/** Signup time for a row; also anchors activity and conversion dates, here and in linked tables. */
export function signupTime(seed: number, row: number, ref: number): number {
    stream(seed, row, 24);
    return ref - int(0, SIGNUP_WINDOW_DAYS) * DAY_MS;
}

/** Values for the extra field types in one row. Only requested types are computed. */
export function rowExtras(seed: number, row: number, ref: number, wanted: ReadonlySet<ContactType>, anchor?: number): Partial<Record<ContactType, string>> {
    const out: Partial<Record<ContactType, string>> = {};
    const has = (...t: ContactType[]) => t.some(x => wanted.has(x));
    if (has('city', 'state', 'zip', 'latitude', 'longitude')) {
        if (!places) throw new Error('Place data is still loading. Try again in a moment.');
        stream(seed, row, 20);
        const p = places[int(0, places.length - 1)]!;
        out.city = p.city; out.state = p.state; out.zip = p.zip;
        stream(seed, row, 21);
        // Evenly inside a 2 km circle (review, 2026-12-08: a square reached 2.8 km at its corners).
        const r = POINT_JITTER_DEGREES * Math.sqrt(faker.number.float({ min: 0, max: 1 }));
        const angle = faker.number.float({ min: 0, max: 2 * Math.PI });
        const dLat = r * Math.cos(angle);
        const dLon = r * Math.sin(angle) / Math.max(0.2, Math.cos(p.lat * Math.PI / 180));
        out.latitude = (p.lat + dLat).toFixed(4); out.longitude = (p.lon + dLon).toFixed(4);
    }
    if (has('realStreet')) {
        stream(seed, row, 22);
        out.realStreet = `${int(100, 9999)} ${STREET_NAMES[int(0, STREET_NAMES.length - 1)]} ${STREET_TYPES[int(0, STREET_TYPES.length - 1)]}`;
    }
    const signup = anchor ?? signupTime(seed, row, ref);
    if (has('birthDate')) {
        stream(seed, row, 23);
        // With a signup or start date in the row, the person is already 18 on that date.
        const minAge = Math.ceil(18 * 365.25) + 1 + (has('signupDate') ? Math.max(0, Math.round((ref - signup) / DAY_MS)) : 0);
        const ageDays = int(minAge, Math.floor(85 * 365.25) - 1);
        out.birthDate = isoDay(ref - ageDays * DAY_MS);
    }
    if (has('signupDate')) out.signupDate = isoDay(signup);
    if (has('activityDate')) {
        stream(seed, row, 25);
        out.activityDate = isoDay(signup + int(0, Math.round((ref - signup) / DAY_MS)) * DAY_MS);
    }
    if (has('lifecycleStage', 'leadStatus', 'converted', 'conversionDate')) {
        stream(seed, row, 26);
        const stage = weighted(LIFECYCLE_STAGES, STAGE_WEIGHTS);
        const statuses = STATUS_FOR_STAGE[stage]!;
        out.lifecycleStage = stage;
        out.leadStatus = statuses[int(0, statuses.length - 1)]!;
        out.converted = stage === 'Customer' ? 'Yes' : 'No';
        stream(seed, row, 27);
        const days = int(0, Math.round((ref - signup) / DAY_MS));
        out.conversionDate = stage === 'Customer' ? isoDay(signup + days * DAY_MS) : '';
    }
    if (has('amount')) {
        stream(seed, row, 28);
        const r = faker.number.float({ min: 0, max: 1 });
        out.amount = Math.min(AMOUNT_MAX, Math.max(AMOUNT_MIN, Math.exp(Math.log(AMOUNT_MIN) + r * (Math.log(AMOUNT_MAX) - Math.log(AMOUNT_MIN))))).toFixed(2);
    }
    if (has('orderStatus')) { stream(seed, row, 29); out.orderStatus = weighted(ORDER_STATUSES, ORDER_WEIGHTS); }
    if (has('leadSource')) { stream(seed, row, 30); out.leadSource = LEAD_SOURCES[int(0, LEAD_SOURCES.length - 1)]!; }
    return out;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const dayOf = (v: string): number => (ISO.test(v) && isoDay(Date.parse(v + 'T00:00:00Z')) === v ? Date.parse(v + 'T00:00:00Z') : NaN);
/** Format and range check for one extra value; relations between columns are checked by the caller. */
export function isExtraValue(type: ContactType, value: string, ref: number): boolean {
    switch (type) {
        case 'city': return value.length > 0 && value.length <= 64 && !/^[=+@-]/.test(value);
        case 'state': return US_STATE_CODES.includes(value);
        case 'zip': return /^\d{5}$/.test(value) && (!places || byZip.has(value));
        case 'latitude': return /^-?\d{1,2}\.\d{4}$/.test(value) && Number(value) > 17 && Number(value) < 72;
        case 'longitude': return /^-\d{2,3}\.\d{4}$/.test(value) && Number(value) > -180 && Number(value) < -64;
        case 'realStreet': return new RegExp(`^[1-9]\\d{2,3} (${STREET_NAMES.join('|')}) (${STREET_TYPES.join('|')})$`).test(value);
        case 'birthDate': { const t = dayOf(value); const age = (ref - t) / DAY_MS / 365.25; return age > 18 && age < 85; }
        case 'signupDate': { const t = dayOf(value); return t <= ref && t >= ref - SIGNUP_WINDOW_DAYS * DAY_MS; }
        case 'activityDate': { const t = dayOf(value); return t <= ref && t >= ref - SIGNUP_WINDOW_DAYS * DAY_MS; }
        case 'conversionDate': { if (value === '') return true; const t = dayOf(value); return t <= ref && t >= ref - SIGNUP_WINDOW_DAYS * DAY_MS; }
        case 'leadSource': return LEAD_SOURCES.includes(value);
        case 'lifecycleStage': return LIFECYCLE_STAGES.includes(value);
        case 'leadStatus': return LEAD_STATUSES.includes(value);
        case 'converted': return value === 'Yes' || value === 'No';
        case 'amount': return /^\d{1,5}\.\d{2}$/.test(value) && Number(value) >= AMOUNT_MIN && Number(value) <= AMOUNT_MAX;
        case 'orderStatus': return ORDER_STATUSES.includes(value);
        default: return false;
    }
}
