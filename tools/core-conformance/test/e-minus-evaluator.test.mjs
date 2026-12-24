import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { E_MINUS_PROFILE_VERSION,digestEvaluationData,evaluateConstitutiveEMinus,replayConstitutiveEMinus,stableEvaluationData } from '../lib/e-minus-evaluator.mjs';

const baseInput=()=>({
 profile_version:E_MINUS_PROFILE_VERSION,
 evaluation_ref:'evaluation-1',observation_ref:'observation-1',
 expectation_ref:'expected-record-1',expectation_version:'v1',scope_ref:'scope-1',scope_version:'v1',
 snapshot:{snapshot_ref:'snapshot-observation-1',version:'v1',predecessor_snapshot_refs:[{snapshot_ref:'snapshot-expectation-1',version:'v1',digest:'5387146da77871a873c2ac55e8ca233ad56b9605bcd87b366445c3509960ec5b'}],sources:[
  {source_ref:'MANAGEMENT_LOG',complete_through_ordinal:50,records:[
   {identity:'noise-1',ordinal:12,subject_ref:'other-subject',fields:{record_kind:'other-kind'}},
   {identity:'after-cutoff-match',ordinal:45,subject_ref:'subject-1',fields:{record_kind:'expected-kind'}}
  ]}
 ]},
 prior_snapshots:[{snapshot_ref:'snapshot-expectation-1',version:'v1',digest:'5387146da77871a873c2ac55e8ca233ad56b9605bcd87b366445c3509960ec5b',expectation_records:[{expectation_ref:'expected-record-1',expectation_version:'v1',record_position:{source_ref:'POLICY_LOG',ordinal:10},provenance_ref:'policy-source-1',provenance_version:'v1',expectation_material_digest:'8630a9a13adfdbdc1ce85fec0642574a9a4fdbb3de332dddd913a7cef2834aca'}]}],
 expectations:[{expectation_ref:'expected-record-1',version:'v1',referenceable:true,registered_snapshot_ref:'snapshot-expectation-1',registered_snapshot_version:'v1',record_position:{source_ref:'POLICY_LOG',ordinal:10},provenance_ref:'policy-source-1',provenance_version:'v1',temporal_applicability:{source_ref:'MANAGEMENT_LOG',from_ordinal:10,through_ordinal:100},due:{kind:'SOURCE_LOCAL_ORDINAL_AT_LEAST_V1',source_ref:'MANAGEMENT_LOG',ordinal:20}}],
 provenance_artifacts:[{provenance_ref:'policy-source-1',version:'v1',digest:'provenance-digest-1'}],
 scopes:[{scope_ref:'scope-1',version:'v1',sources:[{source_ref:'MANAGEMENT_LOG',window:{from_ordinal:10,through_ordinal:40},cutoff_ordinal:40}],subject_ref:'subject-1',filters:{record_kind:'expected-kind'},procedure_ref:'procedure-1',procedure_version:'v1',schema_ref:'schema-context-1',schema_version:'v1',schema_context_refs:['schema-context-1']}],
 procedures:[{procedure_ref:'procedure-1',version:'v1',kind:'EXACT_SUBJECT_AND_FILTERS_V1'}],
 schema_history:[{schema_context_ref:'schema-context-1',version:'v1',source_ref:'MANAGEMENT_LOG',applicable_from_ordinal:10,applicable_through_ordinal:40,digest:'b296fa7986ba90b9e6dc987137dbf16be274510923fde1829b1bf438abaf89b0'}]
});
function bindFixtureExpectation(input){
 const prior=input.prior_snapshots[0];
 prior.expectation_records[0].expectation_material_digest=digestEvaluationData(input.expectations[0]);
 prior.digest=digestEvaluationData({snapshot_ref:prior.snapshot_ref,version:prior.version,expectation_records:prior.expectation_records});
 input.snapshot.predecessor_snapshot_refs[0].digest=prior.digest;
}
const ownAccessor=(key,kind,counter)=>{const value={};Object.defineProperty(value,key,{enumerable:true,configurable:true,[kind](){counter.count++;throw new Error('ACCESSOR_EXECUTED');}});return value;};
const schemaWithDigest=schema=>({...schema,digest:digestEvaluationData(schema)});
const assertCutoffIndependent=mutate=>{const base=baseInput(),variant=structuredClone(base);mutate(variant);const first=evaluateConstitutiveEMinus(base),second=evaluateConstitutiveEMinus(variant);assert.equal(second.status,first.status);assert.equal(second.code,first.code);assert.equal(second.qualified_absence,first.qualified_absence);assert.equal(stableEvaluationData(second.observation),stableEvaluationData(first.observation));assert.equal(stableEvaluationData(second.proof),stableEvaluationData(first.proof));assert.equal(stableEvaluationData(second.candidate),stableEvaluationData(first.candidate));assert.equal(second.proof.replay_digest,first.proof.replay_digest);assert.equal(stableEvaluationData(second),stableEvaluationData(first));};
const assertIndeterminate=(mutate,expectedCode)=>{const input=baseInput();mutate(input);let result;assert.doesNotThrow(()=>{result=evaluateConstitutiveEMinus(input);});assert.equal(result.status,'INDETERMINATE');assert.equal(result.qualified_absence,false);assert.equal(result.candidate,null);if(expectedCode)assert.equal(result.code,expectedCode);return result;};
const allowedThrows=new Set(['INVALID_E_MINUS_INPUT','PROHIBITED_E_MINUS_ORACLE','UNKNOWN_E_MINUS_INPUT_FIELD']);
const assertDeliberateThrow=(action,expected,counter)=>{let thrown;try{action();}catch(error){thrown=error;}assert.ok(thrown instanceof TypeError);assert.equal(thrown.message,expected);assert.equal(allowedThrows.has(thrown.message),true);if(counter)assert.equal(counter.count,0);};
const D077_OBSERVATION_BYTES=`{"component_digests":{"considered_records":"ffaf193adda49880fb0b1c78cebb7801b5396fe081eef57e7ab608203e9fb3ad","cutoffs":"10bcdeffa6bd1d2750a9404040df435d820751c6104a60865bae58c3a5231403","effective_schemas":"4176be9ba6ec5f0a3cfeab9fd816a9377ed7a98284e59ce7de7a5304abcc7947","effective_snapshot":"657fed3cdcbbd494039f29db96c93b1fa7425612ca0c14d4948079faccd938d9","expectation":"8630a9a13adfdbdc1ce85fec0642574a9a4fdbb3de332dddd913a7cef2834aca","inspected_records":"ffaf193adda49880fb0b1c78cebb7801b5396fe081eef57e7ab608203e9fb3ad","matches":"37517e5f3dc66819f61f5a7bb8ace1921282415f10551d2defa5c3eb0985b570","prior_expectation":"091f4d42d33d1e0fdd5234d988f801d6bcff5ad7ac17d6be731ff63fb1539652","procedure":"cf65ae705623439f143ab0355b3d9d1cd91664627fe719045b5bf316ba85c4ab","provenance":"b368618e195b1300fce9f3c89cee97434e9577f42231897bf1bbe2eca758b6f1","scope":"2d0bb29bb6589c2312692a0764e2ef87873e78df1861fbe017709755b2434e22"},"considered_records":[{"identity":"noise-1","ordinal":12,"record_digest":"1624921b7dfe122c368a736d602d69dd85059f818f3540d885568abae888e423","source_ref":"MANAGEMENT_LOG"}],"cutoffs":[{"cutoff_ordinal":40,"source_ref":"MANAGEMENT_LOG"}],"due_status":"DUE","evaluation_ref":"evaluation-1","inspected_records":[{"identity":"noise-1","ordinal":12,"record_digest":"1624921b7dfe122c368a736d602d69dd85059f818f3540d885568abae888e423","source_ref":"MANAGEMENT_LOG"}],"matches":[],"observation_ref":"observation-1","schema_bindings":[{"identity":"noise-1","schema_context_ref":"schema-context-1","schema_digest":"b296fa7986ba90b9e6dc987137dbf16be274510923fde1829b1bf438abaf89b0","schema_version":"v1","source_ref":"MANAGEMENT_LOG"}],"schema_ref":"schema-context-1","schema_version":"v1","status":"ABSENT"}\n`;

