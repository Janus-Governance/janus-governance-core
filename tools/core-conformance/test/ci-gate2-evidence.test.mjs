import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
 BOUNDED_CONSTITUTIVE_CONTENT_PATHS,CIEvidenceError,D035_CONTENT_PATHS,D035_MATERIAL_SHA256,OMISSION_CORRECTION_PATHS,OMISSION_CORRECTION_D035_SHA256,CITATION_ANCHOR_CONTENT_PATHS,CI_MAINTENANCE_PATHS,CONFORMANCE_CONTENT_PATHS,CONTENT_EPOCHS,D053_SINGLETON_CONTENT_PATHS,D077_SINGLETON_CONTENT_PATHS,D084_STRUCTURAL_CONTENT_PATHS,D091_STATEFUL_CONTENT_PATHS,CANONICAL_OMISSION_CONTENT_PATHS,GOVERNANCE_EVIDENCE_FLOW_CONTENT_PATHS,CANONICAL_RECORD_ROUTING_CONTENT_PATHS,DETERMINISTIC_E_MINUS_SCOPE_CONTENT_PATHS,VERSIONED_E_MINUS_EXPECTATION_CONTENT_PATHS,BOUND_E_MINUS_REFERENCES_CONTENT_PATHS,CANONICAL_LOG_MATERIAL_CONTENT_PATHS,DISTINCT_EVIDENCE_MATERIAL_CONTENT_PATHS,HUMAN_DECISION_REFERENCE_ROLES_CONTENT_PATHS,GOVERNED_TEMPORAL_SOURCES_CONTENT_PATHS,BOUND_LATER_MATERIAL_CONTENT_PATHS,CANONICAL_STORAGE_ACCOUNTABILITY_CONTENT_PATHS,COMPACTION_CONTENT_PATHS,REEVALUATION_CONTENT_PATHS,L019_A01_CONTENT_PATHS,E_PLUS_CONSTITUTIVE_CONTENT_PATHS,GATE_2_CONTROLLER_CONTENT_PATHS,STATEFUL_HISTORY_CONTENT_PATHS,classifyChangedPaths,cleanupWorkRoot,compareReplicaEvidence,deriveContentEpoch,expectedResultsForEnvelope,finalizeManifest,inspectChangeEnvelope,normalizeNpmLs,parseArgs,parseChangedPathStream,parseTap,prepareWorkRoot,runRecordedCommand,runSyncBounded,sha256,
 validateArtifactDigest,validateBaseline,validateCheckSchemas,validateCheckStateful,validateCommandOutcome,validateComparisonDocument,validateControllerJson,validateControllerMarkdown,validateDependencyGraph,validateGitObjectId,validateNpmCiArgs,validateNpmCiArtifact,validateNpmCiResult,validateNpmVersionResult,verifyManifest,writePartialManifest
} from '../ci-gate2-evidence.mjs';

const digest='a'.repeat(64);
const projectRoot=path.resolve(path.dirname(new URL(import.meta.url).pathname),'../../..');
const operationCommandIds=['git-archive','tar-extract','npm-ci','npm-version','npm-ls'];
const baseGovernedCommandIds=['check-schemas','schema-foundation','schema-content-binding','e-minus-evaluator','e-minus-schema-binding-integration','stateful-history-reference','baseline','check-stateful','run'];
const tapIds=['schema-foundation','schema-content-binding','e-minus-evaluator','e-minus-schema-binding-integration','e-plus-evaluator','stateful-history-reference','baseline','gate-2-controller'];
const samePaths=(left,right)=>JSON.stringify([...left].sort())===JSON.stringify([...right].sort());
const hasController=epoch=>['D035_PRIOR_ACT','OMISSION_EVIDENCE_CORRECTION','GATE_2_CONTROLLER','D084_STRUCTURAL','D091_STATEFUL','L019_A01_DUE_SOURCE','AUDIT_WRITER_AUTHORITY','CANONICAL_LOG_COMPACTION','DETERMINISTIC_REEVALUATION','CANONICAL_OMISSION_EVIDENCE','GOVERNANCE_EVIDENCE_FLOW','CANONICAL_RECORD_ROUTING','DETERMINISTIC_E_MINUS_SCOPE','VERSIONED_E_MINUS_EXPECTATION','BOUND_E_MINUS_REFERENCES','CANONICAL_LOG_MATERIAL','DISTINCT_EVIDENCE_MATERIAL','HUMAN_DECISION_REFERENCE_ROLES','GOVERNED_TEMPORAL_SOURCES','BOUND_LATER_MATERIAL','CANONICAL_STORAGE_ACCOUNTABILITY'].includes(epoch);
const governedCommandIdsForEpoch=epoch=>[...baseGovernedCommandIds.slice(0,5),'e-plus-evaluator',...baseGovernedCommandIds.slice(5),...(hasController(epoch)?['gate-2-controller','gate-2-controller-json','gate-2-controller-markdown']:[])];
const commandIdsForEpoch=epoch=>[...operationCommandIds,...governedCommandIdsForEpoch(epoch)];
const errorCode=(action,code)=>assert.throws(action,error=>error instanceof CIEvidenceError&&error.code===code);
const rejectCode=async(action,code)=>assert.rejects(action,error=>error instanceof CIEvidenceError&&error.code===code);
function withTemp(action){const root=fs.mkdtempSync(path.join(os.tmpdir(),'janus-ci-evidence-test-'));try{return action(root);}finally{fs.rmSync(root,{recursive:true,force:true});assert.equal(fs.existsSync(root),false);}}
async function withTempAsync(action){const root=fs.mkdtempSync(path.join(os.tmpdir(),'janus-ci-evidence-test-'));try{return await action(root);}finally{fs.rmSync(root,{recursive:true,force:true});assert.equal(fs.existsSync(root),false);}}
function tap(count,changes=[]){const lines=['TAP version 13'];for(let i=1;i<=count;i++)lines.push(`# Subtest: case-${i}`,`ok ${i} - case-${i}`);lines.push(`1..${count}`,`# tests ${count}`,`# pass ${count}`,'# fail 0','# cancelled 0','# skipped 0','# todo 0','# duration_ms 1');for(const[find,replacement]of changes){const index=lines.indexOf(find);if(index>=0)lines[index]=replacement;else lines.push(replacement);}return lines.join('\n')+'\n';}
function baseline(expected={statefully_complete_requirements:35,stateful_projection_requirements:7}){const stateful=expected.statefully_complete_requirements,projections=expected.stateful_projection_requirements,structural=expected.baseline_counts?.structurally_complete_requirements??20,schemaProjections=expected.baseline_counts?.schema_projection_covered_requirements??10,total=structural+stateful;return{baseline_classification:'EXPECTED_INCOMPLETE',catalog_id:'JN-CORE-LITE-0_2-REQUIREMENTS-001',core_commit:'8aae702a1bb11032f86a8a32e164e3a68fc961da',core_sha256:'709279f32abe18d792c68299b080c349e1ed0c45780775581aacf32484e78b0b',atomic_requirements_total:156,structurally_complete_requirements:structural,statefully_complete_requirements:stateful,requirement_complete_total:total,schema_projection_covered_requirements:schemaProjections,stateful_projection_covered_requirements:projections,derived_not_implemented_requirements:156-total-schemaProjections-projections,technical_verdict:'NOT_EVALUATED',conformance_claimed:false};}
function tapSummary(count=1){return{plan:count,counts:{tests:count,pass:count,fail:0,cancelled:0,skipped:0,todo:0},tests:Array.from({length:count},(_,index)=>({status:'ok',ordinal:index+1,name:`case-${index+1}`}))};}
function npmLsValue(rootPath){return{name:'janus-core-conformance',version:'0.0.0',...(rootPath?{path:rootPath}:{}),dependencies:{ajv:{version:'8.20.0',resolved:'https://registry.npmjs.org/ajv',dependencies:{'fast-deep-equal':{version:'3.1.3'},'fast-uri':{version:'3.1.9'},'json-schema-traverse':{version:'1.0.0'},'require-from-string':{version:'2.0.2'}}}}};}
function dependencyArchive(root,{versions={},scripts={}}={}){const base=path.join(root,'tools/core-conformance'),packages={ajv:'8.20.0','fast-deep-equal':'3.1.3','fast-uri':'3.1.9','json-schema-traverse':'1.0.0','require-from-string':'2.0.2'};fs.mkdirSync(base,{recursive:true});fs.writeFileSync(path.join(base,'package-lock.json'),JSON.stringify({lockfileVersion:3}));for(const[name,version]of Object.entries(packages)){const dir=path.join(base,'node_modules',name);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'package.json'),JSON.stringify({name,version:versions[name]||version,...(scripts[name]?{scripts:scripts[name]}:{})}));}}
function epochForPaths(paths){if(samePaths(paths,OMISSION_CORRECTION_PATHS))return'OMISSION_EVIDENCE_CORRECTION';if(samePaths(paths,D035_CONTENT_PATHS))return'D035_PRIOR_ACT';return (samePaths(paths,CANONICAL_STORAGE_ACCOUNTABILITY_CONTENT_PATHS)||samePaths(paths,CITATION_ANCHOR_CONTENT_PATHS))?'CANONICAL_STORAGE_ACCOUNTABILITY':samePaths(paths,BOUND_LATER_MATERIAL_CONTENT_PATHS)?'BOUND_LATER_MATERIAL':samePaths(paths,GOVERNED_TEMPORAL_SOURCES_CONTENT_PATHS)?'GOVERNED_TEMPORAL_SOURCES':samePaths(paths,HUMAN_DECISION_REFERENCE_ROLES_CONTENT_PATHS)?'HUMAN_DECISION_REFERENCE_ROLES':samePaths(paths,DISTINCT_EVIDENCE_MATERIAL_CONTENT_PATHS)?'DISTINCT_EVIDENCE_MATERIAL':samePaths(paths,CANONICAL_LOG_MATERIAL_CONTENT_PATHS)?'CANONICAL_LOG_MATERIAL':samePaths(paths,BOUND_E_MINUS_REFERENCES_CONTENT_PATHS)?'BOUND_E_MINUS_REFERENCES':samePaths(paths,VERSIONED_E_MINUS_EXPECTATION_CONTENT_PATHS)?'VERSIONED_E_MINUS_EXPECTATION':samePaths(paths,DETERMINISTIC_E_MINUS_SCOPE_CONTENT_PATHS)?'DETERMINISTIC_E_MINUS_SCOPE':samePaths(paths,CANONICAL_RECORD_ROUTING_CONTENT_PATHS)?'CANONICAL_RECORD_ROUTING':samePaths(paths,GOVERNANCE_EVIDENCE_FLOW_CONTENT_PATHS)?'GOVERNANCE_EVIDENCE_FLOW':samePaths(paths,CANONICAL_OMISSION_CONTENT_PATHS)?'CANONICAL_OMISSION_EVIDENCE':samePaths(paths,REEVALUATION_CONTENT_PATHS)?'DETERMINISTIC_REEVALUATION':samePaths(paths,COMPACTION_CONTENT_PATHS)?'CANONICAL_LOG_COMPACTION':samePaths(paths,L019_A01_CONTENT_PATHS)?'L019_A01_DUE_SOURCE':samePaths(paths,D091_STATEFUL_CONTENT_PATHS)?'D091_STATEFUL':samePaths(paths,D084_STRUCTURAL_CONTENT_PATHS)?'D084_STRUCTURAL':samePaths(paths,GATE_2_CONTROLLER_CONTENT_PATHS)?'GATE_2_CONTROLLER':samePaths(paths,D077_SINGLETON_CONTENT_PATHS)?'D077_SINGLETON':samePaths(paths,D053_SINGLETON_CONTENT_PATHS)?'D053_SINGLETON':samePaths(paths,BOUNDED_CONSTITUTIVE_CONTENT_PATHS)?'D092_D095_009':samePaths(paths,E_PLUS_CONSTITUTIVE_CONTENT_PATHS)?'E_PLUS_006':'D053_SINGLETON';}
function envelope(paths=CI_MAINTENANCE_PATHS,contentEpoch=epochForPaths(paths)){const ordered=[...paths].sort((a,b)=>Buffer.from(a).compare(Buffer.from(b))),raw=Buffer.concat(ordered.flatMap(value=>[Buffer.from(value),Buffer.from([0])]));return{schema_version:'janus-ci-change-envelope-v3',content_epoch:contentEpoch,profile:classifyChangedPaths(paths),parent:'a'.repeat(40),commit:'b'.repeat(40),changed_path_count:ordered.length,changed_paths_sha256:sha256(raw),changed_paths:ordered};}
const sortObject=value=>Array.isArray(value)?value.map(sortObject):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,sortObject(value[key])])):value;
const stableObject=value=>JSON.stringify(sortObject(value),null,2)+'\n';
// Replay the committed Gate 2 epoch with its original inventory and scenario IDs.
const readHistoricalInputs=()=>JSON.parse(fs.readFileSync(
 new URL('fixtures/gate-2-canonical-storage-accountability.json',import.meta.url),'utf8'));
