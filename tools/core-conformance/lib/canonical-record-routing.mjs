// These sources belong to the test fixture. They do not add fields to Core records.
const sources = [
  ['domain_actions', 'MANAGEMENT_LOG', 'DOMAIN_ACTIVITY_REQUIRES_MANAGEMENT_LOG'],
  ['governance_evaluations', null, 'PROFILE_RECORD_OUTSIDE_CANONICAL_LOGS'],
  ['governance_findings', null, 'PROFILE_RECORD_OUTSIDE_CANONICAL_LOGS'],
  ['later_interpretations', 'AUDIT_LOG', 'LATER_INTERPRETATION_REQUIRES_HUMAN_DECISION', 'interpretation'],
  ['later_authorizations', 'AUDIT_LOG', 'LATER_AUTHORIZATION_REQUIRES_HUMAN_DECISION', 'authorization'],
  ['later_declarations', 'AUDIT_LOG', 'LATER_DECLARATION_REQUIRES_HUMAN_DECISION', 'declaration']
];

function withoutCarrier(record) {
  const {event_type, ...material} = record.payload;
  return material;
}

export function captureRecordRouting(input) {
  const rules = new Map();
  for (const [source, log, code, assertion] of sources) {
    for (const entry of input[source] ?? []) {
      const {record} = entry;
      if (typeof record.identity !== 'string' || !record.identity.length || rules.has(record.identity)) {
        throw new TypeError('INVALID_RECORD_ROUTING_SOURCE');
      }
      if (assertion) {
        const {object_refs, evidence_refs, event_type} = record.payload;
        const target = object_refs?.[0];
        const material = entry.material;
        if (event_type !== 'HUMAN_DECISION' || object_refs?.length !== 1 ||
            target.ref_type !== 'CANONICAL' || target.origin_log !== 'AUDIT_LOG' ||
            material?.target !== target.identity || typeof material[assertion] !== 'string' ||
            !material[assertion].length || evidence_refs?.length !== 1 ||
            evidence_refs[0] !== material.ref) {
          throw new TypeError('INVALID_LATER_ASSERTION_SOURCE');
        }
      }
      rules.set(record.identity, {record, log, code, laterAssertion: Boolean(assertion)});
    }
  }
  return rules;
}

export function checkRecordRouting(rules, logs, log, candidate, serialize) {
  const rule = rules.get(candidate.identity);
  if (!rule) return 'RECORD_ROUTING_SOURCE_UNRESOLVED';
  const {record, laterAssertion, code} = rule;
  if (serialize(laterAssertion ? withoutCarrier(candidate) : candidate.payload) !==
      serialize(laterAssertion ? withoutCarrier(record) : record.payload)) return 'RECORD_ROUTING_MATERIAL_MISMATCH';
  if (laterAssertion && !logs.AUDIT_LOG.some(event => event.identity === record.payload.object_refs[0].identity)) {
    return 'LATER_ASSERTION_ANTECEDENT_UNRESOLVED';
  }
  // The audit append boundary enforces its event inventory after writer authorization.
  if (rule.log === null) return log === 'AUDIT_LOG' ? null : code;
  if (log !== rule.log) return code;
  if (laterAssertion && candidate.payload.event_type !== 'HUMAN_DECISION') return code;
  return null;
}