test('qualified absence is derived and prepares only an unincorporated candidate',()=>{const input=baseInput(),before=structuredClone(input),first=evaluateConstitutiveEMinus(input),second=evaluateConstitutiveEMinus(structuredClone(input));assert.equal(first.status,'ABSENT');assert.equal(first.code,'QUALIFIED_ABSENCE_PREPARED');assert.equal(first.qualified_absence,true);assert.equal(first.candidate.event_type,'OMISSION_DETECTED');assert.equal(Object.hasOwn(first.candidate,'event_id'),false);assert.equal(Object.hasOwn(first.candidate,'recorded_at'),false);assert.equal(first.observation.considered_records.length,1);assert.equal(first.observation.considered_records[0].identity,'noise-1');assert.equal(first.observation.matches.length,0);assert.equal(stableEvaluationData(first),stableEvaluationData(second));assert.deepEqual(input,before);assert.ok(Object.isFrozen(first));assert.ok(Object.isFrozen(first.proof));assert.ok(Object.isFrozen(first.candidate));});
test('valid case preserves frozen observation and replay digests',()=>{const result=evaluateConstitutiveEMinus(baseInput());assert.equal(result.proof.observation_digest,'2e15c4c5f5082917944a37625fbebba103420d9ca79aa7d421925b4837e9e51a');assert.equal(result.proof.replay_digest,'41b02c47e52a87d0859bc718998ed36fab79a82a1a8120d31ea689452d66ab13');assert.equal(result.candidate.evidence_refs[0].digest,result.proof.observation_digest);});
test('D077 reproducible observation is bound to literal scope cutoff bytes components and replay',()=>{const firstInput=baseInput(),secondInput=structuredClone(firstInput),beforeFirst=stableEvaluationData(firstInput),beforeSecond=stableEvaluationData(secondInput),first=evaluateConstitutiveEMinus(firstInput),second=evaluateConstitutiveEMinus(secondInput),observationDigest='2e15c4c5f5082917944a37625fbebba103420d9ca79aa7d421925b4837e9e51a',replayDigest='41b02c47e52a87d0859bc718998ed36fab79a82a1a8120d31ea689452d66ab13',components={expectation:'8630a9a13adfdbdc1ce85fec0642574a9a4fdbb3de332dddd913a7cef2834aca',prior_expectation:'091f4d42d33d1e0fdd5234d988f801d6bcff5ad7ac17d6be731ff63fb1539652',provenance:'b368618e195b1300fce9f3c89cee97434e9577f42231897bf1bbe2eca758b6f1',scope:'2d0bb29bb6589c2312692a0764e2ef87873e78df1861fbe017709755b2434e22',procedure:'cf65ae705623439f143ab0355b3d9d1cd91664627fe719045b5bf316ba85c4ab',effective_snapshot:'657fed3cdcbbd494039f29db96c93b1fa7425612ca0c14d4948079faccd938d9',effective_schemas:'4176be9ba6ec5f0a3cfeab9fd816a9377ed7a98284e59ce7de7a5304abcc7947',inspected_records:'ffaf193adda49880fb0b1c78cebb7801b5396fe081eef57e7ab608203e9fb3ad',considered_records:'ffaf193adda49880fb0b1c78cebb7801b5396fe081eef57e7ab608203e9fb3ad',matches:'37517e5f3dc66819f61f5a7bb8ace1921282415f10551d2defa5c3eb0985b570',cutoffs:'10bcdeffa6bd1d2750a9404040df435d820751c6104a60865bae58c3a5231403'};assert.equal(stableEvaluationData(first.observation),D077_OBSERVATION_BYTES);assert.equal(stableEvaluationData(second.observation),D077_OBSERVATION_BYTES);assert.equal(stableEvaluationData(first.observation.component_digests),stableEvaluationData(components));assert.equal(stableEvaluationData(second.observation.component_digests),stableEvaluationData(components));assert.equal(first.proof.observation_digest,observationDigest);assert.equal(second.proof.observation_digest,observationDigest);assert.equal(first.proof.replay_digest,replayDigest);assert.equal(second.proof.replay_digest,replayDigest);const replay=replayConstitutiveEMinus(structuredClone(firstInput),replayDigest);assert.equal(replay.matches,true);assert.equal(replay.actual_replay_digest,replayDigest);assert.equal(stableEvaluationData(firstInput),beforeFirst);assert.equal(stableEvaluationData(secondInput),beforeSecond);assert.ok(Object.isFrozen(first));assert.ok(Object.isFrozen(first.observation));assert.ok(Object.isFrozen(first.observation.component_digests));});
test('registries are shape-safe for non-arrays and malformed elements',()=>{const cases=[['expectations','EXPECTATION_REGISTRY_INVALID'],['prior_snapshots','PRIOR_SNAPSHOT_REGISTRY_INVALID'],['provenance_artifacts','PROVENANCE_REGISTRY_INVALID'],['scopes','SCOPE_REGISTRY_INVALID'],['procedures','PROCEDURE_REGISTRY_INVALID'],['schema_history','SCHEMA_REGISTRY_INVALID']];for(const [key,code] of cases){for(const value of [{},'registry',null])assertIndeterminate(input=>{input[key]=value;},code);for(const value of key==='schema_history'?['registry',null]:[{},'registry',null])assertIndeterminate(input=>{input[key].push(value);},code);}assertIndeterminate(input=>{input.schema_history.push({});},'SCHEMA_CONTEXT_MATERIAL_INVALID');});
test('nested required collections are shape-safe',()=>{const cases=[[input=>{input.snapshot.predecessor_snapshot_refs={};},'SNAPSHOT_INCOMPLETE'],[input=>{input.snapshot.sources='sources';},'SNAPSHOT_INCOMPLETE'],[input=>{input.snapshot.sources.push(null);},'SNAPSHOT_INCOMPLETE'],[input=>{input.snapshot.sources[0].records={};},'SOURCE_INCOMPLETE'],[input=>{input.prior_snapshots[0].expectation_records='records';},'PRIOR_SNAPSHOT_INCOMPLETE'],[input=>{input.scopes[0].sources={};},'SCOPE_INCOMPLETE'],[input=>{input.scopes[0].sources.push(null);},'SCOPE_INCOMPLETE']];for(const [mutate,code] of cases)assertIndeterminate(mutate,code);});
test('scope filters primitives and invalid declarative values fail closed',()=>{for(const value of [null,[]])assertIndeterminate(input=>{input.scopes[0].filters=value;},'SCOPE_INCOMPLETE');for(const value of ['filters',3,true,{record_kind:{}}])assertIndeterminate(input=>{input.scopes[0].filters=value;},'SCOPE_FILTERS_UNSUPPORTED');});
test('effective record fields primitives never fabricate absence',()=>{for(const value of ['fields',3,true,null,[]])assertIndeterminate(input=>{input.snapshot.sources[0].records[0].fields=value;},'SOURCE_RECORD_INCOMPLETE');assertIndeterminate(input=>{input.snapshot.sources[0].records[0].subject_ref=3;},'SOURCE_RECORD_INCOMPLETE');});
test('prior expectation records require complete typed positions and provenance',()=>{const mutations=[input=>{delete input.prior_snapshots[0].expectation_records[0].record_position;},input=>{input.prior_snapshots[0].expectation_records[0].record_position='position';},input=>{input.prior_snapshots[0].expectation_records[0].record_position.ordinal='10';},input=>{input.prior_snapshots[0].expectation_records[0].expectation_ref=3;},input=>{input.prior_snapshots[0].expectation_records[0].expectation_version=null;},input=>{input.prior_snapshots[0].expectation_records[0].provenance_ref={};},input=>{input.prior_snapshots[0].expectation_records[0].provenance_version=false;}];for(const mutate of mutations)assertIndeterminate(mutate,'PRIOR_SNAPSHOT_INCOMPLETE');});
test('effective schema material is validated before ordering',()=>{for(const field of ['schema_context_ref','version','source_ref','digest'])for(const value of [{},[],null,false])assertIndeterminate(input=>{input.schema_history[0][field]=value;},'SCHEMA_CONTEXT_MATERIAL_INVALID');assertIndeterminate(input=>{input.schema_history[0].digest='';},'SCHEMA_CONTEXT_MATERIAL_INVALID');});
test('schema context refs require unique nonempty text and exactly one root',()=>{for(const refs of [{},3,'refs',null,[],['schema-context-1',3],[''],['schema-context-1','schema-context-1'],['other-context']])assertIndeterminate(input=>{input.scopes[0].schema_context_refs=refs;},'SCOPE_INCOMPLETE');});
test('semantic replay digests are governed and never return caller objects',()=>{const input=baseInput();for(const value of ['',3,{},null,false,'not-a-digest']){const replay=replayConstitutiveEMinus(input,value);assert.equal(replay.matches,false);assert.equal(replay.expected_replay_digest,null);assert.equal(replay.result.status,'ABSENT');}});
test('hostile replay digests are rejected only through governed normalization',()=>{for(const value of [()=>true,Symbol('x'),NaN,Infinity,-Infinity,-0])assertDeliberateThrow(()=>replayConstitutiveEMinus(baseInput(),value),'INVALID_E_MINUS_INPUT');const cycle={};cycle.self=cycle;assertDeliberateThrow(()=>replayConstitutiveEMinus(baseInput(),cycle),'INVALID_E_MINUS_INPUT');const proxyCounter={count:0},proxy=new Proxy({},{get(){proxyCounter.count++;throw new Error('TRAP_EXECUTED');},ownKeys(){proxyCounter.count++;throw new Error('TRAP_EXECUTED');}});assertDeliberateThrow(()=>replayConstitutiveEMinus(baseInput(),proxy),'INVALID_E_MINUS_INPUT',proxyCounter);const accessorCounter={count:0},accessor=ownAccessor('digest','get',accessorCounter);assertDeliberateThrow(()=>replayConstitutiveEMinus(baseInput(),accessor),'INVALID_E_MINUS_INPUT',accessorCounter);});
test('adversarial corpus permits only three deliberate throw codes',()=>{const actions=[()=>evaluateConstitutiveEMinus({...baseInput(),outcome:'ABSENT'}),()=>evaluateConstitutiveEMinus({...baseInput(),unknown_profile_key:true}),()=>evaluateConstitutiveEMinus({...baseInput(),extra:()=>true})];for(const action of actions){let thrown;try{action();}catch(error){thrown=error;}assert.ok(thrown instanceof TypeError);assert.equal(allowedThrows.has(thrown.message),true);}});
test('present is derived by a real match and never prepares omission',()=>{const input=baseInput();input.snapshot.sources[0].records.push({identity:'matching-record',ordinal:30,subject_ref:'subject-1',fields:{record_kind:'expected-kind'}});const result=evaluateConstitutiveEMinus(input);assert.equal(result.status,'PRESENT');assert.equal(result.code,'MATCH_PRESENT');assert.equal(result.qualified_absence,false);assert.equal(result.candidate,null);assert.deepEqual(result.observation.matches.map(item=>item.identity),['matching-record']);});
test('records after cutoff are excluded before inspected considered matching and normative digests',()=>{const result=evaluateConstitutiveEMinus(baseInput());assert.equal(result.status,'ABSENT');assert.equal(result.observation.inspected_records.some(item=>item.identity==='after-cutoff-match'),false);assert.equal(result.observation.considered_records.some(item=>item.identity==='after-cutoff-match'),false);assert.equal(result.observation.matches.some(item=>item.identity==='after-cutoff-match'),false);assert.deepEqual(result.observation.inspected_records,result.observation.considered_records);assert.ok(result.observation.inspected_records.every(item=>/^[a-f0-9]{64}$/.test(item.record_digest)));assert.equal(Object.hasOwn(result.observation.component_digests,'input'),false);assert.equal(Object.hasOwn(result.observation.component_digests,'snapshot'),false);assert.equal(Object.hasOwn(result.observation.component_digests,'schema_history'),false);});
test('numerically out-of-range fractional records are excluded before semantic validation',()=>{assertCutoffIndependent(input=>{input.snapshot.sources[0].records.push({identity:'noise-1',ordinal:40.5,subject_ref:'subject-1'});});assertCutoffIndependent(input=>{input.snapshot.sources[0].records.push({ordinal:9.5});});});
test('fractional in-range and string record ordinals are indeterminate without coercion',()=>{for(const ordinal of [12.5,'41']){const input=baseInput();input.snapshot.sources[0].records.push({identity:'unclassifiable-record',ordinal,subject_ref:'subject-1',fields:{record_kind:'expected-kind'}});const result=evaluateConstitutiveEMinus(input);assert.equal(result.status,'INDETERMINATE');assert.equal(result.code,'SOURCE_RECORD_ORDINAL_INDETERMINATE');assert.equal(result.candidate,null);}});
test('post-cutoff records completeness and out-of-scope sources are byte irrelevant',()=>{for(const mutate of [input=>{input.snapshot.sources[0].records[1].fields.record_kind='changed-future';},input=>{input.snapshot.sources[0].records.push({identity:'future-match',ordinal:46,subject_ref:'subject-1',fields:{record_kind:'expected-kind'}});},input=>{input.snapshot.sources[0].records.push({identity:'noise-1',ordinal:46,subject_ref:'future',fields:{record_kind:'future'}});},input=>{input.snapshot.sources[0].records.push({identity:'future-duplicate-ordinal',ordinal:45,subject_ref:'future',fields:{record_kind:'future'}});},input=>{input.snapshot.sources[0].records.splice(1,1);},input=>{input.snapshot.sources[0].records.push({identity:'future-a',ordinal:46,subject_ref:'future',fields:{record_kind:'a'}},{identity:'future-b',ordinal:47,subject_ref:'future',fields:{record_kind:'b'}});input.snapshot.sources[0].records.reverse();},input=>{input.snapshot.sources[0].complete_through_ordinal=500;},input=>{input.snapshot.sources.push({source_ref:'UNSCOPED_LOG',complete_through_ordinal:9,records:[{identity:'unscoped',ordinal:1,subject_ref:'subject-1',fields:{record_kind:'expected-kind'}}]});}])assertCutoffIndependent(mutate);});
test('ordinary pre-window data is byte irrelevant and projected record order is ordinal deterministic',()=>{assertCutoffIndependent(input=>{input.snapshot.sources[0].records.push({identity:'before-window',ordinal:5,subject_ref:'subject-1',fields:{record_kind:'expected-kind'}});});const base=baseInput();base.snapshot.sources[0].records.push({identity:'inside-window',ordinal:20,subject_ref:'other',fields:{record_kind:'other'}});const reordered=structuredClone(base);reordered.snapshot.sources[0].records.reverse();assert.equal(stableEvaluationData(evaluateConstitutiveEMinus(reordered)),stableEvaluationData(evaluateConstitutiveEMinus(base)));});
test('future and unreferenced schemas are byte irrelevant',()=>{for(const mutate of [input=>{input.schema_history.push(schemaWithDigest({schema_context_ref:'schema-context-1',version:'v1',source_ref:'MANAGEMENT_LOG',applicable_from_ordinal:41,applicable_through_ordinal:100}));},input=>{input.schema_history.push(schemaWithDigest({schema_context_ref:'unreferenced-schema',version:'v9',source_ref:'MANAGEMENT_LOG',applicable_from_ordinal:10,applicable_through_ordinal:100}));},input=>{input.schema_history.push(schemaWithDigest({schema_context_ref:'schema-context-1',version:'v2',source_ref:'MANAGEMENT_LOG',applicable_from_ordinal:41,applicable_through_ordinal:100}));input.schema_history.reverse();}])assertCutoffIndependent(mutate);});
test('numerically out-of-range fractional schemas are excluded before semantic validation',()=>{assertCutoffIndependent(input=>{input.schema_history.push({schema_context_ref:'schema-context-1',source_ref:'MANAGEMENT_LOG',applicable_from_ordinal:40.5,applicable_through_ordinal:'unvalidated-future'});});assertCutoffIndependent(input=>{input.schema_history.push({schema_context_ref:'schema-context-1',source_ref:'MANAGEMENT_LOG',applicable_from_ordinal:'unvalidated-prior',applicable_through_ordinal:9.5});});});
test('fractional intersecting and string schema bounds are indeterminate without coercion',()=>{for(const schema of [{schema_context_ref:'schema-context-1',version:'v2',source_ref:'MANAGEMENT_LOG',applicable_from_ordinal:10.5,applicable_through_ordinal:40,digest:'not-reached'},{schema_context_ref:'schema-context-1',version:'v2',source_ref:'MANAGEMENT_LOG',applicable_from_ordinal:'41',applicable_through_ordinal:100,digest:'not-reached'}]){const input=baseInput();input.schema_history.push(schema);const result=evaluateConstitutiveEMinus(input);assert.equal(result.status,'INDETERMINATE');assert.equal(result.code,'SCHEMA_CONTEXT_TEMPORAL_INDETERMINATE');assert.equal(result.candidate,null);}});
test('replay remains matching when only future data is added',()=>{const input=baseInput(),digest=evaluateConstitutiveEMinus(input).proof.replay_digest;input.snapshot.sources[0].records.push({identity:'future-match',ordinal:46,subject_ref:'subject-1',fields:{record_kind:'expected-kind'}});input.schema_history.push(schemaWithDigest({schema_context_ref:'schema-context-1',version:'v2',source_ref:'MANAGEMENT_LOG',applicable_from_ordinal:41,applicable_through_ordinal:100}));const replay=replayConstitutiveEMinus(input,digest);assert.equal(replay.matches,true);assert.equal(replay.actual_replay_digest,digest);});
test('changes inside cutoff remain material and exact-cutoff presence has no candidate',()=>{const base=baseInput(),baseDigest=evaluateConstitutiveEMinus(base).proof.replay_digest,changed=structuredClone(base);changed.snapshot.sources[0].records[0].fields.record_kind='changed';assert.notEqual(evaluateConstitutiveEMinus(changed).proof.replay_digest,baseDigest);const present=structuredClone(base);present.snapshot.sources[0].records.push({identity:'match-at-cutoff',ordinal:40,subject_ref:'subject-1',fields:{record_kind:'expected-kind'}});const result=evaluateConstitutiveEMinus(present);assert.equal(result.status,'PRESENT');assert.equal(result.candidate,null);assert.notEqual(result.proof.replay_digest,baseDigest);});
test('capture completeness below cutoff is indeterminate while excess completeness is irrelevant',()=>{const incomplete=baseInput();incomplete.snapshot.sources[0].complete_through_ordinal=39;const result=evaluateConstitutiveEMinus(incomplete);assert.equal(result.status,'INDETERMINATE');assert.equal(result.code,'SOURCE_INCOMPLETE');assertCutoffIndependent(input=>{input.snapshot.sources[0].complete_through_ordinal=41;});});
test('multiple sources retain declared order and independent local cutoffs',()=>{const input=baseInput();input.snapshot.sources.push({source_ref:'AUDIT_LOG',complete_through_ordinal:9,records:[{identity:'audit-noise',ordinal:7,subject_ref:'other-subject',fields:{record_kind:'other-kind'}}]});input.scopes[0].sources.push({source_ref:'AUDIT_LOG',window:{from_ordinal:5,through_ordinal:9},cutoff_ordinal:9});input.schema_history.push({schema_context_ref:'schema-context-2',version:'v1',source_ref:'AUDIT_LOG',applicable_from_ordinal:5,applicable_through_ordinal:9,digest:'233e19d130325b10b97bc08da74700dd49fc8979e8e5247a2d0cae8c047649b3'});input.scopes[0].schema_context_refs.push('schema-context-2');const result=evaluateConstitutiveEMinus(input);assert.equal(result.status,'ABSENT');assert.deepEqual(result.observation.considered_records.map(item=>item.source_ref),['MANAGEMENT_LOG','AUDIT_LOG']);assert.deepEqual(result.observation.cutoffs.map(item=>`${item.source_ref}:${item.cutoff_ordinal}`),['MANAGEMENT_LOG:40','AUDIT_LOG:9']);});
test('L019-A01-consulted-due-source requires the qualified source at the fixed cutoff',()=>{
 const input=baseInput();
 const cutoff=input.scopes[0].sources[0].cutoff_ordinal;
 const source=input.snapshot.sources[0];
 source.complete_through_ordinal=cutoff;
 const before=stableEvaluationData(input);
 const first=evaluateConstitutiveEMinus(input);
 assert.equal(first.status,'ABSENT');
 assert.equal(first.observation.due_status,'DUE');
 assert.deepEqual(JSON.parse(JSON.stringify(first.proof.cutoffs)),[{source_ref:source.source_ref,cutoff_ordinal:cutoff}]);
 assert.equal(first.proof.inspected_records[0].source_ref,source.source_ref);
 assert.equal(replayConstitutiveEMinus(input,first.proof.replay_digest).matches,true);
 assert.equal(stableEvaluationData(input),before);
 const variants=[
  [variant=>{variant.snapshot.sources[0].complete_through_ordinal=cutoff-1;},'SOURCE_INCOMPLETE'],
  [variant=>{variant.snapshot.sources[0].source_ref='AUDIT_LOG';},'DUE_SOURCE_INDETERMINATE'],
  [variant=>{variant.snapshot.sources.push({...structuredClone(variant.snapshot.sources[0]),source_ref:'AUDIT_LOG'});variant.snapshot.sources[0].complete_through_ordinal=cutoff-1;},'SOURCE_INCOMPLETE'],
 ];
 for(const [mutate,code] of variants){
  const variant=structuredClone(input);mutate(variant);
  assert.deepEqual(variant.scopes,input.scopes);
  assert.deepEqual(variant.expectations,input.expectations);
  const bytes=stableEvaluationData(variant);
  const rejected=evaluateConstitutiveEMinus(variant);
  assert.equal(rejected.status,'INDETERMINATE');
  assert.equal(rejected.code,code);
  assert.equal(rejected.observation,undefined);
  assert.equal(rejected.proof,undefined);
  assert.equal(rejected.candidate,null);
  assert.equal(replayConstitutiveEMinus(variant,first.proof.replay_digest).matches,false);
  assert.equal(stableEvaluationData(variant),bytes);
 }
 const hostile=structuredClone(input),counter={count:0};
 hostile.snapshot.sources[0]=ownAccessor('complete_through_ordinal','get',counter);
 assertDeliberateThrow(()=>evaluateConstitutiveEMinus(hostile),'INVALID_E_MINUS_INPUT',counter);
 const proxied=structuredClone(input);
 proxied.snapshot.sources[0]=new Proxy({}, {ownKeys(){counter.count++;return [];}});
 assertDeliberateThrow(()=>evaluateConstitutiveEMinus(proxied),'INVALID_E_MINUS_INPUT',counter);
 assert.equal(counter.count,0);
});

