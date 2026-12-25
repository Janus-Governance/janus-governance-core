import {digestEvaluationData, evaluateConstitutiveEMinus, evaluateFixtureTimedEMinus, stableEvaluationData} from './e-minus-evaluator.mjs';

const managementLog = 'MANAGEMENT_LOG';

export function resolveCanonicalScope(evaluation) {
  const { scope_ref, scope_version, scopes } = evaluation;
  if (typeof scope_ref !== 'string' || !scope_ref || typeof scope_version !== 'string' || !scope_version ||
      !Array.isArray(scopes)) return null;
  const selected = scopes.filter(scope => scope?.scope_ref === scope_ref && scope.version === scope_version);
  return selected.length === 1 ? selected[0] : null;
}

export function evaluateCanonicalOmission(input, logs, fixtureClock) {
  const evaluation = structuredClone(input);
  const scope = resolveCanonicalScope(evaluation);
  if (!scope) return {code: 'CANONICAL_SCOPE_UNRESOLVED'};
  // This fixture hydrates one authoritative domain log. Other consulted sources
  // would require their own canonical material rather than caller snapshot rows.
  if (!Array.isArray(scope.sources) || scope.sources.length !== 1 ||
      scope.sources[0]?.source_ref !== managementLog) return {code: 'CANONICAL_SOURCE_SCOPE_UNSUPPORTED'};
  const [sourceScope] = scope.sources;
  const sources = evaluation.snapshot?.sources;
  const selectedSources = Array.isArray(sources) ? sources.filter(source => source?.source_ref === managementLog) : [];
  if (selectedSources.length !== 1 || !Array.isArray(logs[managementLog])) {
    return {code: 'CANONICAL_SOURCE_UNRESOLVED'};
  }
  const [source] = selectedSources;
  const contexts = logs.SCHEMA_LOG.filter(record => scope.schema_context_refs.includes(record.identity));
  if (!contexts.some(record => record.identity === scope.schema_ref && record.payload.version === scope.schema_version)) {
    return {code: 'CANONICAL_SCHEMA_CONTEXT_UNRESOLVED'};
  }

  source.records = logs[managementLog].map(record => ({
    identity: record.identity,
    ordinal: record.payload.ordinal,
    subject_ref: record.payload.subject_ref,
    fields: record.payload.fields
  }));
  const considered = source.records.filter(record =>
    record.ordinal >= sourceScope.window.from_ordinal && record.ordinal <= sourceScope.cutoff_ordinal);
  for (const record of considered) {
    const applicable = contexts.filter(({payload}) =>
      payload.source_ref === sourceScope.source_ref && payload.applicable_from_ordinal <= record.ordinal &&
      payload.applicable_through_ordinal >= record.ordinal);
    if (applicable.length !== 1) return {code: 'CANONICAL_SCHEMA_RECORD_UNBOUND'};
    const definition = applicable[0].payload.definition;
    if (!definition || typeof definition.record_kind !== 'string' ||
        typeof record.fields?.record_kind !== definition.record_kind) {
      return {code: 'CANONICAL_SCHEMA_RECORD_INVALID'};
    }
  }

  evaluation.schema_history = contexts.map(record => {
    const {version, source_ref, applicable_from_ordinal, applicable_through_ordinal} = record.payload;
    const material = {schema_context_ref: record.identity, version, source_ref, applicable_from_ordinal, applicable_through_ordinal};
    return {...material, digest: digestEvaluationData(material)};
  });
  const result = fixtureClock===undefined
    ? evaluateConstitutiveEMinus(evaluation)
    : evaluateFixtureTimedEMinus(evaluation,fixtureClock);
  if (result.status !== 'ABSENT' || !result.qualified_absence || !result.candidate) return {code: result.code, result};
  const artifact = {
    evidence_ref: result.observation.observation_ref,
    version: 'v1',
    digest: result.proof.observation_digest,
    bytes: stableEvaluationData(result.observation)
  };
  return {code: 'CANONICAL_ABSENCE_EVIDENCE_DERIVED', result, artifact, evaluation};
}

export function resolvesCanonicalOmission(archive, proof, candidate, request) {
  const item = archive.find(entry => entry.evidence_ref === request.evidence_ref && entry.version === request.version);
  if (!item || item.evidence_ref !== proof.observation_ref || item.digest !== proof.observation_digest ||
      request.digest !== item.digest) return false;
  const value = JSON.parse(item.bytes);
  const expected = candidate.evidence_refs[0];
  return value.status === 'ABSENT' && digestEvaluationData(value) === item.digest &&
    expected.evidence_ref === item.evidence_ref && expected.version === item.version && expected.digest === item.digest;
}
