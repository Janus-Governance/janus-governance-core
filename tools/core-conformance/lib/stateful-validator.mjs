import crypto from 'node:crypto';
import { types } from 'node:util';
import { digestEvaluationData,evaluateConstitutiveEMinus,replayConstitutiveEMinus } from './e-minus-evaluator.mjs';
import { evaluateConstitutiveEPlus } from './e-plus-evaluator.mjs';
import { readBoundEvidenceMaterial,verifyLaterOmissionMaterial } from './later-omission-support.mjs';
import { readStoredProfilePacket } from './canonical-storage-fixture.mjs';
import { captureCompactionReview,decodeCanonicalLog,encodeCanonicalLog } from './log-compaction.mjs';
import { bindReevaluationView,selectReevaluationWrite } from './reevaluation-view.mjs';
import { evaluateCanonicalOmission,resolveCanonicalScope,resolvesCanonicalOmission } from './canonical-omission-evidence.mjs';
import { selectSupportFlow,supportsOmissionClaim } from './governance-evidence-flow.mjs';

import { captureRecordRouting,checkRecordRouting } from './canonical-record-routing.mjs';

export const logNames=Object.freeze(['MANAGEMENT_LOG','SCHEMA_LOG','AUDIT_LOG']);
export const operationNames=Object.freeze(['APPEND','RESET','REPLACE','DELETE','CHECK_OBJECT_REFS','CHECK_E_PLUS_SUPPORT','CHECK_OMISSION_RESOLUTION','ORIGINATE_HUMAN_DECISION']);

const preconditionKeys=Object.freeze(['authorized_audit_writer_refs','reference_aliases','constitutive_evaluations','evidence_artifacts','e_plus_registry']);
const trustedStates=new WeakSet();
const governanceFlowOperations=new WeakSet();
const d091Profiles=new WeakMap();
const auditWriterProfiles=new WeakMap();
const recordRoutingProfiles=new WeakMap();
const d091SourceLog='MANAGEMENT_LOG';
const fail=code=>{throw new TypeError(code);};
const ownDescriptor=(value,key)=>Object.getOwnPropertyDescriptor(value,key);
const descriptorHasValue=descriptor=>ownDescriptor(descriptor,'value')!==undefined;
const descriptorValue=descriptor=>ownDescriptor(descriptor,'value')?.value;
const ownValue=(value,key,fallback=undefined)=>{const descriptor=ownDescriptor(value,key);return descriptor&&descriptorHasValue(descriptor)?descriptorValue(descriptor):fallback;};
const hasOwnData=(value,key)=>{const descriptor=ownDescriptor(value,key);return Boolean(descriptor&&descriptorHasValue(descriptor));};
function defineData(target,key,value){Object.defineProperty(target,key,{value,enumerable:true,writable:true,configurable:true});return target;}
function nullObject(entries=[]){const value=Object.create(null);for(const [key,entry] of entries)defineData(value,key,entry);return value;}
function normalizeData(value,code='INVALID_DATA',tracker={seen:new Set(),nodes:0},depth=0){
 if(depth>64)fail(code+'_DEPTH_LIMIT');tracker.nodes++;if(tracker.nodes>20000)fail(code+'_NODE_LIMIT');
 if(value===null||typeof value==='string'||typeof value==='boolean')return value;
 if(typeof value==='number'){if(Number.isFinite(value))return value;fail(code);}
 if(typeof value!=='object'||types.isProxy(value))fail(code);
 if(tracker.seen.has(value))fail(code);tracker.seen.add(value);
 const isArray=Array.isArray(value),prototype=Object.getPrototypeOf(value);
 if(isArray?prototype!==Array.prototype:prototype!==Object.prototype&&prototype!==null)fail(code);
 const descriptors=Object.getOwnPropertyDescriptors(value),keys=Reflect.ownKeys(descriptors),normalized=isArray?new Array(value.length):Object.create(null);
 if(isArray&&(!Number.isSafeInteger(value.length)||value.length<0))fail(code);
 for(const key of keys){
  if(isArray&&key==='length')continue;
  if(typeof key==='symbol')fail(code);
  const descriptor=ownValue(descriptors,key);if(!descriptor||!descriptorHasValue(descriptor)||ownDescriptor(descriptor,'get')!==undefined||ownDescriptor(descriptor,'set')!==undefined||ownValue(descriptor,'enumerable')!==true)fail(code);
  if(isArray&&(!/^(0|[1-9]\d*)$/.test(key)||Number(key)>=value.length))fail(code);
  defineData(normalized,key,normalizeData(descriptorValue(descriptor),code,tracker,depth+1));
 }
 if(isArray&&Object.keys(descriptors).filter(key=>key!=='length').length!==value.length)fail(code);
 tracker.seen.delete(value);return normalized;
}
const clone=value=>normalizeData(value);
function deepFreeze(value){if(value&&typeof value==='object'&&!Object.isFrozen(value)){const descriptors=Object.getOwnPropertyDescriptors(value);for(const key of Reflect.ownKeys(descriptors)){if(Array.isArray(value)&&key==='length')continue;const descriptor=ownValue(descriptors,key);if(descriptor&&descriptorHasValue(descriptor))deepFreeze(descriptorValue(descriptor));}Object.freeze(value);}return value;}
function serializeTrusted(value){
 if(value===null||typeof value==='string'||typeof value==='boolean'||typeof value==='number')return JSON.stringify(value);
 if(Array.isArray(value)){const serialized=[];for(let index=0;index<value.length;index++){const descriptor=ownDescriptor(value,String(index));if(!descriptor||!descriptorHasValue(descriptor))fail('INVALID_SERIALIZATION_DATA');serialized.push(serializeTrusted(descriptorValue(descriptor)));}return'['+serialized.join(',')+']';}
 const descriptors=Object.getOwnPropertyDescriptors(value),keys=Reflect.ownKeys(descriptors);if(keys.some(key=>typeof key==='symbol'))fail('INVALID_SERIALIZATION_DATA');keys.sort();const serialized=[];for(const key of keys){const descriptor=ownValue(descriptors,key);if(!descriptor||!descriptorHasValue(descriptor))fail('INVALID_SERIALIZATION_DATA');serialized.push(JSON.stringify(key)+':'+serializeTrusted(descriptorValue(descriptor)));}return'{'+serialized.join(',')+'}';
}
const stableTrusted=value=>serializeTrusted(value)+'\n';
export const stable=value=>stableTrusted(normalizeData(value,'INVALID_STABLE_DATA'));
function assertTrustedState(state){if((typeof state!=='object'&&typeof state!=='function')||state===null||types.isProxy(state)||!trustedStates.has(state))throw new TypeError('UNTRUSTED_STATE');}
function trustState(state,d091Profile,writerProfile,routingProfile){deepFreeze(state);trustedStates.add(state);if(d091Profile)d091Profiles.set(state,d091Profile);if(writerProfile)auditWriterProfiles.set(state,writerProfile);if(routingProfile)recordRoutingProfiles.set(state,routingProfile);return state;}
function trustedHash(state){assertTrustedState(state);if(!Object.isFrozen(state))throw new TypeError('UNTRUSTED_STATE');return crypto.createHash('sha256').update(stableTrusted(state),'utf8').digest('hex');}

function applyConstitutiveCase(evaluations,caseName){if(caseName===undefined)return evaluations;if(typeof caseName!=='string'||evaluations.length!==1)fail('INVALID_CONSTITUTIVE_FIXTURE_CASE');const input=evaluations[0],expectation=input.expectations?.[0],scope=input.scopes?.[0],source=scope?.sources?.[0],snapshotSource=input.snapshot?.sources?.[0];switch(caseName){case'EXPECTATION_NOT_FOUND':input.expectations=[];break;case'EXPECTATION_VERSION_NOT_FOUND':input.expectation_version='missing-version';break;case'EXPECTATION_UNRESOLVED':expectation.referenceable=false;break;case'EXPECTATION_AFTER_OBSERVATION':input.snapshot.predecessor_snapshot_refs=[];break;case'DUE_INDETERMINATE':expectation.due.kind='UNSUPPORTED_DUE_RULE';break;case'NOT_DUE':source.cutoff_ordinal=15;source.window.through_ordinal=15;break;case'SCOPE_INCOMPLETE':delete scope.subject_ref;break;case'PROCEDURE_NOT_FOUND':input.procedures=[];break;case'SCHEMA_INAPPLICABLE':input.schema_history=[];break;case'SNAPSHOT_INCOMPLETE':delete snapshotSource.complete_through_ordinal;break;case'DUE_SOURCE_INCOMPLETE':snapshotSource.complete_through_ordinal=source.cutoff_ordinal-1;break;case'PRESENT':snapshotSource.records.push(nullObject([['identity','matching-record'],['ordinal',30],['subject_ref',scope.subject_ref],['fields',clone(scope.filters)]]));break;default:fail('UNKNOWN_CONSTITUTIVE_FIXTURE_CASE');}return evaluations;}
export function createState(preconditions={}){const safe=normalizeData(preconditions,'INVALID_PRECONDITIONS_DATA');for(const forbidden of ['expectations','scopes','procedures','schema_contexts','observations','e_minus_proofs'])if(hasOwnData(safe,forbidden))fail('LEGACY_E_MINUS_ORACLE_INPUT_FORBIDDEN');const logs=nullObject(),normalizedPreconditions=nullObject();for(const name of logNames)defineData(logs,name,[]);for(const key of preconditionKeys)if(key!=='e_plus_registry'||hasOwnData(safe,key))defineData(normalizedPreconditions,key,clone(ownValue(safe,key,[])));const evaluations=applyConstitutiveCase(normalizedPreconditions.constitutive_evaluations,ownValue(safe,'constitutive_case'));if(!Array.isArray(evaluations))fail('INVALID_CONSTITUTIVE_EVALUATIONS');const proofs=[];for(const input of evaluations){const evaluated=evaluateConstitutiveEMinus(input),expected=evaluated.proof?.replay_digest??null,replay=expected?replayConstitutiveEMinus(input,expected):null;proofs.push(nullObject([['evaluation_ref',evaluated.evaluation_ref],['status',evaluated.status],['code',evaluated.code],['observation',evaluated.observation??null],['proof',evaluated.proof??null],['candidate',evaluated.candidate??null],['replay_verified',replay?.matches===true]]));}defineData(normalizedPreconditions,'e_minus_proofs',proofs);const state=nullObject([['logs',logs],['preconditions',normalizedPreconditions]]);return trustState(normalizeData(state,'INVALID_INTERNAL_STATE'));}
export const historyHash=state=>trustedHash(state);
function result(state,beforeHash,accepted,code,historyDelta){assertTrustedState(state);const nextState=trustState(clone(state),d091Profiles.get(state),auditWriterProfiles.get(state),recordRoutingProfiles.get(state));return{accepted,code,before_hash:beforeHash,after_hash:trustedHash(nextState),history_delta:historyDelta,next_state:nextState};}
const reject=(state,beforeHash,code)=>result(state,beforeHash,false,code,0);

