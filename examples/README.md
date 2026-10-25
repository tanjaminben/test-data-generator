# Test fixture provenance

`customers.csv`, its run record, and the extended example are generated samples.
`dirty-legacy.csv` is an intentionally rejected input, authored from synthetic
tokens on October 23, 2026. It contains no imported customer records or
named personal contacts. It should produce seven findings across three rows.

The rejection mailboxes use `fixture.home.arpa`, under the
[RFC 8375 special-use domain](https://www.rfc-editor.org/rfc/rfc8375). That local
namespace is outside SafeSeed's supported RFC 2606 email catalog, so the values
still exercise rejection without naming a public personal mailbox. No mail is
sent or DNS lookup performed. Do not use these as passing generator examples.

The rejected telephone examples use invalid numbering components rather than
someone's contact number. The CSV's SSN inputs are obvious text tokens or an
excluded 9xx marker. Tests separately exercise anonymous numeric range boundaries.
Those are fabricated counterexamples to a predicate, not personal records or
claims that every possible numeric pattern is unassigned.

The engine's rules and successful generated output are unchanged. Current tests
retain domain-membership, phone-range, malformed-input and SSN/ITIN exclusions.
This source snapshot includes only the current fabricated examples, not earlier revisions.
