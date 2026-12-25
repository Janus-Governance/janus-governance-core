import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { applyOperation,captureLogCompaction,captureCanonicalStorageFixture,buildResolutionFixturePreconditions,createAccountableAuditWriterFixture,createAuditWriterFixture,createCanonicalOmissionFixture,createD091FixtureState,createRecordRoutingFixture,createTimedCanonicalSearchFixture,createState,historyHash,inspectCanonicalRecordSchema,inspectDecisionReview,inspectAccountabilityRecord,reevaluateOmissionFixture,rebuildResolvedOmissionView,rebuildSupportedOmissionView,rebuildAccountabilityRepresentation,verifyRebuiltOmissionView,runScenario,stable,validateScenarioBundle } from '../lib/stateful-validator.mjs';
import {readBoundEvidenceMaterial} from '../lib/later-omission-support.mjs';
import { decodeCanonicalLog,encodeCanonicalLog } from '../lib/log-compaction.mjs';
import { digestEvaluationData,evaluateConstitutiveEMinus,stableEvaluationData } from '../lib/e-minus-evaluator.mjs';
import { evaluateCanonicalOmission } from '../lib/canonical-omission-evidence.mjs';
import { statefulCoverageIds,statefulProjectionIds,validateCatalog } from '../lib/contract.mjs';

const toolDir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),repoRoot=path.resolve(toolDir,'../..');
const load=relative=>JSON.parse(fs.readFileSync(path.join(repoRoot,relative),'utf8'));
const run=()=>spawnSync(process.execPath,['check-stateful.mjs'],{cwd:toolDir,encoding:'utf8'});
const canonical=(origin_log,identity)=>({ref_type:'CANONICAL',origin_log,identity});
const decision=(event_id,object_refs)=>({event_type:'HUMAN_DECISION',event_id,actor_ref:'opaque-actor',scope_ref:'opaque-scope',object_refs,occurred_at:'2026-11-07T12:00:00Z',recorded_at:'2026-11-07T12:00:01Z'});
const omissionOperation=(event,event_id,state,overrides={})=>({operation:'APPEND',log:'AUDIT_LOG',record:{identity:event_id,payload:{...structuredClone(state.preconditions.e_minus_proofs[0]?.candidate??{}),...structuredClone(event),...structuredClone(overrides),event_id}}});
function bindFixtureExpectation(input){
 const prior=input.prior_snapshots[0];
 prior.expectation_records[0].expectation_material_digest=digestEvaluationData(input.expectations[0]);
 prior.digest=digestEvaluationData({snapshot_ref:prior.snapshot_ref,version:prior.version,expectation_records:prior.expectation_records});
 input.snapshot.predecessor_snapshot_refs[0].digest=prior.digest;
}
const ownAccessor=(key,kind,counter)=>{const value={};Object.defineProperty(value,key,{enumerable:true,configurable:true,[kind](){counter.count++;return kind==='get'?[]:undefined;}});return value;};
const prototypeSafetyScenario=()=>({scenario_id:'prototype-safety',classification:'NEGATIVE',requirement_ids:[],steps:[{operation:{operation:'DELETE',log:'MANAGEMENT_LOG',identity:'prototype-safe'},expected:{accepted:false,code:'FORBIDDEN_MUTATION',history_delta:0,before_equals_after:true}}]});

function assertGovernanceHostile(fn,state,request){
 let traps=0;
 const accessor={...request,get claimed_valid(){traps++;return true;}};
 const proxy=new Proxy(request,{ownKeys(){traps++;return [];}});
 for(const input of [accessor,proxy])assert.throws(()=>fn(state,input),TypeError);
 assert.equal(traps,0);
}
function assertCanonicalRecordRoute(id, positiveLogs, rejectedCodes){
 const suite=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json');
 const scenario=suite.scenarios.find(item=>item.scenario_id===id);
 const sourceBytes=stable(scenario.record_routing_inputs);
 let sourceTraps=0;
 const hostileSource=new Proxy(scenario.record_routing_inputs.sources,{ownKeys(){sourceTraps++;return [];}});
 assert.throws(()=>createRecordRoutingFixture({...scenario.record_routing_inputs,sources:hostileSource}),
  /INVALID_RECORD_ROUTING_INPUT/);
 assert.equal(sourceTraps,0);
 const fixture=createRecordRoutingFixture(scenario.record_routing_inputs);
 let state=fixture.state;
 const positives=[],negatives=[];
 for(const {operation,expected} of scenario.steps){
  const historyBytes=stable(state),requestBytes=stable(operation);
  const outcome=fixture.append(state,operation);
  assert.equal(outcome.code,expected.code);
  assert.equal(outcome.accepted,expected.accepted);
  assert.equal(stable(state),historyBytes);
  assert.equal(stable(operation),requestBytes);
  assertGovernanceHostile(fixture.append,state,operation);
  if(expected.accepted){
   positives.push(operation.log);
   assert.equal(outcome.history_delta,1);
   for(const log of Object.keys(state.logs)){
    const appended=outcome.next_state.logs[log];
    const records=log===operation.log?[...state.logs[log],operation.record]:state.logs[log];
    assert.equal(stable(appended),stable(records));
   }
  }else{
   negatives.push(outcome.code);
   assertReevaluationUnchanged(state,outcome,expected.code,false);
  }
  state=outcome.next_state;
 }
 assert.deepEqual(positives,positiveLogs);
 assert.deepEqual(negatives,rejectedCodes);
 if(positiveLogs.length===1&&positiveLogs[0]==='AUDIT_LOG'){
  const changed=structuredClone(scenario.record_routing_inputs);
  const antecedent=changed.preexisting_governance_event;
  antecedent.identity=antecedent.payload.event_id='unrelated-governance-event';
  const {state,append}=createRecordRoutingFixture(changed);
  const request=scenario.steps.find(item=>item.expected.accepted).operation;
  assertReevaluationUnchanged(state,append(state,request),'LATER_ASSERTION_ANTECEDENT_UNRESOLVED',false);
 }
 assert.equal(stable(scenario.record_routing_inputs),sourceBytes);
 const outcome=runScenario(scenario);
 assert.equal(outcome.accepted_steps,positives.length);
 assert.equal(outcome.rejected_steps,negatives.length);
}

test('L007-A01-interpretation-through-human-decision routes the same interpretation only as a human decision',()=>{
 assertCanonicalRecordRoute('route-later-interpretation-through-human-decision',['AUDIT_LOG'],
  ['LATER_INTERPRETATION_REQUIRES_HUMAN_DECISION','RECORD_ROUTING_MATERIAL_MISMATCH']);
});
test('L007-A02-authorization-through-human-decision routes the same authorization only as a human decision',()=>{
 assertCanonicalRecordRoute('route-later-authorization-through-human-decision',['AUDIT_LOG'],
  ['LATER_AUTHORIZATION_REQUIRES_HUMAN_DECISION','RECORD_ROUTING_MATERIAL_MISMATCH']);
});
test('L007-A03-declaration-through-human-decision routes the same declaration only as a human decision',()=>{
 assertCanonicalRecordRoute('route-later-declaration-through-human-decision',['AUDIT_LOG'],
  ['LATER_DECLARATION_REQUIRES_HUMAN_DECISION','RECORD_ROUTING_MATERIAL_MISMATCH']);
});
test('D021-domain-activity-to-management-log routes the same domain operation only to its canonical log',()=>{
 assertCanonicalRecordRoute('route-domain-activity-to-management-log',['MANAGEMENT_LOG'],
  Array(2).fill('DOMAIN_ACTIVITY_REQUIRES_MANAGEMENT_LOG'));
});
test('B4-A D022 keeps standalone evaluations and findings outside the canonical logs',()=>{
 assertCanonicalRecordRoute('reject-standalone-governance-results-in-canonical-logs',[],[
  'PROFILE_RECORD_OUTSIDE_CANONICAL_LOGS','PROFILE_RECORD_OUTSIDE_CANONICAL_LOGS','AUDIT_EVENT_TYPE_NOT_CANONICAL',
  'PROFILE_RECORD_OUTSIDE_CANONICAL_LOGS','PROFILE_RECORD_OUTSIDE_CANONICAL_LOGS','AUDIT_EVENT_TYPE_NOT_CANONICAL'
 ]);
});

test('D080-qualification-before-canonical-record blocks each failed qualification and stale replay',()=>{
 const {suite,scenario,foundation,inputs,prepare}=canonicalOmissionVectors('record-only-qualified-canonical-omission');
 const total=runScenario(scenario,foundation,suite.omission_foundation_event);
 assert.equal(total.rejected_steps,9);assert.equal(total.accepted_steps,1);
 const {state,observed,record}=prepare(),before=stable(state);
 const {evidence_ref,version,digest}=observed.artifact;
 const request={identity:'qualified-event',recorded_at:'2026-11-08T00:00:00Z',evidence_ref,version,digest},bytes=stable(request);
 const rewritten=structuredClone(inputs);
 rewritten.provenance_document=rewritten.provenance_document.replace('subject-1','different-subject');
 const wrong=createCanonicalOmissionFixture(foundation,rewritten);
 assertReevaluationUnchanged(wrong.state,wrong.record(wrong.state,request),'CANONICAL_POLICY_MATERIAL_MISMATCH',false);
 const changed=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'new-considered',payload:{ordinal:17,subject_ref:'other-subject',fields:{record_kind:'other-kind'}}}});
 assert.equal(changed.code,'APPENDED');
 const stale=record(changed.next_state,request);
 assert.equal(stale.code,'CANONICAL_OMISSION_REPLAY_MISMATCH');
 assertReevaluationUnchanged(changed.next_state,stale,'CANONICAL_OMISSION_REPLAY_MISMATCH',false);
 const notDue=structuredClone(foundation);
 const registered=notDue.constitutive_evaluations[0];
 registered.expectations[0].due.ordinal=41;
 bindFixtureExpectation(registered);
 assert.equal(createCanonicalOmissionFixture(notDue,inputs).observed.code,'EXPECTATION_NOT_DUE');
 const changedDue=structuredClone(notDue);
 changedDue.constitutive_evaluations[0].expectations[0].due.ordinal=20;
 const revised=createCanonicalOmissionFixture(changedDue,inputs);
 assert.equal(revised.observed.artifact,null);
 assertReevaluationUnchanged(revised.state,revised.record(revised.state,request),
  'PRIOR_EXPECTATION_MATERIAL_MISMATCH',false);
 assertGovernanceHostile(record,state,request);
 assert.equal(record(state,request).code,'APPENDED');
 assert.equal(stable(state),before);assert.equal(stable(request),bytes);
});
test('D090-later-evidence-only-in-view changes resolution only after the bound later observation',()=>{
 const {suite,scenario,state,invoke}=reevaluationFixture('reflect-later-evidence-in-rebuilt-omission-view');
 const emitted=invoke(state,scenario.steps[0]);assert.equal(emitted.code,'APPENDED');
 const open=rebuildResolvedOmissionView(emitted.next_state,scenario.steps[1].operation.request);
 assertReevaluationUnchanged(emitted.next_state,open,'OMISSION_VIEW_OPEN',true);
 assert.equal(open.view.resolution,'OPEN');
 const action=applyOperation(emitted.next_state,scenario.steps[2].operation);
 assert.equal(action.code,'APPENDED');
 const current=action.next_state,before=stable(current),invalid=scenario.steps[3].operation.request;
 const request=scenario.steps[4].operation.request,bytes=stable(request);
 assertReevaluationUnchanged(current,rebuildResolvedOmissionView(current,invalid),'RESOLUTION_EXPECTATION_VERSION_MISMATCH',false);
 const resolved=rebuildResolvedOmissionView(current,request);
 assertReevaluationUnchanged(current,resolved,'OMISSION_VIEW_RESOLVED',true);
 assert.equal(resolved.view.resolution,'RESOLVED');
 assert.equal(resolved.view.observation_ref,'resolution-observation-v1');
 assert.equal(stable(current.logs.AUDIT_LOG),stable(emitted.next_state.logs.AUDIT_LOG));
 assertGovernanceHostile(rebuildResolvedOmissionView,rebuildSupportedOmissionView,current,request);
 assert.equal(stable(current),before);assert.equal(stable(request),bytes);
 assertReevaluationScenario(suite,scenario,4);
});
test('D100-support-by-verified-omission fails when the registered claim changes only its cutoff',()=>{
 const {suite,scenario,foundation,prepare}=canonicalOmissionVectors('support-only-the-e-minus-bound-claim');
 const {state,support}=prepare(),before=stable(state);
 const [bad,good]=scenario.steps.map(item=>item.operation.request),bytes=stable(good);
 const unbound=support(state,bad);
 assert.equal(unbound.code,'E_MINUS_CLAIM_NOT_SUPPORTED');
 assertReevaluationUnchanged(state,unbound,'E_MINUS_CLAIM_NOT_SUPPORTED',false);
 assertReevaluationUnchanged(state,support(state,good),'E_MINUS_CLAIM_SUPPORTED',true);
 assertGovernanceHostile(support,state,good);
 assert.equal(stable(state),before);assert.equal(stable(good),bytes);
 assert.equal(runScenario(scenario,foundation,suite.omission_foundation_event).rejected_steps,1);
});
test('D102-governed-e-plus-and-e-minus uses captured input on each of the two actual evaluation paths',()=>{
 const {suite,scenario,foundation,inputs}=canonicalOmissionVectors('evaluate-evidence-through-bound-governance-flows');
 const {state,support}=createCanonicalOmissionFixture({...foundation,...scenario.preconditions},inputs),before=stable(state);
 for(const {operation:{request},expected} of scenario.steps){
  const bytes=stable(request);
  const evaluated=support(state,request);
  assert.equal(evaluated.code,expected.code);
  assertReevaluationUnchanged(state,evaluated,expected.code,expected.accepted);
  assertGovernanceHostile(support,state,request);
  assert.equal(stable(request),bytes);
 }
 assert.equal(stable(state),before);
 const run=runScenario(scenario,foundation,suite.omission_foundation_event);
 assert.equal(run.accepted_steps,2);assert.equal(run.rejected_steps,2);
});

function canonicalOmissionVectors(id){
 const suite=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json');
 const scenario=suite.scenarios.find(item=>item.scenario_id===id);
 const foundation=suite.omission_foundation_preconditions,inputs=scenario.canonical_omission_inputs;
 return {suite,scenario,foundation,inputs,prepare:variant=>createCanonicalOmissionFixture(foundation,inputs,variant)};
}

test('D025-canonical-absence-evidence derives observation bytes only from absence at the cut',()=>{
 const {suite,scenario,foundation,inputs,prepare}=canonicalOmissionVectors('derive-e-minus-from-canonical-absence');
 const before=stable({foundation,inputs});
 const absent=prepare(),present=prepare('PRESENT');
 assert.equal(absent.observed.code,'CANONICAL_ABSENCE_EVIDENCE_DERIVED');
 const artifact=absent.observed.artifact,observation=JSON.parse(artifact.bytes);
 assert.equal(observation.status,'ABSENT');
 assert.equal(observation.cutoffs[0].cutoff_ordinal,40);
 assert.deepEqual(observation.inspected_records.map(item=>item.identity),['first-considered','second-considered']);
 assert.equal(observation.matches.length,0);
 assert.equal(digestEvaluationData(observation),artifact.digest);
 assert.equal(absent.state.logs.AUDIT_LOG.length,0);
 assert.equal(present.observed.code,'MATCH_PRESENT');
 assert.equal(present.observed.result.observation.matches[0].identity,'second-considered');
 assert.equal(present.observed.artifact,null);
 assert.equal(present.state.logs.AUDIT_LOG.length,0);
 assert.equal(stable({foundation,inputs}),before);
 assert.equal(runScenario(scenario,foundation,suite.omission_foundation_event).rejected_steps,1);
});

test('D076-canonical-schema-interpretation checks both considered records against SCHEMA_LOG material',()=>{
 const {suite,scenario,foundation,inputs,prepare}=canonicalOmissionVectors('interpret-considered-records-from-schema-log');
 const before=stable({foundation,inputs}),valid=prepare();
 assert.equal(valid.observed.code,'CANONICAL_ABSENCE_EVIDENCE_DERIVED');
 const origin=valid.state.logs.SCHEMA_LOG[0];
 assert.equal(origin.payload.definition.record_kind,'string');
 assert.deepEqual(valid.observed.result.proof.schema_bindings.map(item=>[item.identity,item.schema_context_ref,item.schema_version]),
  [['first-considered',origin.identity,origin.payload.version],['second-considered',origin.identity,origin.payload.version]]);
 const wrong=prepare('WRONG_SCHEMA_LOG');
 assert.equal(wrong.observed.code,'CANONICAL_SCHEMA_CONTEXT_UNRESOLVED');
 assert.equal(wrong.state.logs.MANAGEMENT_LOG[0].identity,origin.identity);
 assert.equal(wrong.observed.artifact,null);
 const invalid=prepare('INVALID_RECORD');
 assert.equal(invalid.observed.code,'CANONICAL_SCHEMA_RECORD_INVALID');
 assert.equal(invalid.state.logs.MANAGEMENT_LOG.find(item=>item.identity==='second-considered').payload.fields.record_kind,25);
 assert.equal(invalid.observed.artifact,null);
 let calls=0;
 const accessor={get records(){calls++;return inputs.records;}};
 const proxy=new Proxy(inputs,{ownKeys(){calls++;return [];}});
 for(const value of [proxy,accessor])assert.throws(()=>createCanonicalOmissionFixture(foundation,value),
  {name:'TypeError',message:'INVALID_CANONICAL_OMISSION_FIXTURE'});
 assert.equal(calls,0);
 assert.equal(stable({foundation,inputs}),before);
 assert.equal(runScenario(scenario,foundation,suite.omission_foundation_event).rejected_steps,2);
});

test('D079-record-material-e-minus binds the canonical event to the captured E-minus bytes',()=>{
 const {suite,scenario,foundation,prepare}=canonicalOmissionVectors('record-the-material-e-minus-instance');
 const {state,observed,record,foreign}=prepare(),before=stable(state);
 const {evidence_ref,version,digest}=observed.artifact;
 const request={identity:'canonical-e-minus',recorded_at:'2026-11-08T00:00:00Z',evidence_ref,version,digest};
 const source=stable(request);
 assert.equal(state.preconditions.evidence_artifacts.some(item=>item.evidence_ref===foreign.evidence_ref&&item.digest===foreign.digest),true);
 for(const variant of [{...request,...foreign},{...request,digest:'0'.repeat(64)},{...request,evidence_ref:'missing'}]){
  const input=stable(variant),rejected=record(state,variant);
  assertReevaluationUnchanged(state,rejected,'CANONICAL_OMISSION_EVIDENCE_UNBOUND',false);
  assert.equal(stable(variant),input);
 }
 let calls=0;
 const hostile={...request,get evidence_ref(){calls++;return evidence_ref;}};
 assert.throws(()=>record(state,hostile),{name:'TypeError',message:'INVALID_CANONICAL_OMISSION_REQUEST'});
 assert.throws(()=>record(state,new Proxy(request,{ownKeys(){calls++;return [];}})),{name:'TypeError',message:'INVALID_CANONICAL_OMISSION_REQUEST'});
 assert.equal(calls,0);
 const accepted=record(state,request);
 assert.equal(accepted.code,'APPENDED');
 assert.equal(accepted.history_delta,1);
 const appended=accepted.next_state.logs.AUDIT_LOG[0].payload;
 assert.equal(appended.event_type,'OMISSION_DETECTED');
 assert.equal(appended.observation_ref,evidence_ref);
 assert.equal(stable(appended.evidence_refs[0]),stable({evidence_ref,version,digest}));
 assert.equal(stable(accepted.next_state.logs.SCHEMA_LOG),stable(state.logs.SCHEMA_LOG));
 assert.equal(stable(accepted.next_state.logs.MANAGEMENT_LOG),stable(state.logs.MANAGEMENT_LOG));
 assert.equal(stable(request),source);assert.equal(stable(state),before);
 assert.equal(runScenario(scenario,foundation,suite.omission_foundation_event).rejected_steps,1);
});

function reevaluationFixture(caseId){
 const suite=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json');
 const scenario=suite.scenarios.find(item=>item.scenario_id===caseId);
 const state=createD091FixtureState(suite.omission_foundation_preconditions);
 return {suite,scenario,state,invoke:(input,step)=>reevaluateOmissionFixture(input,step.operation.request,step.context||{})};
}
function assertReevaluationUnchanged(state,outcome,code,accepted){
 assert.equal(outcome.accepted,accepted);
 assert.equal(outcome.code,code);
 assert.equal(outcome.history_delta,0);
 assert.equal(outcome.before_hash,historyHash(state));
 assert.equal(outcome.after_hash,outcome.before_hash);
 assert.equal(stable(outcome.next_state),stable(state));
}
function assertReevaluationHostile(state,request){
 let traps=0;
 const nested={...request,get write(){traps++;return request.write;}};
 const proxy=new Proxy(request,{ownKeys(){traps++;return [];}});
 for(const input of [nested,proxy])assert.throws(()=>reevaluateOmissionFixture(state,input),
  {name:'TypeError',message:'INVALID_REEVALUATION_DATA'});
 assert.equal(traps,0);
}
function assertReevaluationScenario(suite,scenario,accepted){
 const replay=runScenario(scenario,suite.omission_foundation_preconditions,suite.omission_foundation_event);
 assert.equal(replay.accepted_steps,accepted);
 assert.equal(replay.rejected_steps,1);
}

test('L017-A01-view-never-mutates-history rejects writing the derived view over an existing omission',()=>{
 const {suite,scenario,state,invoke}=reevaluationFixture('derive-view-without-mutating-history');
 const [emit,replace,read]=scenario.steps;
 const appended=invoke(state,emit);
 assert.equal(appended.code,'APPENDED');
 const history=appended.next_state,before=stable(history),input=stable(replace);
 assert.equal(history.logs.AUDIT_LOG[0].identity,replace.operation.request.write.identity);
 const view=invoke(history,read);
 assertReevaluationUnchanged(history,view,'REEVALUATION_VIEW_DERIVED',true);
 assert.equal(view.view.status,'ABSENT');
 assert.equal(view.view.schema_bindings[0].source_ref,'MANAGEMENT_LOG');
 assert.equal(view.view.observation_ref,'observation-1');
 assert.equal(stable(invoke(history,read).view),stable(view.view));
 assertReevaluationUnchanged(history,invoke(history,replace),'REEVALUATION_VIEW_NOT_HISTORY',false);
 assertReevaluationHostile(history,replace.operation.request);
 assert.equal(stable(history),before);assert.equal(stable(replace),input);
 assertReevaluationScenario(suite,scenario,2);
});

test('D060-reevaluation-only-emitted-canonical-type admits the evidenced OMISSION_DETECTED only',()=>{
 const {suite,scenario,state,invoke}=reevaluationFixture('record-only-emitted-canonical-reevaluation-event');
 const [invented,valid]=scenario.steps,before=stable(state),request=stable(invented);
 const rejected=invoke(state,invented);
 assertReevaluationUnchanged(state,rejected,'REEVALUATION_EVENT_TYPE_NOT_EMITTED',false);
 const appended=invoke(rejected.next_state,valid);
 assert.equal(appended.code,'APPENDED');
 assert.equal(appended.history_delta,1);
 const [record]=appended.next_state.logs.AUDIT_LOG;
 assert.equal(record.payload.event_type,'OMISSION_DETECTED');
 assert.equal(record.payload.replay_digest,state.preconditions.e_minus_proofs[0].proof.replay_digest);
 assert.equal(stable(record.payload.evidence_refs),stable(state.preconditions.e_minus_proofs[0].candidate.evidence_refs));
 assert.equal(stable(appended.next_state.logs.MANAGEMENT_LOG),stable(state.logs.MANAGEMENT_LOG));
 assertReevaluationHostile(state,invented.operation.request);
 assert.equal(stable(state),before);assert.equal(stable(invented),request);
 assertReevaluationScenario(suite,scenario,1);
});