function aliasRegistry(state){
 const aliases=state.preconditions?.reference_aliases;if(!Array.isArray(aliases))return{ok:false,code:'INVALID_ALIAS_REGISTRY'};const byAlias=new Map();
 for(const entry of aliases){if(!entry||typeof entry.alias!=='string'||!entry.alias.length||!entry.target||typeof entry.target!=='object')return{ok:false,code:'INVALID_ALIAS_REGISTRY'};if(byAlias.has(entry.alias))return{ok:false,code:'DUPLICATE_ALIAS_KEY'};byAlias.set(entry.alias,entry.target);}
 for(const [alias,target] of byAlias){
  if(target.ref_type==='ALIAS'){const seen=new Set([alias]);let cursor=target.alias;while(typeof cursor==='string'&&byAlias.has(cursor)){if(seen.has(cursor))return{ok:false,code:'ALIAS_CYCLE_FORBIDDEN'};seen.add(cursor);const next=byAlias.get(cursor);if(next.ref_type!=='ALIAS')break;cursor=next.alias;}return{ok:false,code:'ALIAS_CHAIN_FORBIDDEN'};}
  if(target.ref_type!=='CANONICAL'||!logNames.includes(target.origin_log)||typeof target.identity!=='string'||!target.identity.length)return{ok:false,code:'INVALID_ALIAS_TARGET'};
  if(logNames.some(log=>state.logs[log].some(record=>record.identity===alias)))return{ok:false,code:'ALIAS_SHADOWING_FORBIDDEN'};
 }
 return{ok:true,byAlias};
}
function canonicalizeRef(ref,registry){
 if(!ref||typeof ref!=='object')return{ok:false,code:'INVALID_OBJECT_REF'};
 if(ref.ref_type==='CANONICAL'){if(!logNames.includes(ref.origin_log)||typeof ref.identity!=='string'||!ref.identity.length)return{ok:false,code:'INVALID_OBJECT_REF'};return{ok:true,target:{origin_log:ref.origin_log,identity:ref.identity}};}
 if(ref.ref_type==='ALIAS'){if(typeof ref.alias!=='string'||!ref.alias.length)return{ok:false,code:'INVALID_OBJECT_REF'};const target=registry.byAlias.get(ref.alias);if(!target)return{ok:false,code:'ALIAS_NOT_FOUND'};return{ok:true,target:{origin_log:target.origin_log,identity:target.identity}};}
 return{ok:false,code:'INVALID_OBJECT_REF'};
}
function validateObjectRefs(state,refs,{selfLog=null,selfIdentity=null}={}){
 if(!Array.isArray(refs))return{ok:false,code:'OBJECT_REFS_NOT_ARRAY'};const registry=aliasRegistry(state);if(!registry.ok)return registry;const resolved=new Set(),targets=[];
 for(const ref of refs){const canonical=canonicalizeRef(ref,registry);if(!canonical.ok)return canonical;const{origin_log,identity}=canonical.target,key=`${origin_log}\u0000${identity}`;if(origin_log===selfLog&&identity===selfIdentity)return{ok:false,code:'SELF_REFERENCE'};if(resolved.has(key))return{ok:false,code:'DUPLICATE_TARGET'};resolved.add(key);const record=state.logs[origin_log].find(item=>item.identity===identity);if(!record)return{ok:false,code:'UNRESOLVED_REFERENCE'};targets.push({origin_log,identity,record});}
 return{ok:true,code:'REFERENCES_RESOLVED',targets};
}
// This read-only fixture projection consumes role material from a recorded synthetic decision.
export function inspectDecisionReview(state,request){
 assertTrustedState(state);
 request=normalizeData(request,'INVALID_DECISION_REVIEW_DATA');
 if(!request||Object.keys(request).length!==1||typeof request.decision_ref!=='string')fail('INVALID_DECISION_REVIEW_REQUEST');
 const decision=state.logs.AUDIT_LOG.find(record=>record.identity===request.decision_ref&&record.payload.event_type==='HUMAN_DECISION');
 if(!decision)fail('DECISION_REVIEW_NOT_RECORDED');
 const payload=decision.payload, resolved=validateObjectRefs(state,payload.object_refs,{selfLog:'AUDIT_LOG',selfIdentity:decision.identity});
 if(!resolved.ok)fail(resolved.code);
 const entries=resolved.targets.map(({origin_log,identity})=>[JSON.stringify([origin_log,identity]),{origin_log,identity}]);
 entries.sort(([a],[b])=>a<b?-1:a>b?1:0);
 const objects=Object.fromEntries(entries);
 const registry=state.preconditions.e_plus_registry;
 const evidence=(payload.evidence_refs??[]).map(ref=>{
  const links=registry?.governance_events?.filter(event=>event.evidence_refs.some(item=>item.artifact_ref===ref)&&
   event.subject_refs.some(subject=>subject.subject_type==='EVENT'&&subject.subject_ref===decision.identity));
  if(links?.length!==1)fail('DECISION_REVIEW_EVIDENCE_UNRESOLVED');
  const checked=evaluateConstitutiveEPlus({registry,governance_event_ref:links[0].event_ref,
   subject_type:'EVENT',subject_ref:decision.identity});
  if(checked.status!=='SUPPORTED'||checked.binding.artifact_ref!==ref)fail('DECISION_REVIEW_EVIDENCE_UNRESOLVED');
  return checked.binding;
 });
 const management=(payload.management_refs??[]).map(ref=>{
  const domain=state.logs.MANAGEMENT_LOG.find(record=>record.identity===ref);
  if(!domain||!Number.isSafeInteger(domain.payload.units_received))fail('DECISION_REVIEW_DOMAIN_UNRESOLVED');
  return {record_ref:domain.identity,units_received:domain.payload.units_received};
 });
 let interpretation=null;
 if(payload.schema_ref!==undefined){
  const schema=state.logs.SCHEMA_LOG.find(record=>record.identity===payload.schema_ref);
  const kind=schema?.payload.definition?.record_kind;
  if(!['string','number'].includes(kind))fail('DECISION_REVIEW_SCHEMA_UNRESOLVED');
  const matching=resolved.targets.filter(({record})=>typeof record.payload.fields?.record_kind===kind);
  interpretation={schema_ref:schema.identity,record_kind:kind,
   matching_object_refs:matching.map(({origin_log,identity})=>JSON.stringify([origin_log,identity])).sort()};
 }
 return deepFreeze(clone({object_refs:objects,evidence_refs:evidence,management_refs:management,schema_ref:interpretation}));
}
export function inspectAccountabilityRecord(state,request){
 assertTrustedState(state);
 request=normalizeData(request,'INVALID_ACCOUNTABILITY_REQUEST_DATA');
 if(!request||Object.keys(request).length!==1||typeof request.event_id!=='string')fail('INVALID_ACCOUNTABILITY_REQUEST');
 const entry=state.logs.AUDIT_LOG.find(record=>record.identity===request.event_id);
 if(!entry)fail('ACCOUNTABILITY_RECORD_NOT_FOUND');
 const payload=entry.payload;
 if(payload.event_type!=='HUMAN_DECISION')fail('ACCOUNTABILITY_ACT_NOT_RECORDED');
 const evidence=readBoundEvidenceMaterial(state.preconditions.e_plus_registry,entry.identity+':synthetic-act',entry.identity);
 const objects=validateAccountabilityMaterial(state,entry,evidence);
 return deepFreeze(clone({
  event_id:entry.identity, actor_ref:payload.actor_ref, scope_ref:payload.scope_ref, occurred_at:payload.occurred_at,
  object_refs:objects.map(({origin_log,identity})=>({origin_log,identity})),
  attributed_act:evidence.material.act_summary, act_evidence:evidence.binding
 }));
}
// Representations in this profile are read from the incorporated act carrier.
export function rebuildAccountabilityRepresentation(state,request){
 assertTrustedState(state);
 request=normalizeData(request,'INVALID_ACCOUNTABILITY_REQUEST_DATA');
 const before=trustedHash(state);
 if(!request||Object.keys(request).length!==2||typeof request.event_id!=='string'||
    !['CONTENT','REFERENCE','DERIVED_VIEW'].includes(request.representation)){
  return reject(state,before,'ACCOUNTABILITY_REPRESENTATION_INVALID');
 }
 const decision=state.logs.AUDIT_LOG.find(record=>record.identity===request.event_id&&record.payload.event_type==='HUMAN_DECISION');
 if(!decision)return reject(state,before,'ACCOUNTABILITY_ACT_NOT_RECORDED');
 const carrier={origin_log:'AUDIT_LOG',identity:decision.identity};
 const summary=decision.payload.act_summary;
 if(typeof summary!=='string'||!summary.length)return reject(state,before,'ACCOUNTABILITY_CONTENT_UNAVAILABLE');
 let material;
 if(request.representation==='CONTENT'){
  material={carrier,act_summary:summary};
 }else{
  try{
   const bound=inspectAccountabilityRecord(state,{event_id:decision.identity});
   material=request.representation==='REFERENCE'?{carrier,act_evidence:bound.act_evidence}:{carrier,...bound};
  }catch(error){
   return reject(state,before,error.message);
  }
 }
 return {...result(state,before,true,'ACCOUNTABILITY_MATERIAL_REBUILT',0),view:deepFreeze(clone(material))};
}

const canonicalTargetKeys = targets => targets.map(({origin_log,identity}) => JSON.stringify([origin_log,identity])).sort();

