import { resolveCanonicalScope } from './canonical-omission-evidence.mjs';
import { digestEvaluationData } from './e-minus-evaluator.mjs';

// Bound the test claim to the same verified absence the observer actually measured.
export function supportsOmissionClaim(claim, evaluation, observation, artifact) {
  if (!claim || !observation || !artifact || observation.status !== 'ABSENT') return false;
  const sourceRef = Object.getOwnPropertyDescriptor(claim, 'source_ref')?.value;
  const cutoff = Object.getOwnPropertyDescriptor(claim, 'cutoff_ordinal')?.value;
  if (typeof sourceRef !== 'string' || !sourceRef || !Number.isSafeInteger(cutoff) || cutoff < 0) return false;
  const scope = resolveCanonicalScope(evaluation);
  if (!scope || observation.evaluation_ref !== evaluation.evaluation_ref ||
      observation.component_digests?.scope !== digestEvaluationData(scope)) return false;
  if (!Array.isArray(observation.cutoffs)) return false;
  const consulted = observation.cutoffs.filter(item => item?.source_ref === sourceRef);
  if (consulted.length !== 1 || consulted[0].cutoff_ordinal !== cutoff) return false;
  return claim.expectation_ref === evaluation.expectation_ref &&
    claim.expectation_version === evaluation.expectation_version &&
    claim.scope_ref === scope.scope_ref && claim.scope_version === scope.version &&
    claim.subject_ref === scope.subject_ref;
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