test('due status is derived from source-local cutoff',()=>{const input=baseInput();input.scopes[0].sources[0].cutoff_ordinal=15;input.scopes[0].sources[0].window.through_ordinal=15;const result=evaluateConstitutiveEMinus(input);assert.equal(result.status,'NOT_DUE');assert.equal(result.code,'EXPECTATION_NOT_DUE');assert.equal(result.candidate,null);});
test('missing ambiguous future and incomplete expectation inputs fail closed',()=>{for(const mutate of [input=>{input.expectations=[];},input=>{input.expectations.push(structuredClone(input.expectations[0]));},input=>{input.snapshot.predecessor_snapshot_refs=[];},input=>{delete input.expectations[0].provenance_ref;},input=>{input.expectations[0].temporal_applicability={};}]){const input=baseInput();mutate(input);const result=evaluateConstitutiveEMinus(input);assert.equal(result.status,'INDETERMINATE');assert.equal(result.candidate,null);}});
test('prior snapshot and prior expectation resolve exactly by ref version digest and content',()=>{for(const [mutate,code] of [[input=>{input.prior_snapshots=[];},'PRIOR_SNAPSHOT_NOT_FOUND'],[input=>{input.prior_snapshots.push(structuredClone(input.prior_snapshots[0]));},'PRIOR_SNAPSHOT_AMBIGUOUS'],[input=>{input.prior_snapshots[0].digest='wrong';input.snapshot.predecessor_snapshot_refs[0].digest='wrong';},'PRIOR_SNAPSHOT_DIGEST_MISMATCH'],[input=>{input.snapshot.predecessor_snapshot_refs[0].digest='wrong';},'PRIOR_SNAPSHOT_REFERENCE_MISMATCH'],[input=>{const prior=input.prior_snapshots[0];prior.expectation_records=[];prior.digest=digestEvaluationData({snapshot_ref:prior.snapshot_ref,version:prior.version,expectation_records:prior.expectation_records});input.snapshot.predecessor_snapshot_refs[0].digest=prior.digest;},'PRIOR_EXPECTATION_NOT_FOUND']]){const input=baseInput();mutate(input);const result=evaluateConstitutiveEMinus(input);assert.equal(result.status,'INDETERMINATE');assert.equal(result.code,code);assert.equal(result.candidate,null);}});
test('scope procedure source and schema gaps fail closed',()=>{const cases=[input=>{input.scopes[0].sources=[];},input=>{input.procedures=[];},input=>{input.snapshot.sources[0].complete_through_ordinal=30;},input=>{input.schema_history=[];},input=>{input.schema_history.push(structuredClone(input.schema_history[0]));},input=>{input.schema_history[0].applicable_from_ordinal=20;}];for(const mutate of cases){const input=baseInput();mutate(input);const result=evaluateConstitutiveEMinus(input);assert.equal(result.status,'INDETERMINATE');assert.equal(result.candidate,null);}});
test('procedure version mismatch and ambiguity are derived',()=>{const mismatch=baseInput();mismatch.procedures[0].version='v2';assert.equal(evaluateConstitutiveEMinus(mismatch).code,'PROCEDURE_VERSION_MISMATCH');const ambiguous=baseInput();ambiguous.procedures.push(structuredClone(ambiguous.procedures[0]));assert.equal(evaluateConstitutiveEMinus(ambiguous).code,'PROCEDURE_VERSION_AMBIGUOUS');});
test('duplicate identities and ordinals are indeterminate',()=>{for(const duplicate of [{identity:'noise-1',ordinal:13,subject_ref:'x',fields:{}},{identity:'other',ordinal:12,subject_ref:'x',fields:{}}]){const input=baseInput();input.snapshot.sources[0].records.push(duplicate);const result=evaluateConstitutiveEMinus(input);assert.equal(result.code,'SOURCE_RECORD_IDENTITY_UNSTABLE');assert.equal(result.status,'INDETERMINATE');}});
test('all four caller oracles are rejected rather than ignored',()=>{for(const [target,key,value] of [['root','outcome','ABSENT'],['expectation','due_status_determinable',true],['schema','covers_considered_records',true],['root','reproducible',true]]){const input=baseInput();const object=target==='expectation'?input.expectations[0]:target==='schema'?input.schema_history[0]:input;object[key]=value;assert.throws(()=>evaluateConstitutiveEMinus(input),/PROHIBITED_E_MINUS_ORACLE/);}});
test('unknown profile fields are rejected rather than ignored',()=>{const input=baseInput();input.caller_result='ABSENT';assert.throws(()=>evaluateConstitutiveEMinus(input),/UNKNOWN_E_MINUS_INPUT_FIELD/);});
test('replay reexecutes from input and detects digest mismatch',()=>{const input=baseInput(),evaluated=evaluateConstitutiveEMinus(input),matching=replayConstitutiveEMinus(structuredClone(input),evaluated.proof.replay_digest),mismatch=replayConstitutiveEMinus(structuredClone(input),'0'.repeat(64));assert.equal(matching.matches,true);assert.equal(matching.result.proof.replay_digest,evaluated.proof.replay_digest);assert.equal(mismatch.matches,false);});
test('record match and schema digest alterations are detected by replay',()=>{const absent=baseInput(),absentDigest=evaluateConstitutiveEMinus(absent).proof.replay_digest,recordChanged=structuredClone(absent);recordChanged.snapshot.sources[0].records[0].fields.record_kind='changed';assert.equal(replayConstitutiveEMinus(recordChanged,absentDigest).matches,false);const schemaChanged=structuredClone(absent);schemaChanged.schema_history[0].digest='changed';assert.equal(replayConstitutiveEMinus(schemaChanged,absentDigest).matches,false);const present=baseInput();present.snapshot.sources[0].records.push({identity:'matching-record',ordinal:30,subject_ref:'subject-1',fields:{record_kind:'expected-kind'}});const presentDigest=evaluateConstitutiveEMinus(present).proof.replay_digest;present.snapshot.sources[0].records.at(-1).fields.record_kind='changed';assert.equal(replayConstitutiveEMinus(present,presentDigest).matches,false);});
test('materially changed applicable schema remains detectable with a recomputed material digest',()=>{const input=baseInput(),expected=evaluateConstitutiveEMinus(input).proof.replay_digest,schema=input.schema_history[0];schema.applicable_through_ordinal=39;const material={...schema};delete material.digest;schema.digest=digestEvaluationData(material);const result=evaluateConstitutiveEMinus(input),replay=replayConstitutiveEMinus(input,expected);assert.equal(result.status,'INDETERMINATE');assert.equal(result.code,'SCHEMA_CONTEXT_INAPPLICABLE');assert.equal(replay.matches,false);});
test('component and replay digests are deterministic test-profile digests',()=>{const input=baseInput(),first=evaluateConstitutiveEMinus(input),second=evaluateConstitutiveEMinus(structuredClone(input));assert.equal(digestEvaluationData(input),digestEvaluationData(structuredClone(input)));assert.equal(first.proof.replay_digest,second.proof.replay_digest);assert.match(first.proof.replay_digest,/^[a-f0-9]{64}$/);});
test('hostile values are rejected without executing traps or accessors',()=>{for(const trap of ['get','ownKeys','getOwnPropertyDescriptor','getPrototypeOf']){const counter={count:0},proxy=new Proxy({}, {[trap](){counter.count++;throw new Error('TRAP_EXECUTED');}});assert.throws(()=>evaluateConstitutiveEMinus(proxy),/INVALID_E_MINUS_INPUT/);assert.equal(counter.count,0);}for(const kind of ['get','set']){const counter={count:0},hostile=ownAccessor('profile_version',kind,counter);assert.throws(()=>evaluateConstitutiveEMinus(hostile),/INVALID_E_MINUS_INPUT/);assert.equal(counter.count,0);}const inheritedCounter={count:0},prototype=ownAccessor('profile_version','get',inheritedCounter),inherited=Object.create(prototype);Object.defineProperty(inherited,'evaluation_ref',{value:'x',enumerable:true});assert.throws(()=>evaluateConstitutiveEMinus(inherited),/INVALID_E_MINUS_INPUT/);assert.equal(inheritedCounter.count,0);});
test('future nested proxies and accessors remain globally hostile without executing code',()=>{for(const target of ['record','schema']){const proxyCounter={count:0},proxy=new Proxy({}, {get(){proxyCounter.count++;throw new Error('TRAP_EXECUTED');},ownKeys(){proxyCounter.count++;throw new Error('TRAP_EXECUTED');}}),proxyInput=baseInput();if(target==='record')proxyInput.snapshot.sources[0].records.push(proxy);else proxyInput.schema_history.push(proxy);assert.throws(()=>evaluateConstitutiveEMinus(proxyInput),/INVALID_E_MINUS_INPUT/);assert.equal(proxyCounter.count,0);const accessorCounter={count:0},accessor=ownAccessor(target==='record'?'ordinal':'applicable_from_ordinal','get',accessorCounter),accessorInput=baseInput();if(target==='record')accessorInput.snapshot.sources[0].records.push(accessor);else accessorInput.schema_history.push(accessor);assert.throws(()=>evaluateConstitutiveEMinus(accessorInput),/INVALID_E_MINUS_INPUT/);assert.equal(accessorCounter.count,0);}});
test('functions symbols cycles sparse arrays custom prototypes and unstable numbers fail closed',()=>{for(const hostile of [()=>true,Symbol('x'),undefined,1n,NaN,Infinity,-Infinity,-0]){const input=baseInput();input.extra=hostile;assert.throws(()=>evaluateConstitutiveEMinus(input),/INVALID_E_MINUS_INPUT/);}const cycle=baseInput();cycle.self=cycle;assert.throws(()=>evaluateConstitutiveEMinus(cycle),/INVALID_E_MINUS_INPUT/);const symbol=baseInput();Object.defineProperty(symbol,Symbol('x'),{value:true,enumerable:true});assert.throws(()=>evaluateConstitutiveEMinus(symbol),/INVALID_E_MINUS_INPUT/);const sparse=baseInput();sparse.scopes=new Array(2);sparse.scopes[1]=baseInput().scopes[0];assert.throws(()=>evaluateConstitutiveEMinus(sparse),/INVALID_E_MINUS_INPUT/);const custom=Object.create({});Object.assign(custom,baseInput());assert.throws(()=>evaluateConstitutiveEMinus(custom),/INVALID_E_MINUS_INPUT/);});
test('external mutation cannot alter frozen result or prior deterministic bytes',()=>{const input=baseInput(),result=evaluateConstitutiveEMinus(input),bytes=stableEvaluationData(result);input.snapshot.sources[0].records[0].identity='external-change';assert.equal(stableEvaluationData(result),bytes);assert.throws(()=>{result.proof.replay_digest='changed';});});