test('D061-reevaluation-is-not-itself-canonical changes the view without emitting another event',()=>{
 const {suite,scenario,state,invoke}=reevaluationFixture('reevaluation-changes-view-without-canonical-event');
 const [readInitial,emit,action,readLater,force]=scenario.steps;
 const initial=invoke(state,readInitial);
 assertReevaluationUnchanged(state,initial,'REEVALUATION_VIEW_DERIVED',true);
 assert.equal(initial.view.status,'ABSENT');
 const emitted=invoke(state,emit);
 const applied=applyOperation(emitted.next_state,action.operation);
 assert.equal(applied.code,'APPENDED');
 const current=applied.next_state,before=stable(current),input=stable(force);
 const later=invoke(current,readLater);
 assertReevaluationUnchanged(current,later,'REEVALUATION_VIEW_DERIVED',true);
 assert.equal(later.view.status,'PRESENT');
 assert.equal(later.view.matches[0].identity,action.operation.record.identity);
 assert.equal(later.view.observation_ref,'resolution-observation-v1');
 assert.equal(later.view.cutoffs[0].cutoff_ordinal,60);
 assert.equal(stable(current.logs.AUDIT_LOG),stable(emitted.next_state.logs.AUDIT_LOG));
 assertReevaluationUnchanged(current,invoke(current,force),'REEVALUATION_NO_CANONICAL_EVENT',false);
 assertReevaluationHostile(current,force.operation.request);
 assert.equal(stable(current),before);assert.equal(stable(force),input);
 assertReevaluationScenario(suite,scenario,4);
});

function compactionHistory(){
 let state=createState();
 for(const [identity,material] of [['first','record-one '.repeat(130)],['second','record-two '.repeat(130)]]){
  const append=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity,payload:{material}}});
  assert.equal(append.code,'APPENDED');
  state=append.next_state;
 }
 return state;
}
function assertCompactionOutcome(state,outcome,code,accepted){
 assert.equal(outcome.accepted,accepted);
 assert.equal(outcome.code,code);
 assert.equal(outcome.history_delta,0);
 assert.equal(outcome.before_hash,historyHash(state));
 assert.equal(outcome.after_hash,outcome.before_hash);
 assert.equal(stable(outcome.next_state),stable(state));
}
function assertCompactionScenario(id,accepted,rejected){
 const cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json');
 const scenario=cases.scenarios.find(item=>item.scenario_id===id);
 const result=runScenario(scenario);
 assert.equal(result.accepted_steps,accepted);
 assert.equal(result.rejected_steps,rejected);
}
const rewriteCompactImage=(image,change)=>{
 const decoded=JSON.parse(decodeCanonicalLog(image));change(decoded);
 return encodeCanonicalLog(stable(decoded));
};

test('L003-A04-identity-under-compaction preserves log-local references and rejects renamed identities',()=>{
 const state=compactionHistory(),original=stable(state),archive=captureLogCompaction(state,'MANAGEMENT_LOG');
 const renamed=rewriteCompactImage(archive.image,value=>{value.records[0].identity='renamed';});
 assertCompactionOutcome(state,archive.restore(renamed),'COMPACTION_IDENTITY_MISMATCH',false);
 const restored=archive.restore(archive.image);
 assertCompactionOutcome(state,restored,'COMPACTION_RESTORED',true);
 assert.notEqual(restored.next_state.logs.MANAGEMENT_LOG,state.logs.MANAGEMENT_LOG);
 const ref=canonical('MANAGEMENT_LOG','first');
 assert.equal(applyOperation(restored.next_state,{operation:'CHECK_OBJECT_REFS',object_refs:[ref]}).accepted,true);
 const recycled=applyOperation(restored.next_state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'first',payload:{}}});
 assert.equal(recycled.code,'IDENTITY_ALREADY_USED_IN_LOG');
 assert.equal(recycled.history_delta,0);
 assert.equal(stable(state),original);
 assertCompactionScenario('compaction-preserves-canonical-identity',4,2);
});

test('D017-equivalent-append-only-compaction retains ordered history before another append',()=>{
 const state=compactionHistory(),original=stable(state),archive=captureLogCompaction(state,'MANAGEMENT_LOG');
 assert.ok(Buffer.from(archive.image,'base64').length<Buffer.byteLength(decodeCanonicalLog(archive.image)));
 for(const change of [value=>value.records.reverse(),value=>{value.records[0].payload.material='altered';}]){
  const changed=rewriteCompactImage(archive.image,change);
  assertCompactionOutcome(state,archive.restore(changed),'COMPACTION_HISTORY_MISMATCH',false);
 }
 const restored=archive.restore(archive.image);
 assertCompactionOutcome(state,restored,'COMPACTION_RESTORED',true);
 const append={operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'third',payload:{material:'new'}}};
 const appended=applyOperation(restored.next_state,append);
 assert.equal(appended.code,'APPENDED');
 assert.equal(appended.history_delta,1);
 assert.equal(stable(appended.next_state.logs.MANAGEMENT_LOG.slice(0,-1)),stable(state.logs.MANAGEMENT_LOG));
 assert.equal(stable(state),original);
 assert.deepEqual(append.record.payload,{material:'new'});
 assertCompactionScenario('compaction-preserves-ordered-history',4,1);
});

test('D018-independent-compaction-review uses a prior anchor and rejects well-encoded substitutions',()=>{
 const state=compactionHistory(),original=stable(state),archive=captureLogCompaction(state,'MANAGEMENT_LOG');
 assertCompactionOutcome(state,archive.review(archive.image),'COMPACTION_REVIEW_VERIFIED',true);
 for(const change of [value=>{value.records[0].payload.material='different';},value=>{value.log='SCHEMA_LOG';}]){
  const changed=rewriteCompactImage(archive.image,change);
  assert.notEqual(decodeCanonicalLog(changed),decodeCanonicalLog(archive.image));
  assertCompactionOutcome(state,archive.review(changed),'COMPACTION_REVIEW_ANCHOR_MISMATCH',false);
 }
 for(const invalid of ['not base64',Buffer.concat([Buffer.from(archive.image,'base64'),Buffer.from([0])]).toString('base64')]){
  assertCompactionOutcome(state,archive.review(invalid),'COMPACTION_IMAGE_INVALID',false);
 }
 let traps=0;
 const getter={get image(){traps++;return archive.image;}};
 const proxy=new Proxy({}, {get(){traps++;return archive.image;}});
 for(const value of [getter,proxy]){
  assert.throws(()=>archive.review(value),{name:'TypeError',message:'INVALID_COMPACTION_DATA'});
  assert.throws(()=>archive.restore(value),{name:'TypeError',message:'INVALID_COMPACTION_DATA'});
 }
 assert.equal(traps,0);
 assert.equal(stable(state),original);
 assertCompactionScenario('verify-compact-history-against-captured-anchor',3,1);
});

function auditWriterAuthorityVectors(caseId){
 const cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json');
 const scenario=cases.scenarios.find(item=>item.scenario_id===caseId);
 const preconditions=structuredClone(cases.omission_foundation_preconditions);
 const fixture=createAuditWriterFixture(preconditions,scenario.fixture_writer_refs);
 const operation=omissionOperation(cases.omission_foundation_event,'writer-bound-omission',fixture.state);
 return {cases,scenario,preconditions,fixture,operation};
}
function assertUnchangedWriterRejection(state,rejected,code){
 assert.equal(rejected.accepted,false);
 assert.equal(rejected.code,code);
 assert.equal(rejected.history_delta,0);
 assert.equal(rejected.before_hash,historyHash(state));
 assert.equal(rejected.after_hash,rejected.before_hash);
 assert.equal(stable(rejected.next_state),stable(state));
}

test('L015-A01-authorized-audit-writer rejects the unlisted writer on the controlled route',()=>{
 const {cases,scenario,preconditions,fixture,operation}=auditWriterAuthorityVectors('enforce-authorized-audit-writer-route');
 const {state,writers}=fixture,before=stable(state),input=stable(operation);
 preconditions.authorized_audit_writer_refs.push('writer-unlisted');
 const rejected=writers['writer-unlisted'](state,operation);
 assertUnchangedWriterRejection(state,rejected,'AUDIT_WRITER_NOT_AUTHORIZED');
 const accepted=writers['writer-tech-1'](rejected.next_state,operation);
 assert.equal(accepted.code,'APPENDED');
 assert.equal(accepted.history_delta,1);
 assert.equal(stable(accepted.next_state.logs.AUDIT_LOG.at(-1)),stable(operation.record));
 assert.equal(stable(state),before);assert.equal(stable(operation),input);
 assert.equal(runScenario(scenario,cases.omission_foundation_preconditions,cases.omission_foundation_event).accepted_steps,1);
});

test('L016-A01-no-direct-audit-writer-bypass rejects copied labels and foreign routes',()=>{
 const {cases,scenario,fixture,operation}=auditWriterAuthorityVectors('reject-audit-writer-direct-bypass');
 const {state,writers}=fixture,before=stable(state),input=stable(operation);
 const context={channel:'AUDIT_WRITER',writer_ref:'writer-tech-1'},contextBytes=stable(context);
 assertUnchangedWriterRejection(state,applyOperation(state,operation,context),'AUDIT_WRITER_BYPASS');
 const foreign=createAuditWriterFixture(cases.omission_foundation_preconditions,scenario.fixture_writer_refs);
 assertUnchangedWriterRejection(state,foreign.writers['writer-tech-1'](state,operation),'AUDIT_WRITER_BYPASS');
 let calls=0;
 const accessor={...operation};
 Object.defineProperty(accessor,'record',{enumerable:true,get(){calls++;return operation.record;}});
 assert.throws(()=>writers['writer-tech-1'](state,accessor),{name:'TypeError',message:'INVALID_OPERATION_DATA'});
 const proxy=new Proxy(operation,{ownKeys(){calls++;return [];}});
 assert.throws(()=>applyOperation(state,proxy,context),{name:'TypeError',message:'INVALID_OPERATION_DATA'});
 assert.equal(calls,0);
 const accepted=writers['writer-tech-1'](state,operation);
 assert.equal(accepted.code,'APPENDED');
 assert.equal(accepted.history_delta,1);
 assert.ok(Object.isFrozen(accepted.next_state.logs.AUDIT_LOG[0].payload));
 assert.equal(stable(state),before);assert.equal(stable(operation),input);assert.equal(stable(context),contextBytes);
 assert.equal(runScenario(scenario,cases.omission_foundation_preconditions,cases.omission_foundation_event).rejected_steps,1);
});

test('D091-later-satisfying-action binds canonical history and rejects only linked supersession',()=>{
 const cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json');
 const fixture=cases.scenarios.find(item=>item.scenario_id==='prevent-supersession-by-later-satisfying-action');
 const [omissionStep,revisionStep,otherLogStep,,actionStep,resolutionStep]=fixture.steps;
 const foundation=cases.omission_foundation_preconditions,foundationBytes=stable(foundation);
 const initial=createD091FixtureState(foundation);
 const appendOmission=state=>applyOperation(state,omissionOperation(cases.omission_foundation_event,omissionStep.operation.identity,state),omissionStep.context);
 const omitted=appendOmission(initial);
 assert.equal(omitted.code,'APPENDED');
 const state=omitted.next_state,stateBytes=stable(state),history=state.logs;
 const revision=revisionStep.operation,revBytes=stable(revision),resolution=resolutionStep.operation;
 const action=actionStep.operation;
 const assertNoChange=(result,expected,code)=>{
  assert.equal(result.accepted,expected);
  assert.equal(result.code,code);
  assert.equal(result.history_delta,0);
  assert.equal(result.before_hash,result.after_hash);
  assert.equal(result.before_hash,historyHash(state));
  assert.equal(stable(result.next_state),stateBytes);
 };
 const rejected=applyOperation(state,revision);
 assertNoChange(rejected,false,'D091_SATISFYING_ACTION_NOT_SUPERSESSION');
 const accepted=applyOperation(rejected.next_state,action);
 assert.equal(accepted.code,'APPENDED');
 assert.equal(accepted.history_delta,1);
 for(const [log,prefix] of Object.entries(history)){
  assert.equal(stable(accepted.next_state.logs[log].slice(0,prefix.length)),stable(prefix));
 }
 assert.equal(stable(accepted.next_state.logs.MANAGEMENT_LOG.at(-1)),stable(action.record));
 const checked=applyOperation(accepted.next_state,resolution);
 assert.equal(checked.code,'OMISSION_RESOLUTION_VERIFIED');
 assert.equal(checked.history_delta,0);
 assert.equal(checked.before_hash,checked.after_hash);
 assert.equal(stable(checked.next_state),stable(accepted.next_state));

 // The same valid revision clears the ordinary reference and append guards.
 const generic=appendOmission(createState(buildResolutionFixturePreconditions(foundation))).next_state;
 const genericRevision=applyOperation(generic,revision);
 assert.equal(genericRevision.code,'APPENDED');
 assert.equal(genericRevision.history_delta,1);
 const unrelated=structuredClone(revision);
 unrelated.record.payload.fields.record_kind='unrelated-kind';
 for(const operation of [otherLogStep.operation,unrelated]){
  const appended=applyOperation(state,operation);
  assert.equal(appended.code,'APPENDED');
  assert.equal(appended.history_delta,1);
  assert.equal(stable(appended.next_state.logs.AUDIT_LOG),stable(history.AUDIT_LOG));
  const unbound=applyOperation(appended.next_state,resolution);
  assert.equal(unbound.code,'D091_RESOLUTION_SOURCE_UNBOUND');
  assert.equal(unbound.history_delta,0);
  assert.equal(stable(unbound.next_state),stable(appended.next_state));
 }

 let traps=0;
 const accessor={...revision,record:{...revision.record,payload:{...revision.record.payload}}};
 Object.defineProperty(accessor.record.payload.fields={},'record_kind',{enumerable:true,get(){traps++;return 'expected-kind';}});
 assert.throws(()=>applyOperation(state,accessor),{name:'TypeError',message:'INVALID_OPERATION_DATA'});
 const proxy=new Proxy({}, {ownKeys(){traps++;return [];}});
 assert.throws(()=>applyOperation(state,{...revision,record:proxy}),{name:'TypeError',message:'INVALID_OPERATION_DATA'});
 assert.equal(traps,0);
 assertNoChange(applyOperation(state,revision,{e_minus_proofs:[]}),false,'CONTEXT_PRECONDITION_OVERRIDE_FORBIDDEN');
 assert.ok(Object.isFrozen(history.AUDIT_LOG[0].payload));
 assert.ok(Object.isFrozen(accepted.next_state.logs.MANAGEMENT_LOG.at(-1).payload.fields));
 assert.equal(stable(state),stateBytes);
 assert.equal(stable(revision),revBytes);
 assert.equal(stable(foundation),foundationBytes);
 assert.deepEqual(fixture.requirement_ids,['JN-CORE-0_2-REQ-D091']);
 const replay=runScenario(fixture,foundation,cases.omission_foundation_event);
 assert.equal(replay.accepted_steps,4);
 assert.equal(replay.rejected_steps,2);
});

test('D092-D095 omission resolution is material-identical prefix-continuous evidence-bound and read-only',()=>{
 const cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json'),scenario=cases.scenarios.find(item=>item.scenario_id==='resolve-omission-by-later-same-version-evaluation'),context={channel:'AUDIT_WRITER',writer_ref:'writer-tech-1'},operationFor=ref=>({operation:'CHECK_OMISSION_RESOLUTION',omission_event_id:'omission-resolution-target',resolution_evaluation_ref:ref});
 const scenarioCopy=structuredClone(scenario),first=runScenario(scenario,cases.omission_foundation_preconditions,cases.omission_foundation_event),second=runScenario(scenario,cases.omission_foundation_preconditions,cases.omission_foundation_event);assert.deepEqual(first,second);assert.deepEqual(scenario,scenarioCopy);assert.equal(first.accepted_steps,2);assert.equal(first.rejected_steps,4);assert.equal(stable(first.log_sizes),stable({MANAGEMENT_LOG:0,SCHEMA_LOG:0,AUDIT_LOG:1}));
 const observe=(mutate=()=>{},ref='resolution-evaluation-v1')=>{const preconditions=buildResolutionFixturePreconditions(cases.omission_foundation_preconditions);mutate(preconditions);let state=createState(preconditions);const appended=applyOperation(state,omissionOperation(cases.omission_foundation_event,'omission-resolution-target',state),context);assert.equal(appended.accepted,true);state=appended.next_state;const before=historyHash(state),operation=operationFor(ref),copy=structuredClone(operation),outcome=applyOperation(state,operation);assert.equal(outcome.history_delta,0);assert.equal(outcome.before_hash,before);assert.equal(outcome.after_hash,before);assert.equal(historyHash(state),before);assert.equal(stable(outcome.next_state),stable(state));assert.deepEqual(operation,copy);return outcome;};
 const valid=observe();assert.equal(valid.accepted,true);assert.equal(valid.code,'OMISSION_RESOLUTION_VERIFIED');const preparedVersion=buildResolutionFixturePreconditions(cases.omission_foundation_preconditions),versionProof=createState(preparedVersion).preconditions.e_minus_proofs.find(item=>item.evaluation_ref==='resolution-evaluation-v2');assert.equal(versionProof.status,'PRESENT');assert.equal(versionProof.replay_verified,true);assert.ok(versionProof.observation);assert.equal(observe(()=>{},'resolution-evaluation-v2').code,'RESOLUTION_EXPECTATION_VERSION_MISMATCH');assert.equal(observe(()=>{},'resolution-evaluation-material-mutant').code,'RESOLUTION_EXPECTATION_MATERIAL_MISMATCH');assert.equal(observe(()=>{},'resolution-evaluation-equal-cutoff').code,'RESOLUTION_CUTOFF_NOT_LATER');assert.equal(observe(()=>{},'resolution-evaluation-missing-evidence').code,'RESOLUTION_EVIDENCE_NOT_FOUND');
 const later=preconditions=>preconditions.constitutive_evaluations.find(item=>item.evaluation_ref==='resolution-evaluation-v1');
 const recomputeSchema=schema=>{const material={...schema};delete material.digest;schema.digest=digestEvaluationData(material);};
 const materialMutants=[
  preconditions=>{const input=later(preconditions);input.expectations[0].record_position.ordinal=11;input.prior_snapshots[0].expectation_records[0].record_position.ordinal=11;bindFixtureExpectation(input);},
  preconditions=>{later(preconditions).provenance_artifacts[0].digest='provenance-digest-2';},
  preconditions=>{const input=later(preconditions);input.expectations[0].temporal_applicability.from_ordinal=11;bindFixtureExpectation(input);},
  preconditions=>{const input=later(preconditions);input.scopes[0].subject_ref='subject-2';input.snapshot.sources[0].records.at(-1).subject_ref='subject-2';},
  preconditions=>{const input=later(preconditions);input.scopes[0].filters.record_kind='alternate-kind';input.snapshot.sources[0].records.at(-1).fields.record_kind='alternate-kind';},
  preconditions=>{const input=later(preconditions);input.scopes[0].procedure_ref='procedure-2';input.procedures[0].procedure_ref='procedure-2';},
  preconditions=>{const input=later(preconditions);input.schema_history[0].applicable_through_ordinal=99;recomputeSchema(input.schema_history[0]);}
 ];for(const mutate of materialMutants){const prepared=buildResolutionFixturePreconditions(cases.omission_foundation_preconditions);mutate(prepared);const proof=createState(prepared).preconditions.e_minus_proofs.find(item=>item.evaluation_ref==='resolution-evaluation-v1');assert.equal(proof.status,'PRESENT');assert.equal(proof.replay_verified,true);assert.equal(observe(mutate).code,'RESOLUTION_EXPECTATION_MATERIAL_MISMATCH');}
 const mutants=[
  [preconditions=>{later(preconditions).snapshot.sources[0].records.splice(0,2);},'RESOLUTION_PROOF_HISTORY_NOT_PREFIX'],
  [preconditions=>{later(preconditions).snapshot.sources[0].records[0].fields.record_kind='mutated';},'RESOLUTION_PROOF_HISTORY_NOT_PREFIX'],
  [preconditions=>{later(preconditions).snapshot.sources.push({source_ref:'UNSCOPED_LOG',complete_through_ordinal:70,records:[]});},'RESOLUTION_HISTORY_FORK'],
  [preconditions=>{later(preconditions).snapshot.sources[0].records[2].identity='noise-1';},'RESOLUTION_NOT_PRESENT'],
  [preconditions=>{later(preconditions).snapshot.sources[0].records[2].ordinal=12;},'RESOLUTION_NOT_PRESENT'],
  [preconditions=>{later(preconditions).snapshot.sources[0].records[2].ordinal=30;},'RESOLUTION_HISTORY_RETROACTIVE_INSERTION'],
  [preconditions=>{const records=later(preconditions).snapshot.sources[0].records;[records[0],records[1]]=[records[1],records[0]];},'RESOLUTION_HISTORY_MUTATION'],
  [preconditions=>{later(preconditions).snapshot.sources[0].records[0]={...later(preconditions).snapshot.sources[0].records[0],identity:'replacement'};},'RESOLUTION_PROOF_HISTORY_NOT_PREFIX'],
  [preconditions=>{preconditions.evidence_artifacts=preconditions.evidence_artifacts.filter(item=>item.evidence_ref!=='resolution-observation-v1');},'RESOLUTION_EVIDENCE_NOT_FOUND'],
  [preconditions=>{preconditions.evidence_artifacts.push(structuredClone(preconditions.evidence_artifacts.find(item=>item.evidence_ref==='resolution-observation-v1')));},'RESOLUTION_EVIDENCE_AMBIGUOUS'],
  [preconditions=>{preconditions.evidence_artifacts.find(item=>item.evidence_ref==='resolution-observation-v1').version='v2';},'RESOLUTION_EVIDENCE_VERSION_MISMATCH'],
  [preconditions=>{preconditions.evidence_artifacts.find(item=>item.evidence_ref==='resolution-observation-v1').resolvable=false;},'RESOLUTION_EVIDENCE_NOT_GOVERNED'],
  [preconditions=>{preconditions.evidence_artifacts.find(item=>item.evidence_ref==='resolution-observation-v1').immutable=false;},'RESOLUTION_EVIDENCE_NOT_GOVERNED'],
  [preconditions=>{preconditions.evidence_artifacts.find(item=>item.evidence_ref==='resolution-observation-v1').digest='0'.repeat(64);},'RESOLUTION_EVIDENCE_DIGEST_MISMATCH']
 ];for(const[mutate,code]of mutants){const outcome=observe(mutate);assert.equal(outcome.accepted,false);assert.equal(outcome.code,code);}
 const malformed=preconditions=>{later(preconditions).prior_snapshots={};};assert.doesNotThrow(()=>observe(malformed));assert.equal(observe(malformed).code,'RESOLUTION_NOT_PRESENT');const forkBoth=preconditions=>{for(const ref of ['evaluation-1','resolution-evaluation-v1'])preconditions.constitutive_evaluations.find(item=>item.evaluation_ref===ref).snapshot.sources.push({source_ref:'UNSCOPED_LOG',complete_through_ordinal:70,records:[]});};assert.equal(observe(forkBoth).code,'RESOLUTION_HISTORY_FORK');
 const supplied=buildResolutionFixturePreconditions(cases.omission_foundation_preconditions),captured=createState(supplied),capturedBefore=historyHash(captured);supplied.evidence_artifacts.find(item=>item.evidence_ref==='resolution-observation-v1').digest='0'.repeat(64);supplied.constitutive_evaluations.find(item=>item.evaluation_ref==='resolution-evaluation-v1').snapshot.sources[0].records.length=0;assert.equal(historyHash(captured),capturedBefore);
 let state=createState(buildResolutionFixturePreconditions(cases.omission_foundation_preconditions));state=applyOperation(state,omissionOperation(cases.omission_foundation_event,'omission-resolution-target',state),context).next_state;assert.equal(applyOperation(state,operationFor('resolution-evaluation-v1'),{resolved:true}).code,'RESOLUTION_CONTEXT_FIELDS');assert.equal(applyOperation(state,{...operationFor('resolution-evaluation-v1'),outcome:'RESOLVED'}).code,'RESOLUTION_OPERATION_FIELDS');
 let getterCalls=0;const accessor=operationFor('resolution-evaluation-v1');Object.defineProperty(accessor,'outcome',{enumerable:true,get(){getterCalls++;return'RESOLVED';}});assert.throws(()=>applyOperation(state,accessor),{name:'TypeError',message:'INVALID_OPERATION_DATA'});assert.equal(getterCalls,0);let proxyTraps=0;const proxy=new Proxy(operationFor('resolution-evaluation-v1'),{ownKeys(){proxyTraps++;return[];},getOwnPropertyDescriptor(){proxyTraps++;return undefined;}});assert.throws(()=>applyOperation(state,proxy),{name:'TypeError',message:'INVALID_OPERATION_DATA'});assert.equal(proxyTraps,0);const hostileGetter=buildResolutionFixturePreconditions(cases.omission_foundation_preconditions);Object.defineProperty(later(hostileGetter).expectations[0],'hostile',{enumerable:true,get(){getterCalls++;return true;}});assert.throws(()=>createState(hostileGetter),{name:'TypeError'});assert.equal(getterCalls,0);const hostileProxy=buildResolutionFixturePreconditions(cases.omission_foundation_preconditions);hostileProxy.evidence_artifacts[0]=new Proxy(hostileProxy.evidence_artifacts[0],{ownKeys(){proxyTraps++;return[];},getOwnPropertyDescriptor(){proxyTraps++;return undefined;}});assert.throws(()=>createState(hostileProxy),{name:'TypeError'});assert.equal(proxyTraps,0);
 const{catalog}=validateCatalog();assert.deepEqual(scenario.requirement_ids,['JN-CORE-0_2-REQ-D092','JN-CORE-0_2-REQ-D093','JN-CORE-0_2-REQ-D094','JN-CORE-0_2-REQ-D095']);for(const id of scenario.requirement_ids){const requirement=catalog.requirements.find(item=>item.requirement_id===id);assert.deepEqual(requirement.stateful_positive_scenario_refs,[scenario.scenario_id]);assert.deepEqual(requirement.stateful_negative_scenario_refs,[scenario.scenario_id]);assert.deepEqual(requirement.stateful_test_refs,['tools/core-conformance/test/stateful-history-reference.test.mjs#D092-D095-omission-resolution']);assert.ok(requirement.explicit_non_goals.some(item=>/runtime persistence|truth|supersession|canonical time/.test(item)));}
});

