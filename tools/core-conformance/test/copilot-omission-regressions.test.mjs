import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import Ajv2020 from 'ajv/dist/2020.js';
import { evaluateCanonicalOmission } from '../lib/canonical-omission-evidence.mjs';
import { evaluateConstitutiveEPlus } from '../lib/e-plus-evaluator.mjs';
import { supportsOmissionClaim } from '../lib/governance-evidence-flow.mjs';
import { createCanonicalOmissionFixture } from '../lib/stateful-validator.mjs';
import { verifyLaterOmissionMaterial } from '../lib/later-omission-support.mjs';

const profile = new URL('../../../conformance/core-lite-v0.2/', import.meta.url);
function readProfile(relative) {
  return JSON.parse(readFileSync(new URL(relative, profile), 'utf8'));
}

function fixture(id = 'support-only-the-e-minus-bound-claim') {
  const cases = readProfile('scenarios/history-reference.cases.json');
  const foundation = cases.omission_foundation_preconditions;
  const scenario = cases.scenarios.find(({ scenario_id }) => scenario_id === id);
  const { records, claims } = scenario.canonical_omission_inputs;
  const logs = Object.fromEntries(['MANAGEMENT_LOG', 'SCHEMA_LOG'].map(log => [
    log, records.filter(item => item.log === log).map(item => item.record)
  ]));
  return { input: foundation.constitutive_evaluations[0], logs, claim: claims[0], foundation, scenario };
}

test('canonical E-minus consults the matching management source, regardless of snapshot order', () => {
  const { input, logs } = fixture();
  logs.MANAGEMENT_LOG[1].payload.subject_ref = 'subject-1';
  logs.MANAGEMENT_LOG[1].payload.fields.record_kind = 'expected-kind';
  const direct = evaluateCanonicalOmission(input, logs);
  assert.equal(direct.code, 'MATCH_PRESENT');
  const unrelated = { source_ref: 'UNRELATED_LOG', complete_through_ordinal: 50, records: [] };
  input.snapshot.sources.unshift(unrelated);
  const original = structuredClone(input);
  const reordered = evaluateCanonicalOmission(input, logs);
  assert.equal(reordered.code, 'MATCH_PRESENT');
  assert.equal(reordered.result.observation.matches[0].identity, 'second-considered');
  assert.equal(reordered.artifact, undefined);
  assert.deepEqual(reordered.result, direct.result);
  assert.deepEqual(input, original);
});

test('a qualified timed search over an empty canonical log passes the observation schema', () => {
  const { input, logs } = fixture();
  logs.MANAGEMENT_LOG = [];
  const scope = input.scopes[0];
  const clock = {
    evaluation_ref: input.evaluation_ref, observation_ref: input.observation_ref,
    procedure_ref: scope.procedure_ref, procedure_version: scope.procedure_version,
    search_executed_at: '2026-11-08T00:00:05Z'
  };
  const evaluated = evaluateCanonicalOmission(input, logs, clock);
  assert.equal(evaluated.code, 'CANONICAL_ABSENCE_EVIDENCE_DERIVED');
  const observation = JSON.parse(evaluated.artifact.bytes);
  assert.deepEqual(observation.inspected_records, []);
  const validate = new Ajv2020({ strict: true }).compile(readProfile('schemas/timed-search-observation.schema.json'));
  assert.equal(validate(observation), true, JSON.stringify(validate.errors));
  const { inspected_records, ...incomplete } = observation;
  assert.equal(validate(incomplete), false);
  assert.equal(validate({ ...observation, inspected_records: [null] }), false);
});

test('the canonical adapter selects the exact scope and version for schema context', () => {
  const { input, logs } = fixture();
  const baseline = evaluateCanonicalOmission(input, logs);
  assert.ok(baseline.artifact);
  const selected = input.scopes[0];
  input.scopes.unshift({ ...selected, version: 'v2', schema_ref: 'other-context', schema_context_refs: ['other-context'] });
  const actual = evaluateCanonicalOmission(input, logs);
  assert.equal(actual.code, baseline.code);
  assert.deepEqual(actual.artifact, baseline.artifact);
});