const scopeFixtures=JSON.parse(readFileSync(new URL(
 '../../../conformance/core-lite-v0.2/fixtures/deterministic-search-scope.cases.json',import.meta.url),'utf8')).cases;
const scopeFixture=label=>structuredClone(scopeFixtures.find(item=>item.case_id==='deterministic-search-scope-'+label).instance);

function runBoundScope(input){
 const bytes=stableEvaluationData(input);
 const output=evaluateConstitutiveEMinus(input);
 assert.equal(stableEvaluationData(input),bytes);
 assert.ok(Object.isFrozen(output));
 return output;
}

function assertScopeFieldRequired(field,code){
 const input=baseInput();
 input.scopes[0]=scopeFixture('missing-'+field);
 const {status,code:actual,candidate}=runBoundScope(input);
 assert.deepEqual([status,actual,candidate],['INDETERMINATE',code,null]);
 let executed=0;
 const accessor={get hidden(){executed++;return true;}};
 const proxy=new Proxy(scopeFixture('valid'),{ownKeys(){executed++;return [];}});
 for(const hostile of [accessor,proxy]){
  assert.throws(()=>evaluateConstitutiveEMinus({...input,scopes:[hostile]}),/INVALID_E_MINUS_INPUT/);
 }
 assert.equal(executed,0);
}

