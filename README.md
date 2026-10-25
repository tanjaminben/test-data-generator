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

- Generate linked names, example-domain emails, and fictional US phone numbers.
- Exercise everyday contacts, name variations, and missing optional phone numbers.
- Reuse a setup and keep retained values stable when selecting, renaming, or reordering columns.

The browser tool supports 1–10,000 rows and 1–256 fields, up to 100,000 values per sample. Download the result as CSV.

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

Names can coincide with real names. Generated data is for testing; it does not establish anonymity. Emails use example.com, example.net, or example.org. Phone numbers use reviewed US area codes and the fictional 555-0100–0199 range.

Legacy file-verification and integrity-record APIs remain in the source. The current browser generator does not require those workflows. The packaged Action uses strict whole-file verification.

## License and credits

Engine code uses the [MIT license](LICENSE). Names and example-domain emails use Faker; retain its [MIT notice](licenses/Faker-MIT.txt). Code licensing does not grant rights to separately hosted artwork or website assets.

---

Made by [Ben Tan](https://ben-tan.com). [Report a security issue](SECURITY.md).