test('Object.prototype contamination never executes inherited getters',()=>{for(const key of ['expectations','operation','foundation_profile','preconditions','toJSON']){const previous=Object.getOwnPropertyDescriptor(Object.prototype,key),counter={count:0};if(previous&&!previous.configurable)throw new Error('Required temporary prototype property is not configurable');try{Object.defineProperty(Object.prototype,key,{configurable:true,get(){counter.count++;throw new Error('INHERITED_GETTER_EXECUTED');}});const state=createState();const rejected=applyOperation(state,{operation:'DELETE',log:'MANAGEMENT_LOG',identity:'prototype-safe'});assert.equal(rejected.code,'FORBIDDEN_MUTATION');assert.doesNotThrow(()=>historyHash(state));assert.equal(runScenario(prototypeSafetyScenario()).rejected_steps,1);assert.equal(counter.count,0);}finally{if(previous)Object.defineProperty(Object.prototype,key,previous);else delete Object.prototype[key];}assert.equal(counter.count,0);}});
test('normalized states and structured descendants have null prototypes',()=>{const state=createState({reference_aliases:[{alias:'alias',target:canonical('MANAGEMENT_LOG','target')}]}),rejected=applyOperation(state,{operation:'DELETE',log:'MANAGEMENT_LOG',identity:'target'}),accepted=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'target',payload:{nested:{valid:true}}}});for(const value of [state,state.logs,state.preconditions,state.preconditions.reference_aliases[0],state.preconditions.reference_aliases[0].target,rejected.next_state,rejected.next_state.logs,accepted.next_state,accepted.next_state.logs,accepted.next_state.logs.MANAGEMENT_LOG[0],accepted.next_state.logs.MANAGEMENT_LOG[0].payload,accepted.next_state.logs.MANAGEMENT_LOG[0].payload.nested])assert.equal(Object.getPrototypeOf(value),null);assert.equal(Object.getPrototypeOf(state.logs.MANAGEMENT_LOG),Array.prototype);assert.doesNotThrow(()=>historyHash(rejected.next_state));assert.doesNotThrow(()=>historyHash(accepted.next_state));});
test('safe serializer preserves golden bytes hashes codes and deltas',()=>{assert.equal(stable({b:1,a:[true,'x',null]}),'{"a":[true,"x",null],"b":1}\n');const state=createState(),rejected=applyOperation(state,{operation:'DELETE',log:'MANAGEMENT_LOG',identity:'golden'}),accepted=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'golden',payload:{nested:{valid:true}}}});assert.equal(historyHash(state),'fa559bd86cecbc386e1c6af0bf84a1c85eae8e6f19fb5d9ff6ec9d43f10f32c7');assert.deepEqual([rejected.code,rejected.before_hash,rejected.after_hash,rejected.history_delta],['FORBIDDEN_MUTATION','fa559bd86cecbc386e1c6af0bf84a1c85eae8e6f19fb5d9ff6ec9d43f10f32c7','fa559bd86cecbc386e1c6af0bf84a1c85eae8e6f19fb5d9ff6ec9d43f10f32c7',0]);assert.deepEqual([accepted.code,accepted.before_hash,accepted.after_hash,accepted.history_delta],['APPENDED','fa559bd86cecbc386e1c6af0bf84a1c85eae8e6f19fb5d9ff6ec9d43f10f32c7','4d13129b259af7614073786e46cbee2c4513862a5e24aca19cab8aa4aa973af8',1]);});

test('data-only preconditions reject own and inherited accessors without execution',()=>{for(const kind of ['get','set']){const counter={count:0};assert.throws(()=>createState(ownAccessor('expectations',kind,counter)),/INVALID_PRECONDITIONS_DATA/);assert.equal(counter.count,0);}const counter={count:0},prototype=ownAccessor('inherited','get',counter),input=Object.create(prototype);Object.defineProperty(input,'expectations',{value:[],enumerable:true});assert.throws(()=>createState(input),/INVALID_PRECONDITIONS_DATA/);assert.equal(counter.count,0);});
test('data-only operation and context reject accessors without execution',()=>{const state=createState();for(const [target,key] of [['operation','operation'],['context','channel']]){const counter={count:0},hostile=ownAccessor(key,'get',counter);assert.throws(()=>target==='operation'?applyOperation(state,hostile,{}):applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'safe',payload:{}}},hostile),new RegExp(target==='operation'?'INVALID_OPERATION_DATA':'INVALID_CONTEXT_DATA'));assert.equal(counter.count,0);}});
test('Proxy traps are rejected before reflection and never execute',()=>{for(const trap of ['get','ownKeys','getOwnPropertyDescriptor','getPrototypeOf']){const counter={count:0},proxy=new Proxy({}, {[trap](){counter.count++;throw new Error('trap executed');}});assert.throws(()=>createState(proxy),/INVALID_PRECONDITIONS_DATA/);assert.equal(counter.count,0);}});
test('untrusted and proxied states fail closed before reads or hashing',()=>{const operation={operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'safe',payload:{}}},handcrafted={logs:{MANAGEMENT_LOG:[],SCHEMA_LOG:[],AUDIT_LOG:[]},preconditions:{}},state=createState(),counter={count:0},proxied=new Proxy(state,{get(){counter.count++;throw new Error('trap executed');}});assert.throws(()=>applyOperation(handcrafted,operation),/UNTRUSTED_STATE/);assert.throws(()=>historyHash(handcrafted),/UNTRUSTED_STATE/);assert.throws(()=>applyOperation(proxied,operation),/UNTRUSTED_STATE/);assert.throws(()=>historyHash(proxied),/UNTRUSTED_STATE/);assert.equal(counter.count,0);});
test('functions symbols undefined bigint nonfinite numbers and cycles are rejected',()=>{for(const hostile of [()=>true,Symbol('hostile'),undefined,1n,NaN,Infinity,-Infinity])assert.throws(()=>createState({expectations:[hostile]}),/INVALID_PRECONDITIONS_DATA/);const cycle={};cycle.self=cycle;assert.throws(()=>createState(cycle),/INVALID_PRECONDITIONS_DATA/);const symbolKey={};Object.defineProperty(symbolKey,Symbol('key'),{value:'hostile',enumerable:true});assert.throws(()=>createState(symbolKey),/INVALID_PRECONDITIONS_DATA/);});
test('runScenario rejects hostile inputs before access or materialization',()=>{const counter={count:0},scenario=ownAccessor('steps','get',counter);assert.throws(()=>runScenario(scenario),/INVALID_SCENARIO_DATA/);assert.equal(counter.count,0);const proxyCounter={count:0},proxy=new Proxy({},{ownKeys(){proxyCounter.count++;throw new Error('trap executed');}});assert.throws(()=>runScenario(proxy),/INVALID_SCENARIO_DATA/);assert.equal(proxyCounter.count,0);});
test('valid JSON behavior returns deeply frozen branded states',()=>{const state=createState(),rejected=applyOperation(state,{operation:'DELETE',log:'MANAGEMENT_LOG',identity:'retry'}),accepted=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'retry',payload:{nested:{valid:true}}}});for(const next of [state,rejected.next_state,accepted.next_state]){assert.doesNotThrow(()=>historyHash(next));assert.ok(Object.isFrozen(next));assert.ok(Object.isFrozen(next.logs));assert.ok(Object.isFrozen(next.preconditions));}assert.equal(rejected.history_delta,0);assert.equal(rejected.before_hash,rejected.after_hash);assert.equal(accepted.accepted,true);});