function declaredScope(){
 const input=baseInput();
 assert.deepEqual(input.scopes[0],scopeFixture('valid'));
 input.scopes[0]=scopeFixture('valid');
 return input;
}

function addMatch(input,ordinal){
 input.snapshot.sources[0].records.push({identity:'in-scope-match',ordinal,
  subject_ref:'subject-1',fields:{record_kind:'expected-kind'}});
}

function assertScopeSelection(input,alterScope,matchSource,matchIdentity){
 const outside=structuredClone(input);
 alterScope(outside.scopes[0]);
 assert.deepEqual({...outside,scopes:input.scopes},input);
 const present=runBoundScope(input);
 assert.equal(present.status,'PRESENT');
 assert.equal(present.candidate,null);
 assert.deepEqual(present.observation.matches.map(({source_ref,identity})=>[source_ref,identity]),[[matchSource,matchIdentity]]);
 const absent=runBoundScope(outside);
 assert.equal(absent.status,'ABSENT');
 assert.equal(absent.qualified_absence,true);
 assert.deepEqual(absent.observation.matches,[]);
 assert.deepEqual(replayConstitutiveEMinus(outside,absent.proof.replay_digest).matches,true);
 return {present,absent};
}

test('D069-deterministic-scope-sources',()=>{
 assertScopeFieldRequired('sources','SCOPE_SOURCES_INVALID');
 const input=declaredScope(),source='AUDIT_LOG';
 input.scopes[0].sources.push({source_ref:source,window:{from_ordinal:1,through_ordinal:9},cutoff_ordinal:9});
 input.snapshot.sources.push({source_ref:source,complete_through_ordinal:9,records:[
  {identity:'auxiliary-match',ordinal:4,subject_ref:'subject-1',fields:{record_kind:'expected-kind'}}
 ]});
 const context=schemaWithDigest({schema_context_ref:'audit-context',version:'v1',source_ref:source,
  applicable_from_ordinal:1,applicable_through_ordinal:9});
 input.schema_history.push(context);
 input.scopes[0].schema_context_refs.push(context.schema_context_ref);
 const {absent}=assertScopeSelection(input,scope=>scope.sources.pop(),source,'auxiliary-match');
 assert.deepEqual(absent.observation.cutoffs.map(({source_ref})=>source_ref),['MANAGEMENT_LOG']);
});
test('D070-deterministic-scope-subject',()=>{
 assertScopeFieldRequired('subject','SCOPE_INCOMPLETE');
 const input=declaredScope();addMatch(input,24);
 assertScopeSelection(input,scope=>{scope.subject_ref='unrelated-subject';},'MANAGEMENT_LOG','in-scope-match');
});
test('D071-deterministic-scope-filters',()=>{
 assertScopeFieldRequired('filters','SCOPE_INCOMPLETE');
 const input=declaredScope();addMatch(input,24);
 assertScopeSelection(input,scope=>{scope.filters.record_kind='different-kind';},'MANAGEMENT_LOG','in-scope-match');
});
test('D072-deterministic-scope-window',()=>{
 assertScopeFieldRequired('window','SCOPE_INCOMPLETE');
 const input=declaredScope();input.snapshot.sources[0].records[0].ordinal=14;addMatch(input,12);
 const {absent}=assertScopeSelection(input,scope=>{scope.sources[0].window.from_ordinal=13;},
  'MANAGEMENT_LOG','in-scope-match');
 assert.ok(absent.observation.inspected_records.every(({ordinal})=>ordinal>=13));
});
test('D073-deterministic-scope-cutoff',()=>{
 assertScopeFieldRequired('cutoff','SCOPE_INCOMPLETE');
 const input=declaredScope();addMatch(input,35);
 const {absent}=assertScopeSelection(input,scope=>{scope.sources[0].cutoff_ordinal=34;},
  'MANAGEMENT_LOG','in-scope-match');
 assert.equal(absent.observation.cutoffs[0].cutoff_ordinal,34);
 assert.equal(absent.observation.due_status,'DUE');
});

