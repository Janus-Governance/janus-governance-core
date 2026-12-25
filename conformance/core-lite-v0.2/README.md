# Core Lite v0.2 Stable conformance inventory

The catalog and coverage matrix bind to the exact bytes of the Core Lite v0.2
Stable. The source binding identifies the base commit and the candidate text
digest. The source binding is content-addressed and its commit field remains null. The exact validated Git tree is recorded separately.

- The catalog has 24 lexical MUST/MUST NOT occurrences, 48 lexical atomic
  requirements and 121 declarative constraints across 169 entries.
- The matrix projects all entries one to one. The test profile covers 45
  requirements structurally and 89 through stateful scenarios. D014 is verified for event content, an
  immutable act reference and a derived view within the test profile.
- B4-A admits HUMAN_DECISION and OMISSION_DETECTED through the Audit Writer
  under their event-specific rules. Standalone GOVERNANCE_FINDING and
  GOVERNANCE_EVALUATION are profile records. The finding schema verifies
  its format and the stateful tests verify its canonical routing.
- Human review, governance policy and Framework profile evidence remain
  pending on the rows that require them.

Run the complete suite with `npm test` from `tools/core-conformance` after
materializing the existing lockfile. `node check-schemas.mjs` checks 18 schemas
and 93 fixtures. `node check-stateful.mjs` runs 95 scenarios and verifies
reciprocal evidence and polarity. `node run.mjs` reports `EXPECTED_INCOMPLETE`
with exit 1 while mandatory items remain open. `node gate-2-status.mjs --format
json` exposes candidate coverage. The profile covers the nine technical
items from the prior residual. The 33 remaining mandatory items require human
review or implementation profile evidence.

GitHub Actions remains scoped to its authorized historical content epochs.
Its regression tests use the frozen catalog projection and scenario IDs in
`tools/core-conformance/test/fixtures/gate-2-canonical-storage-accountability.json`.
The candidate verification is limited to the candidate test profile.