test('manifest and cases are reciprocal and every scenario is deterministic',()=>{const manifest=load('conformance/core-lite-v0.2/scenarios/manifest.json'),cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json');const first=validateScenarioBundle(manifest,cases),second=validateScenarioBundle(manifest,cases);assert.deepEqual(first,second);assert.equal(first.length,cases.scenario_count);});
test('scenario and catalog traceability is exact reciprocal and polarity-correct',()=>{const cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json'),{catalog}=validateCatalog();for(const scenario of cases.scenarios){const expected=catalog.requirements.filter(requirement=>[...requirement.stateful_positive_scenario_refs,...requirement.stateful_negative_scenario_refs].includes(scenario.scenario_id)).map(requirement=>requirement.requirement_id);assert.deepEqual(scenario.requirement_ids,expected);for(const requirement of catalog.requirements.filter(item=>item.stateful_positive_scenario_refs.includes(scenario.scenario_id)))assert.match(scenario.classification,/POSITIVE/);for(const requirement of catalog.requirements.filter(item=>item.stateful_negative_scenario_refs.includes(scenario.scenario_id)))assert.match(scenario.classification,/NEGATIVE/);}});
test('semantic attribution is subject and rejection-cause correct',()=>{const{catalog}=validateCatalog(),get=id=>catalog.requirements.find(item=>item.requirement_id===id);assert.deepEqual(get('JN-CORE-0_2-REQ-L013-A01').stateful_positive_scenario_refs,['resolve-prior-object-reference']);assert.deepEqual(get('JN-CORE-0_2-REQ-L013-A01').stateful_negative_scenario_refs,['reject-unresolved-reference']);assert.deepEqual(get('JN-CORE-0_2-REQ-L014-A01').stateful_negative_scenario_refs,['reject-audit-writer-unresolved-reference']);for(const [id,scenario] of [['L015-A01','enforce-authorized-audit-writer-route'],['L016-A01','reject-audit-writer-direct-bypass']]){const requirement=get('JN-CORE-0_2-REQ-'+id);assert.deepEqual(requirement.stateful_positive_scenario_refs,[scenario]);assert.deepEqual(requirement.stateful_negative_scenario_refs,[scenario]);}assert.deepEqual(get('JN-CORE-0_2-REQ-D042').stateful_positive_scenario_refs,['resolve-prior-object-reference']);assert.deepEqual(get('JN-CORE-0_2-REQ-D055').stateful_negative_scenario_refs,['reject-audit-writer-self-reference']);assert.deepEqual(get('JN-CORE-0_2-REQ-D058').stateful_positive_scenario_refs,['synthetic-decision-prior-exact-version']);assert.deepEqual(get('JN-CORE-0_2-REQ-D058').stateful_negative_scenario_refs,['synthetic-decision-prior-exact-version']);assert.deepEqual(get('JN-CORE-0_2-REQ-D106').stateful_negative_scenario_refs,['reject-audit-event-identity-event-id-mismatch']);const cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json'),origin=cases.scenarios.find(item=>item.scenario_id==='reject-automatic-human-decision-origin');assert.deepEqual(origin.requirement_ids,['JN-CORE-0_2-REQ-L011-A01']);assert.equal(origin.classification,'POSITIVE_NEGATIVE');const flow=cases.scenarios.find(item=>item.scenario_id==='governance-evaluation-flow-cannot-originate-human-decision');assert.deepEqual(flow.requirement_ids,['JN-CORE-0_2-REQ-D105']);assert.equal(flow.classification,'POSITIVE_NEGATIVE');for(const id of ['resolve-prior-object-reference','reject-unresolved-reference','reject-audit-writer-unresolved-reference','reject-wrong-origin-log','reject-audit-writer-self-reference']){const scenario=cases.scenarios.find(item=>item.scenario_id===id);assert.ok(scenario.steps.some(step=>step.operation.record?.payload?.event_type==='HUMAN_DECISION'));}});
test('bounded-human-decision-non-origination',()=>{
 const cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json'),origin=cases.scenarios.find(item=>item.scenario_id==='reject-automatic-human-decision-origin'),flow=cases.scenarios.find(item=>item.scenario_id==='governance-evaluation-flow-cannot-originate-human-decision'),originResult=runScenario(origin);
 assert.equal(originResult.step_count,5);assert.equal(originResult.accepted_steps,2);assert.equal(originResult.rejected_steps,3);assert.equal(stable(originResult.log_sizes),stable({MANAGEMENT_LOG:1,SCHEMA_LOG:0,AUDIT_LOG:1}));
 const flowResult=runScenario(flow,cases.omission_foundation_preconditions,cases.omission_foundation_event);assert.equal(flowResult.step_count,3);assert.equal(flowResult.accepted_steps,2);assert.equal(flowResult.rejected_steps,1);assert.equal(stable(flowResult.log_sizes),stable({MANAGEMENT_LOG:1,SCHEMA_LOG:0,AUDIT_LOG:1}));assert.equal(flowResult.final_history_hash,'55de8b2b492cf42eb6c3848ac45372e3ead9ea30e25423bf4d897cced656ed45');
 const foundationHuman={...structuredClone(cases.omission_foundation_event),event_type:'HUMAN_DECISION',actor_ref:'opaque-actor',scope_ref:'opaque-scope',object_refs:[canonical('MANAGEMENT_LOG','foundation-human-target')],occurred_at:'2026-11-07T12:00:00Z',recorded_at:'2026-11-07T12:00:01Z'},foundationProbe={scenario_id:'foundation-human-probe',classification:'NEGATIVE',requirement_ids:[],foundation_profile:'E_MINUS_OMISSION_V1',steps:[{operation:{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'foundation-human-target',payload:{}}},expected:{accepted:true,code:'APPENDED',history_delta:1,before_equals_after:false}},{operation:{omission_event_profile:'QUALIFIED_E_MINUS_V1',log:'AUDIT_LOG',identity:'foundation-human-origin'},context:{channel:'AUDIT_WRITER',writer_ref:'writer-tech-1'},expected:{accepted:false,code:'GOVERNANCE_FLOW_HUMAN_ORIGINATION_FORBIDDEN',history_delta:0,before_equals_after:true}}]},foundationResult=runScenario(foundationProbe,cases.omission_foundation_preconditions,foundationHuman);
 assert.equal(foundationResult.step_count,2);assert.equal(foundationResult.accepted_steps,1);assert.equal(foundationResult.rejected_steps,1);assert.equal(stable(foundationResult.log_sizes),stable({MANAGEMENT_LOG:1,SCHEMA_LOG:0,AUDIT_LOG:0}));assert.equal(foundationResult.final_history_hash,'027a8f8c3dcbba63b5b3d55529d4789b03512dcb86c3dcca48a3f16c33fb89cd');
 let state=createState({authorized_audit_writer_refs:['writer-tech-1']});state=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'human-decision-origin-target',payload:{}}}).next_state;const candidate=decision('writer-origin-attempt',[canonical('MANAGEMENT_LOG','human-decision-origin-target')]),operation={operation:'ORIGINATE_HUMAN_DECISION',candidate},operationCopy=structuredClone(operation),before=stable(state),beforeHash=historyHash(state);
 for(const[context,code]of [[{channel:'DIRECT',writer_ref:'writer-tech-1'},'AUDIT_WRITER_BYPASS'],[{channel:'AUDIT_WRITER',writer_ref:'unknown-writer'},'AUDIT_WRITER_NOT_AUTHORIZED'],[{channel:'AUDIT_WRITER',writer_ref:'writer-tech-1'},'AUDIT_WRITER_HUMAN_ORIGINATION_FORBIDDEN']]){const contextCopy=structuredClone(context),outcome=applyOperation(state,operation,context);assert.equal(outcome.accepted,false);assert.equal(outcome.code,code);assert.equal(outcome.history_delta,0);assert.equal(outcome.before_hash,beforeHash);assert.equal(outcome.after_hash,beforeHash);assert.equal(stable(outcome.next_state),before);assert.equal(stable(state),before);assert.deepEqual(operation,operationCopy);assert.deepEqual(context,contextCopy);}
 const directFlow={omission_event_profile:'QUALIFIED_E_MINUS_V1',log:'AUDIT_LOG',identity:'caller-forged-flow',payload_overrides:{event_type:'HUMAN_DECISION'}};assert.equal(applyOperation(state,directFlow,{channel:'AUDIT_WRITER',writer_ref:'writer-tech-1'}).code,'INVALID_OPERATION');
 let getterCalls=0;const hostileCandidate=decision('hostile-origin',[canonical('MANAGEMENT_LOG','human-decision-origin-target')]);Object.defineProperty(hostileCandidate,'hostile',{enumerable:true,get(){getterCalls++;return true;}});assert.throws(()=>applyOperation(state,{operation:'ORIGINATE_HUMAN_DECISION',candidate:hostileCandidate},{channel:'AUDIT_WRITER',writer_ref:'writer-tech-1'}),{name:'TypeError',message:'INVALID_OPERATION_DATA'});assert.equal(getterCalls,0);
 let proxyTraps=0;const proxy=new Proxy({event_type:'HUMAN_DECISION'},{ownKeys(){proxyTraps++;throw new Error('trap');}}),hostileScenario=structuredClone(flow);hostileScenario.steps[2].operation.payload_overrides=proxy;assert.throws(()=>runScenario(hostileScenario,cases.omission_foundation_preconditions,cases.omission_foundation_event),{name:'TypeError',message:'INVALID_SCENARIO_DATA'});assert.equal(proxyTraps,0);
 const{catalog}=validateCatalog();for(const[id,scenarioId]of [['JN-CORE-0_2-REQ-L011-A01',origin.scenario_id],['JN-CORE-0_2-REQ-D105',flow.scenario_id]]){const requirement=catalog.requirements.find(item=>item.requirement_id===id);assert.deepEqual(requirement.stateful_positive_scenario_refs,[scenarioId]);assert.deepEqual(requirement.stateful_negative_scenario_refs,[scenarioId]);assert.deepEqual(requirement.stateful_test_refs,['tools/core-conformance/test/stateful-history-reference.test.mjs#bounded-human-decision-non-origination']);}
});
test('applyOperation is functional and rejection does not mutate or reserve',()=>{const state=createState(),operation={operation:'CHECK_OBJECT_REFS',origin_log:'MANAGEMENT_LOG',identity:'opaque-retry',object_refs:[canonical('MANAGEMENT_LOG','missing')]},context={};const beforeState=structuredClone(state),beforeOperation=structuredClone(operation),beforeContext=structuredClone(context),rejected=applyOperation(state,operation,context);assert.equal(stable(state),stable(beforeState));assert.deepEqual(operation,beforeOperation);assert.deepEqual(context,beforeContext);assert.equal(rejected.accepted,false);assert.equal(rejected.before_hash,rejected.after_hash);const accepted=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'opaque-retry',payload:{}}});assert.equal(accepted.accepted,true);assert.equal(stable(state),stable(beforeState));assert.notEqual(accepted.next_state,state);assert.equal(accepted.next_state.logs.MANAGEMENT_LOG.length,1);});
test('state preconditions aliases and exposed histories are deeply frozen',()=>{const suppliedWriters=['writer-tech'],suppliedAliases=[{alias:'target-alias',target:canonical('MANAGEMENT_LOG','target')}],state=createState({authorized_audit_writer_refs:suppliedWriters,reference_aliases:suppliedAliases}),before=historyHash(state);assert.ok(Object.isFrozen(state));assert.ok(Object.isFrozen(state.logs));assert.ok(Object.isFrozen(state.logs.AUDIT_LOG));assert.ok(Object.isFrozen(state.preconditions));assert.ok(Object.isFrozen(state.preconditions.authorized_audit_writer_refs));assert.ok(Object.isFrozen(state.preconditions.reference_aliases));assert.ok(Object.isFrozen(state.preconditions.reference_aliases[0].target));assert.throws(()=>state.preconditions.authorized_audit_writer_refs.push('injected'));assert.throws(()=>{state.preconditions.authorized_audit_writer_refs=['injected'];});assert.throws(()=>{state.preconditions.reference_aliases[0].target.identity='changed';});assert.throws(()=>state.logs.AUDIT_LOG.push({identity:'injected'}));assert.equal(historyHash(state),before);suppliedWriters.push('external-injected');suppliedAliases[0].target.identity='external-changed';assert.equal(historyHash(state),before);const candidate={operation:'APPEND',log:'AUDIT_LOG',record:{identity:'external-event',payload:{event_type:'AUDIT_EVENT',event_id:'external-event'}}};assert.equal(applyOperation(state,candidate,{channel:'AUDIT_WRITER',writer_ref:'external-injected'}).code,'AUDIT_WRITER_NOT_AUTHORIZED');const accepted=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'target',payload:{}}});assert.ok(Object.isFrozen(accepted.next_state));assert.ok(Object.isFrozen(accepted.next_state.logs.MANAGEMENT_LOG));});
test('E-minus inputs and derived proofs are cloned deeply frozen and caller overrides are rejected',()=>{const cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json'),supplied=structuredClone(cases.omission_foundation_preconditions),state=createState(supplied),before=historyHash(state);for(const key of ['constitutive_evaluations','evidence_artifacts','e_minus_proofs']){assert.ok(Object.isFrozen(state.preconditions[key]));assert.ok(Object.isFrozen(state.preconditions[key][0]));}supplied.constitutive_evaluations[0].expectations[0].version='external-change';assert.equal(historyHash(state),before);assert.throws(()=>{state.preconditions.e_minus_proofs[0].proof.replay_digest='changed';});const operation=omissionOperation(cases.omission_foundation_event,'override-operation',state);operation.constitutive_evaluations=[];assert.equal(applyOperation(state,operation,{channel:'AUDIT_WRITER',writer_ref:'writer-tech-1'}).code,'OPERATION_PRECONDITION_OVERRIDE_FORBIDDEN');assert.equal(applyOperation(state,omissionOperation(cases.omission_foundation_event,'override-context',state),{channel:'AUDIT_WRITER',writer_ref:'writer-tech-1',constitutive_evaluations:[]}).code,'CONTEXT_PRECONDITION_OVERRIDE_FORBIDDEN');assert.throws(()=>createState({observations:[]}),/LEGACY_E_MINUS_ORACLE_INPUT_FORBIDDEN/);});
test('constitutive inputs are data-only and versioned registries resolve exact pairs',()=>{const cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json'),context={channel:'AUDIT_WRITER',writer_ref:'writer-tech-1'};let state=createState(cases.omission_foundation_preconditions),operation=omissionOperation(cases.omission_foundation_event,'data-only',state);operation.caller_evaluator=()=>true;assert.throws(()=>applyOperation(state,operation,context),/INVALID_OPERATION_DATA/);assert.throws(()=>applyOperation(state,omissionOperation(cases.omission_foundation_event,'clock',state),{...context,external_clock:()=>0}),/INVALID_CONTEXT_DATA/);const versioned=structuredClone(cases.omission_foundation_preconditions),input=versioned.constitutive_evaluations[0];input.expectations.unshift({...input.expectations[0],version:'v0'});input.procedures.unshift({...input.procedures[0],version:'v0'});versioned.evidence_artifacts.unshift({...versioned.evidence_artifacts[0],version:'v0'});versioned.evidence_artifacts.find(item=>item.version==='v1').digest=evaluateConstitutiveEMinus(input).proof.observation_digest;state=createState(versioned);assert.equal(applyOperation(state,omissionOperation(cases.omission_foundation_event,'exact-version',state),context).accepted,true);const ambiguous=structuredClone(versioned),ambiguousInput=ambiguous.constitutive_evaluations[0];ambiguousInput.expectations.push(structuredClone(ambiguousInput.expectations.find(item=>item.version==='v1')));state=createState(ambiguous);assert.equal(applyOperation(state,omissionOperation(cases.omission_foundation_event,'ambiguous-version',state),context).code,'EXPECTATION_VERSION_AMBIGUOUS');});
test('temporal applicability and deterministic source-local windows are derived',()=>{const cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json'),context={channel:'AUDIT_WRITER',writer_ref:'writer-tech-1'},probe=preconditions=>{const state=createState(preconditions);return applyOperation(state,omissionOperation(cases.omission_foundation_event,'temporal-probe',state),context);};const noTemporal=structuredClone(cases.omission_foundation_preconditions);noTemporal.constitutive_evaluations[0].expectations[0].temporal_applicability={};assert.equal(probe(noTemporal).code,'EXPECTATION_QUALIFICATION_INCOMPLETE');const outside=structuredClone(cases.omission_foundation_preconditions);outside.constitutive_evaluations[0].expectations[0].temporal_applicability.through_ordinal=30;bindFixtureExpectation(outside.constitutive_evaluations[0]);assert.equal(probe(outside).code,'EXPECTATION_NOT_APPLICABLE_AT_CUTOFF');const noWindow=structuredClone(cases.omission_foundation_preconditions);noWindow.constitutive_evaluations[0].scopes[0].sources[0].window={};assert.equal(probe(noWindow).code,'SCOPE_INCOMPLETE');});
test('Audit Writer integration consumes cutoff-bounded candidate and evidence digest',()=>{const cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json'),context={channel:'AUDIT_WRITER',writer_ref:'writer-tech-1'},base=createState(cases.omission_foundation_preconditions),future=structuredClone(cases.omission_foundation_preconditions),input=future.constitutive_evaluations[0],source=input.snapshot.sources[0];source.complete_through_ordinal=500;source.records.push({identity:'noise-1',ordinal:46,subject_ref:'subject-1',fields:{record_kind:'expected-kind'}},{identity:'future-duplicate-ordinal',ordinal:45,subject_ref:'subject-1',fields:{record_kind:'expected-kind'}});const futureSchema={schema_context_ref:'schema-context-1',version:'v2',source_ref:'MANAGEMENT_LOG',applicable_from_ordinal:41,applicable_through_ordinal:100};futureSchema.digest=digestEvaluationData(futureSchema);input.schema_history.push(futureSchema);const state=createState(future),baseProof=base.preconditions.e_minus_proofs[0],futureProof=state.preconditions.e_minus_proofs[0];assert.equal(stable(futureProof),stable(baseProof));assert.equal(futureProof.proof.observation_digest,future.evidence_artifacts[0].digest);const before=historyHash(state),accepted=applyOperation(state,omissionOperation(cases.omission_foundation_event,'cutoff-bounded-integration',state),context);assert.equal(accepted.accepted,true);assert.equal(accepted.code,'APPENDED');assert.equal(accepted.next_state.logs.AUDIT_LOG[0].payload.evidence_refs[0].digest,future.evidence_artifacts[0].digest);assert.equal(historyHash(state),before);assert.equal(state.logs.AUDIT_LOG.length,0);});
test('qualified absence append and derived presence preserve the human boundary',()=>{const cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json'),context={channel:'AUDIT_WRITER',writer_ref:'writer-tech-1'};let state=createState(cases.omission_foundation_preconditions);const accepted=applyOperation(state,omissionOperation(cases.omission_foundation_event,'direct-qualified-omission',state),context);assert.equal(accepted.accepted,true);assert.equal(accepted.code,'APPENDED');assert.equal(accepted.next_state.logs.AUDIT_LOG[0].payload.event_type,'OMISSION_DETECTED');const beforeSchemaMismatch=historyHash(state),schemaMismatch=applyOperation(state,omissionOperation(cases.omission_foundation_event,'schema-mismatch',state,{schema_ref:'arbitrary-unresolved-schema'}),context);assert.equal(schemaMismatch.code,'OMISSION_EVENT_REFS_MISMATCH');assert.equal(schemaMismatch.history_delta,0);assert.equal(schemaMismatch.before_hash,beforeSchemaMismatch);assert.equal(schemaMismatch.after_hash,beforeSchemaMismatch);const present=structuredClone(cases.omission_foundation_preconditions),input=present.constitutive_evaluations[0];input.snapshot.sources[0].records.push({identity:'matching-record',ordinal:30,subject_ref:'subject-1',fields:{record_kind:'expected-kind'}});state=createState(present);const before=historyHash(state),satisfied=applyOperation(state,omissionOperation(cases.omission_foundation_event,'presence-is-not-omission',state),context);assert.equal(satisfied.code,'EXPECTATION_SATISFIED');assert.equal(satisfied.history_delta,0);assert.equal(satisfied.before_hash,before);assert.equal(satisfied.after_hash,before);assert.equal(satisfied.next_state.logs.AUDIT_LOG.length,0);});
test('E-minus rejection identities remain available and ordinals stay test adapters',()=>{const cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json'),context={channel:'AUDIT_WRITER',writer_ref:'writer-tech-1'},state=createState(cases.omission_foundation_preconditions),bad=omissionOperation(cases.omission_foundation_event,'retry-omission',state,{expectation_version:null}),rejected=applyOperation(state,bad,context);assert.equal(rejected.code,'OMISSION_EVENT_REFS_MISMATCH');assert.equal(rejected.history_delta,0);assert.equal(rejected.before_hash,rejected.after_hash);const retried=applyOperation(state,omissionOperation(cases.omission_foundation_event,'retry-omission',state),context);assert.equal(retried.accepted,true);const source=fs.readFileSync(path.join(toolDir,'lib/stateful-validator.mjs'),'utf8');assert.doesNotMatch(source,/Date\.|Date\(|Math\.random|node:fs|node:net|fetch\s*\(/);assert.match(JSON.stringify(cases.omission_foundation_preconditions),/_ordinal/);});
test('audit boundary shape identity and dispatch guards precede authorization',()=>{const state=createState({authorized_audit_writer_refs:['writer-tech']});assert.equal(applyOperation(state,{operation:'APPEND',log:'AUDIT_LOG',record:{identity:'missing-type',payload:{event_id:'missing-type'}}},{channel:'DIRECT'}).code,'AUDIT_EVENT_TYPE_REQUIRED');assert.equal(applyOperation(state,{operation:'APPEND',log:'AUDIT_LOG',record:{identity:'missing-id',payload:{event_type:'AUDIT_EVENT'}}},{channel:'DIRECT'}).code,'AUDIT_EVENT_ID_REQUIRED');assert.equal(applyOperation(state,{operation:'APPEND',log:'AUDIT_LOG',record:{identity:'wrapper-id',payload:{event_type:'AUDIT_EVENT',event_id:'payload-id'}}},{channel:'DIRECT'}).code,'AUDIT_EVENT_IDENTITY_MISMATCH');assert.equal(applyOperation(state,{operation:'APPEND',log:'AUDIT_LOG',record:{identity:'empty-refs',payload:decision('empty-refs',[])}},{channel:'DIRECT'}).code,'INVALID_HUMAN_DECISION_SHAPE');assert.equal(applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'generic-object-refs',payload:{object_refs:[canonical('MANAGEMENT_LOG','missing')]}}}).accepted,true);assert.equal(applyOperation(state,{operation:'APPEND',log:'SCHEMA_LOG',record:{identity:'wrong-omission',payload:{event_type:'OMISSION_DETECTED'}}}).code,'OMISSION_DETECTED_WRONG_LOG');});
test('audit identity mismatch reserves neither wrapper identity nor event_id',()=>{let state=createState({authorized_audit_writer_refs:['writer-tech']});const context={channel:'AUDIT_WRITER',writer_ref:'writer-tech'},rejected=applyOperation(state,{operation:'APPEND',log:'AUDIT_LOG',record:{identity:'wrapper-id',payload:{event_type:'AUDIT_EVENT',event_id:'payload-id'}}},context);assert.equal(rejected.code,'AUDIT_EVENT_IDENTITY_MISMATCH');assert.equal(rejected.history_delta,0);assert.equal(rejected.before_hash,rejected.after_hash);state=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'identity-fixture-object',payload:{}}}).next_state;state=applyOperation(state,{operation:'APPEND',log:'AUDIT_LOG',record:{identity:'wrapper-id',payload:decision('wrapper-id',[canonical('MANAGEMENT_LOG','identity-fixture-object')])}},context).next_state;const second=applyOperation(state,{operation:'APPEND',log:'AUDIT_LOG',record:{identity:'payload-id',payload:decision('payload-id',[canonical('MANAGEMENT_LOG','identity-fixture-object')])}},context);assert.equal(second.accepted,true);});
test('D023 rejects deletion of an incorporated governance event byte-equivalently',()=>{const identity='governance-event-delete-target',context={channel:'AUDIT_WRITER',writer_ref:'writer-tech'};let state=createState({authorized_audit_writer_refs:['writer-tech']});state=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'mutation-fixture-object',payload:{}}}).next_state;const appended=applyOperation(state,{operation:'APPEND',log:'AUDIT_LOG',record:{identity,payload:decision(identity,[canonical('MANAGEMENT_LOG','mutation-fixture-object')])}},context);assert.equal(appended.accepted,true);state=appended.next_state;const prior=structuredClone(state.logs.AUDIT_LOG[0]),priorBytes=JSON.stringify(state.logs.AUDIT_LOG[0]),before=historyHash(state),priorLength=state.logs.AUDIT_LOG.length,rejected=applyOperation(state,{operation:'DELETE',log:'AUDIT_LOG',identity});assert.equal(rejected.code,'FORBIDDEN_MUTATION');assert.equal(rejected.history_delta,0);assert.equal(rejected.before_hash,before);assert.equal(rejected.after_hash,before);assert.equal(state.logs.AUDIT_LOG.length,priorLength);assert.equal(rejected.next_state.logs.AUDIT_LOG.length,priorLength);assert.equal(stable(state.logs.AUDIT_LOG[0]),stable(prior));assert.equal(stable(rejected.next_state.logs.AUDIT_LOG[0]),stable(prior));assert.equal(JSON.stringify(state.logs.AUDIT_LOG[0]),priorBytes);assert.equal(JSON.stringify(rejected.next_state.logs.AUDIT_LOG[0]),priorBytes);assert.equal(state.logs.AUDIT_LOG.some(record=>record.identity===identity),true);assert.equal(rejected.next_state.logs.AUDIT_LOG.some(record=>record.identity===identity),true);const{catalog}=validateCatalog(),d023=catalog.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D023'),cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json'),scenario=cases.scenarios.find(item=>item.scenario_id==='reject-delete'),managementScenario=cases.scenarios.find(item=>item.scenario_id==='append-correction-with-back-reference');assert.deepEqual(d023.stateful_positive_scenario_refs,['reject-delete']);assert.deepEqual(d023.stateful_negative_scenario_refs,['reject-delete']);assert.equal(scenario.classification,'POSITIVE_NEGATIVE');assert.deepEqual(scenario.requirement_ids,['JN-CORE-0_2-REQ-D023']);assert.equal(managementScenario.requirement_ids.includes('JN-CORE-0_2-REQ-D023'),false);});
test('D024 rejects replacement of an incorporated governance event without changing it',()=>{const context={channel:'AUDIT_WRITER',writer_ref:'writer-tech'};let state=createState({authorized_audit_writer_refs:['writer-tech']});const identity='governance-event-replace-target';state=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'mutation-fixture-object',payload:{}}}).next_state;const appended=applyOperation(state,{operation:'APPEND',log:'AUDIT_LOG',record:{identity,payload:decision(identity,[canonical('MANAGEMENT_LOG','mutation-fixture-object')])}},context);assert.equal(appended.accepted,true);state=appended.next_state;const prior=structuredClone(state.logs.AUDIT_LOG[0]),priorBytes=JSON.stringify(state.logs.AUDIT_LOG[0]),before=historyHash(state),rejected=applyOperation(state,{operation:'REPLACE',log:'AUDIT_LOG',identity:'governance-event-replace-target'});assert.equal(rejected.code,'FORBIDDEN_MUTATION');assert.equal(rejected.history_delta,0);assert.equal(rejected.before_hash,before);assert.equal(rejected.after_hash,before);assert.equal(stable(state.logs.AUDIT_LOG[0]),stable(prior));assert.equal(stable(rejected.next_state.logs.AUDIT_LOG[0]),stable(prior));assert.equal(JSON.stringify(state.logs.AUDIT_LOG[0]),priorBytes);assert.equal(JSON.stringify(rejected.next_state.logs.AUDIT_LOG[0]),priorBytes);const{catalog}=validateCatalog(),d024=catalog.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D024');assert.deepEqual(d024.stateful_positive_scenario_refs,['reject-replace']);assert.deepEqual(d024.stateful_negative_scenario_refs,['reject-replace']);});
test('identities are isolated by log and incorporated identities are never reused',()=>{let state=createState();state=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'shared-token',payload:{}}}).next_state;state=applyOperation(state,{operation:'APPEND',log:'SCHEMA_LOG',record:{identity:'shared-token',payload:{}}}).next_state;const duplicate=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'shared-token',payload:{}}});assert.equal(duplicate.accepted,false);assert.equal(duplicate.code,'IDENTITY_ALREADY_USED_IN_LOG');});
test('complete HUMAN_DECISION is opaque input written only through registry-backed Audit Writer',()=>{let state=createState({authorized_audit_writer_refs:['writer-tech'],reference_aliases:[]});state=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'proposal',payload:{}}}).next_state;const operation={operation:'APPEND',log:'AUDIT_LOG',record:{identity:'decision',payload:decision('decision',[canonical('MANAGEMENT_LOG','proposal')])}};const inputState=structuredClone(state),inputOperation=structuredClone(operation),context={channel:'AUDIT_WRITER',writer_ref:'writer-tech'},inputContext=structuredClone(context),accepted=applyOperation(state,operation,context);assert.equal(accepted.accepted,true);assert.equal(stable(state),stable(inputState));assert.deepEqual(operation,inputOperation);assert.deepEqual(context,inputContext);assert.equal(stable(accepted.next_state.preconditions),stable(state.preconditions));assert.equal(applyOperation(state,operation,{channel:'AUDIT_WRITER',writer_ref:'unlisted'}).code,'AUDIT_WRITER_NOT_AUTHORIZED');assert.equal(applyOperation(state,operation,{channel:'DIRECT',writer_ref:'writer-tech'}).code,'AUDIT_WRITER_BYPASS');});
test('event_type in AUDIT_LOG requires Audit Writer even without record_class',()=>{const state=createState({authorized_audit_writer_refs:['writer-tech']});const result=applyOperation(state,{operation:'APPEND',log:'AUDIT_LOG',record:{identity:'audit-event',payload:{event_type:'AUDIT_EVENT',event_id:'audit-event',object_refs:[]}}},{channel:'DIRECT',writer_ref:'writer-tech'});assert.equal(result.code,'AUDIT_WRITER_BYPASS');});
test('typed revisions require a resolvable antecedent_ref and preserve antecedent',()=>{let state=createState();state=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'original',payload:{}}}).next_state;const original=structuredClone(state.logs.MANAGEMENT_LOG[0]);const missing=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'incidental-only',payload:{kind:'CORRECTION',object_refs:[canonical('MANAGEMENT_LOG','original')]}}});assert.equal(missing.code,'REVISION_REQUIRES_ANTECEDENT_REF');const accepted=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'correction',payload:{kind:'CORRECTION',antecedent_ref:canonical('MANAGEMENT_LOG','original')}}});assert.equal(accepted.accepted,true);assert.equal(stable(accepted.next_state.logs.MANAGEMENT_LOG[0]),stable(original));assert.equal(accepted.next_state.logs.MANAGEMENT_LOG.length,2);});
test('real aliases canonicalize before resolution self and duplicate checks',()=>{let state=createState({reference_aliases:[{alias:'target-alias',target:canonical('MANAGEMENT_LOG','target')}]});state=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'target',payload:{}}}).next_state;assert.equal(applyOperation(state,{operation:'CHECK_OBJECT_REFS',object_refs:[{ref_type:'ALIAS',alias:'target-alias'}]}).accepted,true);assert.equal(applyOperation(state,{operation:'CHECK_OBJECT_REFS',object_refs:[canonical('MANAGEMENT_LOG','target'),{ref_type:'ALIAS',alias:'target-alias'}]}).code,'DUPLICATE_TARGET');});
test('an APPEND cannot create alias shadowing',()=>{const state=createState({reference_aliases:[{alias:'shadow-token',target:canonical('MANAGEMENT_LOG','target')}]});const before=structuredClone(state),result=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'shadow-token',payload:{}}});assert.equal(result.accepted,false);assert.equal(result.code,'ALIAS_SHADOWING_FORBIDDEN');assert.equal(result.before_hash,result.after_hash);assert.equal(stable(state),stable(before));assert.equal(stable(result.next_state),stable(before));});
test('D088-D089 omission history immutability survives later corrective action and hostile inputs',()=>{
 const cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json'),context={channel:'AUDIT_WRITER',writer_ref:'writer-tech-1'},contextCopy=structuredClone(context);
 let state=createState(cases.omission_foundation_preconditions);
 const initialState=stable(state),omission=omissionOperation(cases.omission_foundation_event,'omission-history-target',state),omissionCopy=structuredClone(omission),appended=applyOperation(state,omission,context);
 assert.equal(appended.accepted,true);assert.equal(stable(state),initialState);assert.deepEqual(omission,omissionCopy);assert.deepEqual(context,contextCopy);state=appended.next_state;
 const auditIndex=state.logs.AUDIT_LOG.findIndex(record=>record.identity==='omission-history-target');assert.notEqual(auditIndex,-1);
 const original=structuredClone(state.logs.AUDIT_LOG[auditIndex]),originalStable=stable(original),originalJson=JSON.stringify(original),auditLength=state.logs.AUDIT_LOG.length;
 const correction={operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'omission-later-corrective-action',payload:{kind:'CORRECTION',antecedent_ref:canonical('AUDIT_LOG','omission-history-target')}}},correctionCopy=structuredClone(correction),beforeCorrection=stable(state),corrected=applyOperation(state,correction,{});
 assert.equal(corrected.accepted,true);assert.equal(stable(state),beforeCorrection);assert.deepEqual(correction,correctionCopy);assert.equal(corrected.next_state.logs.MANAGEMENT_LOG[0].payload.kind,'CORRECTION');assert.equal(stable(corrected.next_state.logs.MANAGEMENT_LOG[0].payload.antecedent_ref),stable(canonical('AUDIT_LOG','omission-history-target')));assert.equal(stable(corrected.next_state.logs.AUDIT_LOG[auditIndex]),originalStable);assert.equal(JSON.stringify(corrected.next_state.logs.AUDIT_LOG[auditIndex]),originalJson);assert.equal(corrected.next_state.logs.AUDIT_LOG.length,auditLength);state=corrected.next_state;
 for(const operation of ['REPLACE','DELETE']){assert.equal(state.logs.AUDIT_LOG[auditIndex].identity,'omission-history-target');const before=stable(state),beforeHash=historyHash(state),input={operation,log:'AUDIT_LOG',identity:'omission-history-target'},inputCopy=structuredClone(input),rejected=applyOperation(state,input);assert.equal(rejected.code,'FORBIDDEN_MUTATION');assert.equal(rejected.history_delta,0);assert.equal(rejected.before_hash,beforeHash);assert.equal(rejected.after_hash,beforeHash);assert.equal(stable(state),before);assert.deepEqual(input,inputCopy);assert.equal(state.logs.AUDIT_LOG.length,auditLength);assert.equal(rejected.next_state.logs.AUDIT_LOG.length,auditLength);assert.equal(stable(state.logs.AUDIT_LOG[auditIndex]),originalStable);assert.equal(stable(rejected.next_state.logs.AUDIT_LOG[auditIndex]),originalStable);assert.equal(JSON.stringify(state.logs.AUDIT_LOG[auditIndex]),originalJson);assert.equal(JSON.stringify(rejected.next_state.logs.AUDIT_LOG[auditIndex]),originalJson);}
 let getterCalls=0;const accessor={};Object.defineProperty(accessor,'operation',{enumerable:true,get(){getterCalls++;return'DELETE';}});assert.throws(()=>applyOperation(state,accessor),{name:'TypeError',message:'INVALID_OPERATION_DATA'});assert.equal(getterCalls,0);
 let proxyTraps=0;const proxy=new Proxy({operation:'DELETE',log:'AUDIT_LOG',identity:'omission-history-target'},{ownKeys(){proxyTraps++;return[];},getOwnPropertyDescriptor(){proxyTraps++;return undefined;}});assert.throws(()=>applyOperation(state,proxy),{name:'TypeError',message:'INVALID_OPERATION_DATA'});assert.equal(proxyTraps,0);
 const scenario=cases.scenarios.find(item=>item.scenario_id==='preserve-omission-under-later-corrective-action'),{catalog}=validateCatalog();assert.deepEqual(scenario.requirement_ids,['JN-CORE-0_2-REQ-D088','JN-CORE-0_2-REQ-D089']);assert.equal(scenario.steps[1].operation.record.payload.kind,'CORRECTION');assert.deepEqual(scenario.steps[1].operation.record.payload.antecedent_ref,canonical('AUDIT_LOG','omission-history-target'));
 for(const id of scenario.requirement_ids){const requirement=catalog.requirements.find(item=>item.requirement_id===id);assert.deepEqual(requirement.stateful_positive_scenario_refs,[scenario.scenario_id]);assert.deepEqual(requirement.stateful_negative_scenario_refs,[scenario.scenario_id]);assert.match(requirement.ambiguity_notes,/test-profile token, not a claimed canonical Core serialization/);}
});
test('D098-D099 human decision omission invariance preserves event and resolved evidence',()=>{
 const cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json'),context={channel:'AUDIT_WRITER',writer_ref:'writer-tech-1'};
 let state=createState(cases.omission_foundation_preconditions);
 const omissionInput=omissionOperation(cases.omission_foundation_event,'omission-human-decision-target',state),omissionInputCopy=structuredClone(omissionInput),initialState=stable(state),appended=applyOperation(state,omissionInput,context);
 assert.equal(appended.accepted,true);assert.equal(stable(state),initialState);assert.deepEqual(omissionInput,omissionInputCopy);state=appended.next_state;
 const auditIndex=state.logs.AUDIT_LOG.findIndex(record=>record.identity==='omission-human-decision-target');assert.notEqual(auditIndex,-1);
 const omissionStable=stable(state.logs.AUDIT_LOG[auditIndex]),omissionJson=JSON.stringify(state.logs.AUDIT_LOG[auditIndex]),evidenceRefsStable=stable(state.logs.AUDIT_LOG[auditIndex].payload.evidence_refs),evidenceRefsJson=JSON.stringify(state.logs.AUDIT_LOG[auditIndex].payload.evidence_refs),artifactCount=state.preconditions.evidence_artifacts.length;
 const evidenceBindings=state.logs.AUDIT_LOG[auditIndex].payload.evidence_refs.map(reference=>{const matches=state.preconditions.evidence_artifacts.map((artifact,index)=>({artifact,index})).filter(({artifact})=>artifact.evidence_ref===reference.evidence_ref&&artifact.version===reference.version);assert.equal(matches.length,1);const{artifact,index}=matches[0];return{reference:stable(reference),index,digest:artifact.digest,stable:stable(artifact),json:JSON.stringify(artifact),identity:`${artifact.evidence_ref}@${artifact.version}`};});
 const assertProtected=candidate=>{assert.equal(candidate.logs.AUDIT_LOG[auditIndex].identity,'omission-human-decision-target');assert.equal(stable(candidate.logs.AUDIT_LOG[auditIndex]),omissionStable);assert.equal(JSON.stringify(candidate.logs.AUDIT_LOG[auditIndex]),omissionJson);assert.equal(stable(candidate.logs.AUDIT_LOG[auditIndex].payload.evidence_refs),evidenceRefsStable);assert.equal(JSON.stringify(candidate.logs.AUDIT_LOG[auditIndex].payload.evidence_refs),evidenceRefsJson);assert.equal(candidate.preconditions.evidence_artifacts.length,artifactCount);for(const binding of evidenceBindings){const reference=JSON.parse(binding.reference),matches=candidate.preconditions.evidence_artifacts.map((artifact,index)=>({artifact,index})).filter(({artifact})=>artifact.evidence_ref===reference.evidence_ref&&artifact.version===reference.version);assert.equal(matches.length,1);const{artifact,index}=matches[0];assert.equal(index,binding.index);assert.equal(`${artifact.evidence_ref}@${artifact.version}`,binding.identity);assert.equal(artifact.digest,binding.digest);assert.equal(stable(artifact),binding.stable);assert.equal(JSON.stringify(artifact),binding.json);}};
 const ordinary={operation:'APPEND',log:'AUDIT_LOG',record:{identity:'human-decision-about-omission',payload:decision('human-decision-about-omission',[canonical('AUDIT_LOG','omission-human-decision-target')])}},ordinaryCopy=structuredClone(ordinary),ordinaryContext=structuredClone(context),beforeOrdinary=stable(state),accepted=applyOperation(state,ordinary,context);
 assert.equal(accepted.accepted,true);assert.equal(accepted.code,'APPENDED');assert.equal(stable(state),beforeOrdinary);assert.deepEqual(ordinary,ordinaryCopy);assert.deepEqual(context,ordinaryContext);assertProtected(accepted.next_state);state=accepted.next_state;
 const mutationShaped={operation:'APPEND',log:'AUDIT_LOG',record:{identity:'human-decision-mutation-shaped',payload:{...decision('human-decision-mutation-shaped',[canonical('AUDIT_LOG','omission-human-decision-target')]),attempted_event_replacement:{identity:'omission-human-decision-target',event_type:'REPLACED'},attempted_evidence_replacement:{evidence_ref:'observation-1',version:'v1',digest:'mutated'}}}},mutationShapedCopy=structuredClone(mutationShaped),beforeMutationShaped=stable(state),inert=applyOperation(state,mutationShaped,context);
 assert.equal(inert.accepted,true);assert.equal(inert.code,'APPENDED');assert.equal(stable(state),beforeMutationShaped);assert.deepEqual(mutationShaped,mutationShapedCopy);assert.equal(inert.next_state.logs.AUDIT_LOG.at(-1).payload.attempted_event_replacement.event_type,'REPLACED');assert.equal(inert.next_state.logs.AUDIT_LOG.at(-1).payload.attempted_evidence_replacement.digest,'mutated');assertProtected(inert.next_state);
 const eventMutant=structuredClone(inert.next_state);eventMutant.logs.AUDIT_LOG[auditIndex].payload.event_type='REPLACED';assert.throws(()=>assertProtected(eventMutant));const evidenceMutant=structuredClone(inert.next_state);evidenceMutant.preconditions.evidence_artifacts[evidenceBindings[0].index].digest='mutated';assert.throws(()=>assertProtected(evidenceMutant));
 let getterCalls=0;const accessorPayload=decision('hostile-human-decision-accessor',[canonical('AUDIT_LOG','omission-human-decision-target')]);Object.defineProperty(accessorPayload,'attempted_event_replacement',{enumerable:true,get(){getterCalls++;return{};}});const accessorOperation={operation:'APPEND',log:'AUDIT_LOG',record:{identity:'hostile-human-decision-accessor',payload:accessorPayload}};assert.throws(()=>applyOperation(state,accessorOperation,context),{name:'TypeError',message:'INVALID_OPERATION_DATA'});assert.equal(getterCalls,0);assertProtected(state);
 let proxyTraps=0;const nestedProxy=new Proxy(canonical('AUDIT_LOG','omission-human-decision-target'),{ownKeys(){proxyTraps++;return[];},getOwnPropertyDescriptor(){proxyTraps++;return undefined;}}),proxyOperation={operation:'APPEND',log:'AUDIT_LOG',record:{identity:'hostile-human-decision-proxy',payload:decision('hostile-human-decision-proxy',[nestedProxy])}};assert.throws(()=>applyOperation(state,proxyOperation,context),{name:'TypeError',message:'INVALID_OPERATION_DATA'});assert.equal(proxyTraps,0);assertProtected(state);
 const scenario=cases.scenarios.find(item=>item.scenario_id==='preserve-omission-and-evidence-under-human-decision'),{catalog}=validateCatalog();assert.deepEqual(scenario.requirement_ids,['JN-CORE-0_2-REQ-D098','JN-CORE-0_2-REQ-D099']);assert.equal(scenario.steps[1].operation.record.payload.event_type,'HUMAN_DECISION');assert.equal(scenario.steps[2].operation.record.payload.attempted_event_replacement.event_type,'REPLACED');for(const id of scenario.requirement_ids){const requirement=catalog.requirements.find(item=>item.requirement_id===id);assert.deepEqual(requirement.stateful_positive_scenario_refs,[scenario.scenario_id]);assert.deepEqual(requirement.stateful_negative_scenario_refs,[scenario.scenario_id]);assert.match(requirement.ambiguity_notes,/opaque test input|opaque input/);assert.ok(requirement.explicit_non_goals.includes('classifying HUMAN_DECISION as E+ or E−'));}
});
test('D047-D048-D051 object role boundaries are constitutive and fail closed',()=>{
 const context={channel:'AUDIT_WRITER',writer_ref:'writer-tech-1'},contextFields={management_refs:[canonical('MANAGEMENT_LOG','context-only-target')],evidence_refs:[{opaque_evidence_ref:'context-only-target'}],schema_ref:'opaque-schema-context'};
 let state=createState({authorized_audit_writer_refs:['writer-tech-1']});
 state=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'decided-object-target',payload:{}}}).next_state;
 state=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'context-only-target',payload:{}}}).next_state;
 const makeOperation=(identity,objectRefs=undefined)=>{const payload={event_type:'HUMAN_DECISION',event_id:identity,actor_ref:'opaque-actor',scope_ref:'opaque-scope',...structuredClone(contextFields),occurred_at:'2026-11-07T12:00:00Z',recorded_at:'2026-11-07T12:00:01Z'};if(objectRefs!==undefined)payload.object_refs=objectRefs;return{operation:'APPEND',log:'AUDIT_LOG',record:{identity,payload}};};
 const assertObserved=(outcome,expected,beforeState,beforeOperation,beforeContext)=>{assert.equal(outcome.accepted,expected.accepted);assert.equal(outcome.code,expected.code);assert.equal(outcome.history_delta,expected.delta);assert.equal(stable(beforeState),expected.beforeStable);assert.deepEqual(expected.operation,beforeOperation);assert.deepEqual(expected.context,beforeContext);if(expected.accepted){assert.notEqual(outcome.before_hash,outcome.after_hash);assert.equal(outcome.next_state.logs.AUDIT_LOG.length,beforeState.logs.AUDIT_LOG.length+1);}else{assert.equal(outcome.before_hash,outcome.after_hash);assert.equal(stable(outcome.next_state),expected.beforeStable);}return outcome;};
 const observe=(base,operation,expected)=>{const beforeStable=stable(base),operationCopy=structuredClone(operation),contextCopy=structuredClone(context),outcome=applyOperation(base,operation,context);return assertObserved(outcome,{...expected,beforeStable,operation:operationCopy,context:contextCopy},base,operation,context);};
 const positiveOperation=makeOperation('decision-role-boundary-valid',[canonical('MANAGEMENT_LOG','decided-object-target')]),positive=observe(state,positiveOperation,{accepted:true,code:'APPENDED',delta:1});assert.equal(stable(positive.next_state.logs.AUDIT_LOG.at(-1).payload.management_refs),stable(contextFields.management_refs));assert.equal(stable(positive.next_state.logs.AUDIT_LOG.at(-1).payload.evidence_refs),stable(contextFields.evidence_refs));assert.equal(positive.next_state.logs.AUDIT_LOG.at(-1).payload.schema_ref,contextFields.schema_ref);state=positive.next_state;
 const sharedTarget=canonical('MANAGEMENT_LOG','decided-object-target'),dualOperation=makeOperation('decision-dual-role-shared-target',[sharedTarget]);dualOperation.record.payload.evidence_refs=[structuredClone(sharedTarget)];const dualOperationCopy=structuredClone(dualOperation),dual=observe(state,dualOperation,{accepted:true,code:'APPENDED',delta:1}),dualPayload=dual.next_state.logs.AUDIT_LOG.at(-1).payload;assert.deepEqual(dualOperation,dualOperationCopy);assert.equal(JSON.stringify(dualPayload.object_refs),JSON.stringify(dualOperationCopy.record.payload.object_refs));assert.equal(JSON.stringify(dualPayload.evidence_refs),JSON.stringify(dualOperationCopy.record.payload.evidence_refs));assert.notEqual(dualPayload.object_refs,dualPayload.evidence_refs);assert.notEqual(dualPayload.object_refs[0],dualPayload.evidence_refs[0]);assert.equal(Object.isFrozen(dualPayload.object_refs),true);assert.equal(Object.isFrozen(dualPayload.evidence_refs),true);assert.equal(Object.isFrozen(dualPayload.object_refs[0]),true);assert.equal(Object.isFrozen(dualPayload.evidence_refs[0]),true);assert.equal(Object.hasOwn(dualPayload,'supported'),false);assert.equal(Object.hasOwn(dualPayload,'e_plus'),false);assert.equal(Object.hasOwn(dualPayload,'sufficient'),false);state=dual.next_state;
 const boundaryOperation=makeOperation('decision-dual-role-unresolved-companion',[sharedTarget,canonical('MANAGEMENT_LOG','missing-decided-object')]);boundaryOperation.record.payload.evidence_refs=[structuredClone(sharedTarget)];const boundary=observe(state,boundaryOperation,{accepted:false,code:'UNRESOLVED_REFERENCE',delta:0});assert.equal(boundary.before_hash,boundary.after_hash);assert.equal(stable(boundary.next_state),stable(state));
 const negatives=[
  [makeOperation('decision-derived-view-object',[{ref_type:'DERIVED_VIEW',view_ref:'derived-view-token'}]),'INVALID_OBJECT_REF'],
  [makeOperation('decision-external-artifact-object',[{ref_type:'EXTERNAL_ARTIFACT',artifact_ref:'external-artifact-token'}]),'INVALID_OBJECT_REF'],
  [makeOperation('decision-unresolved-object-with-context',[canonical('MANAGEMENT_LOG','missing-decided-object')]),'UNRESOLVED_REFERENCE'],
  [makeOperation('decision-empty-object-refs-with-context',[]),'INVALID_HUMAN_DECISION_SHAPE'],
  [makeOperation('decision-missing-object-refs-with-context'),'INVALID_HUMAN_DECISION_SHAPE']
 ];
 for(const[operation,code]of negatives){const beforeStable=stable(state),operationCopy=structuredClone(operation),contextCopy=structuredClone(context),outcome=observe(state,operation,{accepted:false,code,delta:0}),expected={accepted:false,code,delta:0,beforeStable,operation:operationCopy,context:contextCopy};for(const mutate of [candidate=>{candidate.accepted=true;},candidate=>{candidate.code='APPENDED';},candidate=>{candidate.history_delta=1;},candidate=>{candidate.after_hash='mutated';},candidate=>{candidate.next_state.logs.MANAGEMENT_LOG=[];}]){const mutant=structuredClone(outcome);mutate(mutant);assert.throws(()=>assertObserved(mutant,expected,state,operation,context));}}
 const assertHostileInvariant=invoke=>{const stateBytes=JSON.stringify(state),beforeHash=historyHash(state),contextBytes=JSON.stringify(context);assert.throws(invoke,{name:'TypeError',message:'INVALID_OPERATION_DATA'});assert.equal(JSON.stringify(state),stateBytes);assert.equal(historyHash(state),beforeHash);assert.equal(JSON.stringify(context),contextBytes);};
 let getterCalls=0;const accessorPayload=makeOperation('decision-hostile-accessor',[canonical('MANAGEMENT_LOG','decided-object-target')]).record.payload;Object.defineProperty(accessorPayload.management_refs[0],'identity',{enumerable:true,get(){getterCalls++;return'context-only-target';}});assertHostileInvariant(()=>applyOperation(state,{operation:'APPEND',log:'AUDIT_LOG',record:{identity:'decision-hostile-accessor',payload:accessorPayload}},context));assert.equal(getterCalls,0);
 let proxyTraps=0;const nestedProxy=new Proxy(canonical('MANAGEMENT_LOG','decided-object-target'),{ownKeys(){proxyTraps++;return[];},getOwnPropertyDescriptor(){proxyTraps++;return undefined;}});assertHostileInvariant(()=>applyOperation(state,makeOperation('decision-hostile-proxy',[nestedProxy]),context));assert.equal(proxyTraps,0);
 let evidenceGetterCalls=0;const hostileEvidence=makeOperation('decision-hostile-evidence-accessor',[sharedTarget]);hostileEvidence.record.payload.evidence_refs=[structuredClone(sharedTarget)];Object.defineProperty(hostileEvidence.record.payload.evidence_refs[0],'identity',{enumerable:true,get(){evidenceGetterCalls++;return'decided-object-target';}});assertHostileInvariant(()=>applyOperation(state,hostileEvidence,context));assert.equal(evidenceGetterCalls,0);
 let evidenceProxyTraps=0;const evidenceProxy=new Proxy(structuredClone(sharedTarget),{ownKeys(){evidenceProxyTraps++;return[];},getOwnPropertyDescriptor(){evidenceProxyTraps++;return undefined;}}),hostileEvidenceProxy=makeOperation('decision-hostile-evidence-proxy',[sharedTarget]);hostileEvidenceProxy.record.payload.evidence_refs=[evidenceProxy];assertHostileInvariant(()=>applyOperation(state,hostileEvidenceProxy,context));assert.equal(evidenceProxyTraps,0);
 const cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json'),scenario=cases.scenarios.find(item=>item.scenario_id==='enforce-human-decision-object-role-boundaries'),{catalog}=validateCatalog(),ids=['JN-CORE-0_2-REQ-D047','JN-CORE-0_2-REQ-D048','JN-CORE-0_2-REQ-D051-A','JN-CORE-0_2-REQ-D051-B','JN-CORE-0_2-REQ-D053'];assert.deepEqual(scenario.requirement_ids,ids);const scenarioDual=scenario.steps.find(item=>item.operation.record?.identity==='decision-dual-role-shared-target'),scenarioBoundary=scenario.steps.find(item=>item.operation.record?.identity==='decision-dual-role-unresolved-companion');assert.equal(stable(scenarioDual.operation.record.payload.object_refs),stable(scenarioDual.operation.record.payload.evidence_refs));assert.equal(scenarioDual.expected.accepted,true);assert.equal(scenarioBoundary.expected.code,'UNRESOLVED_REFERENCE');assert.equal(scenarioBoundary.expected.history_delta,0);for(const id of ids){const requirement=catalog.requirements.find(item=>item.requirement_id===id);assert.deepEqual(requirement.stateful_positive_scenario_refs,[scenario.scenario_id]);assert.deepEqual(requirement.stateful_negative_scenario_refs,[scenario.scenario_id]);assert.deepEqual(requirement.stateful_test_refs,['tools/core-conformance/test/stateful-history-reference.test.mjs#D047-D048-D051-object-role-boundaries']);}assert.match(catalog.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D047').ambiguity_notes,/not a claimed canonical Core serialization/);assert.match(catalog.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D048').ambiguity_notes,/not a claimed canonical Core serialization/);assert.match(catalog.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D051-A').ambiguity_notes,/opaque context/);assert.ok(catalog.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D051-B').explicit_non_goals.includes('do not claim D054 or evidentiary sufficiency'));const d053=catalog.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D053');assert.match(d053.ambiguity_notes,/Acceptance proves only/);assert.ok(d053.explicit_non_goals.some(item=>/E\+.*truth.*sufficiency.*D058.*human authority/.test(item)));
});
test('E-plus support integration is read-only claim-bounded and hostile-input safe',()=>{const cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json'),claim=cases.scenarios.find(item=>item.scenario_id==='evaluate-e-plus-claim-support'),event=cases.scenarios.find(item=>item.scenario_id==='evaluate-e-plus-event-support');for(const scenario of [claim,event]){const copy=structuredClone(scenario),first=runScenario(scenario),second=runScenario(scenario);assert.deepEqual(first,second);assert.deepEqual(scenario,copy);assert.equal(first.accepted_steps,1);assert.equal(first.rejected_steps,1);assert.equal(stable(first.log_sizes),stable({MANAGEMENT_LOG:0,SCHEMA_LOG:0,AUDIT_LOG:0}));}const supplied=structuredClone(claim.preconditions),state=createState(supplied),before=historyHash(state),operation=structuredClone(claim.steps[0].operation),operationCopy=structuredClone(operation),accepted=applyOperation(state,operation);assert.equal(accepted.accepted,true);assert.equal(accepted.code,'E_PLUS_ARTIFACT_SUPPORT_VERIFIED');assert.equal(accepted.history_delta,0);assert.equal(accepted.before_hash,accepted.after_hash);assert.equal(historyHash(state),before);assert.deepEqual(operation,operationCopy);assert.equal(Object.isFrozen(state.preconditions.e_plus_registry),true);supplied.e_plus_registry.artifacts[0].version='changed';supplied.e_plus_registry.artifacts[0].content_base64='bXV0YXRlZA==';supplied.e_plus_registry.governance_events[0].subject_refs[0].subject_ref='changed';assert.equal(historyHash(state),before);assert.throws(()=>{state.preconditions.e_plus_registry.artifacts[0].version='mutated';});assert.equal(applyOperation(state,operation,{supports_claim:true}).code,'E_PLUS_CONTEXT_FIELDS');let getterCalls=0;const accessor=structuredClone(operation);Object.defineProperty(accessor,'subject_ref',{enumerable:true,get(){getterCalls++;return'claim-1';}});assert.throws(()=>applyOperation(state,accessor),{name:'TypeError',message:'INVALID_OPERATION_DATA'});assert.equal(getterCalls,0);let proxyTraps=0;const proxy=new Proxy(operation,{ownKeys(){proxyTraps++;return[];},getOwnPropertyDescriptor(){proxyTraps++;return undefined;}});assert.throws(()=>applyOperation(state,proxy),{name:'TypeError',message:'INVALID_OPERATION_DATA'});assert.equal(proxyTraps,0);const hostile={e_plus_registry:{}},nested=[];hostile.e_plus_registry.deep=nested;let cursor=nested;for(let index=0;index<80;index++){const next=[];cursor.push(next);cursor=next;}assert.throws(()=>createState(hostile),{name:'TypeError',message:'INVALID_PRECONDITIONS_DATA_DEPTH_LIMIT'});const{catalog}=validateCatalog();for(const id of claim.requirement_ids){const requirement=catalog.requirements.find(item=>item.requirement_id===id);assert.ok(requirement.stateful_positive_scenario_refs.includes(claim.scenario_id));assert.ok(requirement.stateful_negative_scenario_refs.includes(claim.scenario_id));assert.deepEqual(requirement.stateful_test_refs,['tools/core-conformance/test/stateful-history-reference.test.mjs#E-plus-support-integration']);}assert.deepEqual(catalog.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D101').stateful_positive_scenario_refs,[claim.scenario_id]);});
test('D077-reproducible-observation-binding preserves exact stateful completion and projection allowlists',()=>{const{catalog}=validateCatalog();assert.equal(statefulCoverageIds.length,89);assert.equal(statefulProjectionIds.length,0);assert.deepEqual(statefulProjectionIds,[]);for(const id of statefulCoverageIds){const requirement=catalog.requirements.find(item=>item.requirement_id===id);assert.ok(requirement.coverage_markers.includes('STATEFUL_SCENARIO_COVERED'));assert.ok(requirement.coverage_markers.includes('REQUIREMENT_COMPLETE'));assert.equal(requirement.coverage_status.length,0);}for(const id of statefulProjectionIds){const requirement=catalog.requirements.find(item=>item.requirement_id===id);assert.deepEqual(requirement.coverage_markers,['STATEFUL_PROJECTION_COVERED']);assert.ok(requirement.coverage_status.length);}const d077=catalog.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D077'),refs=['tools/core-conformance/test/e-minus-evaluator.test.mjs#D077-reproducible-observation','tools/core-conformance/test/stateful-history-reference.test.mjs#D077-reproducible-observation-binding'];assert.deepEqual(d077.coverage_markers,['STATEFUL_SCENARIO_COVERED','REQUIREMENT_COMPLETE']);assert.deepEqual(d077.stateful_coverage_markers,['STATEFUL_SCENARIO_COVERED']);assert.deepEqual(d077.stateful_positive_scenario_refs,['accept-fully-qualified-omission']);assert.deepEqual(d077.stateful_negative_scenario_refs,['reject-observation-nonreproducible']);assert.deepEqual(d077.test_refs,refs);assert.deepEqual(d077.stateful_test_refs,refs);const d010=catalog.requirements.find(item=>item.requirement_id==='JN-CORE-0_2-REQ-D010');assert.equal(d010.implementation_status,'STATEFUL_TEST_PROFILE_IMPLEMENTED');assert.deepEqual(d010.stateful_positive_scenario_refs,['guarded-storage-roundtrip-with-live-log-routes']);assert.deepEqual(d010.stateful_negative_scenario_refs,['guarded-storage-roundtrip-with-live-log-routes']);});
test('check-stateful is byte-deterministic and does not claim conformance',()=>{const first=run(),second=run();assert.equal(first.status,0);assert.equal(second.status,0);assert.equal(first.stderr,'');assert.equal(second.stderr,'');assert.equal(first.stdout,second.stdout);const output=JSON.parse(first.stdout);assert.equal(output.scenario_count,95);assert.equal(output.scenario_runs_passed,95);assert.equal(output.stateful_complete_requirements,89);assert.equal(output.stateful_projection_requirements,0);assert.equal(output.technical_verdict,'NOT_EVALUATED');assert.equal(output.conformance_claimed,false);});

function prepareQualifiedOmissionReferences(){
 const {foundation,prepare}=canonicalOmissionVectors('record-the-material-e-minus-instance');
 const {state:captured}=prepare();
 const derived=evaluateCanonicalOmission(foundation.constitutive_evaluations[0],captured.logs);
 assert.equal(derived.code,'CANONICAL_ABSENCE_EVIDENCE_DERIVED');
 const {evidence_ref,version,digest}=derived.artifact;
 const ref='writer-tech-1';
 const writer=createAuditWriterFixture({
  ...foundation,
  constitutive_evaluations:[derived.evaluation],
  evidence_artifacts:[{evidence_ref,version,digest,resolvable:true,immutable:true}]
 },[ref]);
 let state=writer.state;
 for(const log of ['SCHEMA_LOG','MANAGEMENT_LOG']){
  for(const record of captured.logs[log]){
   const appended=applyOperation(state,{operation:'APPEND',log,record});
   assert.equal(appended.code,'APPENDED');
   state=appended.next_state;
  }
  assert.equal(stable(state.logs[log]),stable(captured.logs[log]));
 }
 const fixtures=load('conformance/core-lite-v0.2/fixtures/qualified-omission-references.cases.json').cases;
 const payload=fixtures[0].instance;
 assert.equal(stable(payload),stable({...derived.result.candidate,event_id:'bound-omission',recorded_at:'2026-11-08T00:00:00Z'}));
 const write=(value,current=state)=>writer.writers[ref](current,{
  operation:'APPEND',log:'AUDIT_LOG',record:{identity:'bound-omission',payload:value}
 });
 return {state,write,payload,derived,fixtures};
}

function assertOmissionRefRejected(state,write,payload,expected){
 const before=stable(state),bytes=stable(payload);
 const output=write(payload);
 assert.equal(output.code,expected);
 assertReevaluationUnchanged(state,output,expected,false);
 assert.equal(stable(payload),bytes);
 assert.equal(stable(state),before);
}

function assertOmissionRefAppended(state,write,payload){
 const before=stable(state),bytes=stable(payload);
 const outcome=write(payload);
 assert.equal(outcome.code,'APPENDED');
 assert.equal(outcome.accepted,true);
 assert.equal(outcome.history_delta,1);
 assert.equal(stable(outcome.next_state.logs.AUDIT_LOG[0].payload),bytes);
 assert.equal(stable(state),before);
 assert.equal(stable(payload),bytes);
 let executed=0;
 const getter={...payload,get expectation_ref(){executed++;return payload.expectation_ref;}};
 const proxy=new Proxy(payload,{ownKeys(){executed++;return [];}});
 for(const hostile of [getter,proxy])assert.throws(()=>write(hostile),/INVALID_OPERATION_DATA/);
 assert.equal(executed,0);
}

test('D081-omission-binds-evaluated-expectation-version',()=>{
 const {state,write,payload,derived,fixtures}=prepareQualifiedOmissionReferences();
 const evaluated=derived.evaluation.expectations.find(row=>row.expectation_ref===derived.evaluation.expectation_ref&&
  row.version===derived.evaluation.expectation_version);
 assert.deepEqual([payload.expectation_ref,payload.expectation_version],[evaluated.expectation_ref,evaluated.version]);
 assertOmissionRefRejected(state,write,{...payload,expectation_version:'v2'},'OMISSION_EVENT_REFS_MISMATCH');
 assertOmissionRefRejected(state,write,fixtures[1].instance,'OMISSION_EVENT_REFS_MISMATCH');
 assertOmissionRefAppended(state,write,payload);
});

test('D082-omission-binds-evaluated-scope-cutoff',()=>{
 const {state,write,payload,derived,fixtures}=prepareQualifiedOmissionReferences();
 const evaluated=derived.evaluation.scopes.find(row=>row.scope_ref===derived.evaluation.scope_ref&&
  row.version===derived.evaluation.scope_version);
 assert.deepEqual([payload.scope_ref,payload.scope_version],[evaluated.scope_ref,evaluated.version]);
 assert.equal(stable(payload.assertion_boundary),stable({scope_ref:evaluated.scope_ref,cutoffs:derived.result.observation.cutoffs}));
 assertOmissionRefRejected(state,write,{...payload,scope_version:'v2'},'OMISSION_EVENT_REFS_MISMATCH');
 const outside=structuredClone(payload);
 outside.assertion_boundary.cutoffs[0].cutoff_ordinal++;
 assertOmissionRefRejected(state,write,outside,'OMISSION_ASSERTION_OUTSIDE_SCOPE_CUTOFF');
 assertOmissionRefRejected(state,write,fixtures[2].instance,'OMISSION_EVENT_REFS_MISMATCH');
 assertOmissionRefRejected(state,write,fixtures[3].instance,'OMISSION_ASSERTION_OUTSIDE_SCOPE_CUTOFF');
 assertOmissionRefAppended(state,write,payload);
});

const logMaterial=load('conformance/core-lite-v0.2/fixtures/canonical-log-records.cases.json').cases;
const materialFixture=caseId=>structuredClone(logMaterial.find(item=>item.case_id===caseId).instance);

function assertCapturedMaterialRoute(scenarioId,source,log,cases){
 const suite=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json');
 const inputs=structuredClone(suite.scenarios.find(item=>item.scenario_id===scenarioId).record_routing_inputs);
 const trusted=inputs.sources[source],known=trusted[0].record.payload;
 assert.equal(stable(known),stable(materialFixture(cases[0]+'-valid')));
 for(const prefix of cases.slice(1)){
  const payload=materialFixture(prefix+'-valid');
  trusted.push({record:{identity:payload.event_id,payload}});
 }
 const fixture=createRecordRoutingFixture(inputs);
 let state=fixture.state;
 for(const prefix of cases){
  const value=materialFixture(prefix+'-valid');
  const make=(payload,origin=log)=>({operation:'APPEND',log:origin,record:{identity:payload.event_id,payload}});
  const request=make(value),negative=make(materialFixture(prefix+'-missing-material'));
  const before=stable(state),sourceBytes=stable(request),invalidBytes=stable(negative);
  const rejected=fixture.append(state,negative);
  assert.equal(rejected.code,'RECORD_ROUTING_MATERIAL_MISMATCH');
  assertReevaluationUnchanged(state,rejected,'RECORD_ROUTING_MATERIAL_MISMATCH',false);
  assert.equal(stable(negative),invalidBytes);
  assertReevaluationUnchanged(state,fixture.append(state,make(value,'AUDIT_LOG')),
   'DOMAIN_ACTIVITY_REQUIRES_MANAGEMENT_LOG',false);
  assertGovernanceHostile(fixture.append,state,request);
  const appended=fixture.append(state,request);
  assert.equal(appended.code,'APPENDED');
  assert.equal(appended.history_delta,1);
  assert.equal(stable(appended.next_state.logs[log].at(-1).payload),stable(value));
  assert.equal(stable(state),before);
  assert.equal(stable(request),sourceBytes);
  state=appended.next_state;
 }
}

test('D011-management-log-domain-material',()=>{
 assertCapturedMaterialRoute('route-domain-activity-to-management-log','domain_actions','MANAGEMENT_LOG',
  ['canonical-management-receipt','canonical-management-adjustment']);
});

function canonicalInterpretationState(log,ordinal,value,{schemaIssue}={}){
 const writer=createAuditWriterFixture({authorized_audit_writer_refs:['writer-tech-1']},['writer-tech-1']);
 let state=writer.state;
 for(const origin of ['management','audit']){
  for(const version of ['v1','v2']){
   const tag=origin+'-'+version;
   const payload=schemaIssue&&tag==='management-v2'?
    materialFixture('canonical-schema-missing-'+schemaIssue):materialFixture('canonical-schema-'+tag);
   const result=applyOperation(state,{operation:'APPEND',log:'SCHEMA_LOG',record:{identity:'schema-'+tag,payload}});
   assert.equal(result.code,'APPENDED');
   state=result.next_state;
  }
 }
 const identity='record-for-interpretation';
 const payload={ordinal,fields:{record_kind:value},event_id:identity,event_type:'INVENTORY_MEASUREMENT'};
 if(log==='AUDIT_LOG'){
  Object.assign(payload,decision(identity,[canonical('SCHEMA_LOG','schema-audit-v1')]));
 }
 const source={operation:'APPEND',log,record:{identity,payload}};
 const result=log==='AUDIT_LOG'?writer.writers['writer-tech-1'](state,source):applyOperation(state,source);
 assert.equal(result.code,'APPENDED');
 return {state:result.next_state,request:{log,identity}};
}

function assertCanonicalInterpretation(state,request,code,version){
 const before=stable(state),bytes=stable(request);
 const outcome=inspectCanonicalRecordSchema(state,request);
 assert.equal(outcome.code,code);
 assertReevaluationUnchanged(state,outcome,code,version!==undefined);
 assert.equal(outcome.schema_version,version);
 if(version)assert.equal(outcome.schema_identity,'schema-'+(request.log==='AUDIT_LOG'?'audit':'management')+'-'+version);
 assert.equal(stable(state),before);
 assert.equal(stable(request),bytes);
 assertGovernanceHostile(inspectCanonicalRecordSchema,inspectDecisionReview,inspectAccountabilityRecord,state,request);
}

test('D012-schema-log-versioned-interpretation',()=>{
 for(const log of ['MANAGEMENT_LOG','AUDIT_LOG']){
  const old=canonicalInterpretationState(log,15,'original');
  assertCanonicalInterpretation(old.state,old.request,'CANONICAL_SCHEMA_RECORD_INTERPRETED','v1');
  const newer=canonicalInterpretationState(log,25,5);
  assertCanonicalInterpretation(newer.state,newer.request,'CANONICAL_SCHEMA_RECORD_INTERPRETED','v2');
  const beforeBoundary=canonicalInterpretationState(log,15,5);
  assertCanonicalInterpretation(beforeBoundary.state,beforeBoundary.request,'CANONICAL_SCHEMA_RECORD_INVALID');
 }
 const unversioned=canonicalInterpretationState('MANAGEMENT_LOG',25,5,{schemaIssue:'version'});
 assertCanonicalInterpretation(unversioned.state,unversioned.request,'CANONICAL_SCHEMA_DEFINITION_INVALID');
});

test('D013-schema-log-structural-definition',()=>{
 const log='MANAGEMENT_LOG';
 const good=canonicalInterpretationState(log,25,5);
 assertCanonicalInterpretation(good.state,good.request,'CANONICAL_SCHEMA_RECORD_INTERPRETED','v2');
 const wrong=canonicalInterpretationState(log,25,'5');
 assertCanonicalInterpretation(wrong.state,wrong.request,'CANONICAL_SCHEMA_RECORD_INVALID');
 const incomplete=canonicalInterpretationState(log,25,5,{schemaIssue:'definition-field'});
 assertCanonicalInterpretation(incomplete.state,incomplete.request,'CANONICAL_SCHEMA_DEFINITION_INVALID');
});

test('B4-A D015 rejects a standalone finding even through its authorized writer',()=>{
 const {state,writers}=createAuditWriterFixture({authorized_audit_writer_refs:['writer-tech-1']},
  ['writer-tech-1','unlisted']);
 const payload=materialFixture('profile-audit-finding-valid');
 const operation={operation:'APPEND',log:'AUDIT_LOG',record:{identity:payload.event_id,payload}};
 const before=stable(state),body=stable(operation);
 assertReevaluationUnchanged(state,writers['writer-tech-1'](state,operation),'AUDIT_EVENT_TYPE_NOT_CANONICAL',false);
 assertReevaluationUnchanged(state,writers.unlisted(state,operation),'AUDIT_WRITER_NOT_AUTHORIZED',false);
 assertReevaluationUnchanged(state,applyOperation(state,operation),'AUDIT_WRITER_BYPASS',false);
 assert.equal(stable(state),before);
 assert.equal(stable(operation),body);
});

test('D016-audit-log-governance-event',()=>{
 const {state,write,payload,derived}=prepareQualifiedOmissionReferences();
 const positive=materialFixture('canonical-audit-governance-event-valid');
 assert.equal(stable(payload),stable(positive));
 assert.equal(positive.proof_ref,derived.result.proof.proof_ref);
 assertOmissionRefRejected(state,write,materialFixture('canonical-audit-governance-event-missing-material'),'OMISSION_EVENT_REFS_MISMATCH');
 assertOmissionRefAppended(state,write,positive);
});

test('L008-A01-uses-recorded-E-plus-material',()=>{
 const {scenario,foundation,inputs}=canonicalOmissionVectors('evaluate-evidence-through-bound-governance-flows');
 const registry=structuredClone(scenario.preconditions.e_plus_registry);
 const request=scenario.steps[2].operation.request;
 const fixtures=load('conformance/core-lite-v0.2/fixtures/evidence-material.cases.json').cases;
 const before=stable({registry,request,foundation,inputs});
 const recorded=createCanonicalOmissionFixture({...foundation,e_plus_registry:registry},inputs);
 assert.deepEqual(registry.artifacts[0],fixtures.find(value=>value.case_id==='e-plus-recorded-material').instance);
 const support=recorded.support(recorded.state,request);
 assertReevaluationUnchanged(recorded.state,support,'E_PLUS_ARTIFACT_SUPPORT_VERIFIED',true);

 // Capturing the same verified absence does not create an entry in the system of record.
 const substituted=createCanonicalOmissionFixture({...foundation,e_plus_registry:{...registry,artifacts:[]}},inputs);
 assert.equal(stable(substituted.observed.artifact),stable(recorded.observed.artifact));
 assert.equal(stable(substituted.state.preconditions.e_plus_registry.governance_events),stable(registry.governance_events));
 const missing=substituted.support(substituted.state,request);
 assert.equal(missing.code,'E_PLUS_ARTIFACT_NOT_RECORDED');
 assertReevaluationUnchanged(substituted.state,missing,
  'E_PLUS_ARTIFACT_NOT_RECORDED',false);
 assertReevaluationUnchanged(substituted.state,substituted.support(substituted.state,scenario.steps[3].operation.request),
  'E_MINUS_CLAIM_SUPPORTED',true);
 assertGovernanceHostile(recorded.support,recorded.state,request);
 assert.equal(stable({registry,request,foundation,inputs}),before);
});

test('L008-A02-uses-derived-E-minus-material',()=>{
 const {scenario,foundation,inputs}=canonicalOmissionVectors('evaluate-evidence-through-bound-governance-flows');
 const input={...foundation,...scenario.preconditions};
 const before=stable({input,inputs});
 const absent=createCanonicalOmissionFixture(input,inputs);
 const present=createCanonicalOmissionFixture(input,inputs,'PRESENT');
 const fixtures=load('conformance/core-lite-v0.2/fixtures/evidence-material.cases.json').cases;
 const {bytes,evidence_ref,version,digest}=absent.observed.artifact;
 assert.deepEqual(JSON.parse(bytes),fixtures.find(value=>value.case_id==='e-minus-derived-material').instance);
 assert.equal(digestEvaluationData(JSON.parse(bytes)),digest);
 assertReevaluationUnchanged(absent.state,absent.support(absent.state,scenario.steps[3].operation.request),
  'E_MINUS_CLAIM_SUPPORTED',true);
 assert.equal(present.observed.code,'MATCH_PRESENT');
 assert.equal(present.observed.artifact,null);
 assert.equal(present.observed.result.observation.matches[0].identity,'second-considered');
 const ePlusState=createState({e_plus_registry:input.e_plus_registry});
 const {governance_event_ref,subject_ref}=scenario.steps[2].operation.request;
 assertReevaluationUnchanged(ePlusState,applyOperation(ePlusState,{
  operation:'CHECK_E_PLUS_SUPPORT',subject_type:'CLAIM',governance_event_ref,subject_ref
 }),'E_PLUS_ARTIFACT_SUPPORT_VERIFIED',true);

 const [explicit]=input.e_plus_registry.artifacts;
 const request={identity:'distinct-evidence-omission',recorded_at:'2026-11-28T00:00:00Z',evidence_ref,version,digest};
 const swapped={...request,evidence_ref:explicit.artifact_ref,version:explicit.version,digest:explicit.digest};
 const requestBytes=stable({request,swapped});
 const rejected=absent.record(absent.state,swapped);
 assert.equal(rejected.code,'CANONICAL_OMISSION_EVIDENCE_UNBOUND');
 assertReevaluationUnchanged(absent.state,rejected,'CANONICAL_OMISSION_EVIDENCE_UNBOUND',false);
 assertReevaluationUnchanged(present.state,present.record(present.state,request),'MATCH_PRESENT',false);
 const accepted=absent.record(absent.state,request);
 assert.equal(accepted.code,'APPENDED');
 assert.equal(accepted.history_delta,1);
 assert.equal(stable(accepted.next_state.logs.AUDIT_LOG[0].payload.evidence_refs[0]),stable({evidence_ref,version,digest}));
 assert.equal(stable(accepted.next_state.logs.MANAGEMENT_LOG),stable(absent.state.logs.MANAGEMENT_LOG));
 assert.equal(stable(accepted.next_state.logs.SCHEMA_LOG),stable(absent.state.logs.SCHEMA_LOG));
 assert.equal(absent.state.logs.AUDIT_LOG.length,0);
 let calls=0;
 for(const hostile of [{...request,get evidence_ref(){calls++;return evidence_ref;}},
  new Proxy(request,{ownKeys(){calls++;return [];}})]){
  assert.throws(()=>absent.record(absent.state,hostile),{name:'TypeError',message:'INVALID_CANONICAL_OMISSION_REQUEST'});
 }
 assert.equal(calls,0);
 assert.equal(stable({request,swapped}),requestBytes);
 assert.equal(stable({input,inputs}),before);
});

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const eventId='synthetic-review-decision';
function reviewFixture(change=()=>{}){
 const subject={subject_ref:eventId,subject_type:'EVENT'};
 const sources=['evidence-A','evidence-B'].map((artifact_ref,index)=>{
  const raw=Buffer.from(index?'separate measured material B':'measured material A');
  const reference={system_of_record_ref:'fixture-record-store',artifact_ref,version:'v1',digest:digest(raw)};
  return {artifact:{...reference,content_base64:raw.toString('base64'),subject_refs:[subject]},
   link:{event_ref:'registered-'+artifact_ref,evidence_refs:[reference],subject_refs:[subject]}};
 });
 const registry={artifacts:sources.map(x=>x.artifact),governance_events:sources.map(x=>x.link)};
 const writer='fixture-audit-writer', fixture=createAuditWriterFixture({authorized_audit_writer_refs:[writer],e_plus_registry:registry},[writer]);
 let state=fixture.state;
 const seed=[
  ['MANAGEMENT_LOG','object-A',{fields:{record_kind:'receipt'}}],['MANAGEMENT_LOG','object-B',{fields:{record_kind:3}}],
  ['MANAGEMENT_LOG','domain-A',{units_received:12}],['MANAGEMENT_LOG','domain-B',{units_received:24}],
  ['SCHEMA_LOG','schema-A',{definition:{record_kind:'string'}}],['SCHEMA_LOG','schema-B',{definition:{record_kind:'number'}}]
 ];
 for(const [log,identity,payload] of seed){
  const next=applyOperation(state,{operation:'APPEND',log,record:{identity,payload}});
  if(!next.accepted)throw Error(next.code);
  state=next.next_state;
 }
 const payload={event_id:eventId,event_type:'HUMAN_DECISION',actor_ref:'synthetic-actor',scope_ref:'synthetic-scope',
  occurred_at:'2026-11-28T01:00:00Z',recorded_at:'2026-11-28T01:00:01Z',object_refs:['object-A','object-B'].map(identity=>canonical('MANAGEMENT_LOG',identity)),
  evidence_refs:['evidence-A'],management_refs:['domain-A'],schema_ref:'schema-A'};
 change(payload);
 const append=fixture.writers[writer](state,{operation:'APPEND',log:'AUDIT_LOG',record:{identity:eventId,payload}});
 if(!append.accepted)throw Error(append.code);
 return {state:append.next_state,request:{decision_ref:eventId},payload};
}
function inspectReviewFixture(fixture){
 const {state,request,payload}=fixture;
 const before=stable({state,request,payload}),history=historyHash(state);
 try{return inspectDecisionReview(state,request);}
 finally{
  assert.equal(stable({state,request,payload}),before);
  assert.equal(historyHash(state),history);
 }
}
const roleCases=()=>load('conformance/core-lite-v0.2/fixtures/decision-role-review.cases.json').cases;
function inspectRoleChange(positive,field,value,expected){
 const base=reviewFixture(), changed=reviewFixture(record=>record[field]=value);
 assert.deepEqual({...changed.payload,[field]:base.payload[field]},base.payload);
 const original=inspectReviewFixture(base), modified=inspectReviewFixture(changed);
 assert.equal(stable(original),stable(roleCases().find(entry=>entry.case_id===positive).instance));
 assert.equal(stable({...modified,[field]:original[field]}),stable(original),'ROLE_SUBSTITUTED_DECIDED_OBJECT');
 assert.notEqual(stable(modified[field]),stable(original[field]));
 assert.equal(stable(modified[field]),stable(expected));
 assert.ok(Object.isFrozen(original)&&Object.isFrozen(original.object_refs));
 assertGovernanceHostile(inspectDecisionReview,inspectAccountabilityRecord,base.state,base.request);
 return original;
}
test('D041-decision-role-review',()=>{
 const original=inspectReviewFixture(reviewFixture());
 const reversed=reviewFixture(record=>record.object_refs.reverse());
 assert.deepEqual(reversed.payload.object_refs.map(x=>x.identity),['object-B','object-A']);
 assert.equal(stable(original),stable(roleCases().find(x=>x.case_id==='decision-role-set').instance));
 assert.equal(JSON.stringify(inspectReviewFixture(reversed)),JSON.stringify(original),'OBJECT_MEMBERSHIP_ORDER_DEPENDENCE');
 assertGovernanceHostile(inspectDecisionReview,inspectAccountabilityRecord,reversed.state,reversed.request);
 const removed=inspectReviewFixture(reviewFixture(record=>record.object_refs.pop()));
 assert.notDeepEqual(removed.object_refs,original.object_refs);
 assert.deepEqual(Object.keys(removed.object_refs),['["MANAGEMENT_LOG","object-A"]']);
 assert.deepEqual(removed.schema_ref,original.schema_ref);
});
test('D049-decision-role-review',()=>{
 inspectRoleChange('decision-role-evidence','evidence_refs',['evidence-B'],[{
  governance_event_ref:'registered-evidence-B',subject_type:'EVENT',subject_ref:'synthetic-review-decision',
  system_of_record_ref:'fixture-record-store',artifact_ref:'evidence-B',artifact_version:'v1',
  artifact_digest:digest(Buffer.from('separate measured material B')),content_byte_length:28
 }]);
 assert.throws(()=>inspectReviewFixture(reviewFixture(record=>record.evidence_refs=['object-A'])),
  {message:'DECISION_REVIEW_EVIDENCE_UNRESOLVED'});
});
test('D050-decision-role-review',()=>{
 inspectRoleChange('decision-role-domain','management_refs',['domain-B'],[{record_ref:'domain-B',units_received:24}]);
 assert.throws(()=>inspectReviewFixture(reviewFixture(record=>record.management_refs=['schema-A'])),
  {message:'DECISION_REVIEW_DOMAIN_UNRESOLVED'});
});
test('D052-decision-role-review',()=>{
 inspectRoleChange('decision-role-interpretation','schema_ref','schema-B',{
  schema_ref:'schema-B',record_kind:'number',matching_object_refs:['["MANAGEMENT_LOG","object-B"]']
 });
 assert.throws(()=>inspectReviewFixture(reviewFixture(record=>record.schema_ref='domain-A')),
  {message:'DECISION_REVIEW_SCHEMA_UNRESOLVED'});
});

const fixtureActTime='2026-11-08T00:00:01Z';
const fixtureWriteTimes=['2026-11-08T00:00:09Z','2026-11-08T00:00:18Z'];
const fixtureSearchTime='2026-11-08T00:00:05Z';
function temporalDecisionFixture(writeTimes=fixtureWriteTimes,sourceMutation=()=>{}){
 const writerRef='synthetic-writer';
 const payloads=['synthetic-decision-first','synthetic-decision-second'].map(ref=>decision(ref,[canonical('MANAGEMENT_LOG','synthetic-object')]));
 const registry={governance_events:[],artifacts:[]};
 for(const payload of payloads){
  const {event_id,actor_ref,scope_ref,object_refs}=payload;
  const material={event_id,actor_ref,scope_ref,object_refs,occurred_at:fixtureActTime};
  sourceMutation(material);
  const bytes=Buffer.from(JSON.stringify(material));
  const subject_refs=[{subject_type:'EVENT',subject_ref:event_id}];
  const reference={system_of_record_ref:'synthetic-act-archive',artifact_ref:event_id+'-source',version:'v1',digest:digest(bytes)};
  registry.artifacts.push({...reference,subject_refs,content_base64:bytes.toString('base64')});
  registry.governance_events.push({event_ref:event_id+':synthetic-act',subject_refs,evidence_refs:[reference]});
  delete payload.occurred_at;
  delete payload.recorded_at;
 }
 const route=createAuditWriterFixture({authorized_audit_writer_refs:[writerRef],e_plus_registry:registry},[writerRef],writeTimes);
 const seed=applyOperation(route.state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'synthetic-object',payload:{}}});
 assert.equal(seed.code,'APPENDED');
 const operations=payloads.map(payload=>({operation:'APPEND',log:'AUDIT_LOG',record:{identity:payload.event_id,payload}}));
 return {state:seed.next_state,write:route.writers[writerRef],operations,registry};
}
test('Audit Writer rejects missing and malformed origination candidates without changing history', () => {
 const writerRef = 'synthetic-writer';
 const state = createState({authorized_audit_writer_refs:[writerRef]});
 const context = {channel:'AUDIT_WRITER',writer_ref:writerRef};
 const origin = {operation:'ORIGINATE_HUMAN_DECISION'};
 for (const operation of [origin, ...[null, [], {}, 'malformed'].map(candidate => ({...origin,candidate}))]) {
  assertReevaluationUnchanged(state,applyOperation(state,operation,context),'INVALID_HUMAN_DECISION_SHAPE',false);
 }
});

test('Audit Writer binds synthetic act time to a set of canonical object targets', () => {
 const writerRef = 'synthetic-writer';
 const second = canonical('MANAGEMENT_LOG','second-synthetic-object');
 const other = canonical('MANAGEMENT_LOG','different-synthetic-object');
 const fixture = temporalDecisionFixture(undefined, material => { material.object_refs.push(second); });
 const first = fixture.operations[0].record.payload.object_refs[0];
 const alias = {ref_type:'ALIAS',alias:'synthetic-object-alias'};
 const {state,writers} = createAuditWriterFixture({
  authorized_audit_writer_refs:[writerRef],
  reference_aliases:[{alias:alias.alias,target:first}],
  e_plus_registry:fixture.registry
 },[writerRef],fixtureWriteTimes);
 let prior = state;
 for (const {origin_log:log,identity} of [first,second,other]) {
  const added = applyOperation(prior,{operation:'APPEND',log,record:{identity,payload:{}}});
  assert.equal(added.code,'APPENDED');
  prior = added.next_state;
 }
 const baseline = fixture.operations[0];
 const write = refs => {
  const operation = structuredClone(baseline);
  operation.record.payload.object_refs = refs;
  return writers[writerRef](prior,operation);
 };
 for (const refs of [[first,second],[second,first],[second,alias]]) {
  const accepted = write(refs);
  assert.equal(accepted.code,'APPENDED');
  assert.equal(accepted.history_delta,1);
  assert.equal(accepted.next_state.logs.AUDIT_LOG[0].payload.occurred_at,fixtureActTime);
  assert.equal(stable(accepted.next_state.logs.AUDIT_LOG[0].payload.object_refs),stable(refs));
 }
 assertReevaluationUnchanged(prior,write([first,other]),'SYNTHETIC_ACT_UNRESOLVED',false);
 assertReevaluationUnchanged(prior,write([first,alias]),'DUPLICATE_TARGET',false);
});

function temporalSearchFixture(){
 const {foundation,prepare}=canonicalOmissionVectors('derive-e-minus-from-canonical-absence');
 const evaluation=structuredClone(foundation.constitutive_evaluations[0]);
 const state=prepare().state;
 const {evaluation_ref,observation_ref}=evaluation;
 const {procedure_ref,procedure_version}=evaluation.scopes[0];
 const clock={evaluation_ref,observation_ref,procedure_ref,procedure_version,search_executed_at:fixtureSearchTime};
 return {evaluation,state,clock,search:createTimedCanonicalSearchFixture(evaluation,clock)};
}

function temporalFixtureCase(id){
 const cases=load('conformance/core-lite-v0.2/fixtures/temporal-source.cases.json').cases;
 return cases.find(item=>item.case_id===id).instance;
}
test('D038-temporal-source',()=>{
 const fixture=temporalDecisionFixture();
 const {state,write,operations:[operation],registry}=fixture;
 const before=stable({state,operation,registry});
 const accepted=write(state,operation);
 assert.equal(accepted.code,'APPENDED');
 const payload=accepted.next_state.logs.AUDIT_LOG[0].payload;
 const source=JSON.parse(Buffer.from(registry.artifacts[0].content_base64,'base64').toString('utf8'));
 assert.equal(payload.occurred_at,source.occurred_at,'ACT_TIME_NOT_FROM_SOURCE');
 assert.equal(stable(payload),stable(temporalFixtureCase('bound-act-time')));
 const later=temporalDecisionFixture(fixtureWriteTimes.slice(1));
 const other=later.write(later.state,later.operations[0]).next_state.logs.AUDIT_LOG[0].payload;
 assert.notEqual(other.recorded_at,payload.recorded_at);
 assert.equal(other.occurred_at,payload.occurred_at,'ACT_TIME_NOT_FROM_SOURCE');
 const differentTime='2026-11-08T00:00:02Z';
 const distinctAct=temporalDecisionFixture(undefined,material=>material.occurred_at=differentTime);
 const distinct=distinctAct.write(distinctAct.state,distinctAct.operations[0]).next_state.logs.AUDIT_LOG[0].payload;
 assert.equal(distinct.occurred_at,differentTime,'ACT_TIME_NOT_FROM_SOURCE');
 assert.equal(distinct.recorded_at,payload.recorded_at);

 const mismatched=structuredClone(operation);
 mismatched.record.payload.occurred_at=fixtureWriteTimes[0];
 assertReevaluationUnchanged(state,write(state,mismatched),'SYNTHETIC_ACT_TIME_MISMATCH',false);
 const foreign=temporalDecisionFixture(undefined,material=>material.event_id='different-act');
 assertReevaluationUnchanged(foreign.state,foreign.write(foreign.state,foreign.operations[0]),'SYNTHETIC_ACT_UNRESOLVED',false);
 assertGovernanceHostile(write,state,operation);
 assert.equal(stable({state,operation,registry}),before);
});
test('D039-temporal-source',()=>{
 const {state,write,operations,registry}=temporalDecisionFixture();
 const before=stable({state,operations,registry});
 const first=write(state,operations[0]);
 assert.equal(first.code,'APPENDED');
 const firstRecord=first.next_state.logs.AUDIT_LOG[0];
 assert.equal(stable(firstRecord.payload),stable(temporalFixtureCase('writer-incorporation-time')));
 assert.equal(firstRecord.payload.recorded_at,fixtureWriteTimes[0],'TIME_NOT_FROM_INCORPORATION');
 assert.notEqual(firstRecord.payload.recorded_at,fixtureActTime);
 const stale=structuredClone(operations[1]);
 stale.record.payload.recorded_at=fixtureWriteTimes[0];
 const rejected=write(first.next_state,stale);
 assert.equal(rejected.code,'INCORPORATION_TIME_MISMATCH','TIME_NOT_FROM_INCORPORATION');
 assertReevaluationUnchanged(first.next_state,rejected,'INCORPORATION_TIME_MISMATCH',false);
 const second=write(first.next_state,operations[1]);
 assert.equal(second.code,'APPENDED');assert.equal(second.history_delta,1);
 assert.equal(second.next_state.logs.AUDIT_LOG[1].payload.recorded_at,fixtureWriteTimes[1],'TIME_NOT_FROM_INCORPORATION');
 assert.equal(second.next_state.logs.AUDIT_LOG[1].payload.occurred_at,firstRecord.payload.occurred_at);
 assert.equal(stable(second.next_state.logs.AUDIT_LOG[0]),stable(firstRecord));
 assertGovernanceHostile(write,first.next_state,stale);
 let probes=0;
 const trap=new Proxy(fixtureWriteTimes,{ownKeys(){probes++;return [];}});
 assert.throws(()=>createAuditWriterFixture({},[],trap),{message:'INVALID_INCORPORATION_CLOCK_DATA'});
 assert.equal(probes,0);
 assert.equal(stable({state,operations,registry}),before);
});
test('D086-temporal-source',()=>{
 const {evaluation,state,clock,search}=temporalSearchFixture();
 const before=stable({evaluation,state,clock});
 const {artifact,result}=search.observe(state);
 const observation=JSON.parse(artifact.bytes);
 assert.equal(observation.search_executed_at,fixtureSearchTime,'SEARCH_TIME_NOT_IN_ARTIFACT');
 const omission=prepareQualifiedOmissionReferences();
 for(const field of ['occurred_at','search_executed_at']){
  assertOmissionRefRejected(omission.state,omission.write,{...omission.payload,[field]:observation.search_executed_at},
   'OMISSION_EVENT_TIME_FIELD_FORBIDDEN');
 }
 assertOmissionRefAppended(omission.state,omission.write,{...omission.payload,extension_label:'trace'});
 assert.equal(stable(observation),stable(temporalFixtureCase('executed-search-time')));
 assert.ok(observation.inspected_records.length>0);
 assert.equal(result.proof.observation_digest,artifact.digest);
 assert.equal(digestEvaluationData(observation),artifact.digest);
 assert.notEqual(observation.search_executed_at,fixtureWriteTimes[0]);
 assert.notEqual(observation.search_executed_at,observation.cutoffs[0].cutoff_ordinal);
 const valid=search.replay(state,artifact);
 assert.deepEqual(valid,{accepted:true,code:'TEMPORAL_OBSERVATION_REPLAY_VERIFIED'});
 for(const time of [null,fixtureWriteTimes[0]]){
  const changed=structuredClone(observation);
  if(time===null)delete changed.search_executed_at;
  else changed.search_executed_at=time;
  const candidate={...artifact,bytes:stableEvaluationData(changed),digest:digestEvaluationData(changed)};
  assert.deepEqual(search.replay(state,candidate),{accepted:false,code:'TEMPORAL_OBSERVATION_SEARCH_TIME_MISMATCH'});
 }
 const {search_executed_at,...missing}=clock;
 for(const unbound of [missing,{...clock,procedure_version:'foreign-procedure-version'}]){
  const output=createTimedCanonicalSearchFixture(evaluation,unbound).observe(state);
  assert.equal(output.code,'TEMPORAL_SEARCH_CLOCK_UNBOUND');
  assert.equal(output.artifact,undefined);
 }
 const alternate=createTimedCanonicalSearchFixture(evaluation,{...clock,search_executed_at:'2026-11-08T00:00:06Z'}).observe(state);
 const {search_executed_at:newTime,...other}=JSON.parse(alternate.artifact.bytes);
 const {search_executed_at:oldTime,...original}=observation;
 assert.notEqual(newTime,oldTime);
 assert.deepEqual(other,original);
 assertGovernanceHostile(search.replay,state,artifact);
 let probes=0;
 const hostile={...clock,get search_executed_at(){probes++;return fixtureSearchTime;}};
 for(const data of [hostile,new Proxy(clock,{ownKeys(){probes++;return [];}})]){
  assert.throws(()=>createTimedCanonicalSearchFixture(evaluation,data),{message:'INVALID_TEMPORAL_SEARCH_CLOCK_DATA'});
 }
 assert.equal(probes,0);
 assert.equal(stable({evaluation,state,clock}),before);
 const externalClock=structuredClone(clock);
 const pinned=createTimedCanonicalSearchFixture(evaluation,externalClock);
 externalClock.search_executed_at=fixtureWriteTimes[0];
 assert.equal(pinned.observe(state).artifact.digest,artifact.digest);

});

function materialEvidenceScenario(id){
 const cases=load('conformance/core-lite-v0.2/scenarios/history-reference.cases.json');
 const scenario=cases.scenarios.find(item=>item.scenario_id===id);
 return {cases,scenario,run:()=>runScenario(scenario,cases.omission_foundation_preconditions,cases.omission_foundation_event)};
}
test('D058-material-evidence',()=>{
 const {scenario,run}=materialEvidenceScenario('synthetic-decision-prior-exact-version');
 const writerRef=scenario.fixture_writer_refs[0],binding=structuredClone(scenario.prior_version_fixture);
 const profile=createAuditWriterFixture(scenario.preconditions,[writerRef],undefined,binding);
 const write=profile.writers[writerRef];
 const before=stable(scenario);
 binding.version='different-after-capture';
 let state=profile.state;
 for(const {operation,expected,fixture_writer_ref} of scenario.steps){
  const current=state;
  const outcome=fixture_writer_ref?write(state,operation):applyOperation(state,operation);
  assert.equal(outcome.code,expected.code,'CONSTITUTIVE_VERSION_GUARD');
  if(!expected.accepted)assertReevaluationUnchanged(current,outcome,expected.code,false);
  state=outcome.next_state;
 }
 assert.equal(state.logs.AUDIT_LOG.length,1);
 assert.equal(state.logs.AUDIT_LOG[0].payload.object_refs[0].identity,'fixture-schema-v2');
 assert.equal(state.logs.SCHEMA_LOG.find(entry=>entry.identity==='fixture-schema-v2').payload.version,'v2');
 assertGovernanceHostile(write,state,scenario.steps.at(-1).operation);
 let traversals=0;
 const hostile=new Proxy(scenario.prior_version_fixture,{ownKeys(){traversals++;return [];}});
 assert.throws(()=>createAuditWriterFixture(scenario.preconditions,[writerRef],undefined,hostile),{message:'INVALID_CONSTITUTIVE_VERSION_FIXTURE'});
 assert.equal(traversals,0);
 assert.equal(stable(scenario),before);
 assert.equal(run().rejected_steps,3);
});

function assertLaterMaterialCase(id,correction){
 const {cases,scenario,run}=materialEvidenceScenario(id);
 const inputs=stable({cases,scenario});
 const {e_plus_registry}=scenario.preconditions;
 const [omission,action,negative,positive]=scenario.steps;
 const initial=createD091FixtureState({...cases.omission_foundation_preconditions,e_plus_registry});
 const omitted=applyOperation(initial,omissionOperation(cases.omission_foundation_event,omission.operation.identity,initial),omission.context);
 assert.equal(omitted.code,'APPENDED');
 const actionResult=applyOperation(omitted.next_state,action.operation);
 assert.equal(actionResult.code,'APPENDED');
 const state=actionResult.next_state, before=stable(state);
 const incorrect=negative.operation.request, correct=positive.operation.request;
 const subject=action.operation.record.identity;
 const contrary=readBoundEvidenceMaterial(e_plus_registry,incorrect.support_event_ref,subject);
 const genuine=readBoundEvidenceMaterial(e_plus_registry,correct.support_event_ref,subject);
 assert.ok(contrary&&genuine,'Both artifacts resolve through E+');
 assert.notEqual(contrary.binding.artifact_digest,genuine.binding.artifact_digest);
 const expected=structuredClone(genuine.material),altered=correction?expected.before:expected.observed;
 altered.fields.record_kind='unrelated-measurement';
 assert.deepEqual(contrary.material,expected);
 const rejected=rebuildSupportedOmissionView(state,incorrect);
 assert.equal(rejected.code,'LATER_SUPPORT_MATERIAL_MISMATCH','LATER_SUPPORT_FACT_NOT_ENFORCED');
 assertReevaluationUnchanged(state,rejected,'LATER_SUPPORT_MATERIAL_MISMATCH',false);
 assert.equal(rejected.view,undefined);
 const accepted=rebuildSupportedOmissionView(state,correct);
 assertReevaluationUnchanged(state,accepted,'LATER_SUPPORT_MATERIAL_VERIFIED',true);
 assert.equal(accepted.view.later_support.evidence.artifact_digest,genuine.binding.artifact_digest);
 assert.equal(accepted.view.later_support.kind,correct.support_kind);
 assert.equal(accepted.view.matches[0].identity,subject);
 assertReevaluationUnchanged(state,rebuildSupportedOmissionView(state,{...correct,support_event_ref:'missing-evidence'}),
  'LATER_SUPPORT_UNRESOLVED',false);
 if(correction){
  const ordinary=structuredClone(action.operation);
  delete ordinary.record.payload.kind;
  delete ordinary.record.payload.antecedent_ref;
  const applied=applyOperation(omitted.next_state,ordinary);
  assert.equal(applied.code,'APPENDED');
  assertReevaluationUnchanged(applied.next_state,rebuildSupportedOmissionView(applied.next_state,correct),
   'LATER_SUPPORT_CORRECTION_UNBOUND',false);
 }
 assertGovernanceHostile(rebuildSupportedOmissionView,state,correct);
 assert.equal(stable(state),before);
 assert.equal(stable(state.logs.AUDIT_LOG),stable(omitted.next_state.logs.AUDIT_LOG));
 assert.equal(stable({cases,scenario}),inputs);
 assert.equal(run().rejected_steps,1);
}
test('L021-A01-material-evidence',()=>assertLaterMaterialCase('independent-material-for-later-omission-evidence',false));
test('L021-A02-material-evidence',()=>assertLaterMaterialCase('independent-material-for-omission-correction',true));

test('D010-profile-evidence',()=>{
 const {scenario,run}=materialEvidenceScenario('guarded-storage-roundtrip-with-live-log-routes');
 const [writerRef]=scenario.fixture_writer_refs;
 const fixture=createAuditWriterFixture(scenario.preconditions,[writerRef]);
 const foreign=createAuditWriterFixture(scenario.preconditions,[writerRef]);
 const write=fixture.writers[writerRef];
 let state=fixture.state;
 for(const {operation,fixture_writer_ref} of scenario.steps.slice(0,4)){
  const result=fixture_writer_ref?write(state,operation):applyOperation(state,operation);
  assert.equal(result.code,'APPENDED');
  state=result.next_state;
 }
 const original=stable(state),originalScenario=stable(scenario);
 assert.deepEqual(Object.values(state.logs).map(log=>log.length),[2,1,1]);
 const capture=captureCanonicalStorageFixture(state);
 assert.equal(capture.packet.bytes,original);
 assert.equal(capture.packet.digest,historyHash(state));
 assertGovernanceHostile((_,packet)=>capture.storeAndRestore(packet),state,capture.packet);
 const restored=capture.storeAndRestore(capture.packet);
 assertReevaluationUnchanged(state,restored,'STORAGE_PROFILE_RESTORED',true);
 assert.notEqual(restored.next_state,state);
 for(const log of ['MANAGEMENT_LOG','SCHEMA_LOG','AUDIT_LOG']){
  assert.notEqual(restored.next_state.logs[log][0],state.logs[log][0]);
  assert.ok(Object.isFrozen(restored.next_state.logs[log][0]));
 }
 const mutations=[
  draft=>[draft.logs.MANAGEMENT_LOG,draft.logs.SCHEMA_LOG]=[draft.logs.SCHEMA_LOG,draft.logs.MANAGEMENT_LOG],
  draft=>draft.logs.MANAGEMENT_LOG.reverse(),
  draft=>draft.logs.MANAGEMENT_LOG[0].payload.value=99,
  draft=>draft.logs.MANAGEMENT_LOG[1].identity=draft.logs.MANAGEMENT_LOG[0].identity,
  draft=>draft.preconditions.authorized_audit_writer_refs=['other-writer']
 ];
 for(const alter of mutations){
  const draft=JSON.parse(capture.packet.bytes);
  alter(draft);
  const bytes=stable(draft),packet={bytes,digest:digest(Buffer.from(bytes))};
  const snapshot=stable(packet),rejected=capture.storeAndRestore(packet);
  assert.equal(rejected.code,'STORAGE_ANCHOR_MISMATCH','STORAGE_PIN_NOT_ENFORCED');
  assertReevaluationUnchanged(state,rejected,'STORAGE_ANCHOR_MISMATCH',false);
  assert.equal(stable(packet),snapshot);
 }
 assertReevaluationUnchanged(state,capture.storeAndRestore({...capture.packet,digest:'0'.repeat(64)}),'STORAGE_DIGEST_MISMATCH',false);

 const revision=scenario.steps.at(-2).operation,followup=scenario.steps.at(-1).operation;
 for(const initial of [state,restored.next_state]){
  assertReevaluationUnchanged(initial,applyOperation(initial,followup),'AUDIT_WRITER_BYPASS',false);
  assertReevaluationUnchanged(initial,foreign.writers[writerRef](initial,followup),'AUDIT_WRITER_BYPASS',false);
  const refused=applyOperation(initial,{...revision,record:{...revision.record,identity:'stored-management-2'}});
  assertReevaluationUnchanged(initial,refused,'IDENTITY_ALREADY_USED_IN_LOG',false);
 }
 const change=initial=>{
  const advanced=applyOperation(initial,revision);
  assert.equal(advanced.code,'APPENDED');
  const written=write(advanced.next_state,followup);
  assert.equal(written.code,'APPENDED');
  assert.equal(written.history_delta,1);
  for(const [log,prefix] of Object.entries(initial.logs))assert.equal(stable(written.next_state.logs[log].slice(0,prefix.length)),stable(prefix));
  assert.equal(stable(written.next_state.logs.MANAGEMENT_LOG.at(-1).payload.antecedent_ref),stable(revision.record.payload.antecedent_ref));
  assert.deepEqual(written.next_state.logs.MANAGEMENT_LOG.map(record=>record.payload.ordinal),[1,2,3]);
  return written;
 };
 assert.equal(stable(change(state)),stable(change(restored.next_state)));
 assert.equal(stable(state),original);
 assert.equal(stable(scenario),originalScenario);
 assert.equal(run().rejected_steps,3);
});

const accountingTime='2026-11-08T00:00:01Z';
const accountingWriter='synthetic-accountability-writer';
function prepareAccountabilityFixture({changeAct=()=>{},changeRecord=()=>{},useClock=true,guarded=false,withSource=true}={}){
 const id='synthetic-accountability-decision';
 const payload=decision(id,[canonical('MANAGEMENT_LOG','synthetic-accountable-object')]);
 payload.occurred_at=accountingTime;
 payload.act_summary='Authorize the inventory correction for the synthetic stock record';
 const act={event_id:id,actor_ref:payload.actor_ref,scope_ref:payload.scope_ref,
  object_refs:structuredClone(payload.object_refs),occurred_at:accountingTime,act_summary:payload.act_summary};
 changeAct(act);
 const raw=Buffer.from(JSON.stringify(act)),subject_refs=[{subject_type:'EVENT',subject_ref:id}];
 const ref={system_of_record_ref:'synthetic-accountability-archive',artifact_ref:'synthetic-accountability-act',
  version:'v1',digest:digest(raw)};
 const registry={
  artifacts:[{...ref,subject_refs,content_base64:raw.toString('base64')}],
  governance_events:[{event_ref:id+':synthetic-act',subject_refs,evidence_refs:[ref]}]
 };
 payload.evidence_refs=[ref.artifact_ref];
 changeRecord(payload);
 const preconditions={authorized_audit_writer_refs:[accountingWriter]};
 if(withSource)preconditions.e_plus_registry=registry;
 const createFixture=guarded?createAccountableAuditWriterFixture:createAuditWriterFixture;
 const {state,writers}=createFixture(preconditions,[accountingWriter],useClock?[payload.recorded_at]:undefined);
 const seeded=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{identity:'synthetic-accountable-object',payload:{units_delta:2}}});
 assert.equal(seeded.code,'APPENDED');
 const operation={operation:'APPEND',log:'AUDIT_LOG',record:{identity:id,payload}};
 return {state:seeded.next_state,write:writers[accountingWriter],operation,registry,request:{event_id:id},priorRef:id+':synthetic-act'};
}

