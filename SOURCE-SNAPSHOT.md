# Source snapshot

This package contains the current generator engine, command-line interface, Action wrapper, tests, configurations, fixtures, and dependency lockfile.
It is a clean source snapshot. Earlier repository history, internal integration records,
workstation paths, and private extraction receipts are excluded.

The included `SOURCE-SNAPSHOT.json` records this snapshot's exact files and hashes; it does
not claim to be the original extraction manifest. Run `node scripts/verify-snapshot.mjs` from the
repository root to verify the packaged source. Generated build output and installed
dependencies are excluded from that source check.

The engine build does not include the hosted browser interface. The Action wrapper requires the local CLI build; a tagged, prebuilt Action release is a separate packaging step.

Keep the supplied licenses and third-party notices with redistributed code and fonts.
The README banner and control artwork have their own applicable rights.