function validateAccountabilityMaterial(state,entry,evidence){
 const {payload}=entry;
 if(!evidence||!Array.isArray(payload.evidence_refs)||!payload.evidence_refs.includes(evidence.binding.artifact_ref)){
  fail('ACCOUNTABILITY_ACT_EVIDENCE_UNBOUND');
 }
 const act=evidence.material;
 const self={selfLog:'AUDIT_LOG',selfIdentity:entry.identity};
 const objects=validateObjectRefs(state,payload.object_refs,self);
 if(!objects.ok)fail(objects.code);
 const attributed=validateObjectRefs(state,act?.object_refs,self);
 if(act?.event_id!==entry.identity||act.actor_ref!==payload.actor_ref||act.scope_ref!==payload.scope_ref||
    act.occurred_at!==payload.occurred_at||!attributed.ok||!sameArray(canonicalTargetKeys(attributed.targets),canonicalTargetKeys(objects.targets))||
    typeof act.act_summary!=='string'||!act.act_summary.length||act.act_summary!==payload.act_summary){
  fail('ACCOUNTABILITY_ACT_MATERIAL_MISMATCH');
 }
 return objects.targets;
}
function humanDecisionShape(payload){if(!payload||typeof payload!=='object'||Array.isArray(payload))return false;const fields=['event_type','event_id','actor_ref','scope_ref','object_refs','occurred_at','recorded_at'];if(fields.some(field=>!hasOwnData(payload,field))||payload.event_type!=='HUMAN_DECISION'||typeof payload.event_id!=='string'||!payload.event_id.length||!Array.isArray(payload.object_refs)||!payload.object_refs.length||typeof payload.occurred_at!=='string'||typeof payload.recorded_at!=='string')return false;return payload.actor_ref!==null&&payload.scope_ref!==null;}
const preconditionOverrideKeys=Object.freeze([...preconditionKeys,'e_minus_proofs','expectations','scopes','procedures','schema_contexts','observations']);
const hasPreconditionOverride=value=>preconditionOverrideKeys.some(key=>hasOwnData(value,key));
const sameArray=(left,right)=>Array.isArray(left)&&Array.isArray(right)&&serializeTrusted(left)===serializeTrusted(right);
function resolveVersioned(registry,refKey,ref,version,{notFound,versionMismatch,ambiguous}){const referenced=registry.filter(item=>item?.[refKey]===ref);if(!referenced.length)return{ok:false,code:notFound};const matched=referenced.filter(item=>item.version===version);if(!matched.length)return{ok:false,code:versionMismatch};if(matched.length!==1)return{ok:false,code:ambiguous};return{ok:true,value:matched[0]};}
function validateOmission(state,payload){
 if(['occurred_at','search_executed_at'].some(field=>hasOwnData(payload,field)))return{ok:false,code:'OMISSION_EVENT_TIME_FIELD_FORBIDDEN'};
 const proofs=state.preconditions.e_minus_proofs,evidence=state.preconditions.evidence_artifacts;if(!Array.isArray(proofs)||!Array.isArray(evidence))return{ok:false,code:'INVALID_OMISSION_REGISTRY'};
 const matching=proofs.filter(item=>item?.evaluation_ref===payload.evaluation_ref);if(!matching.length)return{ok:false,code:'CONSTITUTIVE_EVALUATION_NOT_FOUND'};if(matching.length!==1)return{ok:false,code:'CONSTITUTIVE_EVALUATION_AMBIGUOUS'};const prepared=matching[0];
 if(prepared.status==='PRESENT')return{ok:false,code:'EXPECTATION_SATISFIED'};if(prepared.status==='NOT_DUE')return{ok:false,code:'EXPECTATION_NOT_DUE'};if(prepared.status!=='ABSENT'||!prepared.proof||!prepared.candidate)return{ok:false,code:prepared.code||'CONSTITUTIVE_EVALUATION_INDETERMINATE'};if(prepared.replay_verified!==true)return{ok:false,code:'REPLAY_DIGEST_MISMATCH'};
 const candidate=prepared.candidate;if(typeof payload.schema_ref!=='string'||!payload.schema_ref.length||typeof payload.recorded_at!=='string'||!payload.recorded_at.length)return{ok:false,code:'OMISSION_EVENT_SHAPE_INCOMPLETE'};
 for(const key of ['event_type','evaluation_ref','proof_ref','expectation_ref','expectation_version','scope_ref','scope_version','procedure_ref','procedure_version','schema_ref','observation_ref','replay_digest'])if(payload[key]!==candidate[key])return{ok:false,code:'OMISSION_EVENT_REFS_MISMATCH'};
 if(!Array.isArray(payload.evidence_refs)||!payload.evidence_refs.length)return{ok:false,code:'EVIDENCE_REFS_REQUIRED'};
 for(const ref of payload.evidence_refs){const resolved=resolveVersioned(evidence,'evidence_ref',ref?.evidence_ref,ref?.version,{notFound:'EVIDENCE_UNRESOLVED',versionMismatch:'EVIDENCE_VERSION_MISMATCH',ambiguous:'EVIDENCE_VERSION_AMBIGUOUS'});if(!resolved.ok)return resolved;const artifact=resolved.value;if(artifact.resolvable!==true)return{ok:false,code:'EVIDENCE_UNRESOLVED'};if(artifact.immutable!==true)return{ok:false,code:'EVIDENCE_NOT_IMMUTABLE'};if(artifact.digest!==ref.digest||artifact.digest!==prepared.proof.observation_digest)return{ok:false,code:'EVIDENCE_DIGEST_MISMATCH'};}
 if(!sameArray(payload.schema_context_refs,candidate.schema_context_refs)||!sameArray(payload.evidence_refs,candidate.evidence_refs))return{ok:false,code:'OMISSION_EVENT_REFS_MISMATCH'};
 if(serializeTrusted(payload.assertion_boundary)!==serializeTrusted(candidate.assertion_boundary))return{ok:false,code:'OMISSION_ASSERTION_OUTSIDE_SCOPE_CUTOFF'};
 return{ok:true,code:'OMISSION_CANDIDATE_VERIFIED'};
}
function uniqueBy(items,key,value,missing,ambiguous){const matches=Array.isArray(items)?items.filter(item=>item?.[key]===value):[];if(!matches.length)return{ok:false,code:missing};if(matches.length!==1)return{ok:false,code:ambiguous};return{ok:true,value:matches[0]};}
function resolutionMaterial(input){
 const expectation=uniqueBy(input.expectations,'expectation_ref',input.expectation_ref,'RESOLUTION_EXPECTATION_NOT_FOUND','RESOLUTION_EXPECTATION_AMBIGUOUS');if(!expectation.ok)return expectation;if(expectation.value.version!==input.expectation_version)return{ok:false,code:'RESOLUTION_EXPECTATION_VERSION_MISMATCH'};
 const scope=uniqueBy(input.scopes,'scope_ref',input.scope_ref,'RESOLUTION_SCOPE_NOT_FOUND','RESOLUTION_SCOPE_AMBIGUOUS');if(!scope.ok)return scope;if(scope.value.version!==input.scope_version)return{ok:false,code:'RESOLUTION_SCOPE_VERSION_MISMATCH'};
 const procedure=uniqueBy(input.procedures,'procedure_ref',scope.value.procedure_ref,'RESOLUTION_PROCEDURE_NOT_FOUND','RESOLUTION_PROCEDURE_AMBIGUOUS');if(!procedure.ok||procedure.value.version!==scope.value.procedure_version)return{ok:false,code:procedure.ok?'RESOLUTION_PROCEDURE_VERSION_MISMATCH':procedure.code};
 const priorRecords=[];for(const snapshot of input.prior_snapshots??[])for(const record of snapshot.expectation_records??[])if(record.expectation_ref===input.expectation_ref&&record.expectation_version===input.expectation_version)priorRecords.push({snapshot_ref:snapshot.snapshot_ref,snapshot_version:snapshot.version,snapshot_digest:snapshot.digest,record});if(priorRecords.length!==1)return{ok:false,code:priorRecords.length?'RESOLUTION_PRIOR_EXPECTATION_AMBIGUOUS':'RESOLUTION_PRIOR_EXPECTATION_NOT_FOUND'};
 const provenance=uniqueBy(input.provenance_artifacts,'provenance_ref',expectation.value.provenance_ref,'RESOLUTION_PROVENANCE_NOT_FOUND','RESOLUTION_PROVENANCE_AMBIGUOUS');if(!provenance.ok||provenance.value.version!==expectation.value.provenance_version)return{ok:false,code:provenance.ok?'RESOLUTION_PROVENANCE_VERSION_MISMATCH':provenance.code};
 const scopeMaterial=clone(scope.value);for(const source of scopeMaterial.sources??[]){delete source.cutoff_ordinal;if(source.window)delete source.window.through_ordinal;}
 const value={expectation_ref:input.expectation_ref,expectation_version:input.expectation_version,expectation:expectation.value,prior_expectation:priorRecords[0],provenance:provenance.value,scope:scopeMaterial,procedure:procedure.value,schema_history:input.schema_history};
 return{ok:true,value,digest:crypto.createHash('sha256').update(stableTrusted(value),'utf8').digest('hex')};
}
function resolutionLineage(initial,later){
 const initialScopes=initial.scopes?.find(item=>item?.scope_ref===initial.scope_ref&&item?.version===initial.scope_version)?.sources,laterScopes=later.scopes?.find(item=>item?.scope_ref===later.scope_ref&&item?.version===later.scope_version)?.sources,initialSources=initial.snapshot?.sources,laterSources=later.snapshot?.sources;
 if(!Array.isArray(initialScopes)||!Array.isArray(laterScopes)||!Array.isArray(initialSources)||!Array.isArray(laterSources))return{ok:false,code:'RESOLUTION_HISTORY_FORK'};
 const mapSources=items=>{const mapped=new Map();for(const item of items){if(typeof item?.source_ref!=='string'||mapped.has(item.source_ref))return null;mapped.set(item.source_ref,item);}return mapped;},initialScopeMap=mapSources(initialScopes),laterScopeMap=mapSources(laterScopes),initialSourceMap=mapSources(initialSources),laterSourceMap=mapSources(laterSources);
 if(!initialScopeMap||!laterScopeMap||!initialSourceMap||!laterSourceMap||initialScopeMap.size!==laterScopeMap.size||initialSourceMap.size!==laterSourceMap.size||initialScopeMap.size!==initialSourceMap.size)return{ok:false,code:'RESOLUTION_HISTORY_FORK'};
 const refs=[...initialScopeMap.keys()].sort();if(refs.some(ref=>!laterScopeMap.has(ref)||!initialSourceMap.has(ref)||!laterSourceMap.has(ref)))return{ok:false,code:'RESOLUTION_HISTORY_FORK'};
 for(const ref of refs){
  const before=initialSourceMap.get(ref),after=laterSourceMap.get(ref),beforeScope=initialScopeMap.get(ref),afterScope=laterScopeMap.get(ref);
  if(!Number.isSafeInteger(beforeScope.cutoff_ordinal)||!Number.isSafeInteger(afterScope.cutoff_ordinal)||afterScope.cutoff_ordinal<=beforeScope.cutoff_ordinal)return{ok:false,code:'RESOLUTION_CUTOFF_NOT_LATER'};
  if(!Array.isArray(before.records)||!Array.isArray(after.records)||after.records.length<before.records.length)return{ok:false,code:'RESOLUTION_HISTORY_DELETION'};
  for(let position=0;position<before.records.length;position++)if(serializeTrusted(before.records[position])!==serializeTrusted(after.records[position]))return{ok:false,code:'RESOLUTION_HISTORY_MUTATION'};
  const identities=new Set(),ordinals=new Set();let maximum=-Infinity;for(let position=0;position<after.records.length;position++){const record=after.records[position];if(typeof record?.identity!=='string'||!Number.isSafeInteger(record.ordinal))return{ok:false,code:'RESOLUTION_HISTORY_INVALID'};if(identities.has(record.identity)||ordinals.has(record.ordinal))return{ok:false,code:'RESOLUTION_HISTORY_REUSE'};identities.add(record.identity);ordinals.add(record.ordinal);if(position>=before.records.length&&(record.ordinal<=beforeScope.cutoff_ordinal||record.ordinal<=maximum))return{ok:false,code:'RESOLUTION_HISTORY_RETROACTIVE_INSERTION'};maximum=Math.max(maximum,record.ordinal);}
 }
 return{ok:true};
}
function validateOmissionResolution(state,operation){
 const events=state.logs.AUDIT_LOG.filter(record=>record.identity===operation.omission_event_id&&record.payload?.event_type==='OMISSION_DETECTED');if(!events.length)return{ok:false,code:'OMISSION_EVENT_NOT_FOUND'};if(events.length!==1)return{ok:false,code:'OMISSION_EVENT_AMBIGUOUS'};const event=events[0].payload;
 const initialProof=uniqueBy(state.preconditions.e_minus_proofs,'evaluation_ref',event.evaluation_ref,'INITIAL_EVALUATION_NOT_FOUND','INITIAL_EVALUATION_AMBIGUOUS');if(!initialProof.ok)return initialProof;const laterProof=uniqueBy(state.preconditions.e_minus_proofs,'evaluation_ref',operation.resolution_evaluation_ref,'RESOLUTION_EVALUATION_NOT_FOUND','RESOLUTION_EVALUATION_AMBIGUOUS');if(!laterProof.ok)return laterProof;
 if(initialProof.value.status!=='ABSENT'||!initialProof.value.proof||!initialProof.value.candidate||initialProof.value.replay_verified!==true)return{ok:false,code:'INITIAL_OMISSION_NOT_VERIFIED'};
 const resolved=laterProof.value;if(resolved.status!=='PRESENT'||!resolved.proof||!resolved.observation||resolved.replay_verified!==true)return{ok:false,code:'RESOLUTION_NOT_PRESENT'};
 const initialInput=uniqueBy(state.preconditions.constitutive_evaluations,'evaluation_ref',event.evaluation_ref,'INITIAL_INPUT_NOT_FOUND','INITIAL_INPUT_AMBIGUOUS'),laterInput=uniqueBy(state.preconditions.constitutive_evaluations,'evaluation_ref',operation.resolution_evaluation_ref,'RESOLUTION_INPUT_NOT_FOUND','RESOLUTION_INPUT_AMBIGUOUS');if(!initialInput.ok)return initialInput;if(!laterInput.ok)return laterInput;
 if(laterInput.value.expectation_ref!==event.expectation_ref||laterInput.value.expectation_version!==event.expectation_version)return{ok:false,code:'RESOLUTION_EXPECTATION_VERSION_MISMATCH'};
 const boundComponents=['expectation','prior_expectation','provenance','procedure','effective_schemas'];if(boundComponents.some(key=>typeof initialProof.value.proof.component_digests?.[key]!=='string'||initialProof.value.proof.component_digests[key]!==resolved.proof.component_digests?.[key]))return{ok:false,code:'RESOLUTION_EXPECTATION_MATERIAL_MISMATCH'};
 const initialInspected=initialProof.value.proof.inspected_records,laterInspected=resolved.proof.inspected_records;if(!Array.isArray(initialInspected)||!Array.isArray(laterInspected)||laterInspected.length<initialInspected.length||initialInspected.some((record,index)=>serializeTrusted(record)!==serializeTrusted(laterInspected[index])))return{ok:false,code:'RESOLUTION_PROOF_HISTORY_NOT_PREFIX'};
 const initialMaterial=resolutionMaterial(initialInput.value),laterMaterial=resolutionMaterial(laterInput.value);if(!initialMaterial.ok)return initialMaterial;if(!laterMaterial.ok)return laterMaterial;if(initialMaterial.digest!==laterMaterial.digest)return{ok:false,code:'RESOLUTION_EXPECTATION_MATERIAL_MISMATCH'};
 const lineage=resolutionLineage(initialInput.value,laterInput.value);if(!lineage.ok)return lineage;
 if(resolved.observation.observation_ref===initialProof.value.observation?.observation_ref)return{ok:false,code:'RESOLUTION_OBSERVATION_NOT_LATER'};
 const initialCutoffs=new Map(initialProof.value.proof.cutoffs.map(item=>[item.source_ref,item.cutoff_ordinal]));if(!resolved.proof.matches?.length||!resolved.proof.matches.every(item=>initialCutoffs.has(item.source_ref)&&item.ordinal>initialCutoffs.get(item.source_ref)))return{ok:false,code:'RESOLUTION_MATCH_NOT_AFTER_INITIAL_CUTOFF'};
 const evidence=state.preconditions.evidence_artifacts?.filter(item=>item?.evidence_ref===resolved.observation.observation_ref)??[];if(evidence.length!==1)return{ok:false,code:evidence.length?'RESOLUTION_EVIDENCE_AMBIGUOUS':'RESOLUTION_EVIDENCE_NOT_FOUND'};if(evidence[0].version!=='v1')return{ok:false,code:'RESOLUTION_EVIDENCE_VERSION_MISMATCH'};if(evidence[0].resolvable!==true||evidence[0].immutable!==true)return{ok:false,code:'RESOLUTION_EVIDENCE_NOT_GOVERNED'};if(evidence[0].digest!==resolved.proof.observation_digest)return{ok:false,code:'RESOLUTION_EVIDENCE_DIGEST_MISMATCH'};
 return{ok:true,code:'OMISSION_RESOLUTION_VERIFIED'};
}