// Historical inspection still handles records incorporated without the material guard.
function accountabilityFixture(changeAct,changeRecord,useClock){
 const {state,write,operation,registry,request,priorRef}=prepareAccountabilityFixture({changeAct,changeRecord,useClock});
 const before=stable({state,operation,registry});
 const recorded=write(state,operation);
 assert.equal(recorded.code,'APPENDED');
 assert.equal(stable({state,operation,registry}),before);
 return {state:recorded.next_state,request,registry,priorRef,operation};
}

test('D035-prior-act-before-append',()=>{
 const {state,write,operation,registry,request,priorRef}=prepareAccountabilityFixture({guarded:true});
 const before=stable({state,operation,registry});
 const valid=write(state,operation);
 assert.equal(valid.code,'APPENDED');
 assert.equal(valid.accepted,true);
 assert.equal(valid.history_delta,1);
 assert.equal(valid.next_state.logs.AUDIT_LOG.length,1);
 assert.equal(stable(valid.next_state.logs.MANAGEMENT_LOG),stable(state.logs.MANAGEMENT_LOG));
 assert.equal(stable(valid.next_state.logs.SCHEMA_LOG),stable(state.logs.SCHEMA_LOG));
 const source=readBoundEvidenceMaterial(registry,priorRef,request.event_id);
 const checked=inspectAccountabilityRecord(valid.next_state,request);
 assert.equal(checked.attributed_act,source.material.act_summary);
 assert.equal(checked.act_evidence.artifact_digest,source.binding.artifact_digest);
 assert.equal(stable({state,operation,registry}),before);

 for(const [options,code] of [
  [{changeRecord:record=>record.act_summary+=' with a different scope'},'ACCOUNTABILITY_ACT_MATERIAL_MISMATCH'],
  [{withSource:false},'SYNTHETIC_ACT_UNRESOLVED'],
  [{changeAct:act=>act.event_id='foreign-act'},'SYNTHETIC_ACT_UNRESOLVED'],
  [{changeRecord:record=>record.evidence_refs=['other-artifact']},'ACCOUNTABILITY_ACT_EVIDENCE_UNBOUND']
 ]){
  const {state,write,operation,registry}=prepareAccountabilityFixture({guarded:true,...options});
  const snapshot=stable({state,operation,registry});
  const rejected=write(state,operation);
  assert.equal(rejected.code,code);
  assert.equal(rejected.accepted,false);
  assert.equal(rejected.history_delta,0);
  assert.equal(rejected.before_hash,historyHash(state));
  assert.equal(rejected.after_hash,rejected.before_hash);
  assert.equal(stable(rejected.next_state),stable(state));
  assert.equal(stable({state,operation,registry}),snapshot);
 }
 assertGovernanceHostile(write,state,operation);
 let reads=0;
 const hostile=structuredClone(operation);
 Object.defineProperty(hostile.record.payload,'act_summary',{enumerable:true,get(){reads++;return 'forged';}});
 assert.throws(()=>write(state,hostile),{message:'INVALID_OPERATION_DATA'});
 assert.equal(reads,0);
 assert.equal(stable({state,operation,registry}),before);
});