const expectationFixtures=JSON.parse(readFileSync(new URL(
 '../../../conformance/core-lite-v0.2/fixtures/versioned-e-minus-expectation.cases.json',import.meta.url),'utf8')).cases;

function declaredExpectation(label='valid'){
 const input=baseInput();
 const statement=structuredClone(expectationFixtures.find(
  item=>item.case_id==='versioned-e-minus-expectation-'+label).instance);
 if(label==='valid')assert.deepEqual(input.expectations[0],statement);
 input.expectations[0]=statement;
 const material={expectation_ref:'expected-record-1',expectation_version:'v1',policy:'Expect an inventory record in the management source'};
 input.provenance_artifacts[0].digest=digestEvaluationData(material);
 return input;
}

function assertExpectationFieldRequired(label,expected){
 const input=declaredExpectation('missing-'+label);
 const output=runBoundScope(input);
 assert.deepEqual([output.status,output.code,output.candidate],['INDETERMINATE',expected,null]);
 let executed=0;
 const accessor={get hidden(){executed++;return true;}};
 const proxy=new Proxy(declaredExpectation().expectations[0],{ownKeys(){executed++;return [];}});
 for(const hostile of [accessor,proxy]){
  assert.throws(()=>evaluateConstitutiveEMinus({...input,expectations:[hostile]}),/INVALID_E_MINUS_INPUT/);
 }
 assert.equal(executed,0);
}