// This adapter projects canonical append positions into the fixture's source-local
// ordinal space. The seed retains its original ordinals; later slots are test-only.
function d091SourceRecord(profile,record,index){
 if(typeof record.payload.subject_ref!=='string'||!record.payload.subject_ref.length||
    !record.payload.fields||typeof record.payload.fields!=='object'||Array.isArray(record.payload.fields))return null;
 const seed=profile.initial.snapshot.sources[0].records;
 const ordinal=seed[index]?.ordinal??seed.at(-1).ordinal+10*(index-seed.length+1);
 return {identity:record.identity,ordinal,subject_ref:record.payload.subject_ref,fields:clone(record.payload.fields)};
}

function evaluateD091Source(profile,input,history){
 const evaluation=clone(input);
 evaluation.snapshot.sources[0].records=history.map((record,index)=>d091SourceRecord(profile,record,index)).filter(Boolean);
 return evaluateConstitutiveEMinus(evaluation);
}

function d091SupersedesSatisfyingAction(profile,antecedent,history,candidate){
 if(antecedent.origin_log!=='AUDIT_LOG'||!profile.omissionPrefixes.has(antecedent.identity))return false;
 const projected=d091SourceRecord(profile,candidate,history.length);
 if(!projected)return false;
 const replay=evaluateD091Source(profile,profile.later,[...history,candidate]);
 return replay.status==='PRESENT'&&replay.proof.matches.some(match=>
  match.source_ref===d091SourceLog&&match.identity===projected.identity&&match.ordinal===projected.ordinal);
}

function d091ResolutionIsBound(state,profile,operation){
 const prefix=profile.omissionPrefixes.get(operation.omission_event_id);
 if(prefix===undefined||operation.resolution_evaluation_ref!==profile.later.evaluation_ref)return false;
 const history=state.logs[d091SourceLog], replay=evaluateD091Source(profile,profile.later,history);
 const expected=state.preconditions.e_minus_proofs.find(item=>item.evaluation_ref===operation.resolution_evaluation_ref);
 return replay.status==='PRESENT'&&replay.proof.replay_digest===expected.proof.replay_digest&&
  replay.proof.matches.every(match=>match.source_ref===d091SourceLog&&
   history.findIndex(record=>record.identity===match.identity)>=prefix);
}

// The fixture arranges the transport independently of operation and context data.
export function createAuditWriterFixture(preconditions,fixtureWriterRefs,incorporationTimes,priorVersion){
 return buildAuditWriterFixture(preconditions,fixtureWriterRefs,incorporationTimes,priorVersion,false);
}

// Only this fixture requires the prior act's material to match before append.
export function createAccountableAuditWriterFixture(preconditions,fixtureWriterRefs,incorporationTimes){
 if(incorporationTimes===undefined)fail('INVALID_INCORPORATION_CLOCK');
 return buildAuditWriterFixture(preconditions,fixtureWriterRefs,incorporationTimes,undefined,true);
}

function buildAuditWriterFixture(preconditions,fixtureWriterRefs,incorporationTimes,priorVersion,requireActMaterial){
 const state=createState(preconditions);
 const refs=normalizeData(fixtureWriterRefs,'INVALID_AUDIT_WRITER_FIXTURE_REFS');
 if(!Array.isArray(refs)||refs.some(ref=>typeof ref!=='string'||!ref.length)||new Set(refs).size!==refs.length)fail('INVALID_AUDIT_WRITER_FIXTURE_REFS');
 const times=incorporationTimes===undefined?null:normalizeData(incorporationTimes,'INVALID_INCORPORATION_CLOCK_DATA');
 if(times!==null&&(!Array.isArray(times)||!times.length||times.some(time=>!fixtureTime(time))))fail('INVALID_INCORPORATION_CLOCK');
 const target=priorVersion===undefined?null:normalizeData(priorVersion,'INVALID_CONSTITUTIVE_VERSION_FIXTURE');
 if(target&&(!target.decision_ref||!target.identity||!target.version||!target.definition))fail('INVALID_CONSTITUTIVE_VERSION_FIXTURE');
 const profile=deepFreeze({times,target,requireActMaterial});
 auditWriterProfiles.set(state,profile);
 const writers=Object.freeze(Object.fromEntries(refs.map(writer_ref=>[
  writer_ref,(current,operation)=>dispatchOperation(current,operation,{},profile,writer_ref)
 ])));
 return {state,writers};
}

const fixtureTime=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value);

function priorConstitutiveVersion(state,record,target){
 if(record.identity!==target.decision_ref)return 'CONSTITUTIVE_DECISION_UNBOUND';
 if(!Array.isArray(record.payload.object_refs)||record.payload.object_refs.length!==1)return 'CONSTITUTIVE_FIXTURE_REQUIRES_SINGLE_TARGET';
 const [ref]=record.payload.object_refs;
 const registry=aliasRegistry(state);
 if(!registry.ok)return registry.code;
 const resolved=canonicalizeRef(ref,registry);
 if(!resolved.ok)return resolved.code;
 const {origin_log,identity}=resolved.target;
 const prior=state.logs[origin_log].find(entry=>entry.identity===identity);
 if(!prior)return 'CONSTITUTIVE_TARGET_NOT_PRIOR';
 if(origin_log!=='SCHEMA_LOG'||typeof prior.payload.version!=='string'||
    !['string','number'].includes(prior.payload.definition?.record_kind))return 'CONSTITUTIVE_TARGET_NOT_VERSION';
 if(identity!==target.identity||prior.payload.version!==target.version||
    stableTrusted(prior.payload.definition)!==stableTrusted(target.definition))return 'CONSTITUTIVE_VERSION_MISMATCH';
 return null;
}

function resolveSyntheticActTime(state,record,act,decisionTargets){
 const {payload}=record;
 if(act?.event_id!==record.identity||act.actor_ref!==payload.actor_ref||act.scope_ref!==payload.scope_ref||
    !fixtureTime(act.occurred_at))return null;
 const attributed=validateObjectRefs(state,act.object_refs,{selfLog:'AUDIT_LOG',selfIdentity:record.identity});
 if(!attributed.ok||!sameArray(canonicalTargetKeys(attributed.targets),canonicalTargetKeys(decisionTargets)))return null;
 return act.occurred_at;
}

export function createTimedCanonicalSearchFixture(evaluation,clock){
 const input=deepFreeze(normalizeData(evaluation,'INVALID_TEMPORAL_SEARCH_DATA'));
 const source=deepFreeze(normalizeData(clock,'INVALID_TEMPORAL_SEARCH_CLOCK_DATA'));
 function observe(state){
  assertTrustedState(state);
  return deepFreeze(clone(evaluateCanonicalOmission(input,state.logs,source)));
 }
 function replay(state,candidate){
  candidate=normalizeData(candidate,'INVALID_TEMPORAL_OBSERVATION_DATA');
  const {artifact,code}=observe(state);
  if(!artifact)return {accepted:false,code};
  if(!candidate||typeof candidate.bytes!=='string')return {accepted:false,code:'TEMPORAL_OBSERVATION_UNBOUND'};
  let reported;
  try{reported=JSON.parse(candidate.bytes);}catch{return {accepted:false,code:'TEMPORAL_OBSERVATION_UNBOUND'};}
  if(reported?.search_executed_at!==JSON.parse(artifact.bytes).search_executed_at){
   return {accepted:false,code:'TEMPORAL_OBSERVATION_SEARCH_TIME_MISMATCH'};
  }
  return artifact.bytes===candidate.bytes&&artifact.digest===candidate.digest&&
   artifact.evidence_ref===candidate.evidence_ref&&artifact.version===candidate.version
   ?{accepted:true,code:'TEMPORAL_OBSERVATION_REPLAY_VERIFIED'}:{accepted:false,code:'TEMPORAL_OBSERVATION_UNBOUND'};
 }
 return Object.freeze({observe,replay});
}

export function applyOperation(state,operation,context={}){
 return dispatchOperation(state,operation,context);
}