test('D014-profile-evidence',()=>{
 const good=accountabilityFixture();
 const snapshot=stable(good);
 const inspected=inspectAccountabilityRecord(good.state,good.request);
 const fixture=load('conformance/core-lite-v0.2/fixtures/accountability-record.cases.json').cases[0];
 assert.equal(stable(inspected),stable(fixture.instance));
 assert.equal(inspected.actor_ref,'opaque-actor');
 assert.notEqual(inspected.actor_ref,accountingWriter);
 assert.equal(inspected.object_refs[0].identity,'synthetic-accountable-object');
 assert.equal(inspected.attributed_act,good.operation.record.payload.act_summary);
 assert.equal(stable(good),snapshot);
 assert.ok(Object.isFrozen(inspected.act_evidence));
 assertGovernanceHostile(inspectAccountabilityRecord,good.state,good.request);
 for(const vary of [act=>act.actor_ref='different-actor',act=>act.event_id='different-act',
  act=>act.act_summary='Reject the inventory correction',act=>act.object_refs[0].identity='different-object']){
  const foreign=accountabilityFixture(vary,undefined,false);
  assert.ok(readBoundEvidenceMaterial(foreign.registry,foreign.priorRef,foreign.request.event_id));
  assert.notEqual(foreign.registry.artifacts[0].digest,good.registry.artifacts[0].digest);
  const before=stable(foreign);
  assert.throws(()=>inspectAccountabilityRecord(foreign.state,foreign.request),
   {message:'ACCOUNTABILITY_ACT_MATERIAL_MISMATCH'},'ACCOUNTABILITY_LINK_NOT_ENFORCED');
  assert.equal(stable(foreign),before);
 }
 const unbound=accountabilityFixture(undefined,record=>delete record.evidence_refs);
 assert.throws(()=>inspectAccountabilityRecord(unbound.state,unbound.request),{message:'ACCOUNTABILITY_ACT_EVIDENCE_UNBOUND'});
 const {state:omissionState,write,payload}=prepareQualifiedOmissionReferences();
 const omission=write(payload,omissionState);
 assert.equal(omission.code,'APPENDED');
 assert.throws(()=>inspectAccountabilityRecord(omission.next_state,{event_id:payload.event_id}),
  {message:'ACCOUNTABILITY_ACT_NOT_RECORDED'});
});