const readControllerCatalog=()=>({requirements:readHistoricalInputs().requirements});
const d084RequirementId='JN-CORE-0_2-REQ-D084';
const d084Refs={
 schema_refs:['https://janus.invalid/conformance/core-lite-v0.2/omission-detected.schema.json'],
 positive_fixture_refs:['omission-detected-valid-minimal'],
 negative_fixture_refs:['omission-detected-occurred-at-forbidden'],
 test_refs:['tools/core-conformance/test/schema-foundation.test.mjs#D084-only-own-time'],
};
function setD084ControllerEpoch(catalog,prospective){
 const requirement=catalog.requirements.find(item=>item.requirement_id===d084RequirementId);
 assert.ok(requirement,'D084 fixture requirement missing');
 requirement.coverage_markers=prospective?['STRUCTURAL_SCHEMA_COVERED','REQUIREMENT_COMPLETE']:[];
 for(const [field,refs] of Object.entries(d084Refs))requirement[field]=prospective?[...refs]:[];
}
const d091Scenario='prevent-supersession-by-later-satisfying-action';
const d091Test='tools/core-conformance/test/stateful-history-reference.test.mjs#D091-later-satisfying-action';
function setD091ControllerEpoch(catalog,prospective){
 const requirement=catalog.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D091');
 requirement.coverage_markers=prospective?['STATEFUL_SCENARIO_COVERED','REQUIREMENT_COMPLETE']:[];
 for(const field of ['stateful_positive_scenario_refs','stateful_negative_scenario_refs'])requirement[field]=prospective?[d091Scenario]:[];
 for(const field of ['test_refs','stateful_test_refs'])requirement[field]=prospective?[d091Test]:[];
}
const l019Scenario='reject-due-source-incomplete-at-cutoff';
const l019Test='tools/core-conformance/test/e-minus-evaluator.test.mjs#L019-A01-consulted-due-source';
function setL019ControllerEpoch(catalog,prospective){
 const requirement=catalog.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-L019-A01');
 requirement.coverage_markers=prospective?['STATEFUL_SCENARIO_COVERED','REQUIREMENT_COMPLETE']:['STATEFUL_PROJECTION_COVERED'];
 if(prospective){
  requirement.test_refs=[l019Test];
  requirement.stateful_test_refs=[l019Test,'tools/core-conformance/test/stateful-history-reference.test.mjs#scenario-bundle'];
  requirement.stateful_positive_scenario_refs=['accept-fully-qualified-omission'];
  requirement.stateful_negative_scenario_refs=['reject-due-status-indeterminate',l019Scenario];
 }
}
const auditWriterIds=["JN-CORE-0_2-REQ-L015-A01", "JN-CORE-0_2-REQ-L016-A01"];
const auditWriterScenarios=["enforce-authorized-audit-writer-route", "reject-audit-writer-direct-bypass"];
const auditWriterTests=["tools/core-conformance/test/stateful-history-reference.test.mjs#L015-A01-authorized-audit-writer", "tools/core-conformance/test/stateful-history-reference.test.mjs#L016-A01-no-direct-audit-writer-bypass"];
function setAuditWriterControllerEpoch(catalog,prospective){
 for(const [index,id] of auditWriterIds.entries()){
  const item=catalog.requirements.find(record=>record.requirement_id===id);
  item.coverage_markers=prospective?['STATEFUL_SCENARIO_COVERED','REQUIREMENT_COMPLETE']:['STATEFUL_PROJECTION_COVERED'];
  if(prospective){
   item.stateful_positive_scenario_refs=[auditWriterScenarios[index]];
   item.stateful_negative_scenario_refs=[auditWriterScenarios[index]];
   item.test_refs=[auditWriterTests[index]];
   item.stateful_test_refs=[auditWriterTests[index]];
  }
 }
}
const compactionIds=["JN-CORE-0_2-REQ-L003-A04", "JN-CORE-0_2-REQ-D017", "JN-CORE-0_2-REQ-D018"];
const compactionScenarios=["compaction-preserves-canonical-identity", "compaction-preserves-ordered-history", "verify-compact-history-against-captured-anchor"];
const compactionTests=["tools/core-conformance/test/stateful-history-reference.test.mjs#L003-A04-identity-under-compaction", "tools/core-conformance/test/stateful-history-reference.test.mjs#D017-equivalent-append-only-compaction", "tools/core-conformance/test/stateful-history-reference.test.mjs#D018-independent-compaction-review"];
function setCompactionControllerEpoch(catalog,prospective){
 for(const [index,id] of compactionIds.entries()){
  const item=catalog.requirements.find(record=>record.requirement_id===id);
  item.coverage_markers=prospective?['STATEFUL_SCENARIO_COVERED','REQUIREMENT_COMPLETE']:[];
  if(prospective){
   item.stateful_positive_scenario_refs=[compactionScenarios[index]];
   item.stateful_negative_scenario_refs=[compactionScenarios[index]];
   item.test_refs=[compactionTests[index]];
   item.stateful_test_refs=[compactionTests[index]];
  }
 }
}
const reevaluationIds=["JN-CORE-0_2-REQ-L017-A01", "JN-CORE-0_2-REQ-D060", "JN-CORE-0_2-REQ-D061"];
const reevaluationScenarios=["derive-view-without-mutating-history", "record-only-emitted-canonical-reevaluation-event", "reevaluation-changes-view-without-canonical-event"];
const reevaluationTests=["tools/core-conformance/test/stateful-history-reference.test.mjs#L017-A01-view-never-mutates-history", "tools/core-conformance/test/stateful-history-reference.test.mjs#D060-reevaluation-only-emitted-canonical-type", "tools/core-conformance/test/stateful-history-reference.test.mjs#D061-reevaluation-is-not-itself-canonical"];
function setReevaluationControllerEpoch(catalog,prospective){
 for(const [index,id] of reevaluationIds.entries()){
  const item=catalog.requirements.find(record=>record.requirement_id===id);
  item.coverage_markers=prospective?['STATEFUL_SCENARIO_COVERED','REQUIREMENT_COMPLETE']:[];
  if(prospective){
   item.stateful_positive_scenario_refs=[reevaluationScenarios[index]];
   item.stateful_negative_scenario_refs=[reevaluationScenarios[index]];
   item.test_refs=[reevaluationTests[index]];
   item.stateful_test_refs=[reevaluationTests[index]];
  }
 }
}
const canonicalOmissionIds=["JN-CORE-0_2-REQ-D025", "JN-CORE-0_2-REQ-D076", "JN-CORE-0_2-REQ-D079"];
const canonicalOmissionScenarios=["derive-e-minus-from-canonical-absence", "interpret-considered-records-from-schema-log", "record-the-material-e-minus-instance"];
const canonicalOmissionTests=["tools/core-conformance/test/stateful-history-reference.test.mjs#D025-canonical-absence-evidence", "tools/core-conformance/test/stateful-history-reference.test.mjs#D076-canonical-schema-interpretation", "tools/core-conformance/test/stateful-history-reference.test.mjs#D079-record-material-e-minus"];
function setCanonicalOmissionControllerEpoch(catalog,prospective){
 for(const [index,id] of canonicalOmissionIds.entries()){
  const item=catalog.requirements.find(record=>record.requirement_id===id);
  item.coverage_markers=prospective?['STATEFUL_SCENARIO_COVERED','REQUIREMENT_COMPLETE']:['STATEFUL_PROJECTION_COVERED'];
  if(prospective){
   item.stateful_positive_scenario_refs=[canonicalOmissionScenarios[index]];
   item.stateful_negative_scenario_refs=[canonicalOmissionScenarios[index]];
   item.test_refs=[canonicalOmissionTests[index]];
   item.stateful_test_refs=[canonicalOmissionTests[index]];
  }
 }
}
const governanceEvidenceIds=["JN-CORE-0_2-REQ-D080", "JN-CORE-0_2-REQ-D090", "JN-CORE-0_2-REQ-D100", "JN-CORE-0_2-REQ-D102"];
const governanceEvidenceScenarios=["record-only-qualified-canonical-omission", "reflect-later-evidence-in-rebuilt-omission-view", "support-only-the-e-minus-bound-claim", "evaluate-evidence-through-bound-governance-flows"];
const governanceEvidenceTests=["tools/core-conformance/test/stateful-history-reference.test.mjs#D080-qualification-before-canonical-record", "tools/core-conformance/test/stateful-history-reference.test.mjs#D090-later-evidence-only-in-view", "tools/core-conformance/test/stateful-history-reference.test.mjs#D100-support-by-verified-omission", "tools/core-conformance/test/stateful-history-reference.test.mjs#D102-governed-e-plus-and-e-minus"];
function setGovernanceEvidenceControllerEpoch(catalog,prospective){
 for(const [index,id] of governanceEvidenceIds.entries()){
  const item=catalog.requirements.find(record=>record.requirement_id===id);
  item.coverage_markers=prospective?['STATEFUL_SCENARIO_COVERED','REQUIREMENT_COMPLETE']:[];
  if(prospective){
   item.stateful_positive_scenario_refs=[governanceEvidenceScenarios[index]];
   item.stateful_negative_scenario_refs=[governanceEvidenceScenarios[index]];
   item.test_refs=[governanceEvidenceTests[index]];
   item.stateful_test_refs=[governanceEvidenceTests[index]];
  }
 }
}
const recordRoutingIds=["JN-CORE-0_2-REQ-L007-A01", "JN-CORE-0_2-REQ-L007-A02", "JN-CORE-0_2-REQ-L007-A03", "JN-CORE-0_2-REQ-D021", "JN-CORE-0_2-REQ-D022"];
const recordRoutingScenarios=["route-later-interpretation-through-human-decision", "route-later-authorization-through-human-decision", "route-later-declaration-through-human-decision", "route-domain-activity-to-management-log", "route-governance-results-to-audit-log"];
const recordRoutingTests=["tools/core-conformance/test/stateful-history-reference.test.mjs#L007-A01-interpretation-through-human-decision", "tools/core-conformance/test/stateful-history-reference.test.mjs#L007-A02-authorization-through-human-decision", "tools/core-conformance/test/stateful-history-reference.test.mjs#L007-A03-declaration-through-human-decision", "tools/core-conformance/test/stateful-history-reference.test.mjs#D021-domain-activity-to-management-log", "tools/core-conformance/test/stateful-history-reference.test.mjs#D022-evaluations-and-findings-to-audit-log"];
function setRecordRoutingControllerEpoch(catalog,prospective){
 for(const [index,id] of recordRoutingIds.entries()){
  const item=catalog.requirements.find(record=>record.requirement_id===id);
  item.coverage_markers=prospective?['STATEFUL_SCENARIO_COVERED','REQUIREMENT_COMPLETE']:[];
  if(prospective){
   item.stateful_positive_scenario_refs=[recordRoutingScenarios[index]];
   item.stateful_negative_scenario_refs=[recordRoutingScenarios[index]];
   item.test_refs=[recordRoutingTests[index]];
   item.stateful_test_refs=[recordRoutingTests[index]];
  }
 }
}
const deterministicScopeIds=["JN-CORE-0_2-REQ-D069", "JN-CORE-0_2-REQ-D070", "JN-CORE-0_2-REQ-D071", "JN-CORE-0_2-REQ-D072", "JN-CORE-0_2-REQ-D073"];
const deterministicScopeFields=["sources", "subject", "filters", "window", "cutoff"];
const deterministicScopeTests=["tools/core-conformance/test/e-minus-evaluator.test.mjs#D069-deterministic-scope-sources", "tools/core-conformance/test/e-minus-evaluator.test.mjs#D070-deterministic-scope-subject", "tools/core-conformance/test/e-minus-evaluator.test.mjs#D071-deterministic-scope-filters", "tools/core-conformance/test/e-minus-evaluator.test.mjs#D072-deterministic-scope-window", "tools/core-conformance/test/e-minus-evaluator.test.mjs#D073-deterministic-scope-cutoff"];
function setDeterministicScopeControllerEpoch(catalog,prospective){
 for(const [i,id] of deterministicScopeIds.entries()){
  const item=catalog.requirements.find(row=>row.requirement_id===id);
  item.coverage_markers=prospective?['STRUCTURAL_SCHEMA_COVERED','REQUIREMENT_COMPLETE']:['PROJECTION_COVERED'];
  item.schema_refs=['https://janus.invalid/conformance/core-lite-v0.2/search-scope.schema.json'];
  item.positive_fixture_refs=['search-scope-valid-complete'];
  item.negative_fixture_refs=['search-scope-missing-'+deterministicScopeFields[i]];
  item.test_refs=['tools/core-conformance/test/schema-foundation.test.mjs#fixture-contract'];
  if(prospective){
   item.schema_refs.push('https://janus.invalid/conformance/core-lite-v0.2/deterministic-search-scope.schema.json');
   item.positive_fixture_refs.push('deterministic-search-scope-valid');
   item.negative_fixture_refs.push('deterministic-search-scope-missing-'+deterministicScopeFields[i]);
   item.test_refs.push(deterministicScopeTests[i],'tools/core-conformance/test/schema-foundation.test.mjs#deterministic-scope-field-guards');
  }
 }
}
const versionedExpectationEvidence=[["JN-CORE-0_2-REQ-D066",{"coverage_markers":["PROJECTION_COVERED"],"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/expectation.schema.json"],"positive_fixture_refs":["expectation-valid-due-time-only"],"negative_fixture_refs":["expectation-missing-provenance"],"test_refs":["tools/core-conformance/test/schema-foundation.test.mjs#fixture-contract"]},{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/versioned-e-minus-expectation.schema.json"],"positive_fixture_refs":["versioned-e-minus-expectation-valid"],"negative_fixture_refs":["versioned-e-minus-expectation-missing-provenance"],"test_refs":["tools/core-conformance/test/e-minus-evaluator.test.mjs#D066-versioned-expectation-provenance","tools/core-conformance/test/schema-foundation.test.mjs#versioned-expectation-field-guards"]}],["JN-CORE-0_2-REQ-D067",{"coverage_markers":["PROJECTION_COVERED"],"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/expectation.schema.json"],"positive_fixture_refs":["expectation-valid-due-time-only"],"negative_fixture_refs":["expectation-missing-temporal-applicability"],"test_refs":["tools/core-conformance/test/schema-foundation.test.mjs#fixture-contract"]},{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/versioned-e-minus-expectation.schema.json"],"positive_fixture_refs":["versioned-e-minus-expectation-valid"],"negative_fixture_refs":["versioned-e-minus-expectation-missing-applicability"],"test_refs":["tools/core-conformance/test/e-minus-evaluator.test.mjs#D067-versioned-expectation-applicability","tools/core-conformance/test/schema-foundation.test.mjs#versioned-expectation-field-guards"]}],["JN-CORE-0_2-REQ-D068",{"coverage_markers":["PROJECTION_COVERED"],"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/expectation.schema.json"],"positive_fixture_refs":["expectation-valid-due-time-only","expectation-valid-due-condition-only","expectation-valid-both-due-triggers"],"negative_fixture_refs":["expectation-missing-both-due-triggers"],"test_refs":["tools/core-conformance/test/schema-foundation.test.mjs#fixture-contract"]},{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/versioned-e-minus-expectation.schema.json"],"positive_fixture_refs":["versioned-e-minus-expectation-valid"],"negative_fixture_refs":["versioned-e-minus-expectation-missing-due"],"test_refs":["tools/core-conformance/test/e-minus-evaluator.test.mjs#D068-versioned-expectation-due","tools/core-conformance/test/schema-foundation.test.mjs#versioned-expectation-field-guards"]}]];
function setVersionedExpectationControllerEpoch(catalog,prospective){
 for(const [id,prior,added] of versionedExpectationEvidence){
  const item=catalog.requirements.find(row=>row.requirement_id===id);
  for(const [key,values] of Object.entries(prior))item[key]=prospective?[...values,...(added[key]??[])]:[...values];
  if(prospective)item.coverage_markers=['STRUCTURAL_SCHEMA_COVERED','REQUIREMENT_COMPLETE'];
 }
}
const boundReferenceEvidence=[["JN-CORE-0_2-REQ-D074",{"coverage_markers":["PROJECTION_COVERED"],"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/search-scope.schema.json"],"positive_fixture_refs":["search-scope-valid-complete"],"negative_fixture_refs":["search-scope-missing-evaluation-procedure-identity"],"test_refs":["tools/core-conformance/test/schema-foundation.test.mjs#fixture-contract"]},{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/deterministic-search-scope.schema.json"],"positive_fixture_refs":["deterministic-search-scope-valid"],"negative_fixture_refs":["deterministic-search-scope-missing-procedure"],"test_refs":["tools/core-conformance/test/e-minus-evaluator.test.mjs#D074-resolved-scope-procedure","tools/core-conformance/test/schema-foundation.test.mjs#deterministic-scope-field-guards"]}],["JN-CORE-0_2-REQ-D075",{"coverage_markers":["PROJECTION_COVERED"],"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/search-scope.schema.json"],"positive_fixture_refs":["search-scope-valid-complete"],"negative_fixture_refs":["search-scope-missing-evaluation-procedure-version"],"test_refs":["tools/core-conformance/test/schema-foundation.test.mjs#fixture-contract"]},{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/deterministic-search-scope.schema.json"],"positive_fixture_refs":["deterministic-search-scope-valid"],"negative_fixture_refs":["deterministic-search-scope-missing-procedure-version"],"test_refs":["tools/core-conformance/test/e-minus-evaluator.test.mjs#D075-resolved-scope-procedure-version","tools/core-conformance/test/schema-foundation.test.mjs#deterministic-scope-field-guards"]}],["JN-CORE-0_2-REQ-D081",{"coverage_markers":[],"schema_refs":[],"positive_fixture_refs":[],"negative_fixture_refs":[],"test_refs":[]},{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/qualified-omission-references.schema.json"],"positive_fixture_refs":["qualified-omission-references-valid"],"negative_fixture_refs":["qualified-omission-references-missing-expectation-version"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D081-omission-binds-evaluated-expectation-version","tools/core-conformance/test/schema-foundation.test.mjs#qualified-omission-reference-field-guards"]}],["JN-CORE-0_2-REQ-D082",{"coverage_markers":[],"schema_refs":[],"positive_fixture_refs":[],"negative_fixture_refs":[],"test_refs":[]},{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/qualified-omission-references.schema.json"],"positive_fixture_refs":["qualified-omission-references-valid"],"negative_fixture_refs":["qualified-omission-references-missing-scope-version","qualified-omission-references-missing-cutoff"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D082-omission-binds-evaluated-scope-cutoff","tools/core-conformance/test/schema-foundation.test.mjs#qualified-omission-reference-field-guards"]}]];
function setBoundReferenceControllerEpoch(catalog,prospective){
 for(const [id,prior,added] of boundReferenceEvidence){
  const item=catalog.requirements.find(row=>row.requirement_id===id);
  for(const [key,values] of Object.entries(prior))item[key]=prospective?[...values,...(added[key]??[])]:[...values];
  if(prospective)item.coverage_markers=['STRUCTURAL_SCHEMA_COVERED','REQUIREMENT_COMPLETE'];
 }
}
const canonicalLogMaterialEvidence=[["JN-CORE-0_2-REQ-D011",{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/management-inventory-record.schema.json"],"positive_fixture_refs":["canonical-management-receipt-valid","canonical-management-adjustment-valid"],"negative_fixture_refs":["canonical-management-receipt-missing-material","canonical-management-adjustment-missing-material"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D011-management-log-domain-material","tools/core-conformance/test/schema-foundation.test.mjs#canonical-log-record-fields"]}],["JN-CORE-0_2-REQ-D012",{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/canonical-schema-record.schema.json"],"positive_fixture_refs":["canonical-schema-management-v1","canonical-schema-management-v2","canonical-schema-audit-v1","canonical-schema-audit-v2"],"negative_fixture_refs":["canonical-schema-missing-version"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D012-schema-log-versioned-interpretation","tools/core-conformance/test/schema-foundation.test.mjs#canonical-log-record-fields"]}],["JN-CORE-0_2-REQ-D013",{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/canonical-schema-record.schema.json"],"positive_fixture_refs":["canonical-schema-management-v1","canonical-schema-management-v2","canonical-schema-audit-v1","canonical-schema-audit-v2"],"negative_fixture_refs":["canonical-schema-missing-definition-field"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D013-schema-log-structural-definition","tools/core-conformance/test/schema-foundation.test.mjs#canonical-log-record-fields"]}],["JN-CORE-0_2-REQ-D015",{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/audit-finding-record.schema.json"],"positive_fixture_refs":["canonical-audit-finding-valid"],"negative_fixture_refs":["canonical-audit-finding-missing-material"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D015-audit-log-finding-material","tools/core-conformance/test/schema-foundation.test.mjs#canonical-log-record-fields"]}],["JN-CORE-0_2-REQ-D016",{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/qualified-omission-references.schema.json"],"positive_fixture_refs":["canonical-audit-governance-event-valid"],"negative_fixture_refs":["canonical-audit-governance-event-missing-material"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D016-audit-log-governance-event","tools/core-conformance/test/schema-foundation.test.mjs#canonical-log-record-fields"]}]];
function setCanonicalLogMaterialControllerEpoch(catalog,prospective){
 for(const [id,refs] of canonicalLogMaterialEvidence){
  const item=catalog.requirements.find(row=>row.requirement_id===id);
  for(const [key,values] of Object.entries(refs))item[key]=prospective?[...values]:[];
  item.coverage_markers=prospective?['STRUCTURAL_SCHEMA_COVERED','REQUIREMENT_COMPLETE']:[];
 }
}
const distinctEvidenceMaterialEvidence=[["JN-CORE-0_2-REQ-L008-A01",{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/recorded-e-plus-material.schema.json"],"positive_fixture_refs":["e-plus-recorded-material"],"negative_fixture_refs":["e-plus-replaced-by-absence"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#L008-A01-uses-recorded-E-plus-material","tools/core-conformance/test/schema-foundation.test.mjs#evidence-material-role-separation"]}],["JN-CORE-0_2-REQ-L008-A02",{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/derived-e-minus-material.schema.json"],"positive_fixture_refs":["e-minus-derived-material"],"negative_fixture_refs":["e-minus-replaced-by-recorded-artifact"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#L008-A02-uses-derived-E-minus-material","tools/core-conformance/test/schema-foundation.test.mjs#evidence-material-role-separation"]}]];
function setDistinctEvidenceMaterialControllerEpoch(catalog,prospective){
 for(const [id,refs] of distinctEvidenceMaterialEvidence){
  const item=catalog.requirements.find(row=>row.requirement_id===id);
  for(const [key,values] of Object.entries(refs))item[key]=prospective?[...values]:[];
  item.coverage_markers=prospective?['STRUCTURAL_SCHEMA_COVERED','REQUIREMENT_COMPLETE']:[];
 }
}
const humanDecisionRolesEvidence=[["JN-CORE-0_2-REQ-D041",{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/decision-role-review.schema.json"],"positive_fixture_refs":["decision-role-set"],"negative_fixture_refs":["decision-role-ordered-object-list"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D041-decision-role-review","tools/core-conformance/test/schema-foundation.test.mjs#decision-role-review-material"]}],["JN-CORE-0_2-REQ-D049",{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/decision-role-review.schema.json"],"positive_fixture_refs":["decision-role-evidence"],"negative_fixture_refs":["decision-role-evidence-with-domain-material"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D049-decision-role-review","tools/core-conformance/test/schema-foundation.test.mjs#decision-role-review-material"]}],["JN-CORE-0_2-REQ-D050",{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/decision-role-review.schema.json"],"positive_fixture_refs":["decision-role-domain"],"negative_fixture_refs":["decision-role-domain-with-schema-material"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D050-decision-role-review","tools/core-conformance/test/schema-foundation.test.mjs#decision-role-review-material"]}],["JN-CORE-0_2-REQ-D052",{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/decision-role-review.schema.json"],"positive_fixture_refs":["decision-role-interpretation"],"negative_fixture_refs":["decision-role-interpretation-with-evidence-material"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D052-decision-role-review","tools/core-conformance/test/schema-foundation.test.mjs#decision-role-review-material"]}]];
function setHumanDecisionRolesControllerEpoch(catalog,prospective){
 for(const [id,refs] of humanDecisionRolesEvidence){
  const item=catalog.requirements.find(row=>row.requirement_id===id);
  for(const [key,values] of Object.entries(refs))item[key]=prospective?[...values]:[];
  item.coverage_markers=prospective?['STRUCTURAL_SCHEMA_COVERED','REQUIREMENT_COMPLETE']:[];
 }
}
const governedTemporalSourcesEvidence=[["JN-CORE-0_2-REQ-D038",{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/timed-decision-record.schema.json"],"positive_fixture_refs":["bound-act-time"],"negative_fixture_refs":["bound-act-time-missing"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D038-temporal-source","tools/core-conformance/test/schema-foundation.test.mjs#governed-temporal-material"]}],["JN-CORE-0_2-REQ-D039",{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/timed-decision-record.schema.json"],"positive_fixture_refs":["writer-incorporation-time"],"negative_fixture_refs":["writer-incorporation-time-missing"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D039-temporal-source","tools/core-conformance/test/schema-foundation.test.mjs#governed-temporal-material"]}],["JN-CORE-0_2-REQ-D086",{"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/timed-search-observation.schema.json"],"positive_fixture_refs":["executed-search-time"],"negative_fixture_refs":["executed-search-time-missing"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D086-temporal-source","tools/core-conformance/test/schema-foundation.test.mjs#governed-temporal-material"]}]];
function setGovernedTemporalSourcesControllerEpoch(catalog,prospective){
 for(const [id,refs] of governedTemporalSourcesEvidence){
  const item=catalog.requirements.find(row=>row.requirement_id===id);
  for(const [key,values] of Object.entries(refs))item[key]=prospective?[...values]:[];
  item.coverage_markers=prospective?['STRUCTURAL_SCHEMA_COVERED','REQUIREMENT_COMPLETE']:[];
 }
}
const boundLaterMaterialScenarios=["independent-material-for-later-omission-evidence","independent-material-for-omission-correction","synthetic-decision-prior-exact-version"];
const boundLaterMaterialEvidence=[["JN-CORE-0_2-REQ-L021-A01",{"stateful_positive_scenario_refs":["independent-material-for-later-omission-evidence"],"stateful_negative_scenario_refs":["independent-material-for-later-omission-evidence"],"stateful_test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#L021-A01-material-evidence"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#L021-A01-material-evidence"]}],["JN-CORE-0_2-REQ-L021-A02",{"stateful_positive_scenario_refs":["independent-material-for-omission-correction"],"stateful_negative_scenario_refs":["independent-material-for-omission-correction"],"stateful_test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#L021-A02-material-evidence"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#L021-A02-material-evidence"]}],["JN-CORE-0_2-REQ-D058",{"stateful_positive_scenario_refs":["synthetic-decision-prior-exact-version"],"stateful_negative_scenario_refs":["synthetic-decision-prior-exact-version"],"stateful_test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D058-material-evidence"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D058-material-evidence"]}]];
function setBoundLaterMaterialControllerEpoch(catalog,prospective){
 for(const [id,refs] of boundLaterMaterialEvidence){
  const item=catalog.requirements.find(row=>row.requirement_id===id);
  for(const [key,values] of Object.entries(refs))item[key]=prospective?[...values]:[];
  item.coverage_markers=prospective?['STATEFUL_SCENARIO_COVERED','REQUIREMENT_COMPLETE']:[];
 }
}
const storageAccountabilityScenarios=["guarded-storage-roundtrip-with-live-log-routes"];
const storageAccountabilityEvidence=[["JN-CORE-0_2-REQ-D010",{"stateful_positive_scenario_refs":["guarded-storage-roundtrip-with-live-log-routes"],"stateful_negative_scenario_refs":["guarded-storage-roundtrip-with-live-log-routes"],"stateful_test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D010-profile-evidence"],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D010-profile-evidence"],"schema_refs":[],"positive_fixture_refs":[],"negative_fixture_refs":[]}],["JN-CORE-0_2-REQ-D014",{"stateful_positive_scenario_refs":[],"stateful_negative_scenario_refs":[],"stateful_test_refs":[],"test_refs":["tools/core-conformance/test/stateful-history-reference.test.mjs#D014-profile-evidence","tools/core-conformance/test/schema-foundation.test.mjs#accountability-material-link"],"schema_refs":["https://janus.invalid/conformance/core-lite-v0.2/accountability-record.schema.json"],"positive_fixture_refs":["accountability-bound-act"],"negative_fixture_refs":["accountability-missing-act-link"]}]];
function setStorageAccountabilityControllerEpoch(catalog,prospective){
 for(const [id,refs] of storageAccountabilityEvidence){
  const item=catalog.requirements.find(row=>row.requirement_id===id);
  for(const [key,values] of Object.entries(refs))item[key]=prospective?[...values]:[];
  item.coverage_markers=prospective?[refs.schema_refs.length?'STRUCTURAL_SCHEMA_COVERED':'STATEFUL_SCENARIO_COVERED','REQUIREMENT_COMPLETE']:[];
 }
}
function controllerDocument(epoch='GATE_2_CONTROLLER',activeCatalog=readControllerCatalog()){if(['D035_PRIOR_ACT','OMISSION_EVIDENCE_CORRECTION'].includes(epoch))epoch='CANONICAL_STORAGE_ACCOUNTABILITY';const catalog=structuredClone(activeCatalog),partitionNames=['CONSTITUTIVE_COMPLETE','FRAMEWORK_PROFILE_REQUIRED','HUMAN_AND_FRAMEWORK_PENDING','HUMAN_REVIEW_PENDING','NON_GATING_CAPABILITY','TECHNICAL_AND_HUMAN_REVIEW_PENDING','TECHNICAL_NONCONSTITUTIVE_PROJECTION','TECHNICAL_NOT_IMPLEMENTED'],partitions=Object.fromEntries(partitionNames.map(name=>[name,[]])),classify=item=>{const classes=new Set(item.verification_classes),markers=new Set(item.coverage_markers);if(classes.has('NON_GATING_CAPABILITY'))return'NON_GATING_CAPABILITY';if(markers.has('REQUIREMENT_COMPLETE'))return'CONSTITUTIVE_COMPLETE';if(classes.has('HUMAN_REVIEW')&&classes.has('FRAMEWORK_PROFILE_REQUIRED'))return'HUMAN_AND_FRAMEWORK_PENDING';if(classes.has('HUMAN_REVIEW')&&(classes.has('SCHEMA')||classes.has('STATEFUL')))return'TECHNICAL_AND_HUMAN_REVIEW_PENDING';if(classes.has('HUMAN_REVIEW'))return'HUMAN_REVIEW_PENDING';if(classes.has('FRAMEWORK_PROFILE_REQUIRED'))return'FRAMEWORK_PROFILE_REQUIRED';if(markers.has('PROJECTION_COVERED')||markers.has('STATEFUL_PROJECTION_COVERED'))return'TECHNICAL_NONCONSTITUTIVE_PROJECTION';return'TECHNICAL_NOT_IMPLEMENTED';};const storageAccountability=epoch==='CANONICAL_STORAGE_ACCOUNTABILITY',boundLaterMaterial=storageAccountability||epoch==='BOUND_LATER_MATERIAL',governedTemporalSources=boundLaterMaterial||epoch==='GOVERNED_TEMPORAL_SOURCES',humanDecisionRoles=governedTemporalSources||epoch==='HUMAN_DECISION_REFERENCE_ROLES',distinctEvidenceMaterial=humanDecisionRoles||epoch==='DISTINCT_EVIDENCE_MATERIAL',canonicalLogMaterial=distinctEvidenceMaterial||epoch==='CANONICAL_LOG_MATERIAL',boundReferences=canonicalLogMaterial||epoch==='BOUND_E_MINUS_REFERENCES',versionedExpectation=boundReferences||epoch==='VERSIONED_E_MINUS_EXPECTATION',deterministicScope=versionedExpectation||epoch==='DETERMINISTIC_E_MINUS_SCOPE',recordRouting=deterministicScope||epoch==='CANONICAL_RECORD_ROUTING',governanceEvidence=recordRouting||epoch==='GOVERNANCE_EVIDENCE_FLOW',canonicalOmission=governanceEvidence||epoch==='CANONICAL_OMISSION_EVIDENCE',reevaluation=canonicalOmission||epoch==='DETERMINISTIC_REEVALUATION',compaction=reevaluation||epoch==='CANONICAL_LOG_COMPACTION',auditWriter=compaction||epoch==='AUDIT_WRITER_AUTHORITY',l019=auditWriter||epoch==='L019_A01_DUE_SOURCE',d091=l019||epoch==='D091_STATEFUL',prospective=d091||epoch==='D084_STRUCTURAL',complete=storageAccountability?126:boundLaterMaterial?124:governedTemporalSources?121:humanDecisionRoles?118:distinctEvidenceMaterial?114:canonicalLogMaterial?112:boundReferences?107:versionedExpectation?103:deterministicScope?100:recordRouting?95:governanceEvidence?90:canonicalOmission?86:reevaluation?83:compaction?80:auditWriter?77:l019?75:d091?74:prospective?73:72,schemaProjections=boundReferences?0:versionedExpectation?2:deterministicScope?5:10,statefulProjections=canonicalOmission?0:auditWriter?3:l019?5:6,technicalNotImplemented=storageAccountability?0:boundLaterMaterial?2:governedTemporalSources?5:humanDecisionRoles?8:distinctEvidenceMaterial?12:canonicalLogMaterial?14:boundReferences?19:recordRouting?21:governanceEvidence?26:reevaluation?30:compaction?33:d091?36:110-complete;
 setD084ControllerEpoch(catalog,prospective);
 setD091ControllerEpoch(catalog,d091);
 setL019ControllerEpoch(catalog,l019);
 setAuditWriterControllerEpoch(catalog,auditWriter);
 setCompactionControllerEpoch(catalog,compaction);
 setReevaluationControllerEpoch(catalog,reevaluation);
 setCanonicalOmissionControllerEpoch(catalog,canonicalOmission);
 setGovernanceEvidenceControllerEpoch(catalog,governanceEvidence);
 setRecordRoutingControllerEpoch(catalog,recordRouting);
 setDeterministicScopeControllerEpoch(catalog,deterministicScope);
 setVersionedExpectationControllerEpoch(catalog,versionedExpectation);
 setBoundReferenceControllerEpoch(catalog,boundReferences);
 setCanonicalLogMaterialControllerEpoch(catalog,canonicalLogMaterial);
 setDistinctEvidenceMaterialControllerEpoch(catalog,distinctEvidenceMaterial);
 setHumanDecisionRolesControllerEpoch(catalog,humanDecisionRoles);
 setGovernedTemporalSourcesControllerEpoch(catalog,governedTemporalSources);
 setBoundLaterMaterialControllerEpoch(catalog,boundLaterMaterial);
 setStorageAccountabilityControllerEpoch(catalog,storageAccountability);
 for(const item of catalog.requirements)partitions[classify(item)].push(item.requirement_id);for(const ids of Object.values(partitions))ids.sort();const byId=new Map(catalog.requirements.map(item=>[item.requirement_id,item])),refFields=['negative_fixture_refs','positive_fixture_refs','schema_refs','stateful_negative_scenario_refs','stateful_positive_scenario_refs','stateful_test_refs','test_refs'],evidence=partitions.CONSTITUTIVE_COMPLETE.map(requirement_id=>{const item=byId.get(requirement_id),refs=Object.fromEntries(refFields.map(field=>[field,[...item[field]].sort()]));return{kind:item.coverage_markers.includes('STRUCTURAL_SCHEMA_COVERED')?'SCHEMA':'STATEFUL',refs,requirement_id,resolved:true};}),model={schema_version:'janus-gate-2-controller-model-v1',source_identity_sha256:storageAccountability?'b45d7f86335844e97c99f4adac01959294c93844b1a5ac99aed15d9d4da4c5ed':boundLaterMaterial?'8491150de43516a98702b01fa05f28c8dc3720c4c33d9b2023258cac4bf999ad':governedTemporalSources?'068dc85145bc8524a9816127d7f5f64249754bb23f41b35e6532dc89984e2384':humanDecisionRoles?'07946935fbafabead79577b264f6e23498443ae002dad236213f4c29c5dbe84d':distinctEvidenceMaterial?'78280e11139862e0560ac0244419e459c5a6b1e96e1f2340e3550eab64bb08a3':canonicalLogMaterial?'33676384a4353b4d4ccfa41fcd4666d3b3eaf0daea5f7e934279697a0672816b':boundReferences?'bd913e8ea45b81eccd4d752c77204b7fa57aede9cf7bcee1bd6a68ed8e898db9':versionedExpectation?'40a083f9df99a1188cfda1e24f7097e42be8d55da0a98095ed8a69ae8b32042e':deterministicScope?'1bc0d7d4ff72609e4449934820ab122b4d9d83a7bc4ec0ee1f62e3ff6529726d':recordRouting?'b68c29c1405916aabd5e49c498a71984999d93b828ce26df635f78224fef3f43':governanceEvidence?'0799df9df2803a456b27f8b2affd285213604e1616c115f958df6c41c25ef77e':canonicalOmission?'97cd5ae123d52a677637fa90fbb2aafbac94ed38333de2fb8856b7b5c5f3d45f':reevaluation?'64fe5e3554f17f3fb8fd00a87bcf65c7bc20cbfc8669d7eab3f956993f632f47':compaction?'7b82c6ecc84639fd6e8072dfe67facea1c3688013fe0cd3c50b4daa1b71c2bd2':auditWriter?'ce0bde92278bb74a54637fa0453a12d9171f491c74c076057f17f2686f0b01ee':l019?'87ccc56bc4c9a5e7e6ba4dbf3e9d890fab1ae60145df3fa15d2d1dae7baf9f61':d091?'012e40da369f2e955dc8f4ea6e7d4759c46720847965307f5f1a07cdbbf38f3d':prospective?'cf69e8ecdd294407b862dd22052255157bb03e9e5b66398d85cf6ed9dfcda82c':'a937a3e39ead4f6c55dd0b738239ae25ef700470ce7399f127f04ac3e406d593',assessment:'CORE_V0_2_TECHNICALLY_INCOMPLETE',claim_ceiling:'DERIVED_READ_ONLY_OBSERVER_PASS_NOT_CONFORMANCE',counts:{complete,human_and_framework_pending:5,human_review_pending:22,mandatory:154,mandatory_incomplete:154-complete,non_gating:2,not_implemented:156-complete-schemaProjections-statefulProjections,schema_projections:schemaProjections,stateful_complete:storageAccountability?78:boundLaterMaterial?77:recordRouting?74:governanceEvidence?69:canonicalOmission?65:reevaluation?62:compaction?59:auditWriter?56:l019?54:d091?53:52,stateful_projections:statefulProjections,structural_complete:storageAccountability?48:governedTemporalSources?47:humanDecisionRoles?44:distinctEvidenceMaterial?40:canonicalLogMaterial?38:boundReferences?33:versionedExpectation?29:deterministicScope?26:prospective?21:20,technical_and_human_pending:1,technical_blockers:technicalNotImplemented+schemaProjections+statefulProjections,technical_not_implemented:technicalNotImplemented,technical_projections:schemaProjections+statefulProjections,total:156},diagnostics:[{code:'CORE_LITE_README_HISTORICAL_COUNTS_NOT_INPUT',controller_diagnostic_severity:'P2'}],evidence,observations:{ci:'NOT_OBSERVED',labs:'NOT_OBSERVED',ledger:'NOT_OBSERVED'},partitions,residual:[...partitions.TECHNICAL_NOT_IMPLEMENTED,...partitions.TECHNICAL_NONCONSTITUTIVE_PROJECTION].sort(),state:{gate_2_status:'IN_PROGRESS',technical_verdict:'NOT_EVALUATED',head_decision_status:'NOT_OBSERVED',execution_authorization_status:'NOT_OBSERVED',conformance_claimed:false,gate_2_closed:false}};return{schema_version:'janus-gate-2-controller-output-v1',model_sha256:sha256(Buffer.from(stableObject(model))),model};}
function controllerMarkdown(document=controllerDocument()){return`# Gate 2 technical controller\n\nModel SHA-256: ${document.model_sha256}\nAssessment: CORE_V0_2_TECHNICALLY_INCOMPLETE\nTechnical blockers: ${document.model.counts.technical_blockers}\nMandatory incomplete: ${document.model.counts.mandatory_incomplete}\nGate 2: IN_PROGRESS\nTechnical verdict: NOT_EVALUATED\nHead decision: NOT_OBSERVED\nExecution authorization: NOT_OBSERVED\nConformance claimed: false\nGate 2 closed: false\n`;}
function controllerJsonSummary(document){
 const {assessment,counts,state}=document.model;
 return {
  assessment,model_sha256:document.model_sha256,
  technical_blockers:counts.technical_blockers,mandatory_incomplete:counts.mandatory_incomplete,
  conformance_claimed:state.conformance_claimed,gate_2_closed:state.gate_2_closed,
 };
}
function d084Replicas(root){
 const leftRoot=path.join(root,'left'),rightRoot=path.join(root,'right');
 evidence(leftRoot,'replica-1',D084_STRUCTURAL_CONTENT_PATHS);
 evidence(rightRoot,'replica-2',D084_STRUCTURAL_CONTENT_PATHS);
 return {leftRoot,rightRoot,leftDigest:'1'.repeat(64),rightDigest:'2'.repeat(64)};
}

test('controller fixtures remain bound to their epoch when the active catalog promotes D084',()=>withTemp(root=>{
 const historical=readControllerCatalog(),promoted=structuredClone(historical);
 setD084ControllerEpoch(historical,false);
 setD084ControllerEpoch(promoted,true);
 const json=epoch=>[historical,promoted].map(catalog=>Buffer.from(stableObject(controllerDocument(epoch,catalog))));
 const [before,after]=json('GATE_2_CONTROLLER');
 assert.deepEqual(before,after);
 assert.equal(validateControllerJson(after).technical_blockers,54);
 const [prospectiveBefore,prospectiveAfter]=json('D084_STRUCTURAL');
 assert.deepEqual(prospectiveBefore,prospectiveAfter);
 const replicas=d084Replicas(root),result=compareReplicaEvidence(replicas);
 assert.equal(result.deterministic_outputs['gate-2-controller-json'],sha256(prospectiveAfter));
 assert.equal(result.normalized_results['gate-2-controller-json'].model_sha256,JSON.parse(prospectiveAfter).model_sha256);
}));

test('preflight rejects exact D084 paths on the historical catalog',()=>withTemp(root=>{
 const wrong=envelopeRepo(path.join(root,'wrong'),D084_STRUCTURAL_CONTENT_PATHS,{beforeEpoch:'D077_SINGLETON',afterEpoch:'D077_SINGLETON'});
 errorCode(()=>inspectChangeEnvelope(wrong.args),'CONTENT_EPOCH_PROFILE_MISMATCH');
 const right=envelopeRepo(path.join(root,'right'),D084_STRUCTURAL_CONTENT_PATHS,{beforeEpoch:'D077_SINGLETON'});
 assert.equal(inspectChangeEnvelope(right.args).content_epoch,'D084_STRUCTURAL');
}));

test('D084 comparator accepts two complete prospective replicas',()=>withTemp(root=>{
 const replicas=d084Replicas(root),result=compareReplicaEvidence(replicas);
 assert.equal(validateComparisonDocument(result),result);
 assert.equal(result.status,'CI_AJV_SCHEMA_FOUNDATION_PASS_NOT_CONFORMANCE');
 assert.deepEqual(result.change_envelope,envelope(D084_STRUCTURAL_CONTENT_PATHS));
 assert.deepEqual(result.artifact_digests,{'replica-1':replicas.leftDigest,'replica-2':replicas.rightDigest});
 const normalized=result.normalized_results;
 assert.equal(normalized['check-schemas'].fixture_count,43);
 assert.equal(normalized['schema-foundation'].counts.pass,7);
 assert.equal(normalized['gate-2-controller'].counts.pass,18);
 assert.equal(normalized.run.requirement_complete_total,73);
 assert.equal(normalized.run.structurally_complete_requirements,21);
 assert.equal(normalized.run.statefully_complete_requirements,52);
 assert.equal(normalized.run.derived_not_implemented_requirements,67);
 const json=normalized['gate-2-controller-json'],markdown=normalized['gate-2-controller-markdown'];
 assert.equal(json.technical_blockers,53);
 assert.equal(json.mandatory_incomplete,81);
 assert.equal(json.conformance_claimed,false);
 assert.equal(json.gate_2_closed,false);
 assert.equal(json.model_sha256,markdown.model_sha256);
 for(const replicaRoot of [replicas.leftRoot,replicas.rightRoot]){
  assert.equal(verifyManifest(replicaRoot).status,'FINAL');
  for(const id of ['gate-2-controller-json','gate-2-controller-markdown']){
   const raw=fs.readFileSync(path.join(replicaRoot,'commands',id,'stdout.raw'));
   assert.equal(result.deterministic_outputs[id],sha256(raw));
  }
 }
 assert.deepEqual(
  [result.hashes.controller_cli,result.hashes.controller_module,result.hashes.controller_test],
  [digest,digest,digest],
 );
}));

const controllerJsonId='gate-2-controller-json',controllerMarkdownId='gate-2-controller-markdown';
const d084BindingCases=[
 ['final manifest',replicaRoot=>{
  fs.appendFileSync(path.join(replicaRoot,'commands',controllerJsonId,'stdout.raw'),' ');
 },'MANIFEST_MISMATCH'],
 ['partial manifest',replicaRoot=>{
  fs.appendFileSync(path.join(replicaRoot,'commands','git-archive','stdout.raw'),' ');
  finalizeManifest(replicaRoot);
 },'PARTIAL_MANIFEST_INVENTORY'],
 ['stream hash',replicaRoot=>{
  const file=path.join(replicaRoot,'commands',controllerJsonId,'stdout.raw');
  const raw=fs.readFileSync(file);
  raw[0]=0x20;
  mutateStream(replicaRoot,controllerJsonId,'stdout',raw,{bind:false});
 },'RESULT_STREAM_BINDING'],
 ['schema TAP count',replicaRoot=>{
  mutateStream(replicaRoot,'schema-foundation','stdout',Buffer.from(tap(6)));
 },'RAW_SUMMARY_BINDING','schema-foundation'],
 ['controller evidence references',replicaRoot=>{
  const document=controllerDocument('D084_STRUCTURAL');
  const record=document.model.evidence.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D084');
  record.refs.test_refs[0]+='-changed';
  document.model_sha256=sha256(Buffer.from(stableObject(document.model)));
  const json=Buffer.from(stableObject(document)),markdown=Buffer.from(controllerMarkdown(document));
  const value=summary('replica-2',D084_STRUCTURAL_CONTENT_PATHS);
  value.normalized_results[controllerJsonId]=controllerJsonSummary(document);
  value.normalized_results[controllerMarkdownId]={model_sha256:document.model_sha256,sha256:sha256(markdown)};
  value.deterministic_outputs[controllerJsonId]=sha256(json);
  value.deterministic_outputs[controllerMarkdownId]=sha256(markdown);
  mutateStream(replicaRoot,controllerJsonId,'stdout',json);
  mutateStream(replicaRoot,controllerMarkdownId,'stdout',markdown);
  replaceSummary(replicaRoot,value);
 },'RAW_SUMMARY_BINDING',controllerJsonId],
 ['deterministic JSON hash',replicaRoot=>{
  const value=summary('replica-2',D084_STRUCTURAL_CONTENT_PATHS);
  value.deterministic_outputs[controllerJsonId]='b'.repeat(64);
  replaceSummary(replicaRoot,value);
 },'RAW_SUMMARY_BINDING',controllerJsonId],
 ['JSON and Markdown model digest',replicaRoot=>{
  const value=summary('replica-2',D084_STRUCTURAL_CONTENT_PATHS);
  const document=controllerDocument('D084_STRUCTURAL');
  document.model_sha256='b'.repeat(64);
  const raw=Buffer.from(controllerMarkdown(document)),hash=sha256(raw);
  value.normalized_results[controllerMarkdownId]={model_sha256:document.model_sha256,sha256:hash};
  value.deterministic_outputs[controllerMarkdownId]=hash;
  mutateStream(replicaRoot,controllerMarkdownId,'stdout',raw);
  replaceSummary(replicaRoot,value);
 },'CONTROLLER_RENDER_BINDING'],
 ['cross-replica controller source hash',replicaRoot=>{
  const value=summary('replica-2',D084_STRUCTURAL_CONTENT_PATHS);
  value.hashes.controller_module='b'.repeat(64);
  replaceSummary(replicaRoot,value);
 },'REPLICA_SEMANTIC_DIFFERENCE'],
];
for(const [label,mutate,code,detail] of d084BindingCases){
 test(`D084 comparator rejects altered ${label}`,()=>withTemp(root=>{
  const replicas=d084Replicas(root);
  mutate(replicas.rightRoot);
  assert.throws(()=>compareReplicaEvidence(replicas),{
   name:'CIEvidenceError',code,...(detail?{message:detail}:{}),
  });
 }));
}
function unboundSummary(replica,paths=CI_MAINTENANCE_PATHS,contentEpoch=epochForPaths(paths)){const changeEnvelope=envelope(paths,contentEpoch),expected=expectedResultsForEnvelope(changeEnvelope),controller=hasController(contentEpoch),governedIds=governedCommandIdsForEpoch(contentEpoch),commandResults=Object.fromEntries(governedIds.map(id=>[id,{exit:id==='run'?1:0,signal:null,timeout:false}])),document=controller?controllerDocument(contentEpoch):null,normalizedResults={'check-schemas':{classification:'SCHEMA_FOUNDATION_PASS_NOT_CONFORMANCE',schema_count:expected.schema_count,fixture_count:expected.fixture_count,all_results_pass:true,conformance_claimed:false},'schema-foundation':tapSummary(expected.tap['schema-foundation']),'schema-content-binding':tapSummary(expected.tap['schema-content-binding']),'e-minus-evaluator':tapSummary(expected.tap['e-minus-evaluator']),'e-minus-schema-binding-integration':tapSummary(expected.tap['e-minus-schema-binding-integration']),'stateful-history-reference':tapSummary(expected.tap['stateful-history-reference']),baseline:tapSummary(expected.tap.baseline),'check-stateful':{classification:'STATEFUL_HISTORY_REFERENCE_FOUNDATION',scenario_count:expected.scenario_count,scenario_runs_passed:expected.scenario_count,stateful_complete_requirements:expected.statefully_complete_requirements,stateful_projection_requirements:expected.stateful_projection_requirements,technical_verdict:'NOT_EVALUATED',conformance_claimed:false},run:baseline(expected),'e-plus-evaluator':tapSummary(expected.tap['e-plus-evaluator']),...(controller?{'gate-2-controller':tapSummary(expected.tap['gate-2-controller']),'gate-2-controller-json':controllerJsonSummary(document),'gate-2-controller-markdown':{model_sha256:document.model_sha256,sha256:sha256(Buffer.from(controllerMarkdown(document)))}}:{})};return{schema_version:'janus-ci-gate2-replica-summary-v2',status:'PASS_NOT_CONFORMANCE',replica_id:replica,run_id:'44365947637',run_attempt:1,change_envelope:changeEnvelope,commit:'b'.repeat(40),tree:'c'.repeat(40),hashes:{workflow:digest,runner:digest,test:digest,integration_module:digest,integration_test:digest,stateful_module:digest,stateful_test:digest,package:digest,lock:digest,...(controller?{controller_cli:digest,controller_module:digest,controller_test:digest}:{})},lockfile_version:3,package_versions:{ajv:'8.20.0','fast-deep-equal':'3.1.3','fast-uri':'3.1.9','json-schema-traverse':'1.0.0','require-from-string':'2.0.2'},dependency_graph:{ajv:'8.20.0','fast-deep-equal':'3.1.3','fast-uri':'3.1.9','json-schema-traverse':'1.0.0','require-from-string':'2.0.2'},runner_metadata:{image_os:'ubuntu24',image_version:'20261101.1',node_version:'v24.13.1',npm_version:'11.8.0',runner_arch:'X64',runner_environment:'github-hosted',runner_name:`runner-${replica}`,runner_os:'Linux'},timestamps:{started_utc:'2026-11-09T00:00:00Z',ended_utc:'2026-11-09T00:01:00Z'},paths:{work_root:'RUNNER_TEMP_TASK_SPECIFIC',evidence:'RUNNER_TEMP_EVIDENCE'},command_results:commandResults,normalized_results:normalizedResults,deterministic_outputs:{'check-schemas':digest,'check-stateful':digest,run:digest,...(controller?{'gate-2-controller-json':digest,'gate-2-controller-markdown':digest}:{})},checkout_clean:true};}
function governedJsonRaw(id,value){if(id==='check-schemas'){const result=value.normalized_results[id];return Buffer.from(JSON.stringify({classification:result.classification,schema_count:result.schema_count,fixture_count:result.fixture_count,conformance_claimed:false,results:Array.from({length:result.fixture_count},(_,index)=>({case_id:`C${index}`,result:'PASS'}))})+'\n');}if(id==='check-stateful'){const result=value.normalized_results[id];return Buffer.from(JSON.stringify({...result,results:Array.from({length:result.scenario_count},(_,index)=>({scenario_id:`S${index}`}))})+'\n');}if(id==='run')return Buffer.from(JSON.stringify(value.normalized_results.run)+'\n');if(id==='gate-2-controller-json')return Buffer.from(stableObject(controllerDocument(value.change_envelope.content_epoch)));if(id==='gate-2-controller-markdown')return Buffer.from(controllerMarkdown(controllerDocument(value.change_envelope.content_epoch)));throw new Error('NOT_GOVERNED_JSON');}
function summary(replica,paths=CI_MAINTENANCE_PATHS,contentEpoch){const value=unboundSummary(replica,paths,contentEpoch);
 const epoch=value.change_envelope.content_epoch;
 if(['D035_PRIOR_ACT','OMISSION_EVIDENCE_CORRECTION'].includes(epoch)){
  Object.assign(value.hashes,epoch==='D035_PRIOR_ACT'?D035_MATERIAL_SHA256:OMISSION_CORRECTION_D035_SHA256);
  value.normalized_results['stateful-history-reference'].tests.at(-1).name='D035-prior-act-before-append';
 }
 for(const id of ['check-schemas','check-stateful','run',...(hasController(value.change_envelope.content_epoch)?['gate-2-controller-json','gate-2-controller-markdown']:[])])value.deterministic_outputs[id]=sha256(governedJsonRaw(id,value));return value;}
function writeCommandEvidence(root,replica,id,summaryValue){const dir=path.join(root,'commands',id),npmCwd=`/tmp/${replica}/archive/tools/core-conformance`;fs.mkdirSync(dir,{recursive:true});let stdout=Buffer.from(`output-${id}`),args=['node',`/tmp/${replica}/${id}`],cwd=`/tmp/${replica}/archive`;if(tapIds.includes(id)){
 const count=summaryValue.normalized_results[id].plan;
 const changes=[['# duration_ms 1','# duration_ms '+(replica==='replica-1'?1:2)]];
 if(['D035_PRIOR_ACT','OMISSION_EVIDENCE_CORRECTION'].includes(summaryValue.change_envelope.content_epoch)&&id==='stateful-history-reference'){
  args=['node','--test','--test-reporter=tap','tools/core-conformance/test/stateful-history-reference.test.mjs'];
  changes.push(['# Subtest: case-82','# Subtest: D035-prior-act-before-append'],['ok 82 - case-82','ok 82 - D035-prior-act-before-append']);
 }
 stdout=Buffer.from(tap(count,changes));
}if(['check-schemas','check-stateful','run','gate-2-controller-json','gate-2-controller-markdown'].includes(id))stdout=governedJsonRaw(id,summaryValue);if(id==='npm-ci'){stdout=Buffer.alloc(0);args=['npm','ci','--ignore-scripts','--no-audit','--no-fund','--update-notifier=false','--engine-strict','--loglevel=silent','--cache',`/tmp/${replica}/cache`,'--userconfig',`/tmp/${replica}/user.npmrc`,'--globalconfig',`/tmp/${replica}/global.npmrc`];cwd=npmCwd;}if(id==='npm-version'){stdout=Buffer.from('11.8.0\n');cwd=npmCwd;}if(id==='npm-ls'){stdout=Buffer.from(JSON.stringify(npmLsValue(npmCwd)));args=['npm','ls','--all','--json','--cache',`/tmp/${replica}/cache`,'--userconfig',`/tmp/${replica}/user.npmrc`,'--globalconfig',`/tmp/${replica}/global.npmrc`];cwd=npmCwd;}const stderr=Buffer.alloc(0);fs.writeFileSync(path.join(dir,'command.json'),JSON.stringify({args,cwd}));fs.writeFileSync(path.join(dir,'stdout.raw'),stdout);fs.writeFileSync(path.join(dir,'stderr.raw'),stderr);fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify({exit:id==='run'?1:0,signal:null,timeout:false,output_limit:false,spawn_error:null,expected_exit:id==='run'?1:0,started_utc:'2026-11-09T00:00:00Z',ended_utc:'2026-11-09T00:00:01Z',stdout:{bytes:stdout.length,sha256:sha256(stdout)},stderr:{bytes:0,sha256:sha256(stderr)}}));return stdout;}
function evidence(root,replica,paths=CI_MAINTENANCE_PATHS,contentEpoch){fs.mkdirSync(root,{recursive:true});const value=summary(replica,paths,contentEpoch);for(const id of commandIdsForEpoch(value.change_envelope.content_epoch)){const stdout=writeCommandEvidence(root,replica,id,value);if(['check-schemas','check-stateful','run','gate-2-controller-json','gate-2-controller-markdown'].includes(id))value.deterministic_outputs[id]=sha256(stdout);}writePartialManifest(root);fs.writeFileSync(path.join(root,'summary.json'),JSON.stringify(value));finalizeManifest(root);}
function remanifest(root){const summaryFile=path.join(root,'summary.json'),raw=fs.readFileSync(summaryFile);fs.rmSync(summaryFile);writePartialManifest(root);fs.writeFileSync(summaryFile,raw);finalizeManifest(root);}
function replaceSummary(root,value){fs.writeFileSync(path.join(root,'summary.json'),JSON.stringify(value));finalizeManifest(root);}
function mutateStream(root,id,stream,raw,{bind=true}={}){const dir=path.join(root,'commands',id),file=path.join(dir,`${stream}.raw`),resultFile=path.join(dir,'result.json'),result=JSON.parse(fs.readFileSync(resultFile));fs.writeFileSync(file,raw);if(bind){result[stream]={bytes:raw.length,sha256:sha256(raw)};fs.writeFileSync(resultFile,JSON.stringify(result));}remanifest(root);}
function git(root,...args){const result=spawnSync('git',args,{cwd:root,encoding:null});assert.equal(result.status,0,Buffer.from(result.stderr||'').toString());return Buffer.from(result.stdout||'');}
function writeEpochFiles(repo,epoch){const requirementPath='conformance/core-lite-v0.2/requirements.json',manifestPath='conformance/core-lite-v0.2/scenarios/manifest.json',requirements=readControllerCatalog(),manifest={scenario_ids:readHistoricalInputs().scenario_ids},boundedIds=['JN-CORE-0_2-REQ-D092','JN-CORE-0_2-REQ-D093','JN-CORE-0_2-REQ-D094','JN-CORE-0_2-REQ-D095'],boundedScenario='resolve-omission-by-later-same-version-evaluation',d053=requirements.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D053'),d077=requirements.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D077'),d084=requirements.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D084'),d077OrController=epoch==='D077_SINGLETON'||epoch==='GATE_2_CONTROLLER'||epoch==='D084_STRUCTURAL'||epoch==='D091_STATEFUL'||epoch==='L019_A01_DUE_SOURCE'||epoch==='AUDIT_WRITER_AUTHORITY'||epoch==='CANONICAL_LOG_COMPACTION'||epoch==='DETERMINISTIC_REEVALUATION'||epoch==='CANONICAL_OMISSION_EVIDENCE'||epoch==='GOVERNANCE_EVIDENCE_FLOW'||epoch==='CANONICAL_RECORD_ROUTING'||epoch==='DETERMINISTIC_E_MINUS_SCOPE'||epoch==='VERSIONED_E_MINUS_EXPECTATION'||epoch==='BOUND_E_MINUS_REFERENCES'||epoch==='CANONICAL_LOG_MATERIAL'||epoch==='DISTINCT_EVIDENCE_MATERIAL'||epoch==='HUMAN_DECISION_REFERENCE_ROLES'||epoch==='GOVERNED_TEMPORAL_SOURCES'||epoch==='BOUND_LATER_MATERIAL'||epoch==='CANONICAL_STORAGE_ACCOUNTABILITY';if(epoch==='E_PLUS_006'){for(const id of boundedIds)requirements.requirements.find(item=>item.requirement_id===id).coverage_markers=[];manifest.scenario_ids=manifest.scenario_ids.filter(id=>id!==boundedScenario);}else{for(const id of boundedIds)requirements.requirements.find(item=>item.requirement_id===id).coverage_markers=['STATEFUL_SCENARIO_COVERED','REQUIREMENT_COMPLETE'];if(!manifest.scenario_ids.includes(boundedScenario))manifest.scenario_ids.push(boundedScenario);}d053.coverage_markers=epoch==='D053_SINGLETON'||d077OrController?['STATEFUL_SCENARIO_COVERED','REQUIREMENT_COMPLETE']:[];d077.coverage_markers=d077OrController?['STATEFUL_SCENARIO_COVERED','REQUIREMENT_COMPLETE']:['STATEFUL_PROJECTION_COVERED'];d084.coverage_markers=['D084_STRUCTURAL','D091_STATEFUL','L019_A01_DUE_SOURCE','AUDIT_WRITER_AUTHORITY','CANONICAL_LOG_COMPACTION','DETERMINISTIC_REEVALUATION','CANONICAL_OMISSION_EVIDENCE','GOVERNANCE_EVIDENCE_FLOW','CANONICAL_RECORD_ROUTING','DETERMINISTIC_E_MINUS_SCOPE','VERSIONED_E_MINUS_EXPECTATION','BOUND_E_MINUS_REFERENCES','CANONICAL_LOG_MATERIAL','DISTINCT_EVIDENCE_MATERIAL','HUMAN_DECISION_REFERENCE_ROLES','GOVERNED_TEMPORAL_SOURCES','BOUND_LATER_MATERIAL','CANONICAL_STORAGE_ACCOUNTABILITY'].includes(epoch)?['STRUCTURAL_SCHEMA_COVERED','REQUIREMENT_COMPLETE']:[];const storageAccountability=epoch==='CANONICAL_STORAGE_ACCOUNTABILITY',boundLaterMaterial=storageAccountability||epoch==='BOUND_LATER_MATERIAL',governedTemporalSources=boundLaterMaterial||epoch==='GOVERNED_TEMPORAL_SOURCES',humanDecisionRoles=governedTemporalSources||epoch==='HUMAN_DECISION_REFERENCE_ROLES',distinctEvidenceMaterial=humanDecisionRoles||epoch==='DISTINCT_EVIDENCE_MATERIAL',canonicalLogMaterial=distinctEvidenceMaterial||epoch==='CANONICAL_LOG_MATERIAL',boundReferences=canonicalLogMaterial||epoch==='BOUND_E_MINUS_REFERENCES',versionedExpectation=boundReferences||epoch==='VERSIONED_E_MINUS_EXPECTATION',deterministicScope=versionedExpectation||epoch==='DETERMINISTIC_E_MINUS_SCOPE',recordRouting=deterministicScope||epoch==='CANONICAL_RECORD_ROUTING',governanceEvidence=recordRouting||epoch==='GOVERNANCE_EVIDENCE_FLOW',canonicalOmission=governanceEvidence||epoch==='CANONICAL_OMISSION_EVIDENCE',reevaluation=canonicalOmission||epoch==='DETERMINISTIC_REEVALUATION',compaction=reevaluation||epoch==='CANONICAL_LOG_COMPACTION',auditWriter=compaction||epoch==='AUDIT_WRITER_AUTHORITY',l019=auditWriter||epoch==='L019_A01_DUE_SOURCE',d091=l019||epoch==='D091_STATEFUL';setD091ControllerEpoch(requirements,d091);setL019ControllerEpoch(requirements,l019);manifest.scenario_ids=manifest.scenario_ids.filter(id=>id!==d091Scenario&&id!==l019Scenario);if(d091)manifest.scenario_ids.push(d091Scenario);if(l019)manifest.scenario_ids.push(l019Scenario);setAuditWriterControllerEpoch(requirements,auditWriter);manifest.scenario_ids=manifest.scenario_ids.filter(id=>!auditWriterScenarios.includes(id));if(auditWriter)manifest.scenario_ids.push(...auditWriterScenarios);setCompactionControllerEpoch(requirements,compaction);manifest.scenario_ids=manifest.scenario_ids.filter(id=>!compactionScenarios.includes(id));if(compaction)manifest.scenario_ids.push(...compactionScenarios);setReevaluationControllerEpoch(requirements,reevaluation);manifest.scenario_ids=manifest.scenario_ids.filter(id=>!reevaluationScenarios.includes(id));if(reevaluation)manifest.scenario_ids.push(...reevaluationScenarios);setCanonicalOmissionControllerEpoch(requirements,canonicalOmission);manifest.scenario_ids=manifest.scenario_ids.filter(id=>!canonicalOmissionScenarios.includes(id));if(canonicalOmission)manifest.scenario_ids.push(...canonicalOmissionScenarios);setGovernanceEvidenceControllerEpoch(requirements,governanceEvidence);manifest.scenario_ids=manifest.scenario_ids.filter(id=>!governanceEvidenceScenarios.includes(id));if(governanceEvidence)manifest.scenario_ids.push(...governanceEvidenceScenarios);setRecordRoutingControllerEpoch(requirements,recordRouting);manifest.scenario_ids=manifest.scenario_ids.filter(id=>!recordRoutingScenarios.includes(id));if(recordRouting)manifest.scenario_ids.push(...recordRoutingScenarios);setDeterministicScopeControllerEpoch(requirements,deterministicScope);setVersionedExpectationControllerEpoch(requirements,versionedExpectation);setBoundReferenceControllerEpoch(requirements,boundReferences);setCanonicalLogMaterialControllerEpoch(requirements,canonicalLogMaterial);setDistinctEvidenceMaterialControllerEpoch(requirements,distinctEvidenceMaterial);setHumanDecisionRolesControllerEpoch(requirements,humanDecisionRoles);setGovernedTemporalSourcesControllerEpoch(requirements,governedTemporalSources);setBoundLaterMaterialControllerEpoch(requirements,boundLaterMaterial);setStorageAccountabilityControllerEpoch(requirements,storageAccountability);manifest.scenario_ids=manifest.scenario_ids.filter(id=>!boundLaterMaterialScenarios.includes(id));if(boundLaterMaterial)manifest.scenario_ids.push(...boundLaterMaterialScenarios);manifest.scenario_ids=manifest.scenario_ids.filter(id=>!storageAccountabilityScenarios.includes(id));if(storageAccountability)manifest.scenario_ids.push(...storageAccountabilityScenarios);for(const[relative,value]of [[requirementPath,requirements],[manifestPath,manifest]]){const file=path.join(repo,relative);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(value));}}
function envelopeRepo(root,changedPaths=CI_MAINTENANCE_PATHS,{beforeEpoch='D053_SINGLETON',afterEpoch=epochForPaths(changedPaths)}={}){fs.mkdirSync(root,{recursive:true});const repo=path.join(root,'repo'),runner=path.join(root,'runner');fs.mkdirSync(repo);fs.mkdirSync(runner);git(repo,'init','-q');git(repo,'config','user.name','Test');git(repo,'config','user.email','test@example.invalid');writeEpochFiles(repo,beforeEpoch);for(const relative of changedPaths){const file=path.join(repo,...relative.split('/'));if(!fs.existsSync(file)){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,'base\n');}}git(repo,'add','.');git(repo,'commit','-q','-m','base');const branch=git(repo,'rev-parse','--abbrev-ref','HEAD').toString().trim(),before=git(repo,'rev-parse','HEAD').toString().trim();if(afterEpoch!==beforeEpoch)writeEpochFiles(repo,afterEpoch);for(const relative of changedPaths){const file=path.join(repo,...relative.split('/'));if(!['conformance/core-lite-v0.2/requirements.json','conformance/core-lite-v0.2/scenarios/manifest.json'].includes(relative)||afterEpoch===beforeEpoch)fs.appendFileSync(file,relative.endsWith('.json')?'\n':'changed\n');}git(repo,'add','.');git(repo,'commit','-q','-m','change');const after=git(repo,'rev-parse','HEAD').toString().trim(),observed=git(repo,'diff','--no-renames','--name-only','-z',before,after,'--'),observedFile=path.join(runner,'changed-paths.bin');fs.writeFileSync(observedFile,observed);return{repo,runner,branch,before,after,observed,observedFile,args:{source:repo,observedPathsFile:observedFile,runnerTemp:runner,eventName:'push',ref:'refs/heads/codex/gate-2-conformance-contract',runAttempt:'1',runId:'44365947637',before,after,githubSha:after}};}

test('strict TAP accepts the exact plan counts and ordered results',()=>{const value=parseTap(Buffer.from(tap(3)),3);assert.equal(value.counts.pass,3);assert.deepEqual(value.tests.map(x=>x.name),['case-1','case-2','case-3']);});
test('truncated TAP is rejected',()=>errorCode(()=>parseTap(Buffer.from('TAP version 13\nok 1 - x\n'),1),'TAP_PLAN'));
test('missing final plan is rejected',()=>errorCode(()=>parseTap(Buffer.from(tap(1).replace('1..1\n','')),1),'TAP_PLAN'));
test('not ok is rejected',()=>errorCode(()=>parseTap(Buffer.from(tap(1,[['ok 1 - case-1','not ok 1 - case-1']])),1),'TAP_NOT_OK'));
test('missing summary count is rejected',()=>errorCode(()=>parseTap(Buffer.from(tap(1).replace('# tests 1\n','')),1),'TAP_COUNT_FIELD'));
test('duplicate summary count is rejected',()=>errorCode(()=>parseTap(Buffer.from(tap(1)+ '# tests 1\n'),1),'TAP_COUNT_FIELD'));
test('inconsistent pass count is rejected',()=>errorCode(()=>parseTap(Buffer.from(tap(1,[['# pass 1','# pass 0']])),1),'TAP_COUNTS'));
test('nonzero skipped is rejected',()=>errorCode(()=>parseTap(Buffer.from(tap(1,[['# skipped 0','# skipped 1']])),1),'TAP_COUNTS'));
test('nonzero todo is rejected',()=>errorCode(()=>parseTap(Buffer.from(tap(1,[['# todo 0','# todo 1']])),1),'TAP_COUNTS'));
test('nonzero cancelled is rejected',()=>errorCode(()=>parseTap(Buffer.from(tap(1,[['# cancelled 0','# cancelled 1']])),1),'TAP_COUNTS'));
test('unexpected stderr is rejected',()=>errorCode(()=>validateCommandOutcome({exit:0,signal:null,timeout:false,stderr:Buffer.from('unexpected')},0),'COMMAND_STDERR'));
test('run exit 1 without EXPECTED_INCOMPLETE is rejected',()=>errorCode(()=>validateBaseline(Buffer.from(JSON.stringify({...baseline(),baseline_classification:'COMPLETE'})),1),'BASELINE_RESULT'));
test('EXPECTED_INCOMPLETE with exit other than 1 is rejected',()=>errorCode(()=>validateBaseline(Buffer.from(JSON.stringify(baseline())),0),'BASELINE_RESULT'));
test('schema result requires all 42 fixture results PASS',()=>{const valid={classification:'SCHEMA_FOUNDATION_PASS_NOT_CONFORMANCE',schema_count:6,fixture_count:42,conformance_claimed:false,results:Array.from({length:42},()=>({result:'PASS'}))};assert.equal(validateCheckSchemas(Buffer.from(JSON.stringify(valid))).all_results_pass,true);valid.results[2].result='FAIL';errorCode(()=>validateCheckSchemas(Buffer.from(JSON.stringify(valid))),'SCHEMA_RESULT');});
test('stateful result accepts the real field and requires all 59 current scenarios',()=>{const valid={classification:'STATEFUL_HISTORY_REFERENCE_FOUNDATION',scenario_count:59,scenario_runs_passed:59,stateful_complete_requirements:35,stateful_projection_requirements:7,technical_verdict:'NOT_EVALUATED',conformance_claimed:false,results:Array.from({length:59},(_,index)=>({scenario_id:`S${index}`}))};assert.equal(validateCheckStateful(Buffer.from(JSON.stringify(valid))).scenario_count,59);valid.scenario_runs_passed=58;errorCode(()=>validateCheckStateful(Buffer.from(JSON.stringify(valid))),'STATEFUL_RESULT');});
test('missing final manifest is rejected',()=>withTemp(root=>errorCode(()=>verifyManifest(root),'MANIFEST_MISSING')));
test('altered artifact is rejected by hash and size manifest',()=>withTemp(root=>{fs.writeFileSync(path.join(root,'a.txt'),'a');finalizeManifest(root);fs.writeFileSync(path.join(root,'a.txt'),'changed');errorCode(()=>verifyManifest(root),'MANIFEST_MISMATCH');}));
test('manifest hash-only manipulation is rejected',()=>withTemp(root=>{fs.writeFileSync(path.join(root,'a.txt'),'a');finalizeManifest(root);const value=JSON.parse(fs.readFileSync(path.join(root,'manifest.json')));value.entries[0].sha256=digest;fs.writeFileSync(path.join(root,'manifest.json'),JSON.stringify(value));errorCode(()=>verifyManifest(root),'MANIFEST_MISMATCH');}));
test('manifest byte-length-only manipulation is rejected',()=>withTemp(root=>{fs.writeFileSync(path.join(root,'a.txt'),'a');finalizeManifest(root);const value=JSON.parse(fs.readFileSync(path.join(root,'manifest.json')));value.entries[0].byte_length=2;fs.writeFileSync(path.join(root,'manifest.json'),JSON.stringify(value));errorCode(()=>verifyManifest(root),'MANIFEST_MISMATCH');}));
test('partial comparison is rejected',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');fs.mkdirSync(right);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'NPM_CI_RAW_MISSING');}));
test('coherently remanifested partial artifact is rejected',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');fs.mkdirSync(right);fs.writeFileSync(path.join(right,'summary.json'),JSON.stringify(summary('replica-2')));finalizeManifest(right);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'NPM_CI_RAW_MISSING');}));
test('coherently remanifested extra artifact file is rejected',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');fs.writeFileSync(path.join(right,'unknown.txt'),'unknown');finalizeManifest(right);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'PARTIAL_MANIFEST_INVENTORY');}));
test('unknown summary field is rejected',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');const value=summary('replica-2');value.unknown=true;fs.writeFileSync(path.join(right,'summary.json'),JSON.stringify(value));finalizeManifest(right);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'SUMMARY_FIELDS');}));
test('unknown nested summary field is rejected',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');const value=summary('replica-2');value.hashes.unknown=digest;fs.writeFileSync(path.join(right,'summary.json'),JSON.stringify(value));finalizeManifest(right);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'SUMMARY_HASH_FIELDS');}));
test('missing integration hash is rejected',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');const value=summary('replica-2');delete value.hashes.integration_module;fs.writeFileSync(path.join(right,'summary.json'),JSON.stringify(value));finalizeManifest(right);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'SUMMARY_HASH_FIELDS');}));
test('malformed integration hash is rejected',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');const value=summary('replica-2');value.hashes.integration_test='bad';fs.writeFileSync(path.join(right,'summary.json'),JSON.stringify(value));finalizeManifest(right);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'HASH_INVALID');}));
test('cross-replica integration hash difference is rejected',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');const value=summary('replica-2');value.hashes.integration_module='b'.repeat(64);fs.writeFileSync(path.join(right,'summary.json'),JSON.stringify(value));finalizeManifest(right);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'REPLICA_SEMANTIC_DIFFERENCE');}));
test('missing malformed and cross-replica stateful hashes are rejected',()=>withTemp(root=>{for(const[mode,key,value,code]of [['missing','stateful_module',undefined,'SUMMARY_HASH_FIELDS'],['malformed','stateful_test','bad','HASH_INVALID'],['different-module','stateful_module','b'.repeat(64),'REPLICA_SEMANTIC_DIFFERENCE'],['different-test','stateful_test','b'.repeat(64),'REPLICA_SEMANTIC_DIFFERENCE']]){const left=path.join(root,`${mode}-left`),right=path.join(root,`${mode}-right`);evidence(left,'replica-1');evidence(right,'replica-2');const altered=summary('replica-2');if(value===undefined)delete altered.hashes[key];else altered.hashes[key]=value;fs.writeFileSync(path.join(right,'summary.json'),JSON.stringify(altered));finalizeManifest(right);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),code);}}));
test('missing integration command artifact is rejected',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');fs.rmSync(path.join(right,'commands/e-minus-schema-binding-integration'),{recursive:true});remanifest(right);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'ARTIFACT_COMMAND_MISSING');}));
test('extra integration command artifact is rejected',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');fs.writeFileSync(path.join(right,'commands/e-minus-schema-binding-integration/extra.raw'),'extra');remanifest(right);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'ARTIFACT_INVENTORY');}));
test('different valid image versions compare without mutating raw summaries or manifests',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');const rightSummary=summary('replica-2');rightSummary.runner_metadata.image_version='20261115.2';replaceSummary(right,rightSummary);const files=[path.join(left,'summary.json'),path.join(left,'manifest.json'),path.join(right,'summary.json'),path.join(right,'manifest.json')],before=files.map(file=>fs.readFileSync(file));const result=compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});assert.equal(result.schema_version,'janus-ci-gate2-comparison-v2');assert.equal(JSON.parse(before[0]).runner_metadata.image_version,'20261101.1');assert.equal(JSON.parse(before[2]).runner_metadata.image_version,'20261115.2');for(const item of [left,right])assert.equal(verifyManifest(item).status,'FINAL');files.forEach((file,index)=>assert.deepEqual(fs.readFileSync(file),before[index]));}));
test('missing, empty and non-string image versions are rejected fail-closed',()=>withTemp(root=>{for(const[index,invalid]of [undefined,'',null,true,1,[],{}].entries()){const left=path.join(root,`left-${index}`),right=path.join(root,`right-${index}`);evidence(left,'replica-1');evidence(right,'replica-2');const value=summary('replica-2');if(invalid===undefined)delete value.runner_metadata.image_version;else value.runner_metadata.image_version=invalid;replaceSummary(right,value);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),invalid===undefined?'RUNNER_METADATA_FIELDS':'RUNNER_METADATA_IMAGE_VERSION');}}));
test('unknown runner metadata keys remain rejected',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');const value=summary('replica-2');value.runner_metadata.unknown='forbidden';replaceSummary(right,value);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'RUNNER_METADATA_FIELDS');}));
test('every governed runner metadata difference remains semantic',()=>withTemp(root=>{for(const key of ['image_os','runner_arch','runner_environment','runner_os','node_version','npm_version']){const left=path.join(root,`${key}-left`),right=path.join(root,`${key}-right`);evidence(left,'replica-1');evidence(right,'replica-2');const value=summary('replica-2');value.runner_metadata[key]=`${value.runner_metadata[key]}-different`;replaceSummary(right,value);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'REPLICA_SEMANTIC_DIFFERENCE');}}));
test('image version normalization does not conceal a governed metadata difference',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');const value=summary('replica-2');value.runner_metadata.image_version='20261115.2';value.runner_metadata.runner_arch='ARM64';replaceSummary(right,value);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'REPLICA_SEMANTIC_DIFFERENCE');}));
test('normalized results hashes and governed raw outputs remain bound and compared',()=>withTemp(root=>{for(const kind of ['normalized','hash','output']){const left=path.join(root,`${kind}-left`),right=path.join(root,`${kind}-right`);evidence(left,'replica-1');evidence(right,'replica-2');if(kind==='normalized'){const value=summary('replica-2');value.normalized_results['schema-foundation'].tests[0].name='different';replaceSummary(right,value);}else if(kind==='hash'){const value=JSON.parse(fs.readFileSync(path.join(right,'summary.json')));value.hashes.workflow='b'.repeat(64);replaceSummary(right,value);}else mutateStream(right,'check-schemas','stdout',Buffer.from('different-output'));errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),kind==='hash'?'REPLICA_SEMANTIC_DIFFERENCE':'RAW_SUMMARY_BINDING');}}));
test('manifest differences remain rejected before comparison normalization',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');const file=path.join(right,'manifest.json'),value=JSON.parse(fs.readFileSync(file));value.entries[0].sha256='b'.repeat(64);fs.writeFileSync(file,JSON.stringify(value));errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'MANIFEST_MISMATCH');}));
test('empty or malformed artifact digest is rejected',()=>{for(const value of ['', 'sha256:no', 'x'.repeat(64)])errorCode(()=>validateArtifactDigest(value),'ARTIFACT_DIGEST_INVALID');assert.equal(validateArtifactDigest(`sha256:${digest}`),`sha256:${digest}`);});
test('semantic difference between raw evidence and a replica summary is rejected',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');const value=summary('replica-2');value.normalized_results.run.requirement_complete_total=52;fs.writeFileSync(path.join(right,'summary.json'),JSON.stringify(value));finalizeManifest(right);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'RAW_SUMMARY_BINDING');}));
test('only explicit replica metadata differences are allowed',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');const result=compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:`sha256:${digest}`});assert.equal(result.schema_version,'janus-ci-gate2-comparison-v2');assert.equal(result.hashes.integration_module,digest);assert.equal(result.hashes.integration_test,digest);assert.equal(result.hashes.stateful_module,digest);assert.equal(result.hashes.stateful_test,digest);}));
test('duplicate or inverted replica identities are rejected',()=>withTemp(root=>{for(const[leftId,rightId,suffix]of [['replica-1','replica-1','duplicate'],['replica-2','replica-1','inverted']]){const left=path.join(root,`${suffix}-left`),right=path.join(root,`${suffix}-right`);evidence(left,leftId);evidence(right,rightId);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'SUMMARY_IDENTITY');}}));
test('mode argument and replica allowlists fail closed',()=>{errorCode(()=>parseArgs(['unknown']),'MODE_NOT_ALLOWLISTED');const base=['replica','--replica','replica-1','--source','/source','--observed-paths-file','/runner/paths','--runner-temp','/runner','--event-name','push','--ref','refs/heads/codex/gate-2-conformance-contract','--run-attempt','1','--run-id','1','--before','a'.repeat(40),'--after','b'.repeat(40),'--github-sha','b'.repeat(40),'--work-root','/runner/work','--evidence','/runner/evidence','--expected-workflow-sha',digest,'--expected-runner-sha',digest,'--expected-test-sha',digest,'--expected-integration-module-sha',digest,'--expected-integration-test-sha',digest,'--expected-stateful-module-sha',digest,'--expected-stateful-test-sha',digest,'--expected-tree','b'.repeat(40)];errorCode(()=>parseArgs([...base,'--unknown','x']),'ARGUMENT_NOT_ALLOWLISTED');const invalid=[...base];invalid[2]='replica-3';errorCode(()=>parseArgs(invalid),'REPLICA_NOT_ALLOWLISTED');});
test('NUL path parsing is fatal, canonical, duplicate-free and bytewise deterministic',()=>{const a=parseChangedPathStream(Buffer.from('tools/core-conformance/ci-gate2-evidence.mjs\0.github/workflows/gate-2-evidence.yml\0tools/core-conformance/test/ci-gate2-evidence.test.mjs\0')),b=parseChangedPathStream(Buffer.from('.github/workflows/gate-2-evidence.yml\0tools/core-conformance/test/ci-gate2-evidence.test.mjs\0tools/core-conformance/ci-gate2-evidence.mjs\0'));assert.deepEqual(a.ordered,b.ordered);assert.equal(a.digest,b.digest);for(const raw of [Buffer.alloc(0),Buffer.alloc(64*1024+1,97),Buffer.from('x'),Buffer.from('x\0x\0'),Buffer.from('/x\0'),Buffer.from('a\\b\0'),Buffer.from('a/../b\0'),Buffer.from('a/./b\0'),Buffer.from('a//b\0'),Buffer.from('a\nb\0'),Buffer.from('a\rb\0'),Buffer.from('a\tb\0'),Buffer.from([0xc2,0x80,0]),Buffer.from([0xff,0])])assert.throws(()=>parseChangedPathStream(raw),CIEvidenceError);});
test('profiles are mutually exclusive exact sets and reject partial mixed duplicate package and lock paths',()=>{assert.equal(classifyChangedPaths(CI_MAINTENANCE_PATHS),'CI_MAINTENANCE');assert.equal(classifyChangedPaths(CONFORMANCE_CONTENT_PATHS),'CONFORMANCE_CONTENT');assert.equal(classifyChangedPaths(STATEFUL_HISTORY_CONTENT_PATHS),'CONFORMANCE_CONTENT');assert.equal(classifyChangedPaths(BOUNDED_CONSTITUTIVE_CONTENT_PATHS),'CONFORMANCE_CONTENT');assert.equal(classifyChangedPaths(E_PLUS_CONSTITUTIVE_CONTENT_PATHS),'CONFORMANCE_CONTENT');assert.equal(classifyChangedPaths(D053_SINGLETON_CONTENT_PATHS),'CONFORMANCE_CONTENT');assert.equal(classifyChangedPaths(D077_SINGLETON_CONTENT_PATHS),'CONFORMANCE_CONTENT');const uniqueMixed=[...new Set([...CONFORMANCE_CONTENT_PATHS,...STATEFUL_HISTORY_CONTENT_PATHS,...BOUNDED_CONSTITUTIVE_CONTENT_PATHS,...E_PLUS_CONSTITUTIVE_CONTENT_PATHS,...D053_SINGLETON_CONTENT_PATHS,...D077_SINGLETON_CONTENT_PATHS])];for(const paths of [[],CI_MAINTENANCE_PATHS.slice(0,2),CONFORMANCE_CONTENT_PATHS.slice(0,-1),STATEFUL_HISTORY_CONTENT_PATHS.slice(0,-1),BOUNDED_CONSTITUTIVE_CONTENT_PATHS.slice(0,-1),E_PLUS_CONSTITUTIVE_CONTENT_PATHS.slice(0,-1),D053_SINGLETON_CONTENT_PATHS.slice(0,-1),D077_SINGLETON_CONTENT_PATHS.slice(0,-1),[...D077_SINGLETON_CONTENT_PATHS,'foreign'],uniqueMixed,[...CONFORMANCE_CONTENT_PATHS,...D077_SINGLETON_CONTENT_PATHS],[CI_MAINTENANCE_PATHS[0],...D077_SINGLETON_CONTENT_PATHS],[...D077_SINGLETON_CONTENT_PATHS,D077_SINGLETON_CONTENT_PATHS[0]],['tools/core-conformance/package.json'],['tools/core-conformance/package-lock.json'],['unrelated']])assert.throws(()=>classifyChangedPaths(paths),CIEvidenceError);const authorized=[CI_MAINTENANCE_PATHS,CONFORMANCE_CONTENT_PATHS,STATEFUL_HISTORY_CONTENT_PATHS,BOUNDED_CONSTITUTIVE_CONTENT_PATHS,E_PLUS_CONSTITUTIVE_CONTENT_PATHS,D053_SINGLETON_CONTENT_PATHS,D077_SINGLETON_CONTENT_PATHS],sameSet=(left,right)=>left.length===right.length&&left.every(item=>right.includes(item));for(const tranche of [STATEFUL_HISTORY_CONTENT_PATHS,BOUNDED_CONSTITUTIVE_CONTENT_PATHS,E_PLUS_CONSTITUTIVE_CONTENT_PATHS,D053_SINGLETON_CONTENT_PATHS,D077_SINGLETON_CONTENT_PATHS])for(let index=0;index<tranche.length;index++){const subset=tranche.filter((_,item)=>item!==index);if(!authorized.some(paths=>sameSet(paths,subset)))assert.throws(()=>classifyChangedPaths(subset),CIEvidenceError);}});
test('real envelope binds one non-merge maintenance commit and exact current epoch',()=>withTemp(root=>{const fixture=envelopeRepo(root),value=inspectChangeEnvelope(fixture.args),expected=expectedResultsForEnvelope(value);assert.equal(value.schema_version,'janus-ci-change-envelope-v3');assert.equal(value.content_epoch,'D053_SINGLETON');assert.equal(value.profile,'CI_MAINTENANCE');assert.equal(value.parent,fixture.before);assert.equal(value.commit,fixture.after);assert.deepEqual(value.changed_paths,[...CI_MAINTENANCE_PATHS].sort());assert.equal(expected.statefully_complete_requirements,51);assert.equal(expected.stateful_projection_requirements,7);assert.equal(expected.scenario_count,64);assert.equal(expected.tap['e-minus-evaluator'],41);assert.equal(expected.tap['stateful-history-reference'],39);}));
test('content epochs accept only their exact content envelopes',()=>withTemp(root=>{
 const eplus=envelopeRepo(path.join(root,'eplus'),[...E_PLUS_CONSTITUTIVE_CONTENT_PATHS].reverse(),{beforeEpoch:'E_PLUS_006'}),eplusValue=inspectChangeEnvelope(eplus.args);
 assert.equal(eplusValue.content_epoch,'E_PLUS_006');assert.equal(expectedResultsForEnvelope(eplusValue).statefully_complete_requirements,46);
 const bounded=envelopeRepo(path.join(root,'bounded'),[...BOUNDED_CONSTITUTIVE_CONTENT_PATHS].reverse(),{beforeEpoch:'E_PLUS_006'}),boundedValue=inspectChangeEnvelope(bounded.args);
 assert.equal(boundedValue.content_epoch,'D092_D095_009');assert.deepEqual(boundedValue.changed_paths,envelope(BOUNDED_CONSTITUTIVE_CONTENT_PATHS).changed_paths);assert.equal(expectedResultsForEnvelope(boundedValue).statefully_complete_requirements,50);
 const d053=envelopeRepo(path.join(root,'d053'),[...D053_SINGLETON_CONTENT_PATHS].reverse()),d053Value=inspectChangeEnvelope(d053.args);
 assert.equal(d053Value.content_epoch,'D053_SINGLETON');assert.deepEqual(d053Value.changed_paths,envelope(D053_SINGLETON_CONTENT_PATHS).changed_paths);assert.equal(expectedResultsForEnvelope(d053Value).statefully_complete_requirements,51);
 const d077=envelopeRepo(path.join(root,'d077'),[...D077_SINGLETON_CONTENT_PATHS].reverse()),d077Value=inspectChangeEnvelope(d077.args),d077Expected=expectedResultsForEnvelope(d077Value);
 assert.equal(d077Value.content_epoch,'D077_SINGLETON');assert.deepEqual(d077Value.changed_paths,envelope(D077_SINGLETON_CONTENT_PATHS).changed_paths);assert.equal(d077Expected.statefully_complete_requirements,52);assert.equal(d077Expected.stateful_projection_requirements,6);assert.equal(d077Expected.tap['e-minus-evaluator'],42);
 for(const paths of [CONFORMANCE_CONTENT_PATHS,STATEFUL_HISTORY_CONTENT_PATHS,BOUNDED_CONSTITUTIVE_CONTENT_PATHS,D053_SINGLETON_CONTENT_PATHS,D077_SINGLETON_CONTENT_PATHS])errorCode(()=>expectedResultsForEnvelope(envelope(paths,'E_PLUS_006')),'CONTENT_EPOCH_PROFILE_MISMATCH');
 errorCode(()=>expectedResultsForEnvelope(envelope(E_PLUS_CONSTITUTIVE_CONTENT_PATHS,'D077_SINGLETON')),'CONTENT_EPOCH_PROFILE_MISMATCH');
}));
test('content epoch derivation rejects every duplicate subset superset mixed and unknown inventory axis',()=>withTemp(root=>{const requirementFile=path.join(root,'conformance/core-lite-v0.2/requirements.json'),manifestFile=path.join(root,'conformance/core-lite-v0.2/scenarios/manifest.json'),reset=epoch=>writeEpochFiles(root,epoch),readRequirements=()=>JSON.parse(fs.readFileSync(requirementFile)),writeRequirements=value=>fs.writeFileSync(requirementFile,JSON.stringify(value)),readManifest=()=>JSON.parse(fs.readFileSync(manifestFile)),writeManifest=value=>fs.writeFileSync(manifestFile,JSON.stringify(value));reset('E_PLUS_006');assert.equal(deriveContentEpoch(root),'E_PLUS_006');reset('D092_D095_009');assert.equal(deriveContentEpoch(root),'D092_D095_009');reset('D092_D095_009');let requirements=readRequirements();requirements.requirements.push(structuredClone(requirements.requirements[0]));writeRequirements(requirements);errorCode(()=>deriveContentEpoch(root),'CONTENT_EPOCH_DUPLICATE');reset('D092_D095_009');let manifest=readManifest();manifest.scenario_ids.push(manifest.scenario_ids[0]);writeManifest(manifest);errorCode(()=>deriveContentEpoch(root),'CONTENT_EPOCH_DUPLICATE');reset('D092_D095_009');requirements=readRequirements();const marked=requirements.requirements.find(item=>item.coverage_markers.length>0);marked.coverage_markers.push(marked.coverage_markers[0]);writeRequirements(requirements);errorCode(()=>deriveContentEpoch(root),'CONTENT_EPOCH_DUPLICATE');reset('D092_D095_009');requirements=readRequirements();requirements.requirements.pop();writeRequirements(requirements);errorCode(()=>deriveContentEpoch(root),'CONTENT_EPOCH_UNKNOWN');reset('D092_D095_009');manifest=readManifest();manifest.scenario_ids.pop();writeManifest(manifest);errorCode(()=>deriveContentEpoch(root),'CONTENT_EPOCH_UNKNOWN');reset('D092_D095_009');requirements=readRequirements();requirements.requirements.push({requirement_id:'JN-CORE-0_2-REQ-UNKNOWN',coverage_markers:[]});writeRequirements(requirements);errorCode(()=>deriveContentEpoch(root),'CONTENT_EPOCH_UNKNOWN');reset('D092_D095_009');manifest=readManifest();manifest.scenario_ids.push('unknown-superset-scenario');writeManifest(manifest);errorCode(()=>deriveContentEpoch(root),'CONTENT_EPOCH_UNKNOWN');reset('D092_D095_009');requirements=readRequirements();requirements.requirements[0].coverage_markers.push('UNKNOWN_MARKER');writeRequirements(requirements);errorCode(()=>deriveContentEpoch(root),'CONTENT_EPOCH_MARKER');reset('D092_D095_009');requirements=readRequirements();const complete=requirements.requirements.find(item=>item.coverage_markers.includes('REQUIREMENT_COMPLETE'));complete.coverage_markers=complete.coverage_markers.filter(marker=>marker!=='REQUIREMENT_COMPLETE');writeRequirements(requirements);errorCode(()=>deriveContentEpoch(root),'CONTENT_EPOCH_COHERENCE');reset('D092_D095_009');manifest=readManifest();manifest.scenario_ids.pop();writeManifest(manifest);errorCode(()=>deriveContentEpoch(root),'CONTENT_EPOCH_UNKNOWN');reset('E_PLUS_006');requirements=readRequirements();for(const id of ['JN-CORE-0_2-REQ-D092','JN-CORE-0_2-REQ-D093','JN-CORE-0_2-REQ-D094','JN-CORE-0_2-REQ-D095'])requirements.requirements.find(item=>item.requirement_id===id).coverage_markers=['STATEFUL_SCENARIO_COVERED','REQUIREMENT_COMPLETE'];writeRequirements(requirements);errorCode(()=>deriveContentEpoch(root),'CONTENT_EPOCH_UNKNOWN');}));
test('D053 epoch identity is exact and rejects unknown supersets',()=>withTemp(root=>{writeEpochFiles(root,'D053_SINGLETON');assert.equal(deriveContentEpoch(root),'D053_SINGLETON');const file=path.join(root,'conformance/core-lite-v0.2/requirements.json'),read=()=>JSON.parse(fs.readFileSync(file)),write=value=>fs.writeFileSync(file,JSON.stringify(value));let value=read();value.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D053').coverage_markers=[];write(value);assert.equal(deriveContentEpoch(root),'D092_D095_009');writeEpochFiles(root,'D053_SINGLETON');value=read();value.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D058').coverage_markers=['STATEFUL_SCENARIO_COVERED','REQUIREMENT_COMPLETE'];write(value);errorCode(()=>deriveContentEpoch(root),'CONTENT_EPOCH_UNKNOWN');}));
test('D077 epoch identity is exact and rejects unknown inventory mutations',()=>withTemp(root=>{writeEpochFiles(root,'D077_SINGLETON');assert.equal(deriveContentEpoch(root),'D077_SINGLETON');const file=path.join(root,'conformance/core-lite-v0.2/requirements.json'),read=()=>JSON.parse(fs.readFileSync(file)),write=value=>fs.writeFileSync(file,JSON.stringify(value));let value=read();value.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D077').coverage_markers=['STATEFUL_PROJECTION_COVERED'];write(value);assert.equal(deriveContentEpoch(root),'D053_SINGLETON');writeEpochFiles(root,'D077_SINGLETON');value=read();value.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D058').coverage_markers=['STATEFUL_SCENARIO_COVERED','REQUIREMENT_COMPLETE'];write(value);errorCode(()=>deriveContentEpoch(root),'CONTENT_EPOCH_UNKNOWN');}));
test('event, branch, rerun, run id, zero before and after bindings fail closed',()=>withTemp(root=>{const fixture=envelopeRepo(root);for(const[change,code]of [[{eventName:'workflow_dispatch'},'EVENT_NOT_PUSH'],[{ref:'refs/heads/other'},'REF_MISMATCH'],[{runAttempt:'2'},'RERUN_REJECTED'],[{runId:'01'},'RUN_ID_INVALID'],[{before:'0'.repeat(40)},'BEFORE_ZERO'],[{githubSha:'c'.repeat(40)},'AFTER_SHA_MISMATCH']])errorCode(()=>inspectChangeEnvelope({...fixture.args,...change}),code);}));
test('dirty checkout, source mismatch and permuted observed bytes are rejected',()=>withTemp(root=>{const first=envelopeRepo(path.join(root,'one'));fs.writeFileSync(path.join(first.repo,'dirty'),'x');errorCode(()=>inspectChangeEnvelope(first.args),'CHECKOUT_DIRTY_BEFORE');const second=envelopeRepo(path.join(root,'two'));fs.mkdirSync(path.join(second.repo,'subdir'));errorCode(()=>inspectChangeEnvelope({...second.args,source:path.join(second.repo,'subdir')}),'SOURCE_ROOT_MISMATCH');const third=envelopeRepo(path.join(root,'three'));const parsed=parseChangedPathStream(third.observed);fs.writeFileSync(third.observedFile,Buffer.concat([...parsed.ordered].reverse().flatMap(value=>[Buffer.from(value),Buffer.from([0])])));errorCode(()=>inspectChangeEnvelope(third.args),'OBSERVED_PATH_MISMATCH');}));
test('observed file symlink, escape and oversize are rejected',()=>withTemp(root=>{const fixture=envelopeRepo(root),outside=path.join(root,'outside');fs.writeFileSync(outside,fixture.observed);const linked=path.join(fixture.runner,'linked');fs.symlinkSync(outside,linked);errorCode(()=>inspectChangeEnvelope({...fixture.args,observedPathsFile:linked}),'OBSERVED_PATH_FILE');errorCode(()=>inspectChangeEnvelope({...fixture.args,observedPathsFile:outside}),'OBSERVED_PATH_ESCAPE');const oversized=path.join(fixture.runner,'oversized');fs.writeFileSync(oversized,Buffer.alloc(64*1024+1,97));errorCode(()=>inspectChangeEnvelope({...fixture.args,observedPathsFile:oversized}),'OBSERVED_PATH_FILE');}));
test('multi-commit and both merge rejection branches are exercised',()=>withTemp(root=>{const multi=envelopeRepo(path.join(root,'multi'));fs.appendFileSync(path.join(multi.repo,CI_MAINTENANCE_PATHS[0]),'again\n');git(multi.repo,'add','.');git(multi.repo,'commit','-q','-m','second');const after=git(multi.repo,'rev-parse','HEAD').toString().trim(),observed=git(multi.repo,'diff','--no-renames','--name-only','-z',multi.before,after,'--');fs.writeFileSync(multi.observedFile,observed);errorCode(()=>inspectChangeEnvelope({...multi.args,after,githubSha:after}),'COMMIT_COUNT');const merge=envelopeRepo(path.join(root,'merge'));git(merge.repo,'checkout','-q','-b','side',merge.after);fs.appendFileSync(path.join(merge.repo,CI_MAINTENANCE_PATHS[0]),'side\n');git(merge.repo,'add','.');git(merge.repo,'commit','-q','-m','side');git(merge.repo,'checkout','-q',merge.branch);git(merge.repo,'merge','--no-ff','-q','side','-m','merge');const mergeAfter=git(merge.repo,'rev-parse','HEAD').toString().trim(),mergeObserved=git(merge.repo,'diff','--no-renames','--name-only','-z',merge.after,mergeAfter,'--');fs.writeFileSync(merge.observedFile,mergeObserved);errorCode(()=>inspectChangeEnvelope({...merge.args,before:merge.after,after:mergeAfter,githubSha:mergeAfter}),'COMMIT_COUNT');const sole=envelopeRepo(path.join(root,'sole-parent')),tree=git(sole.repo,'rev-parse',`${sole.after}^{tree}`).toString().trim(),commit=spawnSync('git',['commit-tree',tree,'-p',sole.after,'-p',sole.before],{cwd:sole.repo,input:'synthetic merge\n',encoding:'utf8'});assert.equal(commit.status,0,commit.stderr);const synthetic=commit.stdout.trim();git(sole.repo,'update-ref','HEAD',synthetic);errorCode(()=>inspectChangeEnvelope({...sole.args,before:sole.after,after:synthetic,githubSha:synthetic}),'COMMIT_PARENT');}));
test('rename, deletion and committed symlink members are rejected by tree binding',()=>withTemp(root=>{const rename=envelopeRepo(path.join(root,'rename')),from=path.join(rename.repo,CI_MAINTENANCE_PATHS[0]),to=path.join(rename.repo,'renamed-workflow.yml');fs.renameSync(from,to);git(rename.repo,'add','.');git(rename.repo,'commit','-q','-m','rename');const renameAfter=git(rename.repo,'rev-parse','HEAD').toString().trim(),renameObserved=git(rename.repo,'diff','--no-renames','--name-only','-z',rename.after,renameAfter,'--');fs.writeFileSync(rename.observedFile,renameObserved);errorCode(()=>inspectChangeEnvelope({...rename.args,before:rename.after,after:renameAfter,githubSha:renameAfter}),'TREE_ENTRY');const deletion=envelopeRepo(path.join(root,'delete'));fs.rmSync(path.join(deletion.repo,CI_MAINTENANCE_PATHS[0]));git(deletion.repo,'add','.');git(deletion.repo,'commit','-q','-m','delete');const after=git(deletion.repo,'rev-parse','HEAD').toString().trim(),observed=git(deletion.repo,'diff','--no-renames','--name-only','-z',deletion.after,after,'--');fs.writeFileSync(deletion.observedFile,observed);errorCode(()=>inspectChangeEnvelope({...deletion.args,before:deletion.after,after,githubSha:after}),'TREE_ENTRY');const symlink=envelopeRepo(path.join(root,'symlink'));const target=path.join(symlink.repo,CI_MAINTENANCE_PATHS[0]);fs.rmSync(target);fs.symlinkSync('target',target);git(symlink.repo,'add','.');git(symlink.repo,'commit','-q','-m','symlink');const linkAfter=git(symlink.repo,'rev-parse','HEAD').toString().trim(),linkObserved=git(symlink.repo,'diff','--no-renames','--name-only','-z',symlink.after,linkAfter,'--');fs.writeFileSync(symlink.observedFile,linkObserved);errorCode(()=>inspectChangeEnvelope({...symlink.args,before:symlink.after,after:linkAfter,githubSha:linkAfter}),'TREE_ENTRY');}));
test('baseline identity, types and arithmetic are governed without pinning tranche counts',()=>{const next={...baseline(),structurally_complete_requirements:20,requirement_complete_total:55};delete next.derived_not_implemented_requirements;assert.equal(validateBaseline(Buffer.from(JSON.stringify(next)),1).derived_not_implemented_requirements,84);for(const mutation of [{catalog_id:'wrong'},{core_commit:'b'.repeat(40)},{core_sha256:digest},{requirement_complete_total:56},{structurally_complete_requirements:'20'},{conformance_claimed:true}])assert.throws(()=>validateBaseline(Buffer.from(JSON.stringify({...next,...mutation})),1),CIEvidenceError);});
test('V1 and every changed-envelope binding mutation are rejected by comparison',()=>withTemp(root=>{for(const[field,value]of [['schema_version','janus-ci-gate2-replica-summary-v1'],['run_id','0'],['run_attempt',2]]){const left=path.join(root,`${field}-left`),right=path.join(root,`${field}-right`);evidence(left,'replica-1');evidence(right,'replica-2');const altered=summary('replica-2');altered[field]=value;replaceSummary(right,altered);assert.throws(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),CIEvidenceError);}for(const field of ['profile','parent','commit','changed_path_count','changed_paths_sha256','changed_paths']){const left=path.join(root,`env-${field}-left`),right=path.join(root,`env-${field}-right`);evidence(left,'replica-1');evidence(right,'replica-2');const altered=summary('replica-2');if(field==='profile')altered.change_envelope.profile='CONFORMANCE_CONTENT';else if(field==='parent')altered.change_envelope.parent='c'.repeat(40);else if(field==='commit'){altered.change_envelope.commit='c'.repeat(40);altered.commit='c'.repeat(40);}else if(field==='changed_path_count')altered.change_envelope.changed_path_count++;else if(field==='changed_paths_sha256')altered.change_envelope.changed_paths_sha256='b'.repeat(64);else altered.change_envelope.changed_paths=[CONFORMANCE_CONTENT_PATHS[0]];replaceSummary(right,altered);assert.throws(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),CIEvidenceError);}}));
test('prospective D092-D095 epoch binds counts and rejects cross-replica epoch mutation',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1',BOUNDED_CONSTITUTIVE_CONTENT_PATHS);evidence(right,'replica-2',BOUNDED_CONSTITUTIVE_CONTENT_PATHS);const compared=compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});assert.equal(compared.normalized_results['check-stateful'].scenario_count,64);assert.equal(compared.normalized_results['check-stateful'].stateful_complete_requirements,50);const altered=summary('replica-2',BOUNDED_CONSTITUTIVE_CONTENT_PATHS);altered.change_envelope.content_epoch='E_PLUS_006';replaceSummary(right,altered);assert.throws(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),CIEvidenceError);}));
test('prospective D053 epoch binds exact counts and rejects cross-replica epoch mutation',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1',D053_SINGLETON_CONTENT_PATHS);evidence(right,'replica-2',D053_SINGLETON_CONTENT_PATHS);const compared=compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});assert.equal(compared.change_envelope.content_epoch,'D053_SINGLETON');assert.equal(compared.normalized_results['check-stateful'].scenario_count,64);assert.equal(compared.normalized_results['check-stateful'].stateful_complete_requirements,51);assert.equal(compared.normalized_results['stateful-history-reference'].plan,39);const altered=summary('replica-2',D053_SINGLETON_CONTENT_PATHS);altered.change_envelope.content_epoch='D092_D095_009';replaceSummary(right,altered);assert.throws(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),CIEvidenceError);}));
test('prospective D077 epoch binds exact counts TAP and rejects cross-replica epoch mutation',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1',D077_SINGLETON_CONTENT_PATHS);evidence(right,'replica-2',D077_SINGLETON_CONTENT_PATHS);const compared=compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});assert.equal(compared.change_envelope.content_epoch,'D077_SINGLETON');assert.equal(compared.normalized_results['check-stateful'].scenario_count,64);assert.equal(compared.normalized_results['check-stateful'].stateful_complete_requirements,52);assert.equal(compared.normalized_results['check-stateful'].stateful_projection_requirements,6);assert.equal(compared.normalized_results['e-minus-evaluator'].plan,42);assert.equal(compared.normalized_results['stateful-history-reference'].plan,39);const altered=summary('replica-2',D077_SINGLETON_CONTENT_PATHS);altered.change_envelope.content_epoch='D053_SINGLETON';replaceSummary(right,altered);assert.throws(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),CIEvidenceError);}));
test('D077 rejects identically forged raw-bound baseline projection and derived counts',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1',D077_SINGLETON_CONTENT_PATHS);evidence(right,'replica-2',D077_SINGLETON_CONTENT_PATHS);for(const item of [left,right]){const file=path.join(item,'summary.json'),value=JSON.parse(fs.readFileSync(file));value.normalized_results.run.stateful_projection_covered_requirements=7;value.normalized_results.run.derived_not_implemented_requirements=67;const raw=Buffer.from(JSON.stringify(value.normalized_results.run)+'\n');mutateStream(item,'run','stdout',raw);value.deterministic_outputs.run=sha256(raw);replaceSummary(item,value);}errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'SUMMARY_BASELINE_VALUE');}));
test('Gate 2 controller exact content set is closed and rejects subsets supersets duplicates and mixtures',()=>{assert.equal(classifyChangedPaths(GATE_2_CONTROLLER_CONTENT_PATHS),'CONFORMANCE_CONTENT');for(const paths of [GATE_2_CONTROLLER_CONTENT_PATHS.slice(0,2),[...GATE_2_CONTROLLER_CONTENT_PATHS,'foreign'],[...GATE_2_CONTROLLER_CONTENT_PATHS,GATE_2_CONTROLLER_CONTENT_PATHS[0]],[CI_MAINTENANCE_PATHS[0],...GATE_2_CONTROLLER_CONTENT_PATHS],[...D077_SINGLETON_CONTENT_PATHS,...GATE_2_CONTROLLER_CONTENT_PATHS]])assert.throws(()=>classifyChangedPaths(paths),CIEvidenceError);});
test('Gate 2 controller epoch derives only from exact paths over the D077 identity',()=>withTemp(root=>{const fixture=envelopeRepo(root,GATE_2_CONTROLLER_CONTENT_PATHS,{beforeEpoch:'D077_SINGLETON',afterEpoch:'GATE_2_CONTROLLER'}),value=inspectChangeEnvelope(fixture.args),expected=expectedResultsForEnvelope(value);assert.equal(value.content_epoch,'GATE_2_CONTROLLER');assert.equal(value.profile,'CONFORMANCE_CONTENT');assert.deepEqual(value.changed_paths,[...GATE_2_CONTROLLER_CONTENT_PATHS].sort());assert.equal(expected.statefully_complete_requirements,52);assert.equal(expected.stateful_projection_requirements,6);assert.equal(expected.tap['gate-2-controller'],18);errorCode(()=>expectedResultsForEnvelope(envelope(GATE_2_CONTROLLER_CONTENT_PATHS,'D077_SINGLETON')),'CONTENT_EPOCH_PROFILE_MISMATCH');}));
test('D084 structural epoch closes one exact12 path set and rejects subsets supersets duplicates and mixtures',()=>{assert.equal(classifyChangedPaths(D084_STRUCTURAL_CONTENT_PATHS),'CONFORMANCE_CONTENT');for(const paths of [D084_STRUCTURAL_CONTENT_PATHS.slice(0,-1),[...D084_STRUCTURAL_CONTENT_PATHS,'foreign'],[...D084_STRUCTURAL_CONTENT_PATHS,D084_STRUCTURAL_CONTENT_PATHS[0]],[CI_MAINTENANCE_PATHS[0],...D084_STRUCTURAL_CONTENT_PATHS],[...D077_SINGLETON_CONTENT_PATHS,...D084_STRUCTURAL_CONTENT_PATHS]])assert.throws(()=>classifyChangedPaths(paths),CIEvidenceError);const expected=expectedResultsForEnvelope(envelope(D084_STRUCTURAL_CONTENT_PATHS));assert.equal(expected.fixture_count,43);assert.equal(expected.tap['schema-foundation'],7);assert.equal(expected.tap['gate-2-controller'],18);assert.deepEqual(expected.baseline_counts,{structurally_complete_requirements:21,statefully_complete_requirements:52,requirement_complete_total:73,schema_projection_covered_requirements:10,stateful_projection_covered_requirements:6,derived_not_implemented_requirements:67});assert.equal(expected.controller.technical_blockers,53);assert.equal(expected.controller.mandatory_incomplete,81);});
assert.equal(D084_STRUCTURAL_CONTENT_PATHS.length,12);
for(const omitted of D084_STRUCTURAL_CONTENT_PATHS){
 test(`D084 structural allowlist rejects omission of ${omitted}`,()=>{
  const paths=D084_STRUCTURAL_CONTENT_PATHS.filter(member=>member!==omitted);
  assert.equal(paths.length,11);
  errorCode(()=>classifyChangedPaths(paths),'CHANGE_PROFILE_FORBIDDEN');
 });
}
test('D084 structural epoch is derived only from the exact prospective catalog identity',()=>withTemp(root=>{writeEpochFiles(root,'D084_STRUCTURAL');assert.equal(deriveContentEpoch(root,D084_STRUCTURAL_CONTENT_PATHS),'D084_STRUCTURAL');const file=path.join(root,'conformance/core-lite-v0.2/requirements.json'),value=JSON.parse(fs.readFileSync(file));value.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D084').coverage_markers=[];fs.writeFileSync(file,JSON.stringify(value));assert.equal(deriveContentEpoch(root,D084_STRUCTURAL_CONTENT_PATHS),'D077_SINGLETON');errorCode(()=>expectedResultsForEnvelope(envelope(D084_STRUCTURAL_CONTENT_PATHS,'D077_SINGLETON')),'CONTENT_EPOCH_PROFILE_MISMATCH');}));
test('D091 epoch binds the literal exact11 and the projected stateful inventory',()=>withTemp(root=>{
 const paths=D091_STATEFUL_CONTENT_PATHS;
 assert.equal(sha256(Buffer.from(paths.join('\0')+'\0')),'570db580dd05cff9a53376bf554b429db80846134f1d889b80277b58d739f748');
 assert.equal(classifyChangedPaths([...paths].reverse()),'CONFORMANCE_CONTENT');
 for(const omitted of paths)errorCode(()=>classifyChangedPaths(paths.filter(member=>member!==omitted)),'CHANGE_PROFILE_FORBIDDEN');
 for(const extra of [CI_MAINTENANCE_PATHS[0],D084_STRUCTURAL_CONTENT_PATHS.find(member=>!paths.includes(member))])errorCode(()=>classifyChangedPaths([...paths,extra]),'CHANGE_PROFILE_FORBIDDEN');
 errorCode(()=>classifyChangedPaths([...paths,paths[0]]),'CHANGE_PROFILE_EMPTY');
 errorCode(()=>expectedResultsForEnvelope(envelope(paths,'D084_STRUCTURAL')),'CONTENT_EPOCH_PROFILE_MISMATCH');
 errorCode(()=>expectedResultsForEnvelope(envelope(D084_STRUCTURAL_CONTENT_PATHS,'D091_STATEFUL')),'CONTENT_EPOCH_PROFILE_MISMATCH');
 writeEpochFiles(root,'D091_STATEFUL');
 assert.equal(deriveContentEpoch(root,paths),'D091_STATEFUL');
 const file=path.join(root,'conformance/core-lite-v0.2/scenarios/manifest.json'),manifest=JSON.parse(fs.readFileSync(file));
 manifest.scenario_ids.pop();fs.writeFileSync(file,JSON.stringify(manifest));
 errorCode(()=>deriveContentEpoch(root,paths),'CONTENT_EPOCH_UNKNOWN');
}));
test('D091 comparator accepts replicas with epoch-bound 74 and rejects a D084 controller stream',()=>withTemp(root=>{
 const leftRoot=path.join(root,'left'),rightRoot=path.join(root,'right'),paths=D091_STATEFUL_CONTENT_PATHS;
 evidence(leftRoot,'replica-1',paths);
 evidence(rightRoot,'replica-2',paths);
 const compare=()=>compareReplicaEvidence({leftRoot,rightRoot,leftDigest:'1'.repeat(64),rightDigest:'2'.repeat(64)});
 const value=compare(),expected=expectedResultsForEnvelope(envelope(paths));
 assert.equal(value.change_envelope.content_epoch,'D091_STATEFUL');
 assert.equal(expected.controller.complete,74);
 assert.equal(expected.scenario_count,65);
 assert.equal(expected.tap['stateful-history-reference'],40);
 const jsonId='gate-2-controller-json',markdownId='gate-2-controller-markdown';
 const d084=controllerDocument('D084_STRUCTURAL');
 const rejectsControllerStream=()=>assert.throws(compare,error=>
  error instanceof CIEvidenceError&&error.code==='RAW_SUMMARY_BINDING'&&error.message===jsonId);
 mutateStream(rightRoot,jsonId,'stdout',Buffer.from(stableObject(d084)));
 rejectsControllerStream();

 // Keep D091 counts and evidence and replace only the internal source identity.
 const document=controllerDocument('D091_STATEFUL');
 document.model.source_identity_sha256=d084.model.source_identity_sha256;
 document.model_sha256=sha256(Buffer.from(stableObject(document.model)));
 const json=Buffer.from(stableObject(document)),markdown=Buffer.from(controllerMarkdown(document));
 const rebound=summary('replica-2',paths);
 rebound.normalized_results[jsonId]=controllerJsonSummary(document);
 rebound.normalized_results[markdownId]={model_sha256:document.model_sha256,sha256:sha256(markdown)};
 rebound.deterministic_outputs[jsonId]=sha256(json);
 rebound.deterministic_outputs[markdownId]=sha256(markdown);
 mutateStream(rightRoot,jsonId,'stdout',json);
 mutateStream(rightRoot,markdownId,'stdout',markdown);
 replaceSummary(rightRoot,rebound);
 rejectsControllerStream();
}));
test('L019-A01 epoch binds exact13 paths and rejects historical or mixed inventory',()=>withTemp(root=>{
 const paths=L019_A01_CONTENT_PATHS;
 assert.equal(sha256(Buffer.from(paths.join('\0')+'\0')),'3aff0c1120f45fea2b0b40ae3274b76db26f3a11c3b7564afbc644c35c75a63e');
 assert.equal(classifyChangedPaths(paths),'CONFORMANCE_CONTENT');
 for(const omitted of paths)errorCode(()=>classifyChangedPaths(paths.filter(member=>member!==omitted)),'CHANGE_PROFILE_FORBIDDEN');
 errorCode(()=>expectedResultsForEnvelope(envelope(D091_STATEFUL_CONTENT_PATHS,'L019_A01_DUE_SOURCE')),'CONTENT_EPOCH_PROFILE_MISMATCH');
 errorCode(()=>classifyChangedPaths([...paths,CI_MAINTENANCE_PATHS[0]]),'CHANGE_PROFILE_FORBIDDEN');
 errorCode(()=>classifyChangedPaths([...paths,paths[0]]),'CHANGE_PROFILE_EMPTY');
 errorCode(()=>expectedResultsForEnvelope(envelope(paths,'D091_STATEFUL')),'CONTENT_EPOCH_PROFILE_MISMATCH');
 writeEpochFiles(root,'L019_A01_DUE_SOURCE');
 assert.equal(deriveContentEpoch(root,paths),'L019_A01_DUE_SOURCE');
 const file=path.join(root,'conformance/core-lite-v0.2/scenarios/manifest.json'),manifest=JSON.parse(fs.readFileSync(file));
 manifest.scenario_ids.pop();fs.writeFileSync(file,JSON.stringify(manifest));
 errorCode(()=>deriveContentEpoch(root,paths),'CONTENT_EPOCH_UNKNOWN');
}));
test('L019-A01 comparison binds the 75-complete profile and the reduced projection partition',()=>withTemp(root=>{
 const paths=L019_A01_CONTENT_PATHS,leftRoot=path.join(root,'left'),rightRoot=path.join(root,'right');
 evidence(leftRoot,'replica-1',paths);
 evidence(rightRoot,'replica-2',paths);
 const compared=compareReplicaEvidence({leftRoot,rightRoot,leftDigest:'1'.repeat(64),rightDigest:'2'.repeat(64)});
 const value=compared.normalized_results;
 assert.equal(compared.change_envelope.content_epoch,'L019_A01_DUE_SOURCE');
 assert.equal(value.run.requirement_complete_total,75);
 assert.equal(value.run.stateful_projection_covered_requirements,5);
 assert.equal(value['e-minus-evaluator'].plan,43);
 assert.equal(value['check-stateful'].scenario_count,66);
 assert.equal(value['gate-2-controller-json'].technical_blockers,51);
 assert.equal(value['gate-2-controller-json'].model_sha256,value['gate-2-controller-markdown'].model_sha256);
}));
test('Audit Writer epoch binds the exact stateful paths to its distinct inventory and streams',()=>withTemp(root=>{
 const paths=D091_STATEFUL_CONTENT_PATHS,epoch='AUDIT_WRITER_AUTHORITY';
 assert.equal(sha256(Buffer.from(paths.join('\0')+'\0')),'570db580dd05cff9a53376bf554b429db80846134f1d889b80277b58d739f748');
 assert.equal(classifyChangedPaths(paths),'CONFORMANCE_CONTENT');
 for(const omitted of paths)errorCode(()=>classifyChangedPaths(paths.filter(member=>member!==omitted)),'CHANGE_PROFILE_FORBIDDEN');
 errorCode(()=>expectedResultsForEnvelope(envelope(L019_A01_CONTENT_PATHS,epoch)),'CONTENT_EPOCH_PROFILE_MISMATCH');
 writeEpochFiles(root,epoch);
 assert.equal(deriveContentEpoch(root,paths),epoch);
 const file=path.join(root,'conformance/core-lite-v0.2/requirements.json'),catalog=JSON.parse(fs.readFileSync(file));
 catalog.requirements.find(item=>item.requirement_id===auditWriterIds[1]).coverage_markers=['STATEFUL_PROJECTION_COVERED'];
 fs.writeFileSync(file,JSON.stringify(catalog));
 errorCode(()=>deriveContentEpoch(root,paths),'CONTENT_EPOCH_UNKNOWN');
 const left=path.join(root,'left'),right=path.join(root,'right');
 evidence(left,'replica-1',paths,epoch);evidence(right,'replica-2',paths,epoch);
 const compare=()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});
 const result=compare();
 assert.equal(result.normalized_results.run.requirement_complete_total,77);
 assert.equal(result.normalized_results.run.stateful_projection_covered_requirements,3);
 assert.equal(result.normalized_results['check-stateful'].scenario_count,68);
 assert.equal(result.normalized_results['stateful-history-reference'].plan,42);
 assert.equal(result.normalized_results['gate-2-controller-json'].technical_blockers,49);
 const document=controllerDocument(epoch);
 document.model.source_identity_sha256=controllerDocument('D091_STATEFUL').model.source_identity_sha256;
 document.model_sha256=sha256(Buffer.from(stableObject(document.model)));
 const jsonId='gate-2-controller-json',mdId='gate-2-controller-markdown';
 const json=Buffer.from(stableObject(document)),md=Buffer.from(controllerMarkdown(document));
 const rebound=summary('replica-2',paths,epoch);
 rebound.normalized_results[jsonId]=controllerJsonSummary(document);
 rebound.normalized_results[mdId]={model_sha256:document.model_sha256,sha256:sha256(md)};
 rebound.deterministic_outputs[jsonId]=sha256(json);
 rebound.deterministic_outputs[mdId]=sha256(md);
 mutateStream(right,jsonId,'stdout',json);mutateStream(right,mdId,'stdout',md);
 replaceSummary(right,rebound);
 assert.throws(compare,error=>error instanceof CIEvidenceError&&error.code==='RAW_SUMMARY_BINDING'&&error.message===jsonId);
}));
test('compaction epoch binds the exact12 paths, three records and 80-complete replicas',()=>withTemp(root=>{
 const paths=COMPACTION_CONTENT_PATHS,epoch='CANONICAL_LOG_COMPACTION';
 assert.equal(sha256(Buffer.from(paths.join('\0')+'\0')),'8a059c50a7cbd08128eb101e4accbfc89859a6508430c171e8acb729a2a49243');
 assert.equal(classifyChangedPaths(paths),'CONFORMANCE_CONTENT');
 for(const omitted of paths){
  const subset=paths.filter(item=>item!==omitted);
  if(omitted==='tools/core-conformance/lib/log-compaction.mjs')errorCode(()=>expectedResultsForEnvelope(envelope(subset,epoch)),'CONTENT_EPOCH_PROFILE_MISMATCH');
  else errorCode(()=>classifyChangedPaths(subset),'CHANGE_PROFILE_FORBIDDEN');
 }
 errorCode(()=>classifyChangedPaths([...paths,paths[0]]),'CHANGE_PROFILE_EMPTY');
 errorCode(()=>classifyChangedPaths([...paths,CI_MAINTENANCE_PATHS[0]]),'CHANGE_PROFILE_FORBIDDEN');
 writeEpochFiles(root,epoch);
 assert.equal(deriveContentEpoch(root,paths),epoch);
 const file=path.join(root,'conformance/core-lite-v0.2/scenarios/manifest.json'),manifest=JSON.parse(fs.readFileSync(file));
 manifest.scenario_ids.pop();fs.writeFileSync(file,JSON.stringify(manifest));
 errorCode(()=>deriveContentEpoch(root,paths),'CONTENT_EPOCH_UNKNOWN');
 const left=path.join(root,'left'),right=path.join(root,'right');
 evidence(left,'replica-1',paths);evidence(right,'replica-2',paths);
 const compare=()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});
 const result=compare();
 assert.equal(result.change_envelope.content_epoch,epoch);
 assert.equal(result.normalized_results.run.requirement_complete_total,80);
 assert.equal(result.normalized_results['check-stateful'].scenario_count,71);
 assert.equal(result.normalized_results['stateful-history-reference'].plan,45);
 assert.equal(result.normalized_results['gate-2-controller-json'].technical_blockers,46);
 const doc=controllerDocument(epoch);
 doc.model.source_identity_sha256=controllerDocument('AUDIT_WRITER_AUTHORITY').model.source_identity_sha256;
 doc.model_sha256=sha256(Buffer.from(stableObject(doc.model)));
 const jsonId='gate-2-controller-json',mdId='gate-2-controller-markdown';
 const json=Buffer.from(stableObject(doc)),md=Buffer.from(controllerMarkdown(doc));
 const rebound=summary('replica-2',paths);
 rebound.normalized_results[jsonId]=controllerJsonSummary(doc);
 rebound.normalized_results[mdId]={model_sha256:doc.model_sha256,sha256:sha256(md)};
 rebound.deterministic_outputs[jsonId]=sha256(json);
 rebound.deterministic_outputs[mdId]=sha256(md);
 mutateStream(right,jsonId,'stdout',json);mutateStream(right,mdId,'stdout',md);
 replaceSummary(right,rebound);
 assert.throws(compare,error=>error instanceof CIEvidenceError&&error.code==='RAW_SUMMARY_BINDING'&&error.message===jsonId);
}));
test('reevaluation epoch binds the exact12 paths, three records and 83-complete replicas',()=>withTemp(root=>{
 const paths=REEVALUATION_CONTENT_PATHS,epoch='DETERMINISTIC_REEVALUATION';
 assert.equal(sha256(Buffer.from(paths.join('\0')+'\0')),'9bc5e542a789c6026040005f6df8f46ebc0047a816083e32621d697c3f827960');
 assert.equal(classifyChangedPaths(paths),'CONFORMANCE_CONTENT');
 for(const omitted of paths){
  const subset=paths.filter(item=>item!==omitted);
  if(omitted==='tools/core-conformance/lib/reevaluation-view.mjs')errorCode(()=>expectedResultsForEnvelope(envelope(subset,epoch)),'CONTENT_EPOCH_PROFILE_MISMATCH');
  else errorCode(()=>classifyChangedPaths(subset),'CHANGE_PROFILE_FORBIDDEN');
 }
 errorCode(()=>classifyChangedPaths([...paths,paths[0]]),'CHANGE_PROFILE_EMPTY');
 errorCode(()=>classifyChangedPaths([...paths,CI_MAINTENANCE_PATHS[0]]),'CHANGE_PROFILE_FORBIDDEN');
 writeEpochFiles(root,epoch);
 assert.equal(deriveContentEpoch(root,paths),epoch);
 const file=path.join(root,'conformance/core-lite-v0.2/scenarios/manifest.json'),manifest=JSON.parse(fs.readFileSync(file));
 manifest.scenario_ids.pop();fs.writeFileSync(file,JSON.stringify(manifest));
 errorCode(()=>deriveContentEpoch(root,paths),'CONTENT_EPOCH_UNKNOWN');
 const left=path.join(root,'left'),right=path.join(root,'right');
 evidence(left,'replica-1',paths);evidence(right,'replica-2',paths);
 const compare=()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});
 const result=compare();
 assert.equal(result.change_envelope.content_epoch,epoch);
 assert.equal(result.normalized_results.run.requirement_complete_total,83);
 assert.equal(result.normalized_results['check-stateful'].scenario_count,74);
 assert.equal(result.normalized_results['stateful-history-reference'].plan,48);
 assert.equal(result.normalized_results['gate-2-controller-json'].technical_blockers,43);
 const doc=controllerDocument(epoch);
 doc.model.source_identity_sha256=controllerDocument('CANONICAL_LOG_COMPACTION').model.source_identity_sha256;
 doc.model_sha256=sha256(Buffer.from(stableObject(doc.model)));
 const jsonId='gate-2-controller-json',mdId='gate-2-controller-markdown';
 const json=Buffer.from(stableObject(doc)),md=Buffer.from(controllerMarkdown(doc));
 const rebound=summary('replica-2',paths);
 rebound.normalized_results[jsonId]=controllerJsonSummary(doc);
 rebound.normalized_results[mdId]={model_sha256:doc.model_sha256,sha256:sha256(md)};
 rebound.deterministic_outputs[jsonId]=sha256(json);
 rebound.deterministic_outputs[mdId]=sha256(md);
 mutateStream(right,jsonId,'stdout',json);mutateStream(right,mdId,'stdout',md);
 replaceSummary(right,rebound);
 assert.throws(compare,error=>error instanceof CIEvidenceError&&error.code==='RAW_SUMMARY_BINDING'&&error.message===jsonId);
}));
test('canonical omission epoch binds the exact12 paths, three records and 86-complete replicas',()=>withTemp(root=>{
 const paths=CANONICAL_OMISSION_CONTENT_PATHS,epoch='CANONICAL_OMISSION_EVIDENCE';
 assert.equal(sha256(Buffer.from(paths.join('\0')+'\0')),'88c7dd2b98a5909cb79d5de10294fdb72a5b0ccf163bb052929a6051009f5fd8');
 assert.equal(classifyChangedPaths(paths),'CONFORMANCE_CONTENT');
 for(const omitted of paths){
  const subset=paths.filter(item=>item!==omitted);
  if(omitted==='tools/core-conformance/lib/canonical-omission-evidence.mjs')errorCode(()=>expectedResultsForEnvelope(envelope(subset,epoch)),'CONTENT_EPOCH_PROFILE_MISMATCH');
  else errorCode(()=>classifyChangedPaths(subset),'CHANGE_PROFILE_FORBIDDEN');
 }
 errorCode(()=>classifyChangedPaths([...paths,paths[0]]),'CHANGE_PROFILE_EMPTY');
 errorCode(()=>classifyChangedPaths([...paths,CI_MAINTENANCE_PATHS[0]]),'CHANGE_PROFILE_FORBIDDEN');
 writeEpochFiles(root,epoch);
 assert.equal(deriveContentEpoch(root,paths),epoch);
 const file=path.join(root,'conformance/core-lite-v0.2/scenarios/manifest.json'),manifest=JSON.parse(fs.readFileSync(file));
 manifest.scenario_ids.pop();fs.writeFileSync(file,JSON.stringify(manifest));
 errorCode(()=>deriveContentEpoch(root,paths),'CONTENT_EPOCH_UNKNOWN');
 const left=path.join(root,'left'),right=path.join(root,'right');
 evidence(left,'replica-1',paths);evidence(right,'replica-2',paths);
 const compare=()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});
 const result=compare();
 assert.equal(result.change_envelope.content_epoch,epoch);
 assert.equal(result.normalized_results.run.requirement_complete_total,86);
 assert.equal(result.normalized_results['check-stateful'].scenario_count,77);
 assert.equal(result.normalized_results['stateful-history-reference'].plan,51);
 assert.equal(result.normalized_results['gate-2-controller-json'].technical_blockers,40);
 const doc=controllerDocument(epoch);
 doc.model.source_identity_sha256=controllerDocument('DETERMINISTIC_REEVALUATION').model.source_identity_sha256;
 doc.model_sha256=sha256(Buffer.from(stableObject(doc.model)));
 const jsonId='gate-2-controller-json',mdId='gate-2-controller-markdown';
 const json=Buffer.from(stableObject(doc)),md=Buffer.from(controllerMarkdown(doc));
 const rebound=summary('replica-2',paths);
 rebound.normalized_results[jsonId]=controllerJsonSummary(doc);
 rebound.normalized_results[mdId]={model_sha256:doc.model_sha256,sha256:sha256(md)};
 rebound.deterministic_outputs[jsonId]=sha256(json);
 rebound.deterministic_outputs[mdId]=sha256(md);
 mutateStream(right,jsonId,'stdout',json);mutateStream(right,mdId,'stdout',md);
 replaceSummary(right,rebound);
 assert.throws(compare,error=>error instanceof CIEvidenceError&&error.code==='RAW_SUMMARY_BINDING'&&error.message===jsonId);
}));
test('governance evidence flow epoch binds the exact12 paths, four predicates and 90-complete replicas',()=>withTemp(root=>{
 const paths=GOVERNANCE_EVIDENCE_FLOW_CONTENT_PATHS,epoch='GOVERNANCE_EVIDENCE_FLOW';
 assert.equal(sha256(Buffer.from(paths.join('\0')+'\0')),'e9ff98a39757da4368864da4cdea9a43947a3d25c291923db5acb0618ec97b1d');
 assert.equal(classifyChangedPaths(paths),'CONFORMANCE_CONTENT');
 for(const omitted of paths){
  const subset=paths.filter(item=>item!==omitted);
  if(omitted==='tools/core-conformance/lib/governance-evidence-flow.mjs')errorCode(()=>expectedResultsForEnvelope(envelope(subset,epoch)),'CONTENT_EPOCH_PROFILE_MISMATCH');
  else errorCode(()=>classifyChangedPaths(subset),'CHANGE_PROFILE_FORBIDDEN');
 }
 errorCode(()=>classifyChangedPaths([...paths,paths[0]]),'CHANGE_PROFILE_EMPTY');
 errorCode(()=>classifyChangedPaths([...paths,CI_MAINTENANCE_PATHS[0]]),'CHANGE_PROFILE_FORBIDDEN');
 writeEpochFiles(root,epoch);
 assert.equal(deriveContentEpoch(root,paths),epoch);
 const file=path.join(root,'conformance/core-lite-v0.2/scenarios/manifest.json'),manifest=JSON.parse(fs.readFileSync(file));
 manifest.scenario_ids.pop();fs.writeFileSync(file,JSON.stringify(manifest));
 errorCode(()=>deriveContentEpoch(root,paths),'CONTENT_EPOCH_UNKNOWN');
 const left=path.join(root,'left'),right=path.join(root,'right');
 evidence(left,'replica-1',paths);evidence(right,'replica-2',paths);
 const compare=()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});
 const result=compare();
 assert.equal(result.change_envelope.content_epoch,epoch);
 assert.equal(result.normalized_results.run.requirement_complete_total,90);
 assert.equal(result.normalized_results['check-stateful'].scenario_count,81);
 assert.equal(result.normalized_results['stateful-history-reference'].plan,55);
 assert.equal(result.normalized_results['gate-2-controller-json'].technical_blockers,36);
 const doc=controllerDocument(epoch);
 doc.model.source_identity_sha256=controllerDocument('CANONICAL_OMISSION_EVIDENCE').model.source_identity_sha256;
 doc.model_sha256=sha256(Buffer.from(stableObject(doc.model)));
 const jsonId='gate-2-controller-json',mdId='gate-2-controller-markdown';
 const json=Buffer.from(stableObject(doc)),md=Buffer.from(controllerMarkdown(doc));
 const rebound=summary('replica-2',paths);
 rebound.normalized_results[jsonId]=controllerJsonSummary(doc);
 rebound.normalized_results[mdId]={model_sha256:doc.model_sha256,sha256:sha256(md)};
 rebound.deterministic_outputs[jsonId]=sha256(json);
 rebound.deterministic_outputs[mdId]=sha256(md);
 mutateStream(right,jsonId,'stdout',json);mutateStream(right,mdId,'stdout',md);
 replaceSummary(right,rebound);
 assert.throws(compare,error=>error instanceof CIEvidenceError&&error.code==='RAW_SUMMARY_BINDING'&&error.message===jsonId);
}));
test('canonical record routing epoch binds the exact12 paths, five predicates and 95-complete replicas',()=>withTemp(root=>{
 const paths=CANONICAL_RECORD_ROUTING_CONTENT_PATHS,epoch='CANONICAL_RECORD_ROUTING';
 assert.equal(sha256(Buffer.from(paths.join('\0')+'\0')),'22d7f9b63b4e7d6f298b61f2c33ee561b962716cb98a8beec1d46c4c1c3fbd7f');
 assert.equal(classifyChangedPaths(paths),'CONFORMANCE_CONTENT');
 for(const omitted of paths){
  const subset=paths.filter(item=>item!==omitted);
  if(omitted==='tools/core-conformance/lib/canonical-record-routing.mjs')errorCode(()=>expectedResultsForEnvelope(envelope(subset,epoch)),'CONTENT_EPOCH_PROFILE_MISMATCH');
  else errorCode(()=>classifyChangedPaths(subset),'CHANGE_PROFILE_FORBIDDEN');
 }
 errorCode(()=>classifyChangedPaths([...paths,paths[0]]),'CHANGE_PROFILE_EMPTY');
 errorCode(()=>classifyChangedPaths([...paths,CI_MAINTENANCE_PATHS[0]]),'CHANGE_PROFILE_FORBIDDEN');
 writeEpochFiles(root,epoch);
 assert.equal(deriveContentEpoch(root,paths),epoch);
 const file=path.join(root,'conformance/core-lite-v0.2/scenarios/manifest.json'),manifest=JSON.parse(fs.readFileSync(file));
 manifest.scenario_ids.pop();fs.writeFileSync(file,JSON.stringify(manifest));
 errorCode(()=>deriveContentEpoch(root,paths),'CONTENT_EPOCH_UNKNOWN');
 const left=path.join(root,'left'),right=path.join(root,'right');
 evidence(left,'replica-1',paths);evidence(right,'replica-2',paths);
 const compare=()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});
 const result=compare();
 assert.equal(result.change_envelope.content_epoch,epoch);
 assert.equal(result.normalized_results.run.requirement_complete_total,95);
 assert.equal(result.normalized_results['check-stateful'].scenario_count,86);
 assert.equal(result.normalized_results['stateful-history-reference'].plan,60);
 assert.equal(result.normalized_results['gate-2-controller-json'].technical_blockers,31);
 const doc=controllerDocument(epoch);
 doc.model.source_identity_sha256=controllerDocument('GOVERNANCE_EVIDENCE_FLOW').model.source_identity_sha256;
 doc.model_sha256=sha256(Buffer.from(stableObject(doc.model)));
 const jsonId='gate-2-controller-json',mdId='gate-2-controller-markdown';
 const json=Buffer.from(stableObject(doc)),md=Buffer.from(controllerMarkdown(doc));
 const rebound=summary('replica-2',paths);
 rebound.normalized_results[jsonId]=controllerJsonSummary(doc);
 rebound.normalized_results[mdId]={model_sha256:doc.model_sha256,sha256:sha256(md)};
 rebound.deterministic_outputs[jsonId]=sha256(json);
 rebound.deterministic_outputs[mdId]=sha256(md);
 mutateStream(right,jsonId,'stdout',json);mutateStream(right,mdId,'stdout',md);
 replaceSummary(right,rebound);
 assert.throws(compare,error=>error instanceof CIEvidenceError&&error.code==='RAW_SUMMARY_BINDING'&&error.message===jsonId);
}));
test('deterministic E-minus scope epoch binds the exact16 paths and 100-complete replicas',()=>withTemp(root=>{
 const paths=DETERMINISTIC_E_MINUS_SCOPE_CONTENT_PATHS,epoch='DETERMINISTIC_E_MINUS_SCOPE';
 assert.equal(sha256(Buffer.from(paths.join('\0')+'\0')),'6763f12b3498b0c3d22ee635ed99387487f2479f75f00c417b2c0eec64779d87');
 assert.equal(classifyChangedPaths(paths),'CONFORMANCE_CONTENT');
 for(const omitted of paths){
  const subset=paths.filter(item=>item!==omitted);
  errorCode(()=>classifyChangedPaths(subset),'CHANGE_PROFILE_FORBIDDEN');
 }
 errorCode(()=>classifyChangedPaths([...paths,paths[0]]),'CHANGE_PROFILE_EMPTY');
 errorCode(()=>classifyChangedPaths([...paths,CI_MAINTENANCE_PATHS[0]]),'CHANGE_PROFILE_FORBIDDEN');
 writeEpochFiles(root,epoch);
 assert.equal(deriveContentEpoch(root,paths),epoch);
 const file=path.join(root,'conformance/core-lite-v0.2/scenarios/manifest.json'),manifest=JSON.parse(fs.readFileSync(file));
 manifest.scenario_ids.pop();fs.writeFileSync(file,JSON.stringify(manifest));
 errorCode(()=>deriveContentEpoch(root,paths),'CONTENT_EPOCH_UNKNOWN');
 const left=path.join(root,'left'),right=path.join(root,'right');
 evidence(left,'replica-1',paths);evidence(right,'replica-2',paths);
 const compare=()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});
 const result=compare();
 assert.equal(result.change_envelope.content_epoch,epoch);
 assert.equal(result.normalized_results.run.requirement_complete_total,100);
 assert.equal(result.normalized_results['check-stateful'].scenario_count,86);
 assert.equal(result.normalized_results['stateful-history-reference'].plan,60);
 assert.equal(result.normalized_results['gate-2-controller-json'].technical_blockers,26);
 assert.equal(result.normalized_results.run.schema_projection_covered_requirements,5);
 assert.equal(result.normalized_results['check-schemas'].schema_count,7);
 assert.equal(result.normalized_results['check-schemas'].fixture_count,49);
 assert.equal(result.normalized_results['schema-foundation'].plan,8);
 assert.equal(result.normalized_results['e-minus-evaluator'].plan,48);
 const prior=expectedResultsForEnvelope(envelope(CANONICAL_RECORD_ROUTING_CONTENT_PATHS,'CANONICAL_RECORD_ROUTING'));
 assert.deepEqual([prior.schema_count,prior.fixture_count,prior.controller.schema_projections],[6,43,10]);
 const wrongSchema=governedJsonRaw('check-schemas',summary('replica-2',paths));
 const obsolete=JSON.parse(wrongSchema);obsolete.schema_count=6;
 errorCode(()=>validateCheckSchemas(Buffer.from(JSON.stringify(obsolete)),expectedResultsForEnvelope(envelope(paths,epoch))),'SCHEMA_RESULT');
 const doc=controllerDocument(epoch);
 doc.model.source_identity_sha256=controllerDocument('CANONICAL_RECORD_ROUTING').model.source_identity_sha256;
 doc.model_sha256=sha256(Buffer.from(stableObject(doc.model)));
 const jsonId='gate-2-controller-json',mdId='gate-2-controller-markdown';
 const json=Buffer.from(stableObject(doc)),md=Buffer.from(controllerMarkdown(doc));
 const rebound=summary('replica-2',paths);
 rebound.normalized_results[jsonId]=controllerJsonSummary(doc);
 rebound.normalized_results[mdId]={model_sha256:doc.model_sha256,sha256:sha256(md)};
 rebound.deterministic_outputs[jsonId]=sha256(json);
 rebound.deterministic_outputs[mdId]=sha256(md);
 mutateStream(right,jsonId,'stdout',json);mutateStream(right,mdId,'stdout',md);
 replaceSummary(right,rebound);
 assert.throws(compare,error=>error instanceof CIEvidenceError&&error.code==='RAW_SUMMARY_BINDING'&&error.message===jsonId);
}));
test('versioned E-minus expectation epoch binds the exact16 paths and 103-complete replicas',()=>withTemp(root=>{
 const paths=VERSIONED_E_MINUS_EXPECTATION_CONTENT_PATHS,epoch='VERSIONED_E_MINUS_EXPECTATION';
 assert.equal(sha256(Buffer.from(paths.join('\0')+'\0')),'630e8f94a3ac0af3b0744e654ab428ee6a51956c896db7f23b31155e39c24682');
 assert.equal(classifyChangedPaths(paths),'CONFORMANCE_CONTENT');
 for(const omitted of paths){
  const subset=paths.filter(item=>item!==omitted);
  errorCode(()=>classifyChangedPaths(subset),'CHANGE_PROFILE_FORBIDDEN');
 }
 errorCode(()=>classifyChangedPaths([...paths,paths[0]]),'CHANGE_PROFILE_EMPTY');
 errorCode(()=>classifyChangedPaths([...paths,CI_MAINTENANCE_PATHS[0]]),'CHANGE_PROFILE_FORBIDDEN');
 writeEpochFiles(root,epoch);
 assert.equal(deriveContentEpoch(root,paths),epoch);
 const file=path.join(root,'conformance/core-lite-v0.2/scenarios/manifest.json'),manifest=JSON.parse(fs.readFileSync(file));
 manifest.scenario_ids.pop();fs.writeFileSync(file,JSON.stringify(manifest));
 errorCode(()=>deriveContentEpoch(root,paths),'CONTENT_EPOCH_UNKNOWN');
 const left=path.join(root,'left'),right=path.join(root,'right');
 evidence(left,'replica-1',paths);evidence(right,'replica-2',paths);
 const compare=()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});
 const result=compare();
 assert.equal(result.change_envelope.content_epoch,epoch);
 assert.equal(result.normalized_results.run.requirement_complete_total,103);
 assert.equal(result.normalized_results['check-stateful'].scenario_count,86);
 assert.equal(result.normalized_results['stateful-history-reference'].plan,60);
 assert.equal(result.normalized_results['gate-2-controller-json'].technical_blockers,23);
 assert.equal(result.normalized_results.run.schema_projection_covered_requirements,2);
 assert.equal(result.normalized_results['check-schemas'].schema_count,8);
 assert.equal(result.normalized_results['check-schemas'].fixture_count,53);
 assert.equal(result.normalized_results['schema-foundation'].plan,9);
 assert.equal(result.normalized_results['e-minus-evaluator'].plan,51);
 const prior=expectedResultsForEnvelope(envelope(DETERMINISTIC_E_MINUS_SCOPE_CONTENT_PATHS,'DETERMINISTIC_E_MINUS_SCOPE'));
 assert.deepEqual([prior.schema_count,prior.fixture_count,prior.controller.schema_projections],[7,49,5]);
 const wrongSchema=governedJsonRaw('check-schemas',summary('replica-2',paths));
 const obsolete=JSON.parse(wrongSchema);obsolete.schema_count=7;
 errorCode(()=>validateCheckSchemas(Buffer.from(JSON.stringify(obsolete)),expectedResultsForEnvelope(envelope(paths,epoch))),'SCHEMA_RESULT');
 const doc=controllerDocument(epoch);
 doc.model.source_identity_sha256=controllerDocument('DETERMINISTIC_E_MINUS_SCOPE').model.source_identity_sha256;
 doc.model_sha256=sha256(Buffer.from(stableObject(doc.model)));
 const jsonId='gate-2-controller-json',mdId='gate-2-controller-markdown';
 const json=Buffer.from(stableObject(doc)),md=Buffer.from(controllerMarkdown(doc));
 const rebound=summary('replica-2',paths);
 rebound.normalized_results[jsonId]=controllerJsonSummary(doc);
 rebound.normalized_results[mdId]={model_sha256:doc.model_sha256,sha256:sha256(md)};
 rebound.deterministic_outputs[jsonId]=sha256(json);
 rebound.deterministic_outputs[mdId]=sha256(md);
 mutateStream(right,jsonId,'stdout',json);mutateStream(right,mdId,'stdout',md);
 replaceSummary(right,rebound);
 assert.throws(compare,error=>error instanceof CIEvidenceError&&error.code==='RAW_SUMMARY_BINDING'&&error.message===jsonId);
}));
test('bound E-minus references epoch binds the exact19 paths and 107-complete replicas',()=>withTemp(root=>{
 const paths=BOUND_E_MINUS_REFERENCES_CONTENT_PATHS,epoch='BOUND_E_MINUS_REFERENCES';
 assert.equal(sha256(Buffer.from(paths.join('\0')+'\0')),'0570b8d462cbc7a8df474c886e69fe2357aada9226f9788c64a79e1b346e213e');
 assert.equal(classifyChangedPaths(paths),'CONFORMANCE_CONTENT');
 for(const omitted of paths){
  const subset=paths.filter(item=>item!==omitted);
  errorCode(()=>classifyChangedPaths(subset),'CHANGE_PROFILE_FORBIDDEN');
 }
 errorCode(()=>classifyChangedPaths([...paths,paths[0]]),'CHANGE_PROFILE_EMPTY');
 errorCode(()=>classifyChangedPaths([...paths,CI_MAINTENANCE_PATHS[0]]),'CHANGE_PROFILE_FORBIDDEN');
 writeEpochFiles(root,epoch);
 assert.equal(deriveContentEpoch(root,paths),epoch);
 const file=path.join(root,'conformance/core-lite-v0.2/scenarios/manifest.json'),manifest=JSON.parse(fs.readFileSync(file));
 manifest.scenario_ids.pop();fs.writeFileSync(file,JSON.stringify(manifest));
 errorCode(()=>deriveContentEpoch(root,paths),'CONTENT_EPOCH_UNKNOWN');
 const left=path.join(root,'left'),right=path.join(root,'right');
 evidence(left,'replica-1',paths);evidence(right,'replica-2',paths);
 const compare=()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});
 const result=compare();
 assert.equal(result.change_envelope.content_epoch,epoch);
 assert.equal(result.normalized_results.run.requirement_complete_total,107);
 assert.equal(result.normalized_results['check-stateful'].scenario_count,86);
 assert.equal(result.normalized_results['stateful-history-reference'].plan,62);
 assert.equal(result.normalized_results['gate-2-controller-json'].technical_blockers,19);
 assert.equal(result.normalized_results.run.schema_projection_covered_requirements,0);
 assert.equal(result.normalized_results['check-schemas'].schema_count,9);
 assert.equal(result.normalized_results['check-schemas'].fixture_count,59);
 assert.equal(result.normalized_results['schema-foundation'].plan,10);
 assert.equal(result.normalized_results['e-minus-evaluator'].plan,53);
 const prior=expectedResultsForEnvelope(envelope(VERSIONED_E_MINUS_EXPECTATION_CONTENT_PATHS,'VERSIONED_E_MINUS_EXPECTATION'));
 assert.deepEqual([prior.schema_count,prior.fixture_count,prior.controller.schema_projections],[8,53,2]);
 const wrongSchema=governedJsonRaw('check-schemas',summary('replica-2',paths));
 const obsolete=JSON.parse(wrongSchema);obsolete.schema_count=8;
 errorCode(()=>validateCheckSchemas(Buffer.from(JSON.stringify(obsolete)),expectedResultsForEnvelope(envelope(paths,epoch))),'SCHEMA_RESULT');
 const doc=controllerDocument(epoch);
 doc.model.source_identity_sha256=controllerDocument('VERSIONED_E_MINUS_EXPECTATION').model.source_identity_sha256;
 doc.model_sha256=sha256(Buffer.from(stableObject(doc.model)));
 const jsonId='gate-2-controller-json',mdId='gate-2-controller-markdown';
 const json=Buffer.from(stableObject(doc)),md=Buffer.from(controllerMarkdown(doc));
 const rebound=summary('replica-2',paths);
 rebound.normalized_results[jsonId]=controllerJsonSummary(doc);
 rebound.normalized_results[mdId]={model_sha256:doc.model_sha256,sha256:sha256(md)};
 rebound.deterministic_outputs[jsonId]=sha256(json);
 rebound.deterministic_outputs[mdId]=sha256(md);
 mutateStream(right,jsonId,'stdout',json);mutateStream(right,mdId,'stdout',md);
 replaceSummary(right,rebound);
 assert.throws(compare,error=>error instanceof CIEvidenceError&&error.code==='RAW_SUMMARY_BINDING'&&error.message===jsonId);
}));
test('canonical log material epoch binds the exact20 paths and 112-complete replicas',()=>withTemp(root=>{
 const paths=CANONICAL_LOG_MATERIAL_CONTENT_PATHS,epoch='CANONICAL_LOG_MATERIAL';
 assert.equal(sha256(Buffer.from(paths.join('\0')+'\0')),'fe04cba1e475673fa44dbf1eb53c71a738b4451c37cd12b268e34e380d83c217');
 assert.equal(classifyChangedPaths(paths),'CONFORMANCE_CONTENT');
 for(const omitted of paths){
  const subset=paths.filter(item=>item!==omitted);
  errorCode(()=>classifyChangedPaths(subset),'CHANGE_PROFILE_FORBIDDEN');
 }
 errorCode(()=>classifyChangedPaths([...paths,paths[0]]),'CHANGE_PROFILE_EMPTY');
 errorCode(()=>classifyChangedPaths([...paths,CI_MAINTENANCE_PATHS[0]]),'CHANGE_PROFILE_FORBIDDEN');
 writeEpochFiles(root,epoch);
 assert.equal(deriveContentEpoch(root,paths),epoch);
 const file=path.join(root,'conformance/core-lite-v0.2/scenarios/manifest.json'),manifest=JSON.parse(fs.readFileSync(file));
 manifest.scenario_ids.pop();fs.writeFileSync(file,JSON.stringify(manifest));
 errorCode(()=>deriveContentEpoch(root,paths),'CONTENT_EPOCH_UNKNOWN');
 const left=path.join(root,'left'),right=path.join(root,'right');
 evidence(left,'replica-1',paths);evidence(right,'replica-2',paths);
 const compare=()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});
 const result=compare();
 assert.equal(result.change_envelope.content_epoch,epoch);
 assert.equal(result.normalized_results.run.requirement_complete_total,112);
 assert.equal(result.normalized_results['check-stateful'].scenario_count,86);
 assert.equal(result.normalized_results['stateful-history-reference'].plan,67);
 assert.equal(result.normalized_results['gate-2-controller-json'].technical_blockers,14);
 assert.equal(result.normalized_results.run.schema_projection_covered_requirements,0);
 assert.equal(result.normalized_results['check-schemas'].schema_count,12);
 assert.equal(result.normalized_results['check-schemas'].fixture_count,73);
 assert.equal(result.normalized_results['schema-foundation'].plan,11);
 assert.equal(result.normalized_results['e-minus-evaluator'].plan,53);
 const prior=expectedResultsForEnvelope(envelope(BOUND_E_MINUS_REFERENCES_CONTENT_PATHS,'BOUND_E_MINUS_REFERENCES'));
 assert.deepEqual([prior.schema_count,prior.fixture_count,prior.controller.schema_projections],[9,59,0]);
 const wrongSchema=governedJsonRaw('check-schemas',summary('replica-2',paths));
 const obsolete=JSON.parse(wrongSchema);obsolete.schema_count=9;
 errorCode(()=>validateCheckSchemas(Buffer.from(JSON.stringify(obsolete)),expectedResultsForEnvelope(envelope(paths,epoch))),'SCHEMA_RESULT');
 const doc=controllerDocument(epoch);
 doc.model.source_identity_sha256=controllerDocument('BOUND_E_MINUS_REFERENCES').model.source_identity_sha256;
 doc.model_sha256=sha256(Buffer.from(stableObject(doc.model)));
 const jsonId='gate-2-controller-json',mdId='gate-2-controller-markdown';
 const json=Buffer.from(stableObject(doc)),md=Buffer.from(controllerMarkdown(doc));
 const rebound=summary('replica-2',paths);
 rebound.normalized_results[jsonId]=controllerJsonSummary(doc);
 rebound.normalized_results[mdId]={model_sha256:doc.model_sha256,sha256:sha256(md)};
 rebound.deterministic_outputs[jsonId]=sha256(json);
 rebound.deterministic_outputs[mdId]=sha256(md);
 mutateStream(right,jsonId,'stdout',json);mutateStream(right,mdId,'stdout',md);
 replaceSummary(right,rebound);
 assert.throws(compare,error=>error instanceof CIEvidenceError&&error.code==='RAW_SUMMARY_BINDING'&&error.message===jsonId);
}));
test('distinct evidence material epoch binds the exact17 paths and 114-complete replicas',()=>withTemp(root=>{
 const paths=DISTINCT_EVIDENCE_MATERIAL_CONTENT_PATHS,epoch='DISTINCT_EVIDENCE_MATERIAL';
 assert.equal(sha256(Buffer.from(paths.join('\0')+'\0')),'3f85149973483b99784172e29e4ff21ccc31d97e072d2ba85b6739ab6cd4cff1');
 assert.equal(classifyChangedPaths(paths),'CONFORMANCE_CONTENT');
 for(const omitted of paths){
  const subset=paths.filter(item=>item!==omitted);
  errorCode(()=>classifyChangedPaths(subset),'CHANGE_PROFILE_FORBIDDEN');
 }
 errorCode(()=>classifyChangedPaths([...paths,paths[0]]),'CHANGE_PROFILE_EMPTY');
 errorCode(()=>classifyChangedPaths([...paths,CI_MAINTENANCE_PATHS[0]]),'CHANGE_PROFILE_FORBIDDEN');
 writeEpochFiles(root,epoch);
 assert.equal(deriveContentEpoch(root,paths),epoch);
 const file=path.join(root,'conformance/core-lite-v0.2/scenarios/manifest.json'),manifest=JSON.parse(fs.readFileSync(file));
 manifest.scenario_ids.pop();fs.writeFileSync(file,JSON.stringify(manifest));
 errorCode(()=>deriveContentEpoch(root,paths),'CONTENT_EPOCH_UNKNOWN');
 const left=path.join(root,'left'),right=path.join(root,'right');
 evidence(left,'replica-1',paths);evidence(right,'replica-2',paths);
 const compare=()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});
 const result=compare();
 assert.equal(result.change_envelope.content_epoch,epoch);
 assert.equal(result.normalized_results.run.requirement_complete_total,114);
 assert.equal(result.normalized_results['check-stateful'].scenario_count,86);
 assert.equal(result.normalized_results['stateful-history-reference'].plan,69);
 assert.equal(result.normalized_results['gate-2-controller-json'].technical_blockers,12);
 assert.equal(result.normalized_results.run.schema_projection_covered_requirements,0);
 assert.equal(result.normalized_results['check-schemas'].schema_count,14);
 assert.equal(result.normalized_results['check-schemas'].fixture_count,77);
 assert.equal(result.normalized_results['schema-foundation'].plan,12);
 assert.equal(result.normalized_results['e-minus-evaluator'].plan,53);
 const prior=expectedResultsForEnvelope(envelope(CANONICAL_LOG_MATERIAL_CONTENT_PATHS,'CANONICAL_LOG_MATERIAL'));
 assert.deepEqual([prior.schema_count,prior.fixture_count,prior.controller.schema_projections],[12,73,0]);
 const wrongSchema=governedJsonRaw('check-schemas',summary('replica-2',paths));
 const obsolete=JSON.parse(wrongSchema);obsolete.schema_count=12;
 errorCode(()=>validateCheckSchemas(Buffer.from(JSON.stringify(obsolete)),expectedResultsForEnvelope(envelope(paths,epoch))),'SCHEMA_RESULT');
 const doc=controllerDocument(epoch);
 doc.model.source_identity_sha256=controllerDocument('CANONICAL_LOG_MATERIAL').model.source_identity_sha256;
 doc.model_sha256=sha256(Buffer.from(stableObject(doc.model)));
 const jsonId='gate-2-controller-json',mdId='gate-2-controller-markdown';
 const json=Buffer.from(stableObject(doc)),md=Buffer.from(controllerMarkdown(doc));
 const rebound=summary('replica-2',paths);
 rebound.normalized_results[jsonId]=controllerJsonSummary(doc);
 rebound.normalized_results[mdId]={model_sha256:doc.model_sha256,sha256:sha256(md)};
 rebound.deterministic_outputs[jsonId]=sha256(json);
 rebound.deterministic_outputs[mdId]=sha256(md);
 mutateStream(right,jsonId,'stdout',json);mutateStream(right,mdId,'stdout',md);
 replaceSummary(right,rebound);
 assert.throws(compare,error=>error instanceof CIEvidenceError&&error.code==='RAW_SUMMARY_BINDING'&&error.message===jsonId);
}));
test('human decision roles epoch binds the exact17 paths and 118-complete replicas',()=>withTemp(root=>{
 const paths=HUMAN_DECISION_REFERENCE_ROLES_CONTENT_PATHS,epoch='HUMAN_DECISION_REFERENCE_ROLES';
 assert.equal(sha256(Buffer.from(paths.join('\0')+'\0')),'1ce79895649227fe6229e9dcb458a228438a7ea17be181700b5d5438be9732e5');
 assert.equal(classifyChangedPaths(paths),'CONFORMANCE_CONTENT');
 for(const omitted of paths){
  const subset=paths.filter(item=>item!==omitted);
  errorCode(()=>classifyChangedPaths(subset),'CHANGE_PROFILE_FORBIDDEN');
 }
 errorCode(()=>classifyChangedPaths([...paths,paths[0]]),'CHANGE_PROFILE_EMPTY');
 errorCode(()=>classifyChangedPaths([...paths,CI_MAINTENANCE_PATHS[0]]),'CHANGE_PROFILE_FORBIDDEN');
 writeEpochFiles(root,epoch);
 assert.equal(deriveContentEpoch(root,paths),epoch);
 const file=path.join(root,'conformance/core-lite-v0.2/scenarios/manifest.json'),manifest=JSON.parse(fs.readFileSync(file));
 manifest.scenario_ids.pop();fs.writeFileSync(file,JSON.stringify(manifest));
 errorCode(()=>deriveContentEpoch(root,paths),'CONTENT_EPOCH_UNKNOWN');
 const left=path.join(root,'left'),right=path.join(root,'right');
 evidence(left,'replica-1',paths);evidence(right,'replica-2',paths);
 const compare=()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});
 const result=compare();
 assert.equal(result.change_envelope.content_epoch,epoch);
 assert.equal(result.normalized_results.run.requirement_complete_total,118);
 assert.equal(result.normalized_results['check-stateful'].scenario_count,86);
 assert.equal(result.normalized_results['stateful-history-reference'].plan,73);
 assert.equal(result.normalized_results['gate-2-controller-json'].technical_blockers,8);
 assert.equal(result.normalized_results.run.schema_projection_covered_requirements,0);
 assert.equal(result.normalized_results['check-schemas'].schema_count,15);
 assert.equal(result.normalized_results['check-schemas'].fixture_count,85);
 assert.equal(result.normalized_results['schema-foundation'].plan,13);
 assert.equal(result.normalized_results['e-minus-evaluator'].plan,53);
 const prior=expectedResultsForEnvelope(envelope(DISTINCT_EVIDENCE_MATERIAL_CONTENT_PATHS,'DISTINCT_EVIDENCE_MATERIAL'));
 assert.deepEqual([prior.schema_count,prior.fixture_count,prior.controller.schema_projections],[14,77,0]);
 const wrongSchema=governedJsonRaw('check-schemas',summary('replica-2',paths));
 const obsolete=JSON.parse(wrongSchema);obsolete.schema_count=14;
 errorCode(()=>validateCheckSchemas(Buffer.from(JSON.stringify(obsolete)),expectedResultsForEnvelope(envelope(paths,epoch))),'SCHEMA_RESULT');
 const doc=controllerDocument(epoch);
 doc.model.source_identity_sha256=controllerDocument('DISTINCT_EVIDENCE_MATERIAL').model.source_identity_sha256;
 doc.model_sha256=sha256(Buffer.from(stableObject(doc.model)));
 const jsonId='gate-2-controller-json',mdId='gate-2-controller-markdown';
 const json=Buffer.from(stableObject(doc)),md=Buffer.from(controllerMarkdown(doc));
 const rebound=summary('replica-2',paths);
 rebound.normalized_results[jsonId]=controllerJsonSummary(doc);
 rebound.normalized_results[mdId]={model_sha256:doc.model_sha256,sha256:sha256(md)};
 rebound.deterministic_outputs[jsonId]=sha256(json);
 rebound.deterministic_outputs[mdId]=sha256(md);
 mutateStream(right,jsonId,'stdout',json);mutateStream(right,mdId,'stdout',md);
 replaceSummary(right,rebound);
 assert.throws(compare,error=>error instanceof CIEvidenceError&&error.code==='RAW_SUMMARY_BINDING'&&error.message===jsonId);
}));
test('temporal sources epoch binds the exact20 paths and 121-complete replicas',()=>withTemp(root=>{
 const paths=GOVERNED_TEMPORAL_SOURCES_CONTENT_PATHS,epoch='GOVERNED_TEMPORAL_SOURCES';
 assert.equal(sha256(Buffer.from(paths.join('\0')+'\0')),'f5111e6c6d6ad3f870eb2319d68146448db6923d5d70ece453c4e3deefc00149');
 assert.equal(classifyChangedPaths(paths),'CONFORMANCE_CONTENT');
 for(const omitted of paths){
  const subset=paths.filter(item=>item!==omitted);
  errorCode(()=>classifyChangedPaths(subset),'CHANGE_PROFILE_FORBIDDEN');
 }
 errorCode(()=>classifyChangedPaths([...paths,paths[0]]),'CHANGE_PROFILE_EMPTY');
 errorCode(()=>classifyChangedPaths([...paths,CI_MAINTENANCE_PATHS[0]]),'CHANGE_PROFILE_FORBIDDEN');
 writeEpochFiles(root,epoch);
 assert.equal(deriveContentEpoch(root,paths),epoch);
 const file=path.join(root,'conformance/core-lite-v0.2/scenarios/manifest.json'),manifest=JSON.parse(fs.readFileSync(file));
 manifest.scenario_ids.pop();fs.writeFileSync(file,JSON.stringify(manifest));
 errorCode(()=>deriveContentEpoch(root,paths),'CONTENT_EPOCH_UNKNOWN');
 const left=path.join(root,'left'),right=path.join(root,'right');
 evidence(left,'replica-1',paths);evidence(right,'replica-2',paths);
 const compare=()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});
 const result=compare();
 assert.equal(result.change_envelope.content_epoch,epoch);
 assert.equal(result.normalized_results.run.requirement_complete_total,121);
 assert.equal(result.normalized_results['check-stateful'].scenario_count,86);
 assert.equal(result.normalized_results['stateful-history-reference'].plan,76);
 assert.equal(result.normalized_results['gate-2-controller-json'].technical_blockers,5);
 assert.equal(result.normalized_results.run.schema_projection_covered_requirements,0);
 assert.equal(result.normalized_results['check-schemas'].schema_count,17);
 assert.equal(result.normalized_results['check-schemas'].fixture_count,91);
 assert.equal(result.normalized_results['schema-foundation'].plan,14);
 assert.equal(result.normalized_results['e-minus-evaluator'].plan,53);
 const prior=expectedResultsForEnvelope(envelope(HUMAN_DECISION_REFERENCE_ROLES_CONTENT_PATHS,'HUMAN_DECISION_REFERENCE_ROLES'));
 assert.deepEqual([prior.schema_count,prior.fixture_count,prior.controller.schema_projections],[15,85,0]);
 const wrongSchema=governedJsonRaw('check-schemas',summary('replica-2',paths));
 const obsolete=JSON.parse(wrongSchema);obsolete.schema_count=15;
 errorCode(()=>validateCheckSchemas(Buffer.from(JSON.stringify(obsolete)),expectedResultsForEnvelope(envelope(paths,epoch))),'SCHEMA_RESULT');
 const doc=controllerDocument(epoch);
 doc.model.source_identity_sha256=controllerDocument('HUMAN_DECISION_REFERENCE_ROLES').model.source_identity_sha256;
 doc.model_sha256=sha256(Buffer.from(stableObject(doc.model)));
 const jsonId='gate-2-controller-json',mdId='gate-2-controller-markdown';
 const json=Buffer.from(stableObject(doc)),md=Buffer.from(controllerMarkdown(doc));
 const rebound=summary('replica-2',paths);
 rebound.normalized_results[jsonId]=controllerJsonSummary(doc);
 rebound.normalized_results[mdId]={model_sha256:doc.model_sha256,sha256:sha256(md)};
 rebound.deterministic_outputs[jsonId]=sha256(json);
 rebound.deterministic_outputs[mdId]=sha256(md);
 mutateStream(right,jsonId,'stdout',json);mutateStream(right,mdId,'stdout',md);
 replaceSummary(right,rebound);
 assert.throws(compare,error=>error instanceof CIEvidenceError&&error.code==='RAW_SUMMARY_BINDING'&&error.message===jsonId);
}));
test('bound later material epoch binds the exact12 paths and 124-complete replicas',()=>withTemp(root=>{
 const paths=BOUND_LATER_MATERIAL_CONTENT_PATHS,epoch='BOUND_LATER_MATERIAL';
 assert.equal(sha256(Buffer.from(paths.join('\0')+'\0')),'670d91ae1d2492e5f17948e9d6301c67fd1e016e26df1fcc6d5850e77c4faa8b');
 assert.equal(classifyChangedPaths(paths),'CONFORMANCE_CONTENT');
 for(const omitted of paths){
  const subset=paths.filter(item=>item!==omitted);
  if(samePaths(subset,D091_STATEFUL_CONTENT_PATHS)){
   assert.equal(classifyChangedPaths(subset),'CONFORMANCE_CONTENT');
   errorCode(()=>expectedResultsForEnvelope(envelope(subset,epoch)),'CONTENT_EPOCH_PROFILE_MISMATCH');
  }else errorCode(()=>classifyChangedPaths(subset),'CHANGE_PROFILE_FORBIDDEN');
 }
 errorCode(()=>classifyChangedPaths([...paths,paths[0]]),'CHANGE_PROFILE_EMPTY');
 errorCode(()=>classifyChangedPaths([...paths,CI_MAINTENANCE_PATHS[0]]),'CHANGE_PROFILE_FORBIDDEN');
 writeEpochFiles(root,epoch);
 assert.equal(deriveContentEpoch(root,paths),epoch);
 const file=path.join(root,'conformance/core-lite-v0.2/scenarios/manifest.json'),manifest=JSON.parse(fs.readFileSync(file));
 manifest.scenario_ids.pop();fs.writeFileSync(file,JSON.stringify(manifest));
 errorCode(()=>deriveContentEpoch(root,paths),'CONTENT_EPOCH_UNKNOWN');
 const left=path.join(root,'left'),right=path.join(root,'right');
 evidence(left,'replica-1',paths);evidence(right,'replica-2',paths);
 const compare=()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});
 const result=compare();
 assert.equal(result.change_envelope.content_epoch,epoch);
 assert.equal(result.normalized_results.run.requirement_complete_total,124);
 assert.equal(result.normalized_results['check-stateful'].scenario_count,89);
 assert.equal(result.normalized_results['stateful-history-reference'].plan,79);
 assert.equal(result.normalized_results['gate-2-controller-json'].technical_blockers,2);
 assert.equal(result.normalized_results.run.schema_projection_covered_requirements,0);
 assert.equal(result.normalized_results['check-schemas'].schema_count,17);
 assert.equal(result.normalized_results['check-schemas'].fixture_count,91);
 assert.equal(result.normalized_results['schema-foundation'].plan,14);
 assert.equal(result.normalized_results['e-minus-evaluator'].plan,53);
 const prior=expectedResultsForEnvelope(envelope(GOVERNED_TEMPORAL_SOURCES_CONTENT_PATHS,'GOVERNED_TEMPORAL_SOURCES'));
 assert.deepEqual([prior.schema_count,prior.fixture_count,prior.controller.schema_projections],[17,91,0]);
 const wrongSchema=governedJsonRaw('check-schemas',summary('replica-2',paths));
 const obsolete=JSON.parse(wrongSchema);obsolete.schema_count=15;
 errorCode(()=>validateCheckSchemas(Buffer.from(JSON.stringify(obsolete)),expectedResultsForEnvelope(envelope(paths,epoch))),'SCHEMA_RESULT');
 const doc=controllerDocument(epoch);
 doc.model.source_identity_sha256=controllerDocument('GOVERNED_TEMPORAL_SOURCES').model.source_identity_sha256;
 doc.model_sha256=sha256(Buffer.from(stableObject(doc.model)));
 const jsonId='gate-2-controller-json',mdId='gate-2-controller-markdown';
 const json=Buffer.from(stableObject(doc)),md=Buffer.from(controllerMarkdown(doc));
 const rebound=summary('replica-2',paths);
 rebound.normalized_results[jsonId]=controllerJsonSummary(doc);
 rebound.normalized_results[mdId]={model_sha256:doc.model_sha256,sha256:sha256(md)};
 rebound.deterministic_outputs[jsonId]=sha256(json);
 rebound.deterministic_outputs[mdId]=sha256(md);
 mutateStream(right,jsonId,'stdout',json);mutateStream(right,mdId,'stdout',md);
 replaceSummary(right,rebound);
 assert.throws(compare,error=>error instanceof CIEvidenceError&&error.code==='RAW_SUMMARY_BINDING'&&error.message===jsonId);
}));
test('storage accountability epoch binds the exact20 paths and 126-complete replicas',()=>withTemp(root=>{
 const paths=CANONICAL_STORAGE_ACCOUNTABILITY_CONTENT_PATHS,epoch='CANONICAL_STORAGE_ACCOUNTABILITY';
 assert.equal(sha256(Buffer.from(paths.join('\0')+'\0')),'35b88706342702e098702a15fc932628f52985e7bc49111701a80aefab809c19');
 assert.equal(classifyChangedPaths(paths),'CONFORMANCE_CONTENT');
 for(const omitted of paths){
  const subset=paths.filter(item=>item!==omitted);
  errorCode(()=>classifyChangedPaths(subset),'CHANGE_PROFILE_FORBIDDEN');
 }
 errorCode(()=>classifyChangedPaths([...paths,paths[0]]),'CHANGE_PROFILE_EMPTY');
 errorCode(()=>classifyChangedPaths([...paths,CI_MAINTENANCE_PATHS[0]]),'CHANGE_PROFILE_FORBIDDEN');
 const citationPaths=CITATION_ANCHOR_CONTENT_PATHS;
 assert.equal(sha256(Buffer.from(citationPaths.join('\0')+'\0')),'977bac574459bffd455f40e61062729ce8ed1ebe80ed0751ab1338566ac593ca');
 assert.equal(classifyChangedPaths([...citationPaths].reverse()),'CONFORMANCE_CONTENT');
 for(const omitted of citationPaths){
  errorCode(()=>classifyChangedPaths(citationPaths.filter(item=>item!==omitted)),'CHANGE_PROFILE_FORBIDDEN');
 }
 errorCode(()=>classifyChangedPaths([...citationPaths,paths.find(item=>!citationPaths.includes(item))]),'CHANGE_PROFILE_FORBIDDEN');
 errorCode(()=>classifyChangedPaths([...citationPaths,CI_MAINTENANCE_PATHS[0]]),'CHANGE_PROFILE_FORBIDDEN');
 errorCode(()=>classifyChangedPaths([...citationPaths,'unrelated.txt']),'CHANGE_PROFILE_FORBIDDEN');
 errorCode(()=>classifyChangedPaths([...citationPaths,citationPaths[0]]),'CHANGE_PROFILE_EMPTY');
 assert.deepEqual(expectedResultsForEnvelope(envelope(citationPaths,epoch)),expectedResultsForEnvelope(envelope(paths,epoch)));
 errorCode(()=>expectedResultsForEnvelope(envelope(citationPaths,'BOUND_LATER_MATERIAL')),'CONTENT_EPOCH_PROFILE_MISMATCH');

 writeEpochFiles(root,epoch);
 assert.equal(deriveContentEpoch(root,paths),epoch);
 assert.equal(deriveContentEpoch(root,citationPaths),epoch);
 const citationLeft=path.join(root,'citation-left'),citationRight=path.join(root,'citation-right');
 evidence(citationLeft,'replica-1',citationPaths);
 evidence(citationRight,'replica-2',citationPaths);
 const citationResult=compareReplicaEvidence({leftRoot:citationLeft,rightRoot:citationRight,leftDigest:digest,rightDigest:digest});
 assert.equal(citationResult.change_envelope.content_epoch,epoch);
 assert.equal(citationResult.normalized_results.run.requirement_complete_total,126);

 const file=path.join(root,'conformance/core-lite-v0.2/scenarios/manifest.json'),manifest=JSON.parse(fs.readFileSync(file));
 manifest.scenario_ids.pop();fs.writeFileSync(file,JSON.stringify(manifest));
 errorCode(()=>deriveContentEpoch(root,paths),'CONTENT_EPOCH_UNKNOWN');
 const left=path.join(root,'left'),right=path.join(root,'right');
 evidence(left,'replica-1',paths);evidence(right,'replica-2',paths);
 const compare=()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});
 const result=compare();
 assert.equal(result.change_envelope.content_epoch,epoch);
 assert.equal(result.normalized_results.run.requirement_complete_total,126);
 assert.equal(result.normalized_results['check-stateful'].scenario_count,90);
 assert.equal(result.normalized_results['stateful-history-reference'].plan,81);
 assert.equal(result.normalized_results['gate-2-controller-json'].technical_blockers,0);
 assert.equal(result.normalized_results.run.schema_projection_covered_requirements,0);
 assert.equal(result.normalized_results['check-schemas'].schema_count,18);
 assert.equal(result.normalized_results['check-schemas'].fixture_count,93);
 assert.equal(result.normalized_results['schema-foundation'].plan,15);
 assert.equal(result.normalized_results['e-minus-evaluator'].plan,53);
 const prior=expectedResultsForEnvelope(envelope(BOUND_LATER_MATERIAL_CONTENT_PATHS,'BOUND_LATER_MATERIAL'));
 assert.deepEqual([prior.schema_count,prior.fixture_count,prior.controller.schema_projections],[17,91,0]);
 const wrongSchema=governedJsonRaw('check-schemas',summary('replica-2',paths));
 const obsolete=JSON.parse(wrongSchema);obsolete.schema_count=15;
 errorCode(()=>validateCheckSchemas(Buffer.from(JSON.stringify(obsolete)),expectedResultsForEnvelope(envelope(paths,epoch))),'SCHEMA_RESULT');
 const doc=controllerDocument(epoch);
 doc.model.source_identity_sha256=controllerDocument('BOUND_LATER_MATERIAL').model.source_identity_sha256;
 doc.model_sha256=sha256(Buffer.from(stableObject(doc.model)));
 const jsonId='gate-2-controller-json',mdId='gate-2-controller-markdown';
 const json=Buffer.from(stableObject(doc)),md=Buffer.from(controllerMarkdown(doc));
 const rebound=summary('replica-2',paths);
 rebound.normalized_results[jsonId]=controllerJsonSummary(doc);
 rebound.normalized_results[mdId]={model_sha256:doc.model_sha256,sha256:sha256(md)};
 rebound.deterministic_outputs[jsonId]=sha256(json);
 rebound.deterministic_outputs[mdId]=sha256(md);
 mutateStream(right,jsonId,'stdout',json);mutateStream(right,mdId,'stdout',md);
 replaceSummary(right,rebound);
 assert.throws(compare,error=>error instanceof CIEvidenceError&&error.code==='RAW_SUMMARY_BINDING'&&error.message===jsonId);
}));
test('controller JSON and Markdown validators bind one model digest and reject forged authority',()=>{const document=controllerDocument(),json=validateControllerJson(Buffer.from(stableObject(document))),markdown=validateControllerMarkdown(Buffer.from(controllerMarkdown(document)));assert.equal(json.model_sha256,markdown.model_sha256);const forged=structuredClone(document);forged.model.state.head_decision_status='ISSUED';forged.model_sha256=sha256(Buffer.from(stableObject(forged.model)));errorCode(()=>validateControllerJson(Buffer.from(stableObject(forged))),'CONTROLLER_STATE_VALUE');errorCode(()=>validateControllerMarkdown(Buffer.from(controllerMarkdown(document).replace('Technical blockers: 54','Technical blockers: 0'))),'CONTROLLER_MARKDOWN_VALUE');});
test('controller partitions are bound to the frozen catalog identity, not only their counts',()=>{const forged=structuredClone(controllerDocument()),left=forged.model.partitions.CONSTITUTIVE_COMPLETE,right=forged.model.partitions.TECHNICAL_NOT_IMPLEMENTED,[completeId,incompleteId]=[left[0],right[0]];left[0]=incompleteId;right[0]=completeId;left.sort();right.sort();forged.model.residual=[...right,...forged.model.partitions.TECHNICAL_NONCONSTITUTIVE_PROJECTION].sort();forged.model.evidence.sort((a,b)=>a.requirement_id.localeCompare(b.requirement_id));forged.model_sha256=sha256(Buffer.from(stableObject(forged.model)));errorCode(()=>validateControllerJson(Buffer.from(stableObject(forged))),'CONTROLLER_PARTITION_TOTAL');});
test('controller evidence is exact one-to-one catalog evidence with frozen references',()=>{for(const mutate of [document=>document.model.evidence.pop(),document=>{document.model.evidence[0].refs.test_refs[0]+='#forged';}]){const forged=structuredClone(controllerDocument());mutate(forged);forged.model_sha256=sha256(Buffer.from(stableObject(forged.model)));assert.throws(()=>validateControllerJson(Buffer.from(stableObject(forged))),CIEvidenceError);}});
test('controller Markdown is a closed render and rejects appended contradictory claims',()=>{const document=controllerDocument(),forged=controllerMarkdown(document)+'Gate 2 closed: true\n';errorCode(()=>validateControllerMarkdown(Buffer.from(forged)),'CONTROLLER_MARKDOWN_VALUE');});
test('controller replica comparison binds commands hashes renders and rejects identical forged JSON',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1',GATE_2_CONTROLLER_CONTENT_PATHS);evidence(right,'replica-2',GATE_2_CONTROLLER_CONTENT_PATHS);const compared=compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});assert.equal(compared.change_envelope.content_epoch,'GATE_2_CONTROLLER');assert.equal(compared.normalized_results['gate-2-controller'].plan,18);assert.equal(compared.normalized_results['gate-2-controller-json'].technical_blockers,54);assert.equal(compared.normalized_results['gate-2-controller-json'].model_sha256,compared.normalized_results['gate-2-controller-markdown'].model_sha256);const forged=Buffer.from(stableObject({...controllerDocument(),model_sha256:digest}));mutateStream(left,'gate-2-controller-json','stdout',forged);mutateStream(right,'gate-2-controller-json','stdout',forged);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'RAW_SUMMARY_BINDING');}));
test('controller replica comparison rejects identical appended Markdown claims',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1',GATE_2_CONTROLLER_CONTENT_PATHS);evidence(right,'replica-2',GATE_2_CONTROLLER_CONTENT_PATHS);const forged=Buffer.from(controllerMarkdown()+'Gate 2 closed: true\n');mutateStream(left,'gate-2-controller-markdown','stdout',forged);mutateStream(right,'gate-2-controller-markdown','stdout',forged);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'RAW_SUMMARY_BINDING');}));
test('current and prospective maintenance epochs are individually valid but fail cross-replica comparison',()=>withTemp(root=>{const currentLeft=path.join(root,'current-left'),currentRight=path.join(root,'current-right'),futureLeft=path.join(root,'future-left'),futureRight=path.join(root,'future-right');evidence(currentLeft,'replica-1',CI_MAINTENANCE_PATHS,'D053_SINGLETON');evidence(currentRight,'replica-2',CI_MAINTENANCE_PATHS,'D053_SINGLETON');evidence(futureLeft,'replica-1',CI_MAINTENANCE_PATHS,'D077_SINGLETON');evidence(futureRight,'replica-2',CI_MAINTENANCE_PATHS,'D077_SINGLETON');assert.equal(compareReplicaEvidence({leftRoot:currentLeft,rightRoot:currentRight,leftDigest:digest,rightDigest:digest}).change_envelope.content_epoch,'D053_SINGLETON');assert.equal(compareReplicaEvidence({leftRoot:futureLeft,rightRoot:futureRight,leftDigest:digest,rightDigest:digest}).change_envelope.content_epoch,'D077_SINGLETON');assert.throws(()=>compareReplicaEvidence({leftRoot:currentLeft,rightRoot:futureRight,leftDigest:digest,rightDigest:digest}),CIEvidenceError);}));
test('E-plus evidence closes the dynamic command inventory and governed counts',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1',E_PLUS_CONSTITUTIVE_CONTENT_PATHS);evidence(right,'replica-2',E_PLUS_CONSTITUTIVE_CONTENT_PATHS);const compared=compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});assert.equal(compared.normalized_results['e-plus-evaluator'].plan,24);assert.equal(compared.normalized_results['stateful-history-reference'].plan,38);assert.equal(compared.normalized_results['check-stateful'].scenario_count,63);assert.equal(compared.normalized_results['check-stateful'].stateful_complete_requirements,46);assert.equal(fs.existsSync(path.join(left,'commands/e-plus-evaluator/stdout.raw')),true);}));
test('E-plus evidence rejects missing extra and wrong-count command bindings',()=>withTemp(root=>{for(const mode of ['missing','extra','wrong-count']){const left=path.join(root,`${mode}-left`),right=path.join(root,`${mode}-right`);evidence(left,'replica-1',E_PLUS_CONSTITUTIVE_CONTENT_PATHS);evidence(right,'replica-2',E_PLUS_CONSTITUTIVE_CONTENT_PATHS);if(mode==='missing'){fs.rmSync(path.join(right,'commands/e-plus-evaluator'),{recursive:true});remanifest(right);}else if(mode==='extra'){fs.writeFileSync(path.join(right,'commands/e-plus-evaluator/extra.raw'),'extra');remanifest(right);}else mutateStream(right,'e-plus-evaluator','stdout',Buffer.from(tap(23)));assert.throws(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),CIEvidenceError);}}));
test('maintenance evidence requires the governed E-plus command in the current epoch',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');for(const item of [left,right]){fs.rmSync(path.join(item,'commands/e-plus-evaluator'),{recursive:true});remanifest(item);}assert.throws(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),CIEvidenceError);}));
test('identical forged E-plus TAP fails against its envelope-bound count',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1',E_PLUS_CONSTITUTIVE_CONTENT_PATHS);evidence(right,'replica-2',E_PLUS_CONSTITUTIVE_CONTENT_PATHS);const forged=Buffer.from(tap(23));mutateStream(left,'e-plus-evaluator','stdout',forged);mutateStream(right,'e-plus-evaluator','stdout',forged);assert.throws(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),CIEvidenceError);}));
test('workflow declares regular-file guards, controller trigger paths and stateful bindings in every replica',()=>{const workflow=fs.readFileSync(new URL('../../../.github/workflows/gate-2-evidence.yml',import.meta.url),'utf8');assert.equal(workflow.match(/for governed_path in/g)?.length,3);assert.equal(workflow.match(/test -f "\$governed_path"/g)?.length,3);assert.equal(workflow.match(/test ! -L "\$governed_path"/g)?.length,3);for(const governedPath of [...CI_MAINTENANCE_PATHS,...GATE_2_CONTROLLER_CONTENT_PATHS,...D084_STRUCTURAL_CONTENT_PATHS,'tools/core-conformance/lib/stateful-validator.mjs','tools/core-conformance/test/stateful-history-reference.test.mjs'])assert.ok(workflow.includes(governedPath));assert.equal(workflow.match(/--expected-stateful-module-sha /g)?.length,2);assert.equal(workflow.match(/--expected-stateful-test-sha /g)?.length,2);});
test('identical raw-summary forgeries fail for both governed epochs',()=>withTemp(root=>{for(const[paths,label]of [[CI_MAINTENANCE_PATHS,'current'],[BOUNDED_CONSTITUTIVE_CONTENT_PATHS,'prospective']]){const left=path.join(root,`${label}-left`),right=path.join(root,`${label}-right`);evidence(left,'replica-1',paths);evidence(right,'replica-2',paths);const forged=Buffer.from(JSON.stringify({classification:'STATEFUL_HISTORY_REFERENCE_FOUNDATION',scenario_count:1,scenario_runs_passed:1,stateful_complete_requirements:1,stateful_projection_requirements:7,technical_verdict:'NOT_EVALUATED',conformance_claimed:false,results:[{scenario_id:'forged'}]})+'\n');mutateStream(left,'check-stateful','stdout',forged);mutateStream(right,'check-stateful','stdout',forged);errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'RAW_SUMMARY_BINDING');}}));
test('comparison document rejects V1, unknown, duplicate, missing and forged nested bindings',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');const value=compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest});assert.equal(validateComparisonDocument(value),value);const duplicate={...envelope(),changed_path_count:2,changed_paths:[CI_MAINTENANCE_PATHS[0],CI_MAINTENANCE_PATHS[0]]};for(const mutation of [{schema_version:'janus-ci-gate2-comparison-v1'},{unknown:true},{run_id:'0'},{commit:'c'.repeat(40)},{normalized_results:{forged:true}},{change_envelope:duplicate}])assert.throws(()=>validateComparisonDocument({...value,...mutation}),CIEvidenceError);const missing=structuredClone(value);delete missing.normalized_results.run.technical_verdict;assert.throws(()=>validateComparisonDocument(missing),CIEvidenceError);}));
test('Git object IDs require lowercase repository SHA-1 hex width',()=>{assert.equal(validateGitObjectId('b'.repeat(40)),'b'.repeat(40));for(const value of ['b'.repeat(39),'b'.repeat(64),'g'.repeat(40),'B'.repeat(40)])errorCode(()=>validateGitObjectId(value),'GIT_OID_INVALID');});
test('timeout records signal and leaves a valid partial manifest',async()=>withTempAsync(async root=>{writePartialManifest(root,'INITIAL');await rejectCode(()=>runRecordedCommand({id:'timeout',args:[process.execPath,'-e','setTimeout(()=>{},10000)'],cwd:root,evidenceDir:root,expectedExit:0,timeoutMs:25}),'COMMAND_TIMEOUT');const metadata=JSON.parse(fs.readFileSync(path.join(root,'commands/timeout/result.json'),'utf8'));assert.equal(metadata.timeout,true);const partial=JSON.parse(fs.readFileSync(path.join(root,'manifest.partial.json'),'utf8'));assert.equal(partial.status,'PARTIAL');assert.ok(partial.entries.length>0);}));
test('spawn error still records raw streams, result and partial manifest',async()=>withTempAsync(async root=>{writePartialManifest(root,'INITIAL');await rejectCode(()=>runRecordedCommand({id:'spawn-error',args:[path.join(root,'does-not-exist')],cwd:root,evidenceDir:root,expectedExit:0,timeoutMs:1000}),'COMMAND_SPAWN');for(const file of ['stdout.raw','stderr.raw','result.json'])assert.equal(fs.existsSync(path.join(root,'commands/spawn-error',file)),true);const metadata=JSON.parse(fs.readFileSync(path.join(root,'commands/spawn-error/result.json')));assert.equal(typeof metadata.spawn_error,'string');assert.equal(fs.existsSync(path.join(root,'manifest.partial.json')),true);}));
test('npm ci accepts silent and ignore-scripts exactly once and rejects substitutions or duplicates',()=>{const args=['npm','ci','--ignore-scripts','--no-audit','--no-fund','--update-notifier=false','--engine-strict','--loglevel=silent','--cache','c','--userconfig','u','--globalconfig','g'];assert.equal(validateNpmCiArgs(args),true);assert.equal(args.filter(value=>value==='--loglevel=silent').length,1);assert.equal(args.filter(value=>value==='--ignore-scripts').length,1);const error=[...args];error[7]='--loglevel=error';errorCode(()=>validateNpmCiArgs(error),'NPM_CI_FLAGS');const substitution=[...args];substitution[2]='--foreground-scripts';errorCode(()=>validateNpmCiArgs(substitution),'NPM_CI_FLAGS');errorCode(()=>validateNpmCiArgs(args.filter(value=>value!=='--ignore-scripts')),'NPM_CI_FLAGS');errorCode(()=>validateNpmCiArgs([...args,'--ignore-scripts']),'NPM_CI_FLAGS');errorCode(()=>validateNpmCiArgs([...args,'--loglevel=silent']),'NPM_CI_FLAGS');errorCode(()=>validateNpmCiArgs([...args,'--no-audit']),'NPM_CI_FLAGS');for(const command of ['run','start','test','exec']){const disallowed=[...args];disallowed[1]=command;errorCode(()=>validateNpmCiArgs(disallowed),'NPM_CI_FLAGS');}const same=[...args];same[13]='u';errorCode(()=>validateNpmCiArgs(same),'NPM_CI_CONFIG');});
test('npm ci accepts only a silent valid outcome',()=>{const valid={exit:0,expected_exit:0,signal:null,timeout:false,output_limit:false,spawn_error:null,stdout:Buffer.alloc(0),stderr:Buffer.alloc(0)};assert.equal(validateNpmCiResult(valid),true);errorCode(()=>validateNpmCiResult({...valid,stdout:Buffer.from('x')}),'NPM_CI_STDOUT_NONEMPTY');errorCode(()=>validateNpmCiResult({...valid,stderr:Buffer.from('x')}),'NPM_CI_STDERR_NONEMPTY');errorCode(()=>validateNpmCiResult({...valid,exit:1}),'NPM_CI_OUTCOME_INVALID');});
test('declared lifecycle scripts are accepted as declarations, not treated as execution evidence',()=>withTemp(root=>{dependencyArchive(root,{scripts:{ajv:{install:'node install.js'},'fast-deep-equal':{postinstall:'node postinstall.js'},'fast-uri':{prepare:'node prepare.js'}}});assert.deepEqual(validateDependencyGraph(root,npmLsValue()),{ajv:'8.20.0','fast-deep-equal':'3.1.3','fast-uri':'3.1.9','json-schema-traverse':'1.0.0','require-from-string':'2.0.2'});}));
test('dependency graph still rejects an incorrect installed version',()=>withTemp(root=>{dependencyArchive(root,{versions:{ajv:'8.19.0'}});errorCode(()=>validateDependencyGraph(root,npmLsValue()),'INSTALLED_VERSION');}));
test('dependency graph still rejects incomplete and additional graphs',()=>withTemp(root=>{dependencyArchive(root);const incomplete=npmLsValue();delete incomplete.dependencies.ajv.dependencies['fast-uri'];errorCode(()=>validateDependencyGraph(root,incomplete),'DEPENDENCY_GRAPH');const additional=npmLsValue();additional.dependencies.ajv.dependencies.unexpected={version:'1.0.0'};errorCode(()=>validateDependencyGraph(root,additional),'DEPENDENCY_GRAPH');}));
test('npm ci artifact rejects missing raw and invalid binding',()=>withTemp(root=>{evidence(root,'replica-1');fs.rmSync(path.join(root,'commands/npm-ci/stdout.raw'));errorCode(()=>validateNpmCiArtifact(root),'NPM_CI_RAW_MISSING');}));
test('npm ci artifact rejects manipulated stream binding',()=>withTemp(root=>{evidence(root,'replica-1');const file=path.join(root,'commands/npm-ci/result.json'),value=JSON.parse(fs.readFileSync(file));value.stdout.sha256=digest;fs.writeFileSync(file,JSON.stringify(value));errorCode(()=>validateNpmCiArtifact(root),'NPM_CI_STREAM_BINDING_INVALID');}));
test('nonzero silent npm failure records raw streams, result and partial manifest fail-closed',async()=>withTempAsync(async root=>{writePartialManifest(root,'INITIAL');const args=[process.execPath,'-e','process.stdout.write("out");process.stderr.write("err");process.exit(7)','--','--loglevel=silent'];await rejectCode(()=>runRecordedCommand({id:'npm-ci-silent-failure',args,cwd:root,evidenceDir:root,expectedExit:0,timeoutMs:1000,outcomeErrorCode:'NPM_CI_OUTCOME_INVALID'}),'NPM_CI_OUTCOME_INVALID');const dir=path.join(root,'commands/npm-ci-silent-failure');assert.equal(fs.readFileSync(path.join(dir,'stdout.raw'),'utf8'),'out');assert.equal(fs.readFileSync(path.join(dir,'stderr.raw'),'utf8'),'err');const result=JSON.parse(fs.readFileSync(path.join(dir,'result.json')));assert.equal(result.exit,7);assert.equal(result.expected_exit,0);assert.equal(result.signal,null);assert.equal(result.timeout,false);assert.equal(result.output_limit,false);assert.equal(result.spawn_error,null);const partial=JSON.parse(fs.readFileSync(path.join(root,'manifest.partial.json')));assert.equal(partial.status,'PARTIAL');assert.ok(partial.entries.some(entry=>entry.relative_path==='commands/npm-ci-silent-failure/stdout.raw'));}));
test('comparator rejects identical nonempty npm stdout in both artifacts',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');for(const item of [left,right])mutateStream(item,'npm-ci','stdout',Buffer.from('same'));errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'NPM_CI_STDOUT_NONEMPTY');}));
test('comparator rejects identical nonempty npm stderr in both artifacts',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');for(const item of [left,right])mutateStream(item,'npm-ci','stderr',Buffer.from('same'));errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'NPM_CI_STDERR_NONEMPTY');}));
test('comparator rejects identical invalid npm outcomes',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');for(const item of [left,right]){const file=path.join(item,'commands/npm-ci/result.json'),value=JSON.parse(fs.readFileSync(file));value.exit=1;fs.writeFileSync(file,JSON.stringify(value));remanifest(item);}errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'NPM_CI_OUTCOME_INVALID');}));
test('comparator rejects identical missing npm raw files',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');for(const item of [left,right]){fs.rmSync(path.join(item,'commands/npm-ci/stdout.raw'));remanifest(item);}errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'NPM_CI_RAW_MISSING');}));
test('comparator rejects identical manipulated npm hashes',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');for(const item of [left,right]){const file=path.join(item,'commands/npm-ci/result.json'),value=JSON.parse(fs.readFileSync(file));value.stdout.sha256=digest;fs.writeFileSync(file,JSON.stringify(value));remanifest(item);}errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'NPM_CI_STREAM_BINDING_INVALID');}));
test('comparator rejects identical unknown npm result fields',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');for(const item of [left,right]){const file=path.join(item,'commands/npm-ci/result.json'),value=JSON.parse(fs.readFileSync(file));value.unknown=true;fs.writeFileSync(file,JSON.stringify(value));remanifest(item);}errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'NPM_CI_OUTCOME_INVALID');}));
test('comparator rejects two identically partial remanifested artifacts',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');for(const item of [left,right]){fs.rmSync(path.join(item,'commands/run'),{recursive:true});remanifest(item);}errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'ARTIFACT_COMMAND_MISSING');}));
test('npm version is one semantic version with empty stderr',()=>{const base={exit:0,signal:null,timeout:false,output_limit:false,spawn_error:null,stderr:Buffer.alloc(0)};assert.equal(validateNpmVersionResult({...base,stdout:Buffer.from('11.8.0\n')}),'11.8.0');errorCode(()=>validateNpmVersionResult({...base,stdout:Buffer.from('not-version\n')}),'NPM_VERSION_INVALID');errorCode(()=>validateNpmVersionResult({...base,stdout:Buffer.from('1.2.3\n2.0.0\n')}),'NPM_VERSION_INVALID');});
test('npm ls normalizes an exact expected root path and rejects unknown/problem fields',()=>{const expected='/tmp/exact-root',one=normalizeNpmLs(Buffer.from(JSON.stringify(npmLsValue(expected))),expected),two=normalizeNpmLs(Buffer.from(JSON.stringify(npmLsValue(expected))),expected);assert.deepEqual(one,two);const unknown=npmLsValue('/tmp/x');unknown.unknown=true;errorCode(()=>normalizeNpmLs(Buffer.from(JSON.stringify(unknown)),'/tmp/x'),'NPM_LS_ROOT');const missing=npmLsValue('/tmp/x');missing.dependencies.ajv.missing=true;errorCode(()=>normalizeNpmLs(Buffer.from(JSON.stringify(missing)),'/tmp/x'),'NPM_LS_PROBLEM');});
test('npm ls rejects relative and mismatched expected root paths',()=>{errorCode(()=>normalizeNpmLs(Buffer.from(JSON.stringify(npmLsValue('relative/root'))),'/tmp/root'),'NPM_LS_ROOT_PATH');errorCode(()=>normalizeNpmLs(Buffer.from(JSON.stringify(npmLsValue('/tmp/root'))),'relative/root'),'NPM_LS_ROOT_PATH');errorCode(()=>normalizeNpmLs(Buffer.from(JSON.stringify(npmLsValue('/tmp/other'))),'/tmp/root'),'NPM_LS_ROOT_PATH');});
test('comparator rejects the same incorrect npm root path in both replicas',()=>withTemp(root=>{const left=path.join(root,'left'),right=path.join(root,'right');evidence(left,'replica-1');evidence(right,'replica-2');for(const item of [left,right])mutateStream(item,'npm-ls','stdout',Buffer.from(JSON.stringify(npmLsValue('/tmp/incorrect'))));errorCode(()=>compareReplicaEvidence({leftRoot:left,rightRoot:right,leftDigest:digest,rightDigest:digest}),'NPM_LS_ROOT_PATH');}));
test('bounded sync subprocess rejects timeout',()=>withTemp(root=>errorCode(()=>runSyncBounded({command:process.execPath,args:['-e','setTimeout(()=>{},10000)'],cwd:root,timeoutMs:20}),'SYNC_TIMEOUT')));
test('bounded sync subprocess rejects maxBuffer overflow',()=>withTemp(root=>errorCode(()=>runSyncBounded({command:process.execPath,args:['-e','process.stdout.write("x".repeat(4096))'],cwd:root,maxBuffer:32}),'SYNC_MAX_BUFFER')));
test('bounded sync subprocess rejects execution error',()=>withTemp(root=>errorCode(()=>runSyncBounded({command:path.join(root,'missing'),args:[],cwd:root}),'SYNC_EXEC_ERROR')));
test('bounded sync subprocess rejects signal and null status',()=>withTemp(root=>errorCode(()=>runSyncBounded({command:process.execPath,args:['-e','process.kill(process.pid,"SIGTERM")'],cwd:root}),'SYNC_SIGNAL')));
test('bounded sync subprocess rejects unexpected stderr',()=>withTemp(root=>errorCode(()=>runSyncBounded({command:process.execPath,args:['-e','process.stderr.write("x")'],cwd:root}),'SYNC_STDERR')));
test('async stdout limit preserves bounded raw result and partial manifest',async()=>withTempAsync(async root=>{writePartialManifest(root,'INITIAL');await rejectCode(()=>runRecordedCommand({id:'stdout-limit',args:[process.execPath,'-e','process.stdout.write("x".repeat(4096))'],cwd:root,evidenceDir:root,expectedExit:0,timeoutMs:1000,maxOutputBytes:32}),'COMMAND_OUTPUT_LIMIT');assert.equal(fs.readFileSync(path.join(root,'commands/stdout-limit/stdout.raw')).length,32);const value=JSON.parse(fs.readFileSync(path.join(root,'commands/stdout-limit/result.json')));assert.equal(value.output_limit,true);assert.equal(fs.existsSync(path.join(root,'manifest.partial.json')),true);}));
test('async stderr limit preserves bounded raw result and partial manifest',async()=>withTempAsync(async root=>{writePartialManifest(root,'INITIAL');await rejectCode(()=>runRecordedCommand({id:'stderr-limit',args:[process.execPath,'-e','process.stderr.write("x".repeat(4096))'],cwd:root,evidenceDir:root,expectedExit:0,timeoutMs:1000,maxOutputBytes:32}),'COMMAND_OUTPUT_LIMIT');assert.equal(fs.readFileSync(path.join(root,'commands/stderr-limit/stderr.raw')).length,32);const value=JSON.parse(fs.readFileSync(path.join(root,'commands/stderr-limit/result.json')));assert.equal(value.output_limit,true);}));
test('async output limit terminates the child process group',async()=>withTempAsync(async root=>{const marker=path.join(root,'descendant-marker'),child=`setTimeout(()=>require('node:fs').writeFileSync(${JSON.stringify(marker)},'bad'),250)`,parent=`require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(child)}],{stdio:'ignore'});process.stdout.write('x'.repeat(4096));setTimeout(()=>{},10000)`;writePartialManifest(root,'INITIAL');await rejectCode(()=>runRecordedCommand({id:'group-limit',args:[process.execPath,'-e',parent],cwd:root,evidenceDir:root,expectedExit:0,timeoutMs:1000,maxOutputBytes:32}),'COMMAND_OUTPUT_LIMIT');await new Promise(resolve=>setTimeout(resolve,400));assert.equal(fs.existsSync(marker),false);}));
test('protected cleanup accepts only a task root with exact sentinel',()=>withTemp(root=>{const runner=path.join(root,'runner'),source=path.join(root,'source'),evidenceDir=path.join(root,'evidence'),work=path.join(runner,'task');for(const dir of [runner,source,evidenceDir])fs.mkdirSync(dir);const guard=prepareWorkRoot({runnerTemp:runner,workRoot:work,source,evidence:evidenceDir});assert.equal(cleanupWorkRoot(guard),true);assert.equal(fs.existsSync(work),false);}));
test('protected cleanup rejects unsafe roots and overlaps',()=>withTemp(root=>{const runner=path.join(root,'runner'),source=path.join(root,'source'),evidenceDir=path.join(root,'evidence'),external=path.join(root,'external');for(const dir of [runner,source,evidenceDir,external])fs.mkdirSync(dir);for(const work of ['/',runner,external,source,evidenceDir])errorCode(()=>prepareWorkRoot({runnerTemp:runner,workRoot:work,source,evidence:evidenceDir}),'WORK_ROOT_UNSAFE');const nestedSource=path.join(runner,'source'),nestedEvidence=path.join(runner,'evidence');fs.mkdirSync(nestedSource);fs.mkdirSync(nestedEvidence);errorCode(()=>prepareWorkRoot({runnerTemp:runner,workRoot:nestedSource,source:nestedSource,evidence:nestedEvidence}),'WORK_ROOT_OVERLAP');errorCode(()=>prepareWorkRoot({runnerTemp:runner,workRoot:nestedEvidence,source:nestedSource,evidence:nestedEvidence}),'WORK_ROOT_OVERLAP');}));
test('protected cleanup rejects missing or incorrect sentinel without deleting',()=>withTemp(root=>{for(const mode of ['missing','incorrect']){const runner=path.join(root,`runner-${mode}`),source=path.join(root,`source-${mode}`),evidenceDir=path.join(root,`evidence-${mode}`),work=path.join(runner,'task');for(const dir of [runner,source,evidenceDir])fs.mkdirSync(dir);const guard=prepareWorkRoot({runnerTemp:runner,workRoot:work,source,evidence:evidenceDir});if(mode==='missing')fs.rmSync(guard.sentinel);else fs.writeFileSync(guard.sentinel,'{}');errorCode(()=>cleanupWorkRoot(guard),'WORK_ROOT_SENTINEL');assert.equal(fs.existsSync(work),true);}}));
test('protected work root rejects symlink resolution outside RUNNER_TEMP',()=>withTemp(root=>{const runner=path.join(root,'runner'),source=path.join(root,'source'),evidenceDir=path.join(root,'evidence'),external=path.join(root,'external');for(const dir of [runner,source,evidenceDir,external])fs.mkdirSync(dir);fs.symlinkSync(external,path.join(runner,'escape'));errorCode(()=>prepareWorkRoot({runnerTemp:runner,workRoot:path.join(runner,'escape','task'),source,evidence:evidenceDir}),'WORK_ROOT_UNSAFE');}));
test('protected work root rejects ancestors and descendants of protected paths',()=>withTemp(root=>{const runner=path.join(root,'runner'),container=path.join(runner,'container'),source=path.join(container,'source'),evidenceDir=path.join(runner,'evidence');for(const dir of [runner,container,source,evidenceDir])if(!fs.existsSync(dir))fs.mkdirSync(dir);errorCode(()=>prepareWorkRoot({runnerTemp:runner,workRoot:path.join(source,'child'),source,evidence:evidenceDir}),'WORK_ROOT_OVERLAP');errorCode(()=>prepareWorkRoot({runnerTemp:runner,workRoot:container,source,evidence:evidenceDir}),'WORK_ROOT_OVERLAP');}));
test('protected cleanup rejects a symlinked sentinel without deleting',()=>withTemp(root=>{const runner=path.join(root,'runner'),source=path.join(root,'source'),evidenceDir=path.join(root,'evidence'),work=path.join(runner,'task'),outside=path.join(root,'outside');for(const dir of [runner,source,evidenceDir])fs.mkdirSync(dir);fs.writeFileSync(outside,'{}');const guard=prepareWorkRoot({runnerTemp:runner,workRoot:work,source,evidence:evidenceDir});fs.rmSync(guard.sentinel);fs.symlinkSync(outside,guard.sentinel);errorCode(()=>cleanupWorkRoot(guard),'WORK_ROOT_SENTINEL');assert.equal(fs.existsSync(work),true);}));

const recoveryPaths=["conformance/core-lite-v0.2/schemas/derived-e-minus-material.schema.json","conformance/core-lite-v0.2/schemas/manifest.json","conformance/core-lite-v0.2/schemas/recorded-e-plus-material.schema.json","tools/core-conformance/ci-gate2-evidence.mjs","tools/core-conformance/test/ci-gate2-evidence.test.mjs","tools/core-conformance/test/schema-foundation.test.mjs"];
const recoveryHashes={"conformance/core-lite-v0.2/schemas/derived-e-minus-material.schema.json":{"before":"1ba9226b009bcce2ee472e072ee6eb4a13e92137901c5ac2558bb6de440fc691","after":"0d275087b8095547c503bbbf47a3b9b757926b3241f9a6860ab2f26995d36f54"},"conformance/core-lite-v0.2/schemas/manifest.json":{"before":"a0da8978a38ffe01feb6c74bb385a9ce78f18f1c27af9fbc80bc7f40bb791e06","after":"b37ad54abe6b550597527a6a665e18c512b26671501d65812a99bc8cd50c8f42"},"conformance/core-lite-v0.2/schemas/recorded-e-plus-material.schema.json":{"before":"46fd57c4567fdd222b1249917969eadf41931c68a4253afb2473491cd0910ba4","after":"617cffbd1947a41b3d07e42ff16fa76a972326d52d12a9da1479318a6e3c6b01"},"tools/core-conformance/test/schema-foundation.test.mjs":{"before":"cb178bccb3ace656de459381bd19396e6a45259d786cbb211a7792d04c5c2e09","after":"956eaf0839d45864e78f35df0f436ebb92330e6cf9fd336ce977663643bbb87a"}};
test('L008 recovery comparison binds only the authorized parent, paths, blobs and 114 model',()=>withTemp(root=>{
 const leftRoot=path.join(root,'left'),rightRoot=path.join(root,'right');
 const epoch='DISTINCT_EVIDENCE_MATERIAL';
 const hash=paths=>sha256(Buffer.from(paths.join('\0')+'\0'));
 assert.equal(hash(recoveryPaths),'b0c4249e1bb5bfdf310f01f6febdb490274b89fd4429117b96781e8822791c9d');
 for(const [directory,replica] of [[leftRoot,'replica-1'],[rightRoot,'replica-2']]){
  evidence(directory,replica,DISTINCT_EVIDENCE_MATERIAL_CONTENT_PATHS,epoch);
  const value=summary(replica,DISTINCT_EVIDENCE_MATERIAL_CONTENT_PATHS,epoch);
  Object.assign(value.change_envelope,{
   profile:'L008_STRICT_REQUIRED_RECOVERY',parent:'6fda517ab0ae2342c3337d9e7cfac77d28b643c7',
   changed_paths:recoveryPaths,changed_path_count:recoveryPaths.length,
   changed_paths_sha256:hash(recoveryPaths),recovery_blob_sha256:recoveryHashes
  });
  replaceSummary(directory,value);
 }
 const compare=()=>compareReplicaEvidence({leftRoot,rightRoot,leftDigest:digest,rightDigest:digest});
 const accepted=compare();
 assert.equal(accepted.normalized_results.run.requirement_complete_total,114);
 assert.equal(accepted.normalized_results['gate-2-controller-json'].model_sha256,'a5dd28aa3e3fc325eabea2d6e041ce0db3b5b63dd13c4a57ea40a173b145a31b');
 const verify=(mutate,code)=>{
  const copy=structuredClone(accepted);
  mutate(copy.change_envelope,copy);
  errorCode(()=>validateComparisonDocument(copy),code);
 };
 verify(value=>value.parent='b'.repeat(40),'L008_RECOVERY_PARENT');
 verify(value=>value.content_epoch='CANONICAL_LOG_MATERIAL','L008_RECOVERY_BINDING');
 for(const relative of Object.keys(recoveryHashes)){
  for(const image of ['before','after'])verify(value=>value.recovery_blob_sha256[relative][image]=digest,'L008_RECOVERY_BINDING');
 }
 for(const paths of [recoveryPaths.slice(1),[...recoveryPaths,'.github/workflows/gate-2-evidence.yml'].sort()]){
  verify(value=>Object.assign(value,{changed_paths:paths,changed_path_count:paths.length,changed_paths_sha256:hash(paths)}),'CHANGE_PROFILE_FORBIDDEN');
 }
 verify(value=>{value.changed_paths.push(value.changed_paths[0]);value.changed_path_count++;},'CHANGE_ENVELOPE_VALUE');
 verify((_,value)=>value.run_attempt=2,'COMPARISON_IDENTITY');
 verify((_,value)=>{
  value.normalized_results['gate-2-controller-json'].model_sha256=digest;
  value.normalized_results['gate-2-controller-markdown'].model_sha256=digest;
 },'L008_RECOVERY_MODEL');
}));


test('D035 closed epoch preserves the maintenance baseline and rejects incompatible sets',()=>{
 const content=envelope(D035_CONTENT_PATHS);
 assert.equal(content.profile,'CONFORMANCE_CONTENT');
 assert.equal(expectedResultsForEnvelope(content).tap['stateful-history-reference'],82);
 const baseline=envelope(CI_MAINTENANCE_PATHS,'CANONICAL_STORAGE_ACCOUNTABILITY');
 assert.equal(expectedResultsForEnvelope(baseline).tap['stateful-history-reference'],81);
 assert.equal(expectedResultsForEnvelope({...baseline,content_epoch:content.content_epoch}).tap['stateful-history-reference'],82);
 errorCode(()=>expectedResultsForEnvelope({...envelope(CITATION_ANCHOR_CONTENT_PATHS),content_epoch:content.content_epoch}),'CONTENT_EPOCH_PROFILE_MISMATCH');
 errorCode(()=>expectedResultsForEnvelope({...content,content_epoch:baseline.content_epoch}),'CONTENT_EPOCH_PROFILE_MISMATCH');
 for(const omitted of D035_CONTENT_PATHS)
  errorCode(()=>classifyChangedPaths(D035_CONTENT_PATHS.filter(p=>p!==omitted)),'CHANGE_PROFILE_FORBIDDEN');
 for(const extra of [CI_MAINTENANCE_PATHS,['README.md']])
  errorCode(()=>classifyChangedPaths([...D035_CONTENT_PATHS,...extra]),'CHANGE_PROFILE_FORBIDDEN');
 errorCode(()=>classifyChangedPaths([...D035_CONTENT_PATHS,D035_CONTENT_PATHS[0]]),'CHANGE_PROFILE_EMPTY');
});

test('omission correction admits only its thirteen paths and retains D035 evidence',()=>withTemp(root=>{
 const paths=OMISSION_CORRECTION_PATHS;
 const content=envelope(paths);
 assert.equal(paths.length,13);
 assert.equal(content.profile,'CONFORMANCE_CONTENT');
 assert.equal(content.content_epoch,'OMISSION_EVIDENCE_CORRECTION');
 assert.equal(expectedResultsForEnvelope(content).tap['stateful-history-reference'],82);
 assert.equal(classifyChangedPaths([...paths].reverse()),content.profile);
 for(const omitted of paths)
  errorCode(()=>classifyChangedPaths(paths.filter(item=>item!==omitted)),'CHANGE_PROFILE_FORBIDDEN');
 for(const added of [CI_MAINTENANCE_PATHS,D035_CONTENT_PATHS.filter(item=>!paths.includes(item)),['README.md']])
  errorCode(()=>classifyChangedPaths([...paths,...added]),'CHANGE_PROFILE_FORBIDDEN');
 errorCode(()=>classifyChangedPaths([...paths,paths[0]]),'CHANGE_PROFILE_EMPTY');
 errorCode(()=>expectedResultsForEnvelope({...content,content_epoch:'D035_PRIOR_ACT'}),'CONTENT_EPOCH_PROFILE_MISMATCH');
 errorCode(()=>expectedResultsForEnvelope({...envelope(D035_CONTENT_PATHS),content_epoch:content.content_epoch}),'CONTENT_EPOCH_PROFILE_MISMATCH');
 const workflow=fs.readFileSync(path.join(projectRoot,'.github/workflows/gate-2-evidence.yml'),'utf8');
 for(const relative of paths)assert.ok(workflow.split('\n').includes('      - '+relative),relative);
 const leftRoot=path.join(root,'left'),rightRoot=path.join(root,'right');
 evidence(leftRoot,'replica-1',paths);
 evidence(rightRoot,'replica-2',paths);
 const compare=()=>compareReplicaEvidence({leftRoot,rightRoot,leftDigest:digest,rightDigest:digest});
 const result=compare();
 assert.equal(result.change_envelope.content_epoch,content.content_epoch);
 for(const [key,pin] of Object.entries(OMISSION_CORRECTION_D035_SHA256))assert.equal(result.hashes[key],pin);
 assert.equal(result.normalized_results['stateful-history-reference'].tests.at(-1).name,'D035-prior-act-before-append');
 for(const [index,branch] of [leftRoot,rightRoot].entries()){
  const forged=summary('replica-'+(index+1),paths);
  Object.assign(forged.hashes,D035_MATERIAL_SHA256);
  replaceSummary(branch,forged);
 }
 errorCode(compare,'D035_TEST_MATERIAL');
}));

test('D035 comparison binds the nominal command, raw TAP and pinned material in both replicas',()=>withTemp(root=>{
 const leftRoot=path.join(root,'left'),rightRoot=path.join(root,'right');
 const inputs={leftRoot,rightRoot,leftDigest:digest,rightDigest:digest};
 const compare=()=>compareReplicaEvidence(inputs);
 const testId='stateful-history-reference';
 function replicas(){
  for(const [index,branch] of [leftRoot,rightRoot].entries()){
   fs.rmSync(branch,{force:true,recursive:true});
   evidence(branch,'replica-'+(index+1),D035_CONTENT_PATHS);
  }
 }
 replicas();
 const good=compare();
 assert.equal(good.normalized_results[testId].counts.pass,82);
 assert.equal(good.normalized_results[testId].tests.at(-1).name,'D035-prior-act-before-append');
 for(const [index,branch] of [leftRoot,rightRoot].entries()){
  const replica='replica-'+(index+1);
  const value=summary(replica,D035_CONTENT_PATHS);
  value.normalized_results[testId].tests.at(-1).name='substituted';
  const file=path.join(branch,'commands',testId,'stdout.raw');
  mutateStream(branch,testId,'stdout',Buffer.from(fs.readFileSync(file,'utf8').replaceAll('D035-prior-act-before-append','substituted')));
  replaceSummary(branch,value);
  errorCode(compare,'RAW_SUMMARY_BINDING');
  replicas();
  const wrongCommand=path.join(branch,'commands',testId,'command.json');
  const recorded=JSON.parse(fs.readFileSync(wrongCommand));
  recorded.args.push('--test-name-pattern=other');
  fs.writeFileSync(wrongCommand,JSON.stringify(recorded));
  remanifest(branch);
  errorCode(compare,'D035_NOMINAL_COMMAND');
  replicas();
  const wrongMaterial=summary(replica,D035_CONTENT_PATHS);
  wrongMaterial.hashes.stateful_test='b'.repeat(64);
  // The same forged pin in both summaries must fail without relying on replica disagreement.
  for(const [otherIndex,other] of [leftRoot,rightRoot].entries())
   replaceSummary(other,{...wrongMaterial,replica_id:'replica-'+(otherIndex+1),runner_metadata:{...wrongMaterial.runner_metadata,runner_name:'runner-replica-'+(otherIndex+1)}});
  errorCode(compare,'D035_TEST_MATERIAL');
  replicas();
 }
}));

test('CI_MAINTENANCE reports the D035 dimension only after a governed two-replica comparison',()=>withTemp(root=>{
 const runner=path.join(projectRoot,'tools/core-conformance/ci-gate2-evidence.mjs');
 const runnerSha=sha256(fs.readFileSync(runner));
 const testId='stateful-history-reference';
 function fixture(label,epoch='D035_PRIOR_ACT'){
  const dir=path.join(root,label),leftRoot=path.join(dir,'left'),rightRoot=path.join(dir,'right');
  for(const [i,branch] of [leftRoot,rightRoot].entries()){
   evidence(branch,'replica-'+(i+1),CI_MAINTENANCE_PATHS,epoch);
   const value=JSON.parse(fs.readFileSync(path.join(branch,'summary.json')));
   value.hashes.runner=runnerSha;
   replaceSummary(branch,value);
  }
  return {leftRoot,rightRoot,output:path.join(dir,'output')};
 }
 function compare({leftRoot,rightRoot,output},{rightResult='success',rightDigest='b'.repeat(64),runId='44365947637'}={}){
  return spawnSync(process.execPath,[runner,'compare','--replica-1',leftRoot,'--replica-2',rightRoot,
   '--replica-1-result','success','--replica-2-result',rightResult,
   '--replica-1-digest',digest,'--replica-2-digest',rightDigest,
   '--expected-runner-sha',runnerSha,'--output',output],
   {encoding:'utf8',env:{...process.env,GITHUB_RUN_ATTEMPT:'1',GITHUB_RUN_ID:runId,GITHUB_SHA:'b'.repeat(40)},
    timeout:15000,maxBuffer:2*1024*1024});
 }
 function checkRejected(f,reason,options){
  const result=compare(f,options);
  assert.equal(result.status,1,result.stderr);
  assert.equal(JSON.parse(fs.readFileSync(path.join(f.output,'failure.json'))).code,reason);
  assert(!fs.existsSync(path.join(f.output,'technical-report.json')));
 }
 const good=fixture('good');
 const currentCatalog=JSON.parse(fs.readFileSync(path.join(projectRoot,'conformance/core-lite-v0.2/requirements.json'),'utf8'));
 if(currentCatalog.catalog_scope==='GATE_2_INVENTORY_AND_COVERAGE_BASELINE'&&
    deriveContentEpoch(projectRoot,CI_MAINTENANCE_PATHS)==='D035_PRIOR_ACT'){
  const env={...process.env};
  delete env.NODE_TEST_CONTEXT;
  const actual=spawnSync(process.execPath,['--test','--test-reporter=tap','tools/core-conformance/test/stateful-history-reference.test.mjs'],
   {cwd:projectRoot,env,timeout:120000,maxBuffer:2*1024*1024});
  assert.equal(actual.status,0,actual.stderr?.toString());
  for(const branch of [good.leftRoot,good.rightRoot]){
   mutateStream(branch,testId,'stdout',actual.stdout);
   const value=JSON.parse(fs.readFileSync(path.join(branch,'summary.json')));
   value.normalized_results[testId]=parseTap(actual.stdout,82);
   replaceSummary(branch,value);
  }
 }
 const success=compare(good);
 assert.equal(success.status,0,success.stderr);
 const comparisonBytes=fs.readFileSync(path.join(good.output,'comparison.json'));
 const comparison=validateComparisonDocument(JSON.parse(comparisonBytes));
 const report=JSON.parse(fs.readFileSync(path.join(good.output,'technical-report.json')));
 assert.equal(report.comparison_sha256,sha256(comparisonBytes));
 assert.equal(report.profile,'CI_MAINTENANCE');
 assert.equal(report.content_epoch,'D035_PRIOR_ACT');
 assert.deepEqual(report.technical_base,{complete:126,mandatory:154,
  model_sha256:comparison.normalized_results['gate-2-controller-json'].model_sha256});
 assert.deepEqual(report.artifact_digests,comparison.artifact_digests);
 assert.deepEqual(report.d035,{requirement_id:'JN-CORE-0_2-REQ-D035',dimension:'STATEFUL',status:'VERIFIED',
  tap_pass:82,test:comparison.normalized_results[testId].tests.find(test=>test.name==='D035-prior-act-before-append'),
  material_sha256:D035_MATERIAL_SHA256});
 assert.match(fs.readFileSync(path.join(good.output,'technical-report.md'),'utf8'),/Technical base: 126\/154/);
 assert.deepEqual(verifyManifest(good.output).entries.map(entry=>entry.relative_path),
  ['comparison.json','manifest.partial.json','technical-report.json','technical-report.md']);
 const historical=fixture('historical','CANONICAL_STORAGE_ACCOUNTABILITY');
 const old=compare(historical);
 assert.equal(old.status,0,old.stderr);
 assert.equal(validateComparisonDocument(JSON.parse(old.stdout)).normalized_results[testId].plan,81);
 assert(!fs.existsSync(path.join(historical.output,'technical-report.json')));
 checkRejected(fixture('one-job'),'REPLICA_JOB_RESULT',{rightResult:'failure'});
 checkRejected(fixture('bad-digest'),'ARTIFACT_DIGEST_INVALID',{rightDigest:'not-a-digest'});
 checkRejected(fixture('wrong-run'),'COMPARISON_ENVIRONMENT_BINDING',{runId:'123'});
 const nominal=fixture('missing-nominal');
 const raw=path.join(nominal.rightRoot,'commands',testId,'stdout.raw');
 mutateStream(nominal.rightRoot,testId,'stdout',Buffer.from(fs.readFileSync(raw,'utf8').replaceAll('D035-prior-act-before-append','other')));
 checkRejected(nominal,'RAW_SUMMARY_BINDING');
 for(const [key,reason] of [['stateful_test','D035_TEST_MATERIAL'],['runner','D035_COMPARISON_RUNNER_BINDING']]){
  const f=fixture('bad-'+key);
  for(const branch of [f.leftRoot,f.rightRoot]){
   const value=JSON.parse(fs.readFileSync(path.join(branch,'summary.json')));
   value.hashes[key]='f'.repeat(64);
   replaceSummary(branch,value);
  }
  checkRejected(f,reason);
 }
}));