test('claim support attaches only to the scope reference and version measured by the observation', () => {
  const { input, logs, claim } = fixture();
  const { result, artifact } = evaluateCanonicalOmission(input, logs);
  const selected = input.scopes[0];
  const other = { ...selected, scope_ref: 'other-scope' };
  input.scopes.unshift(other);
  assert.equal(supportsOmissionClaim(claim, input, result.observation, artifact), true);
  assert.equal(supportsOmissionClaim({ ...claim, scope_ref: other.scope_ref }, input, result.observation, artifact), false);
});

test('bound evidence rejects malformed UTF-8 but accepts a genuine replacement character', () => {
  const expected = { observed: '\uFFFD' };
  const subject = [{ subject_type: 'EVENT', subject_ref: 'act' }];
  const good = Buffer.from(JSON.stringify(expected), 'utf8');
  const bad = Buffer.concat([Buffer.from('{"observed":"'), Buffer.from([0xff]), Buffer.from('"}')]);
  const bind = bytes => {
    const reference = {
      system_of_record_ref: 'registry', artifact_ref: 'evidence', version: 'v1',
      digest: createHash('sha256').update(bytes).digest('hex')
    };
    return {
      artifacts: [{ ...reference, subject_refs: subject, content_base64: bytes.toString('base64') }],
      governance_events: [{ event_ref: 'support', subject_refs: subject, evidence_refs: [reference] }]
    };
  };
  const malformed = bind(bad);
  assert.equal(evaluateConstitutiveEPlus({ registry: malformed, governance_event_ref: 'support', subject_type: 'EVENT', subject_ref: 'act' }).status, 'SUPPORTED');
  assert.equal(verifyLaterOmissionMaterial(malformed, 'support', 'act', expected).code, 'LATER_SUPPORT_UNRESOLVED');
  assert.ok(verifyLaterOmissionMaterial(bind(good), 'support', 'act', expected).binding);
  const bom = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), good]);
  assert.equal(verifyLaterOmissionMaterial(bind(bom), 'support', 'act', expected).code, 'LATER_SUPPORT_UNRESOLVED');
});

test('canonical omission fails closed on missing or ambiguous scope and source references', () => {
  const { input, logs } = fixture();
  const selected = input.scopes[0];
  const source = input.snapshot.sources[0];
  const cases = [
    ['CANONICAL_SCOPE_UNRESOLVED', { ...input, scope_version: 'missing' }],
    ['CANONICAL_SCOPE_UNRESOLVED', { ...input, scopes: [selected, selected] }],
    ['CANONICAL_SOURCE_UNRESOLVED', { ...input, snapshot: { ...input.snapshot, sources: [] } }],
    ['CANONICAL_SOURCE_UNRESOLVED', { ...input, snapshot: { ...input.snapshot, sources: [source, source] } }],
    ['CANONICAL_SOURCE_SCOPE_UNSUPPORTED', { ...input, scopes: [
      { ...selected, sources: [...selected.sources, { ...selected.sources[0], source_ref: 'UNRELATED_LOG' }] }
    ] }]
  ];
  for (const [code, value] of cases) assert.deepEqual(evaluateCanonicalOmission(value, logs), { code });
});

test('a scope registry reorder also preserves the stateful fixture provenance binding', () => {
  const { input, foundation, scenario } = fixture('record-only-qualified-canonical-omission');
  assert.ok(scenario.canonical_omission_inputs.provenance_document);
  const original = createCanonicalOmissionFixture(foundation, scenario.canonical_omission_inputs);
  input.scopes.unshift({ ...input.scopes[0], scope_ref: 'unrelated-scope', subject_ref: 'unrelated-subject' });
  const reordered = createCanonicalOmissionFixture(foundation, scenario.canonical_omission_inputs);
  assert.equal(reordered.observed.code, 'CANONICAL_ABSENCE_EVIDENCE_DERIVED');
  assert.deepEqual(reordered.observed.artifact, original.observed.artifact);
});

