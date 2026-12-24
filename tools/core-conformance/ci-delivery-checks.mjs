import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';

const [evidence, generated] = process.argv.slice(2);
const read = file => readFileSync(file);
const json = file => JSON.parse(read(file));
const result = label => json(path.join(evidence, `${label}.stdout`));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const gitBlob = file => execFileSync('git', ['show', `HEAD:${file}`]);
const manifest = json('site/source-manifest.json');
const generation = json('tools/html-site/generation-contract.json');
const baseline = result('baseline');
const schemas = result('schemas');
const stateful = result('stateful');
const controller = result('controller');
const contractPath = 'conformance/core-lite-v0.2';

assert.equal(manifest.normative_authority_status, 'STABLE_CANDIDATE');
assert.equal(manifest.publication_state, 'BLOCKED_PENDING_PUBLICATION_GATE');
assert.equal(baseline.baseline_classification, 'EXPECTED_INCOMPLETE');
assert.equal(baseline.conformance_claimed, false);
assert.deepEqual(
  [baseline.atomic_requirements_total, baseline.requirement_complete_total],
  [169, 134]
);
assert.deepEqual([schemas.schema_count, schemas.fixture_count], [18, 93]);
assert.equal(stateful.scenario_runs_passed, 95);
assert.deepEqual(
  [controller.model.counts.technical_blockers, controller.model.counts.mandatory_incomplete],
  [0, 33]
);
const ajv = new Ajv2020({ strict: true, allErrors: true });
const validate = ajv.compile(json(`${contractPath}/requirements.schema.json`));
assert.ok(validate(json(`${contractPath}/requirements.json`)), ajv.errorsText(validate.errors));
assert.equal(result('html-check').technical_result, 'PASS_NOT_CONFORMANCE');
assert.equal(manifest.outputs.length, 22);

const allowedSources = new Set(generation.repository_source_targets);
assert.ok(allowedSources.has(manifest.normative_authority_ref));
const sourceHashes = {};
for (const source of allowedSources) {
  const bytes = read(source);
  assert.deepEqual(bytes, gitBlob(source), source);
  sourceHashes[source] = sha(bytes);
}
const outputHashes = {};
const authorityPages = [];
for (const entry of manifest.outputs) {
  const bytes = gitBlob(entry.output);
  assert.deepEqual(read(entry.output), bytes, entry.output);
  assert.deepEqual(read(path.join(generated, entry.output)), bytes, entry.output);
  outputHashes[entry.output] = sha(bytes);
  const page = new URL(entry.route, 'https://candidate.invalid');
  const links = bytes.toString().matchAll(/href="([^"]+)" data-janus-link-kind="repository-source"/g);
  for (const [, href] of links) {
    assert.match(href, /^(?:\.\.\/|\.\/)/u, `${entry.output}: ${href}`);
    const resolved = new URL(href, page);
    assert.equal(resolved.origin, page.origin);
    assert.equal(resolved.hash, '');
    assert.equal(resolved.search, '');
    const target = decodeURIComponent(resolved.pathname.slice(1));
    assert.ok(allowedSources.has(target), target);
    if (target === manifest.normative_authority_ref) authorityPages.push(entry.output);
  }
}
for (const page of ['index.html', 'docs/index.html', 'rfcs/index.html']) {
  assert.ok(authorityPages.includes(page), page);
}
const rfcNames = [...read('rfcs/index.md').toString().matchAll(/\]\((000[1-8]-[^)]+\.md)\) — Draft$/gmu)]
  .map(match => match[1]);
assert.deepEqual(rfcNames.map(name => name.slice(0, 4)), ['0001','0002','0003','0004','0005','0006','0007','0008']);
for (const name of rfcNames) assert.match(gitBlob(`rfcs/${name}`).toString(), /^Status: Draft\s*$/mu);

console.log(JSON.stringify({
  result: 'PASS_NOT_CONFORMANCE',
  rfcNames, sourceHashes, outputHashes, authorityPages,
  requirements: 169, automated: 134, judgmentOrProfile: 33,
  fixtures: 93, statefulScenarios: 95,
  baseline: baseline.baseline_classification, conformanceClaimed: false
}, null, 2));
