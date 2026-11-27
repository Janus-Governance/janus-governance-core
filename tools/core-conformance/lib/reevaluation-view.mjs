// The stateful fixture supplies the replay from canonical history and the
// independent observation registry. This adapter never writes a log.
export function bindReevaluationView(replay, expectedProof, artifacts) {
  const proof = replay.proof;
  if (!proof || proof.replay_digest !== expectedProof?.replay_digest) {
    return {code: 'REEVALUATION_REPLAY_UNBOUND'};
  }
  const matches = artifacts.filter(artifact => artifact.evidence_ref === proof.observation_ref && artifact.version === 'v1');
  if (matches.length !== 1 || matches[0].resolvable !== true || matches[0].immutable !== true ||
      matches[0].digest !== proof.observation_digest) {
    return {code: 'REEVALUATION_EVIDENCE_UNBOUND'};
  }
  return {
    view: {
      status: replay.status,
      cutoffs: replay.observation.cutoffs,
      matches: replay.observation.matches,
      schema_bindings: replay.observation.schema_bindings,
      observation_ref: proof.observation_ref
    }
  };
}

export function selectReevaluationWrite(write, candidate) {
  if (write === undefined) return {code: 'REEVALUATION_VIEW_DERIVED'};
  if (write?.kind === 'DERIVED_VIEW') return {code: 'REEVALUATION_VIEW_NOT_HISTORY'};
  if (write?.kind !== 'CANONICAL_EVENT') return {code: 'REEVALUATION_WRITE_INVALID'};
  if (!candidate) return {code: 'REEVALUATION_NO_CANONICAL_EVENT'};
  if (write.event_type !== 'OMISSION_DETECTED' || write.event_type !== candidate?.event_type) {
    return {code: 'REEVALUATION_EVENT_TYPE_NOT_EMITTED'};
  }
  return {
    operation: {
      operation: 'APPEND',
      log: 'AUDIT_LOG',
      record: {
        identity: write.identity,
        payload: {...candidate, event_id: write.identity, recorded_at: write.recorded_at}
      }
    }
  };
}