test('D014 accountability content, reference and view bind to one incorporated HUMAN_DECISION',()=>{
 const recorded=accountabilityFixture();
 const {state,request}=recorded;
 const payload=recorded.operation.record.payload;
 const content=rebuildAccountabilityRepresentation(state,{...request,representation:'CONTENT'});
 const reference=rebuildAccountabilityRepresentation(state,{...request,representation:'REFERENCE'});
 const derived=rebuildAccountabilityRepresentation(state,{...request,representation:'DERIVED_VIEW'});
 const carrier={origin_log:'AUDIT_LOG',identity:request.event_id};
 for(const outcome of [content,reference,derived]){
  assertReevaluationUnchanged(state,outcome,'ACCOUNTABILITY_MATERIAL_REBUILT',true);
  assert.equal(stable(outcome.view.carrier),stable(carrier));
  assert.equal(Object.isFrozen(outcome.view),true);
 }
 assert.equal(content.view.act_summary,payload.act_summary);
 assert.equal(derived.view.attributed_act,payload.act_summary);
 assert.equal(stable(reference.view.act_evidence),stable(derived.view.act_evidence));
 const artifact=readBoundEvidenceMaterial(recorded.registry,recorded.priorRef,request.event_id);
 assert.equal(reference.view.act_evidence.artifact_digest,artifact.binding.artifact_digest);
 const noLink=accountabilityFixture(undefined,record=>{delete record.evidence_refs;});
 for(const representation of ['REFERENCE','DERIVED_VIEW']){
  assertReevaluationUnchanged(noLink.state,rebuildAccountabilityRepresentation(noLink.state,{...request,representation}),
   'ACCOUNTABILITY_ACT_EVIDENCE_UNBOUND',false);
 }
 const changed=accountabilityFixture(act=>{act.actor_ref='foreign';},undefined,false);
 assertReevaluationUnchanged(changed.state,rebuildAccountabilityRepresentation(changed.state,{...request,representation:'DERIVED_VIEW'}),
  'ACCOUNTABILITY_ACT_MATERIAL_MISMATCH',false);
 assertReevaluationUnchanged(state,rebuildAccountabilityRepresentation(state,{event_id:'unrecorded',representation:'CONTENT'}),
  'ACCOUNTABILITY_ACT_NOT_RECORDED',false);
 assertGovernanceHostile(rebuildAccountabilityRepresentation,state,{...request,representation:'CONTENT'});
});