function dispatchOperation(state,operation,context,writerRoute,routeWriterRef){
 assertTrustedState(state);
 const governanceFlow=governanceFlowOperations.has(operation);
 operation=normalizeData(operation,'INVALID_OPERATION_DATA');context=normalizeData(context,'INVALID_CONTEXT_DATA');
 const beforeHash=trustedHash(state);
 const d091Profile=d091Profiles.get(state),writerProfile=auditWriterProfiles.get(state);
 if(!operation||typeof operation!=='object'||!operationNames.includes(operation.operation))return reject(state,beforeHash,'INVALID_OPERATION');
 if(writerRoute&&(operation.operation!=='APPEND'||operation.log!=='AUDIT_LOG'))return reject(state,beforeHash,'INVALID_AUDIT_WRITER_OPERATION');
 if(operation.operation==='ORIGINATE_HUMAN_DECISION'){
  if(context.channel!=='AUDIT_WRITER')return reject(state,beforeHash,'AUDIT_WRITER_BYPASS');
  const writers=state.preconditions?.authorized_audit_writer_refs;if(typeof context.writer_ref!=='string'||!Array.isArray(writers)||!writers.includes(context.writer_ref))return reject(state,beforeHash,'AUDIT_WRITER_NOT_AUTHORIZED');
  if(!humanDecisionShape(operation.candidate))return reject(state,beforeHash,'INVALID_HUMAN_DECISION_SHAPE');
  return reject(state,beforeHash,'AUDIT_WRITER_HUMAN_ORIGINATION_FORBIDDEN');
 }
 if(['RESET','REPLACE','DELETE'].includes(operation.operation))return reject(state,beforeHash,'FORBIDDEN_MUTATION');
 if(operation.operation==='CHECK_OBJECT_REFS'){if(hasPreconditionOverride(operation))return reject(state,beforeHash,'OPERATION_PRECONDITION_OVERRIDE_FORBIDDEN');if(hasPreconditionOverride(context))return reject(state,beforeHash,'CONTEXT_PRECONDITION_OVERRIDE_FORBIDDEN');const checked=validateObjectRefs(state,operation.object_refs??[],{selfLog:operation.origin_log??null,selfIdentity:operation.identity??null});return checked.ok?result(state,beforeHash,true,checked.code,0):reject(state,beforeHash,checked.code);}
 if(operation.operation==='CHECK_E_PLUS_SUPPORT'){
  if(hasPreconditionOverride(operation))return reject(state,beforeHash,'OPERATION_PRECONDITION_OVERRIDE_FORBIDDEN');if(hasPreconditionOverride(context))return reject(state,beforeHash,'CONTEXT_PRECONDITION_OVERRIDE_FORBIDDEN');
  if(Object.keys(context).length)return reject(state,beforeHash,'E_PLUS_CONTEXT_FIELDS');
  const allowed=['governance_event_ref','operation','subject_ref','subject_type'];if(Object.keys(operation).some(key=>!allowed.includes(key))||allowed.some(key=>!hasOwnData(operation,key)))return reject(state,beforeHash,'E_PLUS_OPERATION_FIELDS');
  const evaluated=evaluateConstitutiveEPlus({registry:state.preconditions.e_plus_registry,governance_event_ref:operation.governance_event_ref,subject_type:operation.subject_type,subject_ref:operation.subject_ref});
  return evaluated.status==='SUPPORTED'?result(state,beforeHash,true,evaluated.code,0):reject(state,beforeHash,evaluated.code);
 }
 if(operation.operation==='CHECK_OMISSION_RESOLUTION'){
  if(hasPreconditionOverride(operation))return reject(state,beforeHash,'OPERATION_PRECONDITION_OVERRIDE_FORBIDDEN');if(hasPreconditionOverride(context))return reject(state,beforeHash,'CONTEXT_PRECONDITION_OVERRIDE_FORBIDDEN');if(Object.keys(context).length)return reject(state,beforeHash,'RESOLUTION_CONTEXT_FIELDS');
  const allowed=['omission_event_id','operation','resolution_evaluation_ref'];if(Object.keys(operation).some(key=>!allowed.includes(key))||allowed.some(key=>!hasOwnData(operation,key))||typeof operation.omission_event_id!=='string'||!operation.omission_event_id.length||typeof operation.resolution_evaluation_ref!=='string'||!operation.resolution_evaluation_ref.length)return reject(state,beforeHash,'RESOLUTION_OPERATION_FIELDS');
  const checked=validateOmissionResolution(state,operation);
  if(!checked.ok)return reject(state,beforeHash,checked.code);
  if(d091Profile&&!d091ResolutionIsBound(state,d091Profile,operation))return reject(state,beforeHash,'D091_RESOLUTION_SOURCE_UNBOUND');
  return result(state,beforeHash,true,checked.code,0);
 }
 const{log,record}=operation;if(!logNames.includes(log))return reject(state,beforeHash,'INVALID_LOG');
 if(!record||typeof record!=='object'||typeof record.identity!=='string'||!record.identity.length||!record.payload||typeof record.payload!=='object'||Array.isArray(record.payload))return reject(state,beforeHash,'INVALID_RECORD_WRAPPER');
 if(hasPreconditionOverride(operation))return reject(state,beforeHash,'OPERATION_PRECONDITION_OVERRIDE_FORBIDDEN');
 if(hasPreconditionOverride(context))return reject(state,beforeHash,'CONTEXT_PRECONDITION_OVERRIDE_FORBIDDEN');
 const routingProfile=recordRoutingProfiles.get(state);
 if(routingProfile){
  const code=checkRecordRouting(routingProfile,state.logs,log,record,serializeTrusted);
  if(code)return reject(state,beforeHash,code);
 }
 if(log==='AUDIT_LOG'){
  if(typeof record.payload.event_type!=='string'||!record.payload.event_type.length)return reject(state,beforeHash,'AUDIT_EVENT_TYPE_REQUIRED');
  if(typeof record.payload.event_id!=='string'||!record.payload.event_id.length)return reject(state,beforeHash,'AUDIT_EVENT_ID_REQUIRED');
  if(record.identity!==record.payload.event_id)return reject(state,beforeHash,'AUDIT_EVENT_IDENTITY_MISMATCH');
 }
 if(governanceFlow&&record.payload.event_type==='HUMAN_DECISION')return reject(state,beforeHash,'GOVERNANCE_FLOW_HUMAN_ORIGINATION_FORBIDDEN');
 const isHumanDecision=record.payload.event_type==='HUMAN_DECISION';
 const timedDecision=isHumanDecision&&writerProfile?.times!==null&&writerProfile?.times!==undefined;
 if(isHumanDecision&&!timedDecision&&!humanDecisionShape(record.payload))return reject(state,beforeHash,'INVALID_HUMAN_DECISION_SHAPE');
 if(isHumanDecision&&log!=='AUDIT_LOG')return reject(state,beforeHash,'HUMAN_DECISION_WRONG_LOG');
 if(record.payload.event_type==='OMISSION_DETECTED'&&log!=='AUDIT_LOG')return reject(state,beforeHash,'OMISSION_DETECTED_WRONG_LOG');
 if(record.payload.event_type==='HUMAN_VERDICT'&&log!=='AUDIT_LOG')return reject(state,beforeHash,'HUMAN_VERDICT_OUTSIDE_CANONICAL_INVENTORY');
 if(log==='AUDIT_LOG'){
  if(writerProfile?writerRoute!==writerProfile:writerRoute||context.channel!=='AUDIT_WRITER')return reject(state,beforeHash,'AUDIT_WRITER_BYPASS');
  const writerRef=writerProfile?routeWriterRef:context.writer_ref;
  const writers=state.preconditions?.authorized_audit_writer_refs;
  if(typeof writerRef!=='string'||!Array.isArray(writers)||!writers.includes(writerRef))return reject(state,beforeHash,'AUDIT_WRITER_NOT_AUTHORIZED');
  if (!isHumanDecision && record.payload.event_type !== 'OMISSION_DETECTED') {
   return reject(state, beforeHash, 'AUDIT_EVENT_TYPE_NOT_CANONICAL');
  }
 }
 if(record.payload.event_type==='OMISSION_DETECTED'){const checked=validateOmission(state,record.payload);if(!checked.ok)return reject(state,beforeHash,checked.code);}
 if(isHumanDecision&&writerProfile?.target){
  const code=priorConstitutiveVersion(state,record,writerProfile.target);
  if(code)return reject(state,beforeHash,code);
 }
 const self={selfLog:log,selfIdentity:record.identity};
 const objects=isHumanDecision?validateObjectRefs(state,record.payload.object_refs,self):null;
 if(objects&&!objects.ok)return reject(state,beforeHash,objects.code);
 if(['CORRECTION','SUPERSESSION','VOID'].includes(record.payload.kind)){
  if(!record.payload.antecedent_ref)return reject(state,beforeHash,'REVISION_REQUIRES_ANTECEDENT_REF');
  const antecedent=validateObjectRefs(state,[record.payload.antecedent_ref],self);
  if(!antecedent.ok)return reject(state,beforeHash,antecedent.code);
  const [target]=antecedent.targets;
  if(record.payload.kind==='VOID'&&target.origin_log==='AUDIT_LOG'&&target.record.payload.event_type==='OMISSION_DETECTED'){
   if(!isHumanDecision)return reject(state,beforeHash,'OMISSION_VOID_REQUIRES_HUMAN_DECISION');
   if(!objects.targets.some(item=>item.origin_log==='AUDIT_LOG'&&item.identity===target.identity)){
    return reject(state,beforeHash,'OMISSION_VOID_OBJECT_UNBOUND');
   }
  }
 }
 if(state.logs[log].some(item=>item.identity===record.identity))return reject(state,beforeHash,'IDENTITY_ALREADY_USED_IN_LOG');
 const registry=aliasRegistry(state);if(!registry.ok)return reject(state,beforeHash,registry.code);if(registry.byAlias.has(record.identity))return reject(state,beforeHash,'ALIAS_SHADOWING_FORBIDDEN');
 let nextD091Profile=d091Profile;
 if(d091Profile){
  const sourceHistory=state.logs[d091SourceLog];
  if(log===d091SourceLog&&record.payload.kind==='SUPERSESSION'){
   const {target}=canonicalizeRef(record.payload.antecedent_ref,registry);
   if(d091SupersedesSatisfyingAction(d091Profile,target,sourceHistory,record))return reject(state,beforeHash,'D091_SATISFYING_ACTION_NOT_SUPERSESSION');
  }
  if(record.payload.event_type==='OMISSION_DETECTED'&&record.payload.evaluation_ref===d091Profile.initial.evaluation_ref){
   const replay=evaluateD091Source(d091Profile,d091Profile.initial,sourceHistory);
   if(replay.status!=='ABSENT'||replay.proof.replay_digest!==record.payload.replay_digest)return reject(state,beforeHash,'D091_INITIAL_SOURCE_UNBOUND');
   const omissionPrefixes=new Map(d091Profile.omissionPrefixes);
   omissionPrefixes.set(record.identity,sourceHistory.length);
   nextD091Profile={...d091Profile,omissionPrefixes};
  }
 }
 if(timedDecision){
  let evidence,occurredAt;
  try{
   evidence=readBoundEvidenceMaterial(state.preconditions.e_plus_registry,record.identity+':synthetic-act',record.identity);
   occurredAt=resolveSyntheticActTime(state,record,evidence?.material,objects.targets);
  }catch{return reject(state,beforeHash,'SYNTHETIC_ACT_UNRESOLVED');}
  if(occurredAt===null)return reject(state,beforeHash,'SYNTHETIC_ACT_UNRESOLVED');
  if(hasOwnData(record.payload,'occurred_at')&&record.payload.occurred_at!==occurredAt){
   return reject(state,beforeHash,'SYNTHETIC_ACT_TIME_MISMATCH');
  }
  const recordedAt=writerProfile.times[state.logs.AUDIT_LOG.length];
  if(!recordedAt)return reject(state,beforeHash,'INCORPORATION_CLOCK_UNAVAILABLE');
  if(hasOwnData(record.payload,'recorded_at')&&record.payload.recorded_at!==recordedAt){
   return reject(state,beforeHash,'INCORPORATION_TIME_MISMATCH');
  }
  record.payload.occurred_at=occurredAt;
  record.payload.recorded_at=recordedAt;
  if(!humanDecisionShape(record.payload))return reject(state,beforeHash,'INVALID_HUMAN_DECISION_SHAPE');
  if(writerProfile.requireActMaterial){
   try{validateAccountabilityMaterial(state,record,evidence);}
   catch(error){return reject(state,beforeHash,error.message);}
  }
 }
 const nextState=clone(state);nextState.logs[log].push(clone(record));trustState(nextState,nextD091Profile,writerProfile,routingProfile);return{accepted:true,code:'APPENDED',before_hash:beforeHash,after_hash:trustedHash(nextState),history_delta:1,next_state:nextState};
}

