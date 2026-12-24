import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import Ajv2020 from 'ajv/dist/2020.js';
import { validateCatalog, validateMatrixAgainstCatalog } from '../lib/contract.mjs';
import { runSchemaFoundation } from '../lib/schema-validator.mjs';
import {
  applyOperation, createAuditWriterFixture, historyHash, stable
} from '../lib/stateful-validator.mjs';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url));
const load = path => JSON.parse(read(path));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const base = 'conformance/core-lite-v0.2/';
const catalog = load(base + 'b4-a-candidate.json');
const { scenarios, omission_foundation_preconditions: omissionInputs } =
  load(base + 'scenarios/history-reference.cases.json');
const routeScenario = scenarios.find(
  item => item.scenario_id === 'reject-standalone-governance-results-in-canonical-logs'
);

function auditAppend(payload) {
  return {
    operation: 'APPEND',
    log: 'AUDIT_LOG',
    record: { identity: payload.event_id, payload }
  };
}

function assertNoAppend(state, result, code) {
  assert.equal(result.code, code);
  assert.equal(result.accepted, false);
  assert.equal(result.history_delta, 0);
  assert.equal(result.before_hash, historyHash(state));
  assert.equal(result.after_hash, result.before_hash);
  assert.equal(stable(result.next_state), stable(state));
}

test('B4-A binds the candidate catalog, matrix, profile and reciprocal evidence', () => {
  const source = read(catalog.normative_source.path);
  assert.equal(digest(source), catalog.normative_source.sha256);
  assert.match(source.toString(), /^Status: Stable candidate\s*$/m);
  const { catalog: full, matrix, profile } = validateCatalog();
  const validateShape = new Ajv2020({ strict: true }).compile(load(base + 'requirements.schema.json'));
  assert.equal(validateShape(full), true, JSON.stringify(validateShape.errors));
  const falseAdoption = structuredClone(full);
  falseAdoption.normative_source.commit = catalog.base_commit;
  assert.equal(validateShape(falseAdoption), false);

  assert.equal(full.catalog_id, catalog.candidate_catalog_id);
  assert.equal(matrix.matrix_id, catalog.candidate_matrix_id);
  assert.equal(full.normative_source.commit, null);
  assert.equal(full.normative_source.base_commit, catalog.base_commit);
  assert.equal(full.candidate_provenance.historical_catalog_sha256, catalog.historical_inventory.sha256);
  assert.equal(full.candidate_provenance.input_patch_sha256, catalog.reviewed_b4_a_patch_sha256);
  const historic = load(catalog.historical_inventory.test_fixture);
  assert.equal(historic.requirements_sha256, catalog.historical_inventory.sha256);
  assert.equal(historic.commit, catalog.base_commit);
  assert.deepEqual(profile.stateful_history_reference_foundation.canonical_audit_event_types,
    catalog.canonical_audit_event_types);

  const rows = new Map(catalog.rows.map(row => [row.requirement_id, row]));
  assert.deepEqual([...rows.keys()], ['D014','D015','D016','D022','L015-A01','L016-A01']
    .map(id => 'JN-CORE-0_2-REQ-' + id));
  const lines = source.toString().split('\n');
  for (const [id, row] of rows) {
    const requirement = full.requirements.find(item => item.requirement_id === id);
    const entry = matrix.entries.find(item => item.requirement_id === id);
    const { start, end } = requirement.line_span;
    assert.ok(historic.requirements.some(item => item.requirement_id === id));
    assert.equal(requirement.exact_quote, lines.slice(start - 1, end).join('\n'));
    assert.equal(digest(requirement.exact_quote), requirement.clause_sha256);
    assert.equal(requirement.atomic_predicate, row.candidate_predicate);
    assert.deepEqual(requirement.test_refs, row.tests);
    assert.equal(entry.coverage_state, row.coverage_state);
    for (const [file, testName] of row.tests.map(ref => ref.split('#'))) {
      assert.ok(read(file).toString().includes("test('" + testName), testName);
    }
  }
  const mutation = structuredClone(matrix);
  mutation.entries.find(item => item.requirement_id.endsWith('-D015')).stateful_negative_scenario_refs = [];
  assert.throws(() => validateMatrixAgainstCatalog(full, mutation), /Matrix\/catalog stateful_negative_scenario_refs mismatch/);
  const reintroduced = structuredClone(matrix);
  reintroduced.entries.find(item => item.requirement_id.endsWith('-D016')).verification_class = 'SCHEMA';
  assert.throws(() => validateMatrixAgainstCatalog(full, reintroduced), /Matrix\/catalog verification_class mismatch/);
  assert.deepEqual(routeScenario.steps.filter(trial => trial.operation.log === 'AUDIT_LOG')
    .map(trial => trial.operation.record.payload.event_type).sort(),
  ['GOVERNANCE_EVALUATION','GOVERNANCE_FINDING']);
});