test('D111 compaction keeps independently verifiable incorporation order',()=>{
 const state=compactionHistory();
 const archive=captureLogCompaction(state,'MANAGEMENT_LOG');
 const changed=rewriteCompactImage(archive.image,body=>{body.records.reverse();});
 assertCompactionOutcome(state,archive.review(changed),'COMPACTION_REVIEW_ANCHOR_MISMATCH',false);
 assertCompactionOutcome(state,archive.restore(changed),'COMPACTION_HISTORY_MISMATCH',false);
 assertCompactionOutcome(state,archive.review(archive.image),'COMPACTION_REVIEW_VERIFIED',true);
 const restored=archive.restore(archive.image);
 assertCompactionOutcome(state,restored,'COMPACTION_RESTORED',true);
 assert.deepEqual(restored.next_state.logs.MANAGEMENT_LOG.map(record=>record.identity),
  state.logs.MANAGEMENT_LOG.map(record=>record.identity));
});

test('D117 compaction preserves live cross-log resolution with equal identity tokens',()=>{
 const {scenario}=materialEvidenceScenario('compaction-preserves-cross-log-decision-references');
 const [domain,schema,record]=scenario.steps;
 const domainState=applyOperation(createState(scenario.preconditions),domain.operation).next_state;
 const prepared=applyOperation(domainState,schema.operation).next_state;
 const recorded=applyOperation(prepared,record.operation,record.context);
 assert.equal(recorded.code,'APPENDED');
 const original=recorded.next_state;
 const audit=captureLogCompaction(original,'AUDIT_LOG');
 const rebind=rewriteCompactImage(audit.image,body=>{body.records[0].payload.object_refs[0].origin_log='SCHEMA_LOG';});
 assertCompactionOutcome(original,audit.restore(rebind),'COMPACTION_HISTORY_MISMATCH',false);
 const auditRestored=audit.restore(audit.image).next_state;
 const management=captureLogCompaction(auditRestored,'MANAGEMENT_LOG');
 const compacted=management.restore(management.image);
 assertCompactionOutcome(auditRestored,compacted,'COMPACTION_RESTORED',true);
 const review=inspectDecisionReview(compacted.next_state,{decision_ref:record.operation.record.identity});
 assert.equal(stable(Object.values(review.object_refs)),stable([{origin_log:'MANAGEMENT_LOG',identity:'shared-target'}]));
 assert.equal(stable(review),stable(inspectDecisionReview(original,{decision_ref:record.operation.record.identity})));
 const wrong={...review.object_refs[JSON.stringify(['MANAGEMENT_LOG','shared-target'])],ref_type:'CANONICAL',identity:'missing'};
 assertReevaluationUnchanged(compacted.next_state,applyOperation(compacted.next_state,{operation:'CHECK_OBJECT_REFS',object_refs:[wrong]}),
  'UNRESOLVED_REFERENCE',false);
});

function laterViewFixture(){
 const {state,scenario,invoke}=reevaluationFixture('reflect-later-evidence-in-rebuilt-omission-view');
 const omission=invoke(state,scenario.steps[0]).next_state;
 const updated=applyOperation(omission,scenario.steps[2].operation).next_state;
 const request={audit_cutoff:1,omission_event_id:'reevaluation-omission',resolution_evaluation_ref:'resolution-evaluation-v1'};
 return {omission,updated,request};
}

test('L023 views identify effective records, schemas and independent audit and evaluation cutoffs',()=>{
 const {updated,request}=laterViewFixture();
 const first=rebuildResolvedOmissionView(updated,request);
 assertReevaluationUnchanged(updated,first,'OMISSION_VIEW_RESOLVED',true);
 const {audit_history,replay_inputs,cutoffs}=first.view;
 const second=rebuildResolvedOmissionView(laterViewFixture().updated,request);
 assert.equal(stable(first.view),stable(second.view));
 assert.equal(audit_history.through_record_count,1);
 const [event]=updated.logs.AUDIT_LOG;
 assert.equal(stable(audit_history.records),stable([{identity:event.identity,digest:digestEvaluationData(event)}]));
 assert.equal(stable(cutoffs),stable([{source_ref:'MANAGEMENT_LOG',cutoff_ordinal:60}]));
 assert.equal(event.payload.assertion_boundary.cutoffs[0].cutoff_ordinal,40);
 assert.deepEqual(replay_inputs.records.map(item=>item.identity),
  updated.logs.MANAGEMENT_LOG.map(record=>record.identity));
 const [schema]=updated.logs.SCHEMA_LOG;
 assert.equal(stable(replay_inputs.schemas),stable([{
  identity:schema.identity,version:schema.payload.version,origin_log:'SCHEMA_LOG',digest:digestEvaluationData(schema)
 }]));
 assertReevaluationUnchanged(updated,verifyRebuiltOmissionView(updated,request,first.view),'OMISSION_VIEW_INPUTS_VERIFIED',true);
 for(const change of [
  view=>{view.replay_inputs.records.reverse();},
  view=>{view.replay_inputs.records[0].record_digest='0'.repeat(64);},
  view=>{view.replay_inputs.schemas[0].version='future';},
  view=>{view.audit_history.through_record_count=60;},
  view=>{view.cutoffs[0].cutoff_ordinal=1;},
  view=>{delete view.audit_history.records;}
 ]){
  const altered=structuredClone(first.view);change(altered);
  assertReevaluationUnchanged(updated,verifyRebuiltOmissionView(updated,request,altered),'OMISSION_VIEW_INPUTS_MISMATCH',false);
 }
 for(const audit_cutoff of [60,'1',1.5,null]){
  assertReevaluationUnchanged(updated,rebuildResolvedOmissionView(updated,{...request,audit_cutoff}),'OMISSION_VIEW_AUDIT_CUTOFF_INVALID',false);
 }
 const future=applyOperation(updated,{operation:'APPEND',log:'MANAGEMENT_LOG',record:{
  identity:'beyond-evaluation-cutoff',payload:{subject_ref:'subject-1',fields:{record_kind:'expected-kind'}}
 }}).next_state;
 assertReevaluationUnchanged(future,verifyRebuiltOmissionView(future,request,first.view),'OMISSION_VIEW_INPUTS_VERIFIED',true);
});

test('L024 resolved view binds exact evaluation and supporting evidence versions',()=>{
 const {updated,request}=laterViewFixture();
 const outcome=rebuildResolvedOmissionView(updated,request);
 assertReevaluationUnchanged(updated,outcome,'OMISSION_VIEW_RESOLVED',true);
 const evaluation=updated.preconditions.constitutive_evaluations.find(item=>item.evaluation_ref===request.resolution_evaluation_ref);
 const {proof}=updated.preconditions.e_minus_proofs.find(item=>item.evaluation_ref===evaluation.evaluation_ref);
 assert.equal(stable(outcome.view.evaluation_ref),stable({reference:evaluation.evaluation_ref,version:'v1',
  profile_version:evaluation.profile_version,input_digest:digestEvaluationData(evaluation),replay_digest:proof.replay_digest}));
 assert.equal(stable(outcome.view.supporting_evidence_refs),stable([{
  evidence_ref:proof.observation_ref,version:'v1',digest:proof.observation_digest
 }]));
 for(const change of [
  view=>{view.evaluation_ref.reference='evaluation-1';},
  view=>{view.evaluation_ref.version='v2';},
  view=>{view.evaluation_ref.input_digest='0'.repeat(64);},
  view=>{view.evaluation_ref.replay_digest='0'.repeat(64);},
  view=>{view.supporting_evidence_refs[0].evidence_ref='observation-1';},
  view=>{view.supporting_evidence_refs[0].version='v2';},
  view=>{view.supporting_evidence_refs[0].digest='0'.repeat(64);},
  view=>{view.supporting_evidence_refs.length=0;}
 ]){
  const altered=structuredClone(outcome.view);change(altered);
  assertReevaluationUnchanged(updated,verifyRebuiltOmissionView(updated,request,altered),'OMISSION_VIEW_INPUTS_MISMATCH',false);
 }
 for(const [resolution_evaluation_ref,code] of [
  ['resolution-evaluation-v2','RESOLUTION_EXPECTATION_VERSION_MISMATCH'],
  ['resolution-evaluation-missing-evidence','RESOLUTION_EVIDENCE_NOT_FOUND']
 ]){
  const result=rebuildResolvedOmissionView(updated,{...request,resolution_evaluation_ref});
  assertReevaluationUnchanged(updated,result,code,false);
  assert.equal(result.view,undefined);
 }
 let hits=0;
 const hostile={get evaluation_ref(){hits++;return outcome.view.evaluation_ref;}};
 for(const view of [hostile,new Proxy(outcome.view,{ownKeys(){hits++;return [];}})]){
  assert.throws(()=>verifyRebuiltOmissionView(updated,request,view),{message:'INVALID_OMISSION_VIEW_DATA'});
 }
 assert.equal(hits,0);
});

test('D113 voiding an omission keeps the original event and does not resolve it',()=>{
 const {omission,request}=laterViewFixture();
 const {scenario}=materialEvidenceScenario('void-omission-through-prior-human-decision');
 const invalid=scenario.steps.slice(1,6);
 for(const {operation,context,expected} of invalid){
  assertReevaluationUnchanged(omission,applyOperation(omission,operation,context),expected.code,false);
 }
 const {operation,context}=scenario.steps[6];
 const original=stable(omission.logs.AUDIT_LOG[0]),originalEvidence=stable(omission.preconditions.evidence_artifacts);
 const valid=applyOperation(omission,operation,context);
 assert.equal(valid.code,'APPENDED');
 assert.equal(valid.history_delta,1);
 const changed=valid.next_state;
 assert.equal(stable(changed.logs.AUDIT_LOG[0]),original);
 assert.equal(stable(changed.preconditions.evidence_artifacts),originalEvidence);
 const old=rebuildResolvedOmissionView(changed,{omission_event_id:request.omission_event_id,audit_cutoff:1});
 const current=rebuildResolvedOmissionView(changed,{omission_event_id:request.omission_event_id,audit_cutoff:2});
 assert.equal(old.view.resolution,'OPEN');
 assert.equal(old.view.voiding_decision_refs.length,0);
 assert.equal(current.view.resolution,'OPEN');
 assert.equal(stable(current.view.voiding_decision_refs),stable([{origin_log:'AUDIT_LOG',identity:'voiding-decision'}]));
 assertReevaluationUnchanged(changed,rebuildResolvedOmissionView(changed,{...request,audit_cutoff:2}),
  'D091_RESOLUTION_SOURCE_UNBOUND',false);
});

test('D116 standalone HUMAN_VERDICT is excluded and its profile field stays under HUMAN_DECISION',()=>{
 const {scenario}=materialEvidenceScenario('verdict-only-through-human-decision-carrier');
 const {steps}=scenario;
 const start=createState(scenario.preconditions);
 const state=applyOperation(start,steps[0].operation).next_state;
 for(const {operation,context,expected} of steps.slice(1,-1)){
  assertReevaluationUnchanged(state,applyOperation(state,operation,context),expected.code,false);
 }
 const last=steps.at(-1);
 assertReevaluationUnchanged(state,applyOperation(state,last.operation,{channel:'DIRECT'}),'AUDIT_WRITER_BYPASS',false);
 const result=applyOperation(state,last.operation,last.context);
 assert.equal(result.code,'APPENDED');
 assert.equal(result.history_delta,1);
 const [record]=result.next_state.logs.AUDIT_LOG;
 assert.equal(record.payload.event_type,'HUMAN_DECISION');
 assert.equal(record.payload.human_verdict,'CONFIRMED');
 assert.equal(result.next_state.logs.SCHEMA_LOG.length,0);
 assert.equal(result.next_state.logs.MANAGEMENT_LOG.length,1);
});
