# Test Data Generator

Generate realistic sample contacts for demos, forms, and QA without importing customer records.

<p>
<a href="https://ben-tan.com/tools/test-data-generator/"><img src="docs/images/buttons/test-data-generator.svg" height="50" alt="Try the tool"></a>&nbsp; 
<a href="LICENSE"><img src="docs/images/buttons/mit-license.svg" height="50" alt="MIT license"></a>&nbsp; 
<a href="https://ko-fi.com/itsbent"><picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/images/buttons/kofi-static.svg"><img src="docs/images/buttons/kofi.svg" height="50" alt="Throw money at me"></picture></a>&nbsp; 
</p>

[![test-data-generator illustrated repository banner.](docs/images/banner.png)](docs/images/banner.png)

*[Open at ben-tan.com](https://ben-tan.com/tools/test-data-generator/).*

## What it does

- Pick a preset for your audience: contacts, customer accounts, online orders, employee records, website and network logs, marketing attribution, or hashed audiences. Then add, rename or remove fields.
- Pick a scenario: complete records, tricky names, some phones blank, some emails blank, repeat people, or messy typing.
- See the sample in the page as you change settings. Each column name explains how fake its values are, why, and the source. Download a CSV when it looks right.
- Reuse a setup and keep retained values stable when selecting, renaming, or reordering columns.

The browser tool supports 1–10,000 rows and 1–256 fields, up to 100,000 values per sample.

## How fake is each field?

Every field is kept fake in one of five ways, strongest first. Stating the level for each field is the point: "fake" means different things for an email and a name.

| Level | What it means | Catalog tier |
|---|---|---|
| 1. Reserved by a standard | An internet standard sets these values aside for examples and testing. | `protocol-reserved` |
| 2. Set aside by the issuer | The body that issues the numbers sets this range aside or never issues it. That is a policy, so it is rechecked when sources are reviewed. | `authority-reserved` |
| 3. Published test value | Companies publish these for testing. They look valid on purpose. | `designated-test-only` |
| 4. Fake on sight | Nothing reserves this kind of value, so it is made to look fake, with labels like `TEST_` or `Example Way`. | `structurally-fake` |
| 5. Realistic, not reserved | Nothing reserves names. They come from name lists, not real records, but a generated name can match a real person. | none |

| Field | Level | Why it's fake | Source |
|---|---|---|---|
| Email | 1 | Uses example.com, example.net or example.org, which are reserved for documentation. The part before the @ can still match a real name. | [IANA](https://www.iana.org/help/example-domains), [RFC 2606](https://www.rfc-editor.org/rfc/rfc2606) |
| Domain | 1 | Ends in `.invalid`, which can never become a real top-level domain. | [RFC 2606](https://www.rfc-editor.org/rfc/rfc2606) |
| IPv4 address | 1 | From 192.0.2.0/24, 198.51.100.0/24 or 203.0.113.0/24, reserved for documentation. | [RFC 5737](https://www.rfc-editor.org/rfc/rfc5737) |
| IPv6 address | 1 | From 2001:db8::/32, reserved for documentation. | [RFC 3849](https://www.rfc-editor.org/rfc/rfc3849) |
| Hashed email | 1 (input) | SHA-256 of one of 100 example-domain emails. The hash itself looks like any hash, so only the published list of 100 values counts. Hashing is not anonymization. | [IANA](https://www.iana.org/help/example-domains) |
| US phone | 2 | A real area code plus 555-0100 to 555-0199, which NANPA sets aside for fictional use. Area codes reviewed October 19, 2026. | [NANPA](https://www.nanpa.com/numbering/555-line-numbers) |
| Hashed phone | 2 (input) | SHA-256 of one of 100 fictional 555-01xx numbers. Same limits as the hashed email. | [NANPA](https://www.nanpa.com/numbering/555-line-numbers) |
| US SSN test value | 2 | Group 00 or serial 0000, which the SSA never issues. Areas stay below 900, away from the IRS ITIN range (9XX), which holds real taxpayer IDs. It passes a format check; a validator that knows SSA rules rejects it. | [SSA FAQ](https://www.ssa.gov/employer/randomizationfaqs.html), [IRS ITIN](https://www.irs.gov/individuals/individual-taxpayer-identification-number) |
| Credit card test number | 3 | Card numbers payment processors publish for test mode. They pass the checksum; the test designation, not impossibility, makes them fake. | [Stripe test cards](https://docs.stripe.com/testing) |
| Contact, account and business IDs | 4 | No range is reserved for IDs, so they carry `CONTACT_` or `TEST_` labels and row numbers. | Tool convention |
| Marketing URL | 4 | `https://campaign.example.com/landing` with `TEST_` campaign tags. | [RFC 2606](https://www.rfc-editor.org/rfc/rfc2606) |
| Example street address | 4 | A row number on Example Way, St, Ave, Rd or Blvd. Street line only. | Tool convention |
| Obvious test text | 4 | `TEST_Text_` and a row number. | Tool convention |
| First, last and full name | 5 | From Faker's US English lists. Names look real on purpose and can match a real person. | [Faker](https://fakerjs.dev/api/person.html) |

Names are the weakest level. Don't present a name with real-looking details, like a city and an illness, as a real record. Pair names with reserved fields instead.

The same text drives the hosted page: `CONTACT_FIELDS` and `ASSURANCE_LEVELS` in [`src/contact-config.ts`](src/contact-config.ts), checked against the catalog tiers in [`src/catalog.ts`](src/catalog.ts) by the tests.

## Run locally

This repository contains the engine, tests, and command-line support. The engine build below does not include the hosted browser interface.

Use Node.js 22.13 or newer on the 22.x line, or Node.js 24 or newer.

```sh
npm ci --ignore-scripts
npm run build
```

Run this example inside the built checkout:

```js
import { generateContacts, contactCsv, contactFieldsFromPreset } from 'safeseed/contacts';

const sample = generateContacts({
  fields: contactFieldsFromPreset('us-contacts'),
  rows: 100,
  seed: 42,
  scenario: 'everyday',
});
const csv = contactCsv(sample);
```

The `safeseed` import and CLI names are retained for compatibility. No npm publication is required for this example.

## Build and check

```sh
npm run typecheck
npm test
npm run test:cli
npm run test:action
npm run build
```

## GitHub Action

The Action checks a catalog-generated CSV against its matching run record. Edited values or added columns fail. Browser contact samples do not include these run records.

For a published `v0.4.1` tag, add these steps to a job with `contents: read`:

```yaml
- uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
  with:
    persist-credentials: false
- uses: tanjaminben/test-data-generator@v0.4.1
  with:
    data: examples/customers.csv
    record: examples/customers.record.json
```

Use paths to the CSV and matching record in your checked-out repository. The packaged Action runs on Node.js 24; callers do not need to install dependencies.

## Limitations

Generated data is for testing; it does not establish anonymity or prove a value can never match a real record. The levels above say what each field's claim rests on. Levels 2 and 3 rest on policies that can change, so their sources are rechecked.

Legacy file-verification and integrity-record APIs remain in the source. The current browser generator does not require those workflows. The packaged Action uses strict whole-file verification.

## License and credits

Engine code uses the [MIT license](LICENSE). Names and example-domain emails use Faker; retain its [MIT notice](licenses/Faker-MIT.txt). Code licensing does not grant rights to separately hosted artwork or website assets.

---

Made by [Ben Tan](https://ben-tan.com). [Report a security issue](SECURITY.md).
