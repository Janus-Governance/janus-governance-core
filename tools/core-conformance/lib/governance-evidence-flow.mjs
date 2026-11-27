// Bound the test claim to the same verified absence the observer actually measured.
export function supportsOmissionClaim(claim, evaluation, observation, artifact) {
  if (!claim || !observation || !artifact || observation.status !== 'ABSENT') return false;
  const scope = evaluation.scopes[0];
  const consulted = observation.cutoffs.find(item => item.source_ref === claim.source_ref);
  return claim.expectation_ref === evaluation.expectation_ref &&
    claim.expectation_version === evaluation.expectation_version &&
    claim.scope_ref === scope.scope_ref && claim.scope_version === scope.version &&
    claim.subject_ref === scope.subject_ref &&
    consulted?.cutoff_ordinal === claim.cutoff_ordinal;
}

export function selectSupportFlow(request) {
  if (request?.kind === 'E_PLUS' && typeof request.governance_event_ref === 'string' &&
      typeof request.subject_ref === 'string' &&
      Object.keys(request).every(key => ['kind','governance_event_ref','subject_ref'].includes(key))) {
    return 'E_PLUS';
  }
  if (request?.kind === 'E_MINUS' && typeof request.claim_ref === 'string' &&
      Object.keys(request).every(key => ['kind','claim_ref'].includes(key))) return 'E_MINUS';
  return null;
}