test('claim support rejects unresolved, ambiguous and mismatched observation scope', () => {
  const { input, logs, claim } = fixture();
  const { result, artifact } = evaluateCanonicalOmission(input, logs);
  const observation = result.observation;
  const scope = input.scopes[0];
  assert.equal(supportsOmissionClaim(claim, { ...input, scopes: [] }, observation, artifact), false);
  assert.equal(supportsOmissionClaim(claim, { ...input, scopes: [scope, scope] }, observation, artifact), false);
  const different = structuredClone(input);
  different.scopes[0].filters = { record_kind: 'unrelated' };
  assert.equal(supportsOmissionClaim(claim, different, observation, artifact), false);
  assert.equal(supportsOmissionClaim(claim, input, { ...observation, evaluation_ref: 'foreign' }, artifact), false);
});

test('claim support requires an explicit cutoff and a consulted source', () => {
  const { input, logs, claim } = fixture();
  const { result, artifact } = evaluateCanonicalOmission(input, logs);
  const { observation } = result;
  const { cutoff_ordinal, ...withoutCutoff } = claim;
  assert.equal(supportsOmissionClaim(claim, input, observation, artifact), true);
  assert.equal(supportsOmissionClaim(withoutCutoff, input, observation, artifact), false);
  assert.equal(supportsOmissionClaim({ ...withoutCutoff, source_ref: 'other-source' }, input, observation, artifact), false);
  assert.equal(supportsOmissionClaim({ ...claim, source_ref: 'other-source' }, input, observation, artifact), false);
  for (const invalid of [undefined, null, -1, 1.5, NaN, Infinity, '40', Number.MAX_SAFE_INTEGER + 1, cutoff_ordinal + 1]) {
    assert.equal(supportsOmissionClaim({ ...claim, cutoff_ordinal: invalid }, input, observation, artifact), false);
  }
});

test('claim support rejects missing and ambiguous observed cutoff material', () => {
  const { input, logs, claim } = fixture();
  const { result, artifact } = evaluateCanonicalOmission(input, logs);
  const { observation } = result;
  const { cutoffs, ...withoutCutoffs } = observation;
  for (const invalid of [withoutCutoffs, { ...observation, cutoffs: [] },
    { ...observation, cutoffs: [cutoffs[0], cutoffs[0]] },
    { ...observation, cutoffs: [{ source_ref: claim.source_ref }] },
    { ...observation, cutoffs: [{ source_ref: 'other-source', cutoff_ordinal: claim.cutoff_ordinal }] }]) {
    assert.equal(supportsOmissionClaim(claim, input, invalid, artifact), false);
  }
  const { source_ref, ...withoutSource } = claim;
  assert.equal(supportsOmissionClaim(withoutSource, input, observation, artifact), false);
});

test('stateful E-minus claim routing preserves rejection and the canonical logs', () => {
  const { foundation, scenario, claim } = fixture();
  const inputs = scenario.canonical_omission_inputs;
  const { cutoff_ordinal, ...withoutCutoff } = claim;
  inputs.claims = [
    claim,
    { ...withoutCutoff, ref: 'claim-missing-cutoff', source_ref: 'other-source' }
  ];
  const flow = createCanonicalOmissionFixture(foundation, inputs);
  const before = JSON.stringify(flow.state.logs);
  const decision = flow.support(flow.state, { kind: 'E_MINUS', claim_ref: 'claim-missing-cutoff' });
  assert.equal(decision.accepted, false);
  assert.equal(decision.code, 'E_MINUS_CLAIM_NOT_SUPPORTED');
  assert.equal(decision.history_delta, 0);
  assert.equal(decision.before_hash, decision.after_hash);
  assert.equal(JSON.stringify(decision.next_state.logs), before);
  const positive = flow.support(flow.state, { kind: 'E_MINUS', claim_ref: claim.ref });
  assert.equal(positive.accepted, true);
  assert.equal(positive.history_delta, 0);
  assert.equal(positive.before_hash, positive.after_hash);
  assert.equal(JSON.stringify(positive.next_state.logs), before);
  assert.equal(JSON.stringify(flow.state.logs), before);
});