function mergeData(left,right){const merged=Object.create(null);for(const source of [left,right]){const descriptors=Object.getOwnPropertyDescriptors(source);for(const key of Reflect.ownKeys(descriptors)){const descriptor=ownValue(descriptors,key);if(typeof key==='symbol'||!descriptor||!descriptorHasValue(descriptor))fail('INVALID_MERGE_DATA');defineData(merged,key,clone(descriptorValue(descriptor)));}}return merged;}
function materializeOperation(operation,foundationEvent,state){if(operation?.omission_event_profile!=='QUALIFIED_E_MINUS_V1')return clone(operation);const overrides=ownValue(operation,'payload_overrides',Object.create(null)),evaluationRef=ownValue(overrides,'evaluation_ref',ownValue(foundationEvent,'evaluation_ref')),prepared=state.preconditions.e_minus_proofs.find(item=>item?.evaluation_ref===evaluationRef),derived=prepared?.candidate??Object.create(null),payload=mergeData(mergeData(derived,foundationEvent),overrides),identity=operation.identity;defineData(payload,'event_id',identity);const materialized=nullObject([['operation','APPEND'],['log',operation.log],['record',nullObject([['identity',identity],['payload',payload]])]]);governanceFlowOperations.add(materialized);return materialized;}
// Bind fixtures representing independently registered versions. Evaluation never rewrites these anchors.
function bindFixtureExpectation(input){
 const prior=input.prior_snapshots[0],record=prior.expectation_records[0];
 record.expectation_material_digest=digestEvaluationData(input.expectations[0]);
 prior.digest=digestEvaluationData({snapshot_ref:prior.snapshot_ref,version:prior.version,expectation_records:prior.expectation_records});
 input.snapshot.predecessor_snapshot_refs[0].digest=prior.digest;
}
export function buildResolutionFixturePreconditions(foundation){
 const prepared=clone(foundation),initial=prepared.constitutive_evaluations[0];initial.schema_history[0].applicable_through_ordinal=100;initial.schema_history[0].digest=digestEvaluationData(nullObject([['schema_context_ref',initial.schema_history[0].schema_context_ref],['version',initial.schema_history[0].version],['source_ref',initial.schema_history[0].source_ref],['applicable_from_ordinal',initial.schema_history[0].applicable_from_ordinal],['applicable_through_ordinal',initial.schema_history[0].applicable_through_ordinal]]));initial.snapshot.sources[0].records[1].subject_ref='other-subject';
 const initialResult=evaluateConstitutiveEMinus(initial);prepared.evidence_artifacts[0].digest=initialResult.proof.observation_digest;
 const later=clone(initial);later.evaluation_ref='resolution-evaluation-v1';later.observation_ref='resolution-observation-v1';later.snapshot.snapshot_ref='snapshot-resolution-v1';later.snapshot.sources[0].complete_through_ordinal=70;later.scopes[0].sources[0].cutoff_ordinal=60;later.scopes[0].sources[0].window.through_ordinal=60;later.snapshot.sources[0].records.push(nullObject([['identity','resolution-match-v1'],['ordinal',55],['subject_ref','subject-1'],['fields',nullObject([['record_kind','expected-kind']])]]));
 const otherVersion=clone(later);otherVersion.evaluation_ref='resolution-evaluation-v2';otherVersion.observation_ref='resolution-observation-v2';otherVersion.expectation_version='v2';otherVersion.expectations[0].version='v2';otherVersion.prior_snapshots[0].expectation_records[0].expectation_version='v2';bindFixtureExpectation(otherVersion);
 const materialMutation=clone(later);materialMutation.evaluation_ref='resolution-evaluation-material-mutant';materialMutation.observation_ref='resolution-observation-material-mutant';materialMutation.expectations[0].due.ordinal=21;bindFixtureExpectation(materialMutation);
 const equalCutoff=clone(initial);equalCutoff.evaluation_ref='resolution-evaluation-equal-cutoff';equalCutoff.observation_ref='resolution-observation-equal-cutoff';equalCutoff.snapshot.snapshot_ref='snapshot-resolution-equal-cutoff';equalCutoff.snapshot.sources[0].records.push(nullObject([['identity','retroactive-resolution-match'],['ordinal',30],['subject_ref','subject-1'],['fields',nullObject([['record_kind','expected-kind']])]]));
 const missingEvidence=clone(later);missingEvidence.evaluation_ref='resolution-evaluation-missing-evidence';missingEvidence.observation_ref='resolution-observation-missing-evidence';
 prepared.constitutive_evaluations=[initial,later,otherVersion,materialMutation,equalCutoff,missingEvidence];for(const input of prepared.constitutive_evaluations.slice(1)){const evaluated=evaluateConstitutiveEMinus(input);if(evaluated.proof&&input!==missingEvidence)prepared.evidence_artifacts.push(nullObject([['evidence_ref',input.observation_ref],['version','v1'],['resolvable',true],['immutable',true],['artifact_class','CONSTITUTIVE_OBSERVATION'],['digest',evaluated.proof.observation_digest]]));}return prepared;
}
export function createD091FixtureState(foundation){
 const prepared=buildResolutionFixturePreconditions(normalizeData(foundation,'INVALID_FOUNDATION_PRECONDITIONS_DATA'));
 let state=createState(prepared);
 const [initial,later]=state.preconditions.constitutive_evaluations;
 for(const input of [initial,later]){
  if(input.snapshot.sources.length!==1||input.snapshot.sources[0].source_ref!==d091SourceLog)fail('D091_FIXTURE_SOURCE');
 }
 for(const record of initial.snapshot.sources[0].records){
  const appended=applyOperation(state,{operation:'APPEND',log:d091SourceLog,record:{
   identity:record.identity,payload:{subject_ref:record.subject_ref,fields:record.fields}
  }});
  if(!appended.accepted)fail('D091_FIXTURE_SEED');
  state=appended.next_state;
 }
 // Capture the schema context through the canonical schema log in this profile.
 for(const schema of initial.schema_history){
  const appended=applyOperation(state,{operation:'APPEND',log:'SCHEMA_LOG',record:{
   identity:schema.schema_context_ref,payload:schema
  }});
  if(!appended.accepted)fail('D091_FIXTURE_SCHEMA_SEED');
  state=appended.next_state;
 }
 d091Profiles.set(state,{initial,later,omissionPrefixes:new Map()});
 return state;
}
// This fixture pins the producing state and receiver-side route capabilities before
// the write. A carrier digest alone never authenticates what was read back.
export function captureCanonicalStorageFixture(state){
 assertTrustedState(state);
 const bytes=stableTrusted(state),anchored=trustedHash(state);
 const packet=Object.freeze({bytes,digest:anchored});
 function storeAndRestore(candidate){
  candidate=normalizeData(candidate,'INVALID_STORAGE_PACKET_DATA');
  if(!candidate||Object.keys(candidate).length!==2||typeof candidate.bytes!=='string'||
     typeof candidate.digest!=='string')return reject(state,anchored,'STORAGE_PACKET_INVALID');
  const stored=readStoredProfilePacket(JSON.stringify(candidate));
  const receivedHash=crypto.createHash('sha256').update(stored.bytes,'utf8').digest('hex');
  if(receivedHash!==stored.digest)return reject(state,anchored,'STORAGE_DIGEST_MISMATCH');
  if(receivedHash!==anchored)return reject(state,anchored,'STORAGE_ANCHOR_MISMATCH');
  const decoded=normalizeData(JSON.parse(stored.bytes),'INVALID_STORAGE_STATE_DATA');
  const restored=trustState(decoded,d091Profiles.get(state),auditWriterProfiles.get(state),recordRoutingProfiles.get(state));
  return {accepted:true,code:'STORAGE_PROFILE_RESTORED',before_hash:anchored,after_hash:trustedHash(restored),
   history_delta:0,next_state:restored};
 }
 return Object.freeze({packet,storeAndRestore});
}

function runStorageFixture(state,variant){
 const capture=captureCanonicalStorageFixture(state);
 if(variant==='restore')return capture.storeAndRestore(capture.packet);
 if(variant!=='reorder')fail('INVALID_STORAGE_SCENARIO');
 const exchanged=JSON.parse(capture.packet.bytes);
 exchanged.logs.MANAGEMENT_LOG.reverse();
 const bytes=stable(exchanged);
 const digest=crypto.createHash('sha256').update(bytes,'utf8').digest('hex');
 return capture.storeAndRestore({bytes,digest});
}

// The capture precedes transport of the compact image. The reviewer retains
// only a digest from the trusted history, independent of any offered bytes.
export function captureLogCompaction(state,log){
 assertTrustedState(state);
 if(!logNames.includes(log))fail('INVALID_COMPACTION_LOG');
 const before=trustedHash(state);
 const original=state.logs[log];
 const canonical=stableTrusted({log,records:original});
 const image=encodeCanonicalLog(canonical);
 const verify=captureCompactionReview(canonical);
 function review(candidate){
  if(typeof candidate!=='string')fail('INVALID_COMPACTION_DATA');
  try{
   return verify(candidate)?result(state,before,true,'COMPACTION_REVIEW_VERIFIED',0):
    reject(state,before,'COMPACTION_REVIEW_ANCHOR_MISMATCH');
  }catch{
   return reject(state,before,'COMPACTION_IMAGE_INVALID');
  }
 }
 function restore(candidate){
  if(typeof candidate!=='string')fail('INVALID_COMPACTION_DATA');
  let decoded;
  try{decoded=normalizeData(JSON.parse(decodeCanonicalLog(candidate)),'INVALID_COMPACTION_DATA');}
  catch{return reject(state,before,'COMPACTION_IMAGE_INVALID');}
  if(!decoded||decoded.log!==log||!Array.isArray(decoded.records))return reject(state,before,'COMPACTION_IMAGE_INVALID');
  if(decoded.records.some(record=>typeof record?.identity!=='string'||!record.identity))return reject(state,before,'COMPACTION_IMAGE_INVALID');
  const ids=records=>records.map(record=>record.identity).sort();
  if(!sameArray(ids(decoded.records),ids(original)))return reject(state,before,'COMPACTION_IDENTITY_MISMATCH');
  if(stableTrusted(decoded)!==canonical)return reject(state,before,'COMPACTION_HISTORY_MISMATCH');
  const next=clone(state);
  next.logs[log]=decoded.records;
  const nextState=trustState(next,d091Profiles.get(state),auditWriterProfiles.get(state),recordRoutingProfiles.get(state));
  return {accepted:true,code:'COMPACTION_RESTORED',before_hash:before,after_hash:trustedHash(nextState),history_delta:0,next_state:nextState};
 }
 return Object.freeze({image,review,restore});
}

function runCompactionFixture(state,operation){
 const capture=captureLogCompaction(state,operation.log);
 let image=capture.image;
 if(operation.mutation){
  const decoded=JSON.parse(decodeCanonicalLog(image));
  switch(operation.mutation){
   case 'RENAME_IDENTITY':decoded.records[0].identity='replacement-identity';break;
   case 'REVERSE_ORDER':decoded.records.reverse();break;
   case 'ALTER_PAYLOAD':decoded.records[0].payload={material:'different'};break;
   case 'ALTER_DECISION_REFERENCE':decoded.records[0].payload.object_refs[0].origin_log='SCHEMA_LOG';break;
   default:fail('UNKNOWN_COMPACTION_FIXTURE_MUTATION');
  }
  image=encodeCanonicalLog(stable(decoded));
 }
 if(operation.compaction_fixture==='RESTORE')return capture.restore(image);
 if(operation.compaction_fixture==='REVIEW')return capture.review(image);
 fail('UNKNOWN_COMPACTION_FIXTURE_ACTION');
}

export function reevaluateOmissionFixture(state,request,context={}){
 assertTrustedState(state);
 request=normalizeData(request,'INVALID_REEVALUATION_DATA');
 context=normalizeData(context,'INVALID_CONTEXT_DATA');
 const before=trustedHash(state),profile=d091Profiles.get(state);
 if(!profile)return reject(state,before,'REEVALUATION_FIXTURE_REQUIRED');
 if(!request||typeof request.evaluation_ref!=='string'||Object.keys(request).some(key=>!['evaluation_ref','write'].includes(key)))return reject(state,before,'REEVALUATION_REQUEST_INVALID');
 const input=[profile.initial,profile.later].find(item=>item.evaluation_ref===request.evaluation_ref);
 if(!input)return reject(state,before,'REEVALUATION_INPUT_NOT_FOUND');
 const replay=evaluateD091Source(profile,input,state.logs[d091SourceLog]);
 const expected=state.preconditions.e_minus_proofs.find(item=>item.evaluation_ref===request.evaluation_ref);
 const binding=bindReevaluationView(replay,expected?.proof,state.preconditions.evidence_artifacts);
 if(!binding.view)return reject(state,before,binding.code);
 const selected=selectReevaluationWrite(request.write,replay.candidate);
 if(selected.code==='REEVALUATION_VIEW_DERIVED'){
  const view=deepFreeze({...binding.view,scope_ref:input.scope_ref,scope_version:input.scope_version});
  return {...result(state,before,true,selected.code,0),view};
 }
 if(!selected.operation)return reject(state,before,selected.code);
 governanceFlowOperations.add(selected.operation);
 return applyOperation(state,selected.operation,context);
}