function assertQualifiedExpectation(input){
 const output=runBoundScope(input);
 assert.deepEqual([output.status,output.observation.due_status,output.qualified_absence],['ABSENT','DUE',true]);
 assert.equal(output.proof.component_digests.expectation,digestEvaluationData(input.expectations[0]));
 assert.equal(replayConstitutiveEMinus(input,output.proof.replay_digest).matches,true);
 return output;
}

test('D066-versioned-expectation-provenance',()=>{
 assertExpectationFieldRequired('provenance','PROVENANCE_VERSION_MISMATCH');
 const input=declaredExpectation();
 const contrast={provenance_ref:input.provenance_artifacts[0].provenance_ref,version:'v2',
  digest:digestEvaluationData({expectation_ref:'expected-record-1',expectation_version:'v2',policy:'Expect a reconciliation record'})};
 input.provenance_artifacts.push(contrast);
 const observed=assertQualifiedExpectation(input);
 assert.equal(observed.proof.component_digests.provenance,digestEvaluationData(input.provenance_artifacts[0]));
 const wrong=structuredClone(input);
 wrong.provenance_artifacts.shift();
 const output=runBoundScope(wrong);
 assert.equal(output.status,'INDETERMINATE');
 assert.equal(output.code,'PROVENANCE_VERSION_MISMATCH');
 assert.equal(output.candidate,null);
});