test('B4-A D015 separates finding format from canonical admission', () => {
  const finding = load(base + 'fixtures/canonical-log-records.cases.json').cases
    .find(item => item.case_id === 'profile-audit-finding-valid');
  const schemaEvidence = runSchemaFoundation();
  const profileCase = schemaEvidence.results.find(item => item.case_id === finding.case_id);
  assert.equal(profileCase.result, 'PASS');
  assert.equal(profileCase.polarity, 'VALID');

  const { state, writers } = createAuditWriterFixture(
    { authorized_audit_writer_refs: ['writer-tech-1'] }, ['writer-tech-1']
  );
  const records = [finding.instance,
    routeScenario.record_routing_inputs.sources.governance_evaluations[0].record.payload,
    { event_id: 'verdict-1', event_type: 'HUMAN_VERDICT' },
    { event_id: 'custom-1', event_type: 'PROFILE_EVENT' }];
  for (const payload of records) {
    const operation = auditAppend(payload);
    assertNoAppend(state, writers['writer-tech-1'](state, operation), 'AUDIT_EVENT_TYPE_NOT_CANONICAL');
    assertNoAppend(state, applyOperation(state, operation), 'AUDIT_WRITER_BYPASS');
  }
  const reference = { ref_type: 'CANONICAL', origin_log: 'AUDIT_LOG', identity: finding.instance.event_id };
  assertNoAppend(state, applyOperation(state, { operation: 'CHECK_OBJECT_REFS', object_refs: [reference] }),
    'UNRESOLVED_REFERENCE');
});

test('B4-A D016 admits both canonical types through the authorized writer', () => {
  const { state, writers } = createAuditWriterFixture(omissionInputs, ['writer-tech-1', 'unlisted']);
  const source = { identity: 'prior-object', payload: {} };
  const seeded = applyOperation(state, { operation: 'APPEND', log: 'MANAGEMENT_LOG', record: source });
  assert.equal(seeded.code, 'APPENDED');

  const prior = seeded.next_state;
  const omission = { ...prior.preconditions.e_minus_proofs[0].candidate,
    event_id: 'qualified-omission', recorded_at: '2026-11-07T12:00:01Z' };
  const decision = {
    event_id: 'prior-human-decision', event_type: 'HUMAN_DECISION', actor_ref: 'fixture-actor',
    scope_ref: 'fixture-scope', occurred_at: '2026-11-07T12:00:00Z',
    recorded_at: '2026-11-07T12:00:01Z',
    object_refs: [{ ref_type: 'CANONICAL', origin_log: 'MANAGEMENT_LOG', identity: source.identity }]
  };
  const records = [decision, omission];
  assert.deepEqual(records.map(record => record.event_type), catalog.canonical_audit_event_types);
  for (const payload of records) {
    const operation = auditAppend(payload);
    assertNoAppend(prior, applyOperation(prior, operation), 'AUDIT_WRITER_BYPASS');
    assertNoAppend(prior, writers.unlisted(prior, operation), 'AUDIT_WRITER_NOT_AUTHORIZED');
    const result = writers['writer-tech-1'](prior, operation);
    assert.equal(result.code, 'APPENDED');
    assert.equal(result.history_delta, 1);
    assert.equal(stable(result.next_state.logs.AUDIT_LOG), stable([operation.record]));
    assert.equal(prior.logs.AUDIT_LOG.length, 0);
  }
});