// The foundation supplies the expectation and cutoff. The fixture inserts its
// schema and domain records into the named logs before starting evaluation.
export function createCanonicalOmissionFixture(foundation,fixture,variant){
 foundation=normalizeData(foundation,'INVALID_FOUNDATION_PRECONDITIONS_DATA');
 fixture=normalizeData(fixture,'INVALID_CANONICAL_OMISSION_FIXTURE');
 const seed=initial=>{
  let state=initial;
  for(const item of fixture.records){
   const op={operation:'APPEND',log:item.log,record:clone(item.record)};
   if(variant==='PRESENT'&&op.record.identity==='second-considered'){
    op.record.payload.subject_ref='subject-1';
    op.record.payload.fields.record_kind='expected-kind';
   }
   if(variant==='WRONG_SCHEMA_LOG'&&op.log==='SCHEMA_LOG')op.log='MANAGEMENT_LOG';
   if(variant==='INVALID_RECORD'&&op.record.identity==='second-considered')op.record.payload.fields.record_kind=25;
   const out=applyOperation(state,op);
   if(!out.accepted)fail('CANONICAL_OMISSION_FIXTURE_SEED');
   state=out.next_state;
  }
  return state;
 };
 const captured=seed(createState());
 const evaluationInput=foundation.constitutive_evaluations[0];
 let materialFailure;
 if(fixture.provenance_document){
  const material=JSON.parse(fixture.provenance_document);
  const expectation=evaluationInput.expectations[0],scope=resolveCanonicalScope(evaluationInput);
  const source=evaluationInput.provenance_artifacts.find(item=>item.provenance_ref===expectation?.provenance_ref&&item.version===expectation?.provenance_version);
  if(source&&scope){
   if(material.provenance_ref!==source.provenance_ref||material.version!==source.version||
    material.expectation_ref!==expectation.expectation_ref||material.expectation_version!==expectation.version||
    material.subject_ref!==scope.subject_ref||stableTrusted(material.filters)!==stableTrusted(scope.filters)){
    materialFailure={code:'CANONICAL_POLICY_MATERIAL_MISMATCH'};
   }else source.digest=digestEvaluationData(material);
  }
 }
 const evaluated=materialFailure??evaluateCanonicalOmission(evaluationInput,captured.logs);
 const observed=deepFreeze(clone({code:evaluated.code,result:evaluated.result??null,artifact:evaluated.artifact??null}));
 if(!evaluated.artifact)return Object.freeze({state:captured,observed,record(current,request){
  assertTrustedState(current);
  normalizeData(request,'INVALID_CANONICAL_OMISSION_REQUEST');
  return reject(current,trustedHash(current),evaluated.code);
 }});
 const artifact=evaluated.artifact;
 const registered=JSON.parse(artifact.bytes);
 if(digestEvaluationData(registered)!==artifact.digest)fail('CANONICAL_OMISSION_ARTIFACT_DIGEST');
 const foreignInput={...foundation.constitutive_evaluations[0],evaluation_ref:'other-evaluation',observation_ref:'other-recorded-observation'};
 const foreign=evaluateCanonicalOmission(foreignInput,captured.logs).artifact;
 if(!foreign)fail('CANONICAL_OMISSION_FOREIGN_FIXTURE');
 const archive=deepFreeze(clone([artifact,foreign]));
 const artifacts=archive.map(({evidence_ref,version,digest})=>({evidence_ref,version,digest,resolvable:true,immutable:true,artifact_class:'CONSTITUTIVE_OBSERVATION'}));
 const writerFixture=createAuditWriterFixture({
  ...foundation,constitutive_evaluations:[evaluated.evaluation],evidence_artifacts:artifacts
 },['writer-tech-1']);
 const state=seed(writerFixture.state);
 const {candidate,proof}=evaluated.result;
 function record(current,request){
  assertTrustedState(current);
  request=normalizeData(request,'INVALID_CANONICAL_OMISSION_REQUEST');
  const before=trustedHash(current);
  if(!request||!resolvesCanonicalOmission(archive,proof,candidate,request))return reject(current,before,'CANONICAL_OMISSION_EVIDENCE_UNBOUND');
  const replay=evaluateCanonicalOmission(foundation.constitutive_evaluations[0],current.logs);
  if(replay.artifact?.digest!==artifact.digest)return reject(current,before,'CANONICAL_OMISSION_REPLAY_MISMATCH');
  const operation={operation:'APPEND',log:'AUDIT_LOG',record:{
   identity:request.identity,payload:{...candidate,event_id:request.identity,recorded_at:request.recorded_at}
  }};
  return writerFixture.writers['writer-tech-1'](current,operation);
 }
 function support(current,request){
  assertTrustedState(current);
  request=normalizeData(request,'INVALID_GOVERNANCE_SUPPORT_REQUEST');
  const before=trustedHash(current),kind=selectSupportFlow(request);
  if(kind==='E_PLUS')return applyOperation(current,{operation:'CHECK_E_PLUS_SUPPORT',
   subject_type:'CLAIM',subject_ref:request.subject_ref,governance_event_ref:request.governance_event_ref});
  if(kind!=='E_MINUS')return reject(current,before,'GOVERNANCE_SUPPORT_ROUTE_INVALID');
  const claim=fixture.claims?.find(item=>item.ref===request.claim_ref);
  const replay=evaluateCanonicalOmission(foundation.constitutive_evaluations[0],current.logs);
  if(replay.artifact?.digest!==artifact.digest||
     !supportsOmissionClaim(claim,evaluated.evaluation,replay.result?.observation,replay.artifact)){
   return reject(current,before,'E_MINUS_CLAIM_NOT_SUPPORTED');
  }
  return result(current,before,true,'E_MINUS_CLAIM_SUPPORTED',0);
 }
 return Object.freeze({state,observed,record,support,foreign:Object.freeze({evidence_ref:foreign.evidence_ref,version:foreign.version,digest:foreign.digest})});
}

// Audit cutoffs are incorporated record counts in this fixture. Evaluation cutoffs
// are source-local ordinals taken from the replayed evaluation, in a separate space.
export function rebuildResolvedOmissionView(state,request){
 assertTrustedState(state);
 request=normalizeData(request,'INVALID_OMISSION_VIEW_REQUEST');
 const before=trustedHash(state), audit=state.logs.AUDIT_LOG;
 if(!request||typeof request.omission_event_id!=='string'||
  Object.keys(request).some(key=>!['omission_event_id','resolution_evaluation_ref','audit_cutoff'].includes(key))){
  return reject(state,before,'OMISSION_VIEW_REQUEST_INVALID');
 }
 const auditCutoff=request.audit_cutoff??audit.length;
 if(hasOwnData(request,'audit_cutoff')&&(!Number.isSafeInteger(request.audit_cutoff)||auditCutoff<0||auditCutoff>audit.length)){
  return reject(state,before,'OMISSION_VIEW_AUDIT_CUTOFF_INVALID');
 }
 const prefix=audit.slice(0,auditCutoff);
 const event=prefix.find(record=>record.identity===request.omission_event_id&&record.payload.event_type==='OMISSION_DETECTED');
 if(!event)return reject(state,before,'OMISSION_EVENT_NOT_FOUND');
 const aliases=aliasRegistry(state);
 if(!aliases.ok)return reject(state,before,aliases.code);
 const voids=prefix.filter(record=>{
  const payload=record.payload;
  if(payload.event_type!=='HUMAN_DECISION'||payload.kind!=='VOID')return false;
  const target=canonicalizeRef(payload.antecedent_ref,aliases);
  return target.ok&&target.target.origin_log==='AUDIT_LOG'&&target.target.identity===event.identity;
 }).map(record=>({origin_log:'AUDIT_LOG',identity:record.identity}));
 const view={omission_event_id:event.identity,voiding_decision_refs:voids,
  audit_history:{log:'AUDIT_LOG',through_record_count:auditCutoff,
   records:prefix.map(record=>({identity:record.identity,digest:digestEvaluationData(record)}))}};
 if(request.resolution_evaluation_ref===undefined){
  return {...result(state,before,true,'OMISSION_VIEW_OPEN',0),view:deepFreeze({...view,resolution:'OPEN'})};
 }

 const checked=applyOperation(state,{operation:'CHECK_OMISSION_RESOLUTION',
  omission_event_id:event.identity,resolution_evaluation_ref:request.resolution_evaluation_ref});
 if(!checked.accepted)return checked;
 const rebuilt=reevaluateOmissionFixture(state,{evaluation_ref:request.resolution_evaluation_ref});
 if(!rebuilt.accepted)return rebuilt;

 const evaluation=state.preconditions.constitutive_evaluations.find(input=>input.evaluation_ref===request.resolution_evaluation_ref);
 const {proof}=state.preconditions.e_minus_proofs.find(input=>input.evaluation_ref===evaluation.evaluation_ref);
 const artifacts=state.preconditions.evidence_artifacts.filter(item=>item.evidence_ref===proof.observation_ref&&item.version==='v1');
 const [artifact]=artifacts;
 if(artifacts.length!==1||!artifact.immutable||!artifact.resolvable||artifact.digest!==proof.observation_digest){
  return reject(state,before,'OMISSION_VIEW_EVIDENCE_UNRESOLVED');
 }
 const schemaInputs=new Map();
 for(const binding of proof.schema_bindings){
  const key=JSON.stringify([binding.schema_context_ref,binding.schema_version]);
  if(schemaInputs.has(key))continue;
  const expected=evaluation.schema_history.find(item=>item.schema_context_ref===binding.schema_context_ref&&item.version===binding.schema_version&&item.digest===binding.schema_digest);
  const record=state.logs.SCHEMA_LOG.find(item=>item.identity===binding.schema_context_ref&&item.payload.version===binding.schema_version);
  if(!record||!expected||stableTrusted(record.payload)!==stableTrusted(expected)){
   return reject(state,before,'OMISSION_VIEW_SCHEMA_UNRESOLVED');
  }
  schemaInputs.set(key,{origin_log:'SCHEMA_LOG',identity:record.identity,version:record.payload.version,digest:digestEvaluationData(record)});
 }
 return {...result(state,before,true,'OMISSION_VIEW_RESOLVED',0),view:deepFreeze(clone({
  ...rebuilt.view,...view,resolution:'RESOLVED',
  evaluation_ref:{reference:evaluation.evaluation_ref,version:'v1',profile_version:evaluation.profile_version,
   input_digest:digestEvaluationData(evaluation),replay_digest:proof.replay_digest},
  supporting_evidence_refs:[{evidence_ref:artifact.evidence_ref,version:artifact.version,digest:artifact.digest}],
  replay_inputs:{records:proof.inspected_records,schemas:[...schemaInputs.values()],components:proof.component_digests}
 }))};
}

export function verifyRebuiltOmissionView(state,request,view){
 assertTrustedState(state);
 const supplied=normalizeData(view,'INVALID_OMISSION_VIEW_DATA');
 const rebuilt=rebuildResolvedOmissionView(state,request);
 if(!rebuilt.accepted)return rebuilt;
 return stableTrusted(rebuilt.view)===stableTrusted(supplied)
  ?{...rebuilt,code:'OMISSION_VIEW_INPUTS_VERIFIED'}
  :reject(state,trustedHash(state),'OMISSION_VIEW_INPUTS_MISMATCH');
}

export function rebuildSupportedOmissionView(state,request){
 assertTrustedState(state);
 request=normalizeData(request,'INVALID_LATER_SUPPORT_REQUEST');
 const before=trustedHash(state);
 const fields=['omission_event_id','resolution_evaluation_ref','support_kind','support_event_ref'];
 if(!request||Object.keys(request).length!==fields.length||fields.some(field=>typeof request[field]!=='string')||
    !['LATER_OBSERVATION','CORRECTION'].includes(request.support_kind))return reject(state,before,'LATER_SUPPORT_REQUEST_INVALID');
 const {omission_event_id,resolution_evaluation_ref,support_kind,support_event_ref}=request;
 const view=rebuildResolvedOmissionView(state,{omission_event_id,resolution_evaluation_ref});
 if(!view.accepted)return view;
 const profile=d091Profiles.get(state),prefix=profile?.omissionPrefixes.get(omission_event_id);
 if(prefix===undefined||view.view.matches.length!==1)return reject(state,before,'LATER_SUPPORT_ACTION_UNBOUND');
 const [match]=view.view.matches,history=state.logs[d091SourceLog];
 const position=history.findIndex(entry=>entry.identity===match.identity);
 if(match.source_ref!==d091SourceLog||position<prefix)return reject(state,before,'LATER_SUPPORT_ACTION_UNBOUND');
 const action=history[position];
 const observation={omission_event_id,resolution_evaluation_ref,
  observed:{origin_log:match.source_ref,identity:action.identity,subject_ref:action.payload.subject_ref,fields:action.payload.fields}};
 let expected=observation;
 if(support_kind==='CORRECTION'){
  const ref=action.payload.antecedent_ref;
  const prior=ref?.origin_log===d091SourceLog&&ref.ref_type==='CANONICAL'&&history.slice(0,prefix).find(item=>item.identity===ref.identity);
  if(action.payload.kind!=='CORRECTION'||!prior||
     stableTrusted(prior.payload.fields)===stableTrusted(action.payload.fields))return reject(state,before,'LATER_SUPPORT_CORRECTION_UNBOUND');
  expected={...observation,before:{origin_log:d091SourceLog,identity:prior.identity,subject_ref:prior.payload.subject_ref,fields:prior.payload.fields}};
 }
 const checked=verifyLaterOmissionMaterial(state.preconditions.e_plus_registry,support_event_ref,action.identity,expected);
 if(!checked.binding)return reject(state,before,checked.code);
 return {...view,code:'LATER_SUPPORT_MATERIAL_VERIFIED',
  view:deepFreeze({...view.view,later_support:{kind:support_kind,evidence:checked.binding}})};
}