test('D067-versioned-expectation-applicability',()=>{
 assertExpectationFieldRequired('applicability','EXPECTATION_QUALIFICATION_INCOMPLETE');
 const input=declaredExpectation(),observed=assertQualifiedExpectation(input);
 assert.equal(observed.observation.cutoffs[0].cutoff_ordinal,40);
 const excluded=structuredClone(input);
 excluded.expectations[0].temporal_applicability.through_ordinal=39;
 bindFixtureExpectation(excluded);
 const output=runBoundScope(excluded);
 assert.equal(output.status,'INDETERMINATE');
 assert.equal(output.code,'EXPECTATION_NOT_APPLICABLE_AT_CUTOFF');
 assert.equal(output.candidate,null);
});

test('D068-versioned-expectation-due',()=>{
 assertExpectationFieldRequired('due','EXPECTATION_QUALIFICATION_INCOMPLETE');
 const input=declaredExpectation(),observed=assertQualifiedExpectation(input);
 assert.equal(observed.observation.cutoffs[0].source_ref,input.expectations[0].due.source_ref);
 assert.equal(observed.observation.cutoffs[0].cutoff_ordinal,40);
 const future=structuredClone(input);
 future.expectations[0].due.ordinal=41;
 bindFixtureExpectation(future);
 const output=runBoundScope(future);
 assert.equal(output.status,'NOT_DUE');
 assert.equal(output.code,'EXPECTATION_NOT_DUE');
 assert.equal(output.candidate,null);

 for(const change of [
  expectation=>{expectation.due.ordinal=20;},
  expectation=>{expectation.temporal_applicability.through_ordinal=99;},
 ]){
  const revised=structuredClone(future);
  change(revised.expectations[0]);
  const before=stableEvaluationData(revised);
  assert.equal(revised.expectations[0].version,future.expectations[0].version);
  assert.deepEqual(revised.prior_snapshots,future.prior_snapshots);
  assert.deepEqual(revised.snapshot,future.snapshot);
  const rejected=runBoundScope(revised);
  assert.deepEqual([rejected.status,rejected.code,rejected.qualified_absence,rejected.candidate],
   ['INDETERMINATE','PRIOR_EXPECTATION_MATERIAL_MISMATCH',false,null]);
  assert.equal(stableEvaluationData(revised),before);
 }
});

function assertResolvedProcedure(input){
 const observed=runBoundScope(input);
 assert.equal(observed.status,'ABSENT');
 assert.equal(observed.qualified_absence,true);
 assert.equal(observed.observation.inspected_records[0].identity,'noise-1');
 assert.equal(observed.proof.component_digests.procedure,digestEvaluationData(input.procedures[0]));
 assert.equal(replayConstitutiveEMinus(input,observed.proof.replay_digest).matches,true);
 return observed;
}

function assertUnresolvedProcedure(input,code){
 const output=runBoundScope(input);
 assert.equal(output.status,'INDETERMINATE');
 assert.equal(output.code,code);
 assert.equal(output.candidate,null);
}

test('D074-resolved-scope-procedure',()=>{
 assertScopeFieldRequired('procedure','SCOPE_INCOMPLETE');
 const input=declaredScope();
 input.procedures.push({procedure_ref:'other-procedure',version:'v1',kind:'UNSUPPORTED_IN_THIS_PROFILE'});
 assert.equal(assertResolvedProcedure(input).candidate.procedure_ref,'procedure-1');
 const other=structuredClone(input);
 other.scopes[0].procedure_ref='other-procedure';
 assertUnresolvedProcedure(other,'PROCEDURE_UNSUPPORTED');
 const missing=structuredClone(input);
 missing.scopes[0].procedure_ref='unknown-procedure';
 assertUnresolvedProcedure(missing,'PROCEDURE_NOT_FOUND');
});

test('D075-resolved-scope-procedure-version',()=>{
 assertScopeFieldRequired('procedure-version','SCOPE_INCOMPLETE');
 const input=declaredScope();
 input.procedures.push({procedure_ref:'procedure-1',version:'v2',kind:'UNSUPPORTED_IN_THIS_PROFILE'});
 assert.equal(assertResolvedProcedure(input).candidate.procedure_version,'v1');
 const other=structuredClone(input);
 other.scopes[0].procedure_version='v2';
 assertUnresolvedProcedure(other,'PROCEDURE_UNSUPPORTED');
 const missing=structuredClone(input);
 missing.scopes[0].procedure_version='v3';
 assertUnresolvedProcedure(missing,'PROCEDURE_VERSION_MISMATCH');
});