function qualificationFoundation(foundation,variant){
 const configured=clone(foundation),input=configured.constitutive_evaluations[0];
 if(variant==='EXPECTATION')input.expectations=[];
 if(variant==='PRIOR')input.snapshot.predecessor_snapshot_refs=[];
 if(variant==='PROVENANCE')input.provenance_artifacts=[];
 if(variant==='APPLICABILITY'){
  input.expectations[0].temporal_applicability.through_ordinal=25;
  bindFixtureExpectation(input);
 }
 if(variant==='DUE'){
  input.expectations[0].due.ordinal=41;
  bindFixtureExpectation(input);
 }
 if(variant==='PROCEDURE')input.procedures=[];
 return configured;
}

function runCanonicalOmissionFixture(state,fixture,foundation,operation){
 if(operation.canonical_omission_fixture==='SUPPORT')return fixture.support(state,operation.request);
 if(operation.canonical_omission_fixture==='QUALIFICATION'){
  const qualified=createCanonicalOmissionFixture(qualificationFoundation(foundation,operation.variant),operation.fixture,operation.variant);
  const attempted=qualified.record(qualified.state,{identity:'unqualified-omission'});
  if(attempted.accepted)fail('UNQUALIFIED_RECORD_ACCEPTED');
  return reject(state,trustedHash(state),attempted.code);
 }
 if(operation.canonical_omission_fixture==='OBSERVE'){
  const current=operation.variant?createCanonicalOmissionFixture(foundation,operation.fixture,operation.variant):fixture;
  const before=trustedHash(state);
  return current.observed.artifact?result(state,before,true,current.observed.code,0):reject(state,before,current.observed.code);
 }
 if(operation.canonical_omission_fixture==='RECORD'){
  const reference=operation.foreign?fixture.foreign:fixture.observed.artifact;
  return fixture.record(state,{identity:'canonical-e-minus',recorded_at:'2026-11-08T00:00:00Z',
   evidence_ref:reference.evidence_ref,version:reference.version,digest:reference.digest});
 }
 fail('UNKNOWN_CANONICAL_OMISSION_FIXTURE_ACTION');
}

export function createRecordRoutingFixture(input){
 input=deepFreeze(normalizeData(input,'INVALID_RECORD_ROUTING_INPUT'));
 const rules=captureRecordRouting(input.sources);
 const writerRef='routing-fixture-writer';
 const {state,writers}=createAuditWriterFixture({authorized_audit_writer_refs:[writerRef]},[writerRef]);
 const writeAudit=writers[writerRef];
 const prior=applyOperation(state,{operation:'APPEND',log:'MANAGEMENT_LOG',record:input.prior_domain_record});
 if(!prior.accepted)fail('INVALID_RECORD_ROUTING_PRIOR_OBJECT');
 const seeded=writeAudit(prior.next_state,{operation:'APPEND',log:'AUDIT_LOG',record:input.preexisting_governance_event});
 if(!seeded.accepted)fail('INVALID_RECORD_ROUTING_ANTECEDENT');
 recordRoutingProfiles.set(seeded.next_state,rules);
 function append(current,operation){
  assertTrustedState(current);
  if(recordRoutingProfiles.get(current)!==rules)fail('INVALID_RECORD_ROUTING_STATE');
  operation=normalizeData(operation,'INVALID_OPERATION_DATA');
  return operation?.log==='AUDIT_LOG'?writeAudit(current,operation):applyOperation(current,operation);
 }
 return Object.freeze({state:seeded.next_state,append});
}

// Read the captured structural definition for one canonical record in the ordinal test profile.
export function inspectCanonicalRecordSchema(state,request){
 assertTrustedState(state);
 request=normalizeData(request,'INVALID_CANONICAL_SCHEMA_REQUEST');
 const before=trustedHash(state);
 if(!request||!['MANAGEMENT_LOG','AUDIT_LOG'].includes(request.log)||
    typeof request.identity!=='string'||Object.keys(request).some(key=>key!=='log'&&key!=='identity')){
  return reject(state,before,'CANONICAL_SCHEMA_REQUEST_INVALID');
 }
 const record=state.logs[request.log].find(item=>item.identity===request.identity);
 if(!record||!Number.isSafeInteger(record.payload.ordinal)||record.payload.ordinal<0){
  return reject(state,before,'CANONICAL_SCHEMA_RECORD_UNBOUND');
 }
 const ordinal=record.payload.ordinal;
 const applicable=state.logs.SCHEMA_LOG.filter(({payload})=>payload.source_ref===request.log&&
  Number.isSafeInteger(payload.applicable_from_ordinal)&&Number.isSafeInteger(payload.applicable_through_ordinal)&&
  payload.applicable_from_ordinal<=ordinal&&ordinal<=payload.applicable_through_ordinal);
 if(applicable.length!==1)return reject(state,before,'CANONICAL_SCHEMA_RECORD_UNBOUND');
 const {identity,payload}=applicable[0];
 const fieldType=payload.definition?.record_kind;
 if(typeof payload.version!=='string'||!payload.version.length||!['string','number'].includes(fieldType)){
  return reject(state,before,'CANONICAL_SCHEMA_DEFINITION_INVALID');
 }
 if(typeof record.payload.fields?.record_kind!==fieldType)return reject(state,before,'CANONICAL_SCHEMA_RECORD_INVALID');
 return {...result(state,before,true,'CANONICAL_SCHEMA_RECORD_INTERPRETED',0),
  schema_identity:identity,schema_version:payload.version};
}

export function runScenario(scenario,foundationPreconditions={},foundationEvent={}){
 scenario=normalizeData(scenario,'INVALID_SCENARIO_DATA');foundationPreconditions=normalizeData(foundationPreconditions,'INVALID_FOUNDATION_PRECONDITIONS_DATA');foundationEvent=normalizeData(foundationEvent,'INVALID_FOUNDATION_EVENT_DATA');
 const scenarioPreconditions=ownValue(scenario,'preconditions',Object.create(null)),mergedPreconditions=['E_MINUS_OMISSION_V1','AUDIT_WRITER_AUTHORITY_V1'].includes(scenario.foundation_profile)?mergeData(foundationPreconditions,scenarioPreconditions):scenario.foundation_profile==='E_MINUS_RESOLUTION_V1'?mergeData(buildResolutionFixturePreconditions(foundationPreconditions),scenarioPreconditions):scenarioPreconditions;const canonicalOmission=scenario.foundation_profile==='CANONICAL_OMISSION_EVIDENCE_V1'?createCanonicalOmissionFixture(mergeData(foundationPreconditions,scenarioPreconditions),scenario.canonical_omission_inputs):null;const writerFixture=scenario.foundation_profile==='AUDIT_WRITER_AUTHORITY_V1'?createAuditWriterFixture(mergedPreconditions,scenario.fixture_writer_refs,undefined,scenario.prior_version_fixture):null;const recordRouting=scenario.foundation_profile==='CANONICAL_RECORD_ROUTING_V1'?createRecordRoutingFixture(scenario.record_routing_inputs):null;let state=recordRouting?.state??canonicalOmission?.state??writerFixture?.state??(['D091_CANONICAL_SOURCE_V1','DETERMINISTIC_REEVALUATION_V1','SUPPORTED_OMISSION_VIEW_V1'].includes(scenario.foundation_profile)?createD091FixtureState(mergeData(foundationPreconditions,scenarioPreconditions)):createState(mergedPreconditions));const results=[];
 for(const safeStep of scenario.steps){const step=normalizeData(safeStep,'INVALID_SCENARIO_STEP_DATA'),inputState=clone(state),inputOperation=normalizeData(step.operation,'INVALID_OPERATION_DATA'),inputContext=normalizeData(step.context??{},'INVALID_CONTEXT_DATA'),operation=materializeOperation(inputOperation,foundationEvent,state),context=clone(inputContext),expected=normalizeData(step.expected,'INVALID_EXPECTED_DATA'),route=step.fixture_writer_ref;if(route!==undefined&&(!writerFixture||!Object.hasOwn(writerFixture.writers,route)||Object.keys(context).length))fail('INVALID_AUDIT_WRITER_SCENARIO_ROUTE');const outcome=writerFixture&&operation.storage_fixture?runStorageFixture(state,operation.storage_fixture):recordRouting?recordRouting.append(state,operation):operation.accountability_view_fixture?rebuildAccountabilityRepresentation(state,operation.request):scenario.foundation_profile==='SUPPORTED_OMISSION_VIEW_V1'&&operation.later_support_fixture?rebuildSupportedOmissionView(state,operation.request):scenario.foundation_profile==='DETERMINISTIC_REEVALUATION_V1'&&operation.omission_view_fixture?(operation.expected_view?verifyRebuiltOmissionView(state,operation.request,operation.expected_view):rebuildResolvedOmissionView(state,operation.request)):canonicalOmission&&operation.canonical_omission_fixture?runCanonicalOmissionFixture(state,canonicalOmission,foundationPreconditions,{...operation,fixture:scenario.canonical_omission_inputs}):scenario.foundation_profile==='DETERMINISTIC_REEVALUATION_V1'&&operation.reevaluation_fixture?reevaluateOmissionFixture(state,operation.request,context):scenario.foundation_profile==='CANONICAL_LOG_COMPACTION_V1'&&operation.compaction_fixture?runCompactionFixture(state,operation):route===undefined?applyOperation(state,operation,context):writerFixture.writers[route](state,operation);if(stableTrusted(state)!==stableTrusted(inputState)||stableTrusted(inputOperation)!==stableTrusted(step.operation)||stableTrusted(context)!==stableTrusted(inputContext))throw new Error('Scenario input mutation');if(outcome.accepted!==expected.accepted||outcome.code!==expected.code||outcome.history_delta!==expected.history_delta)throw new Error('Scenario expectation mismatch');if(expected.before_equals_after!==undefined&&((outcome.before_hash===outcome.after_hash)!==expected.before_equals_after))throw new Error('Scenario hash expectation mismatch');state=outcome.next_state;results.push(outcome);}
 const logSizes=Object.create(null);for(const name of logNames)defineData(logSizes,name,state.logs[name].length);return nullObject([['scenario_id',scenario.scenario_id],['classification',scenario.classification],['step_count',results.length],['accepted_steps',results.filter(item=>item.accepted).length],['rejected_steps',results.filter(item=>!item.accepted).length],['final_history_hash',historyHash(state)],['log_sizes',logSizes]]);
}
export function validateScenarioBundle(manifest,cases){
 manifest=normalizeData(manifest,'INVALID_MANIFEST_DATA');cases=normalizeData(cases,'INVALID_CASES_DATA');
 if(manifest.schema_version!=='janus-stateful-scenario-manifest-v1'||cases.schema_version!=='janus-stateful-history-reference-cases-v1')throw new Error('Stateful scenario schema version mismatch');if(cases.manifest_ref!==manifest.manifest_id||manifest.cases_file!=='conformance/core-lite-v0.2/scenarios/history-reference.cases.json')throw new Error('Stateful manifest reference mismatch');if(serializeTrusted(manifest.logs)!==serializeTrusted(logNames)||serializeTrusted(manifest.operations)!==serializeTrusted(operationNames))throw new Error('Stateful operation profile mismatch');const ids=cases.scenarios.map(item=>item.scenario_id);if(new Set(ids).size!==ids.length||serializeTrusted(ids)!==serializeTrusted(manifest.scenario_ids)||cases.scenario_count!==ids.length)throw new Error('Stateful manifest/cases reciprocity mismatch');for(const scenario of cases.scenarios){if(!Array.isArray(scenario.requirement_ids)||new Set(scenario.requirement_ids).size!==scenario.requirement_ids.length)throw new Error(`Scenario requirement attribution invalid ${scenario.scenario_id}`);if(scenario.foundation_profile&&!['E_MINUS_OMISSION_V1','E_MINUS_RESOLUTION_V1','D091_CANONICAL_SOURCE_V1','AUDIT_WRITER_AUTHORITY_V1','CANONICAL_LOG_COMPACTION_V1','DETERMINISTIC_REEVALUATION_V1','CANONICAL_OMISSION_EVIDENCE_V1','CANONICAL_RECORD_ROUTING_V1','SUPPORTED_OMISSION_VIEW_V1'].includes(scenario.foundation_profile))throw new Error(`Unknown foundation profile ${scenario.scenario_id}`);}return cases.scenarios.map(scenario=>runScenario(scenario,ownValue(cases,'omission_foundation_preconditions',Object.create(null)),ownValue(cases,'omission_foundation_event',Object.create(null))));
}
