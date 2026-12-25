import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { captureEPlusRegistry,digestEPlusContentBase64,evaluateConstitutiveEPlus,replayConstitutiveEPlus } from '../lib/e-plus-evaluator.mjs';

const contentBase64='Y2xhaW0tYXJ0aWZhY3QtYnl0ZXMtdjE=';
const digest='ca328aee73b28da81da6459459a3101f1b6c90325745ee6dc7d133e10dd79363';
const evidence=()=>({system_of_record_ref:'governance-records-1',artifact_ref:'artifact-1',version:'v1',digest});
const subject=(subject_type='CLAIM',subject_ref='claim-1')=>({subject_type,subject_ref});
const artifact=()=>({...evidence(),content_base64:contentBase64,subject_refs:[subject()]});
const event=()=>({event_ref:'governance-event-1',evidence_refs:[evidence()],subject_refs:[subject()]});
const registry=()=>({artifacts:[artifact()],governance_events:[event()]});
const input=()=>({registry:registry(),governance_event_ref:'governance-event-1',subject_type:'CLAIM',subject_ref:'claim-1'});
const code=(value,expected)=>assert.equal(evaluateConstitutiveEPlus(value).code,expected);

test('constitutive E-plus derives exact claim support from a captured governance event',()=>{const result=evaluateConstitutiveEPlus(input());assert.equal(result.status,'SUPPORTED');assert.equal(result.code,'E_PLUS_ARTIFACT_SUPPORT_VERIFIED');assert.equal(result.binding.governance_event_ref,'governance-event-1');assert.equal(result.binding.subject_type,'CLAIM');assert.equal(result.binding.subject_ref,'claim-1');assert.equal(result.assertion_boundary,'RECORDED_ARTIFACT_REFERENCE_SUPPORT_ONLY');});
test('constitutive E-plus derives exact event support from reciprocal event binding',()=>{const value=input();value.subject_type='EVENT';value.subject_ref='supported-event-1';value.registry.artifacts[0].subject_refs=[subject('EVENT','supported-event-1')];value.registry.governance_events[0].subject_refs=[subject('EVENT','supported-event-1')];const result=evaluateConstitutiveEPlus(value);assert.equal(result.status,'SUPPORTED');assert.equal(result.binding.subject_type,'EVENT');assert.equal(result.binding.subject_ref,'supported-event-1');});
test('missing captured governance event is indeterminate',()=>{const value=input();value.governance_event_ref='missing';code(value,'E_PLUS_GOVERNANCE_EVENT_NOT_FOUND');});
test('duplicate captured governance event is ambiguous',()=>{const value=input();value.registry.governance_events.push(event());code(value,'E_PLUS_GOVERNANCE_EVENT_AMBIGUOUS');});
test('event reference to an unrecorded artifact is indeterminate',()=>{const value=input();value.registry.governance_events[0].evidence_refs[0].artifact_ref='missing';code(value,'E_PLUS_ARTIFACT_NOT_RECORDED');});
test('duplicate exact artifact versions are ambiguous',()=>{const value=input();value.registry.artifacts.push(artifact());code(value,'E_PLUS_ARTIFACT_AMBIGUOUS');});
test('system artifact and version references resolve as one exact tuple',()=>{for(const field of ['system_of_record_ref','artifact_ref','version']){const value=input();value.registry.governance_events[0].evidence_refs[0][field]='wrong';code(value,'E_PLUS_ARTIFACT_NOT_RECORDED');}});
test('event digest must match the resolved artifact digest',()=>{const value=input();value.registry.governance_events[0].evidence_refs[0].digest='a'.repeat(64);code(value,'E_PLUS_ARTIFACT_DIGEST_MISMATCH');});
test('artifact digest must bind the exact captured octets',()=>{const value=input();value.registry.artifacts[0].content_base64=Buffer.from('mutated').toString('base64');code(value,'E_PLUS_ARTIFACT_DIGEST_MISMATCH');});
test('governance event subject link must be reciprocal and exact',()=>{const value=input();value.subject_ref='other';code(value,'E_PLUS_EVENT_SUBJECT_LINK_MISMATCH');});
test('artifact subject link must be reciprocal and exact',()=>{const value=input();value.registry.artifacts[0].subject_refs=[subject('CLAIM','other')];code(value,'E_PLUS_ARTIFACT_SUBJECT_LINK_MISMATCH');});
test('registry collections must be arrays',()=>{for(const field of ['artifacts','governance_events']){const value=input();value.registry[field]={};code(value,'E_PLUS_REGISTRY_NOT_ARRAY');}});
test('caller outcome oracles and unknown input fields are rejected',()=>{for(const key of ['recorded','immutable','resolvable','supports_claim','unknown']){const value=input();value[key]=true;code(value,'E_PLUS_FIELDS');}});
test('artifact outcome oracles and unknown fields are rejected',()=>{for(const key of ['recorded','immutable','resolvable','supports_claim','unknown']){const value=input();value.registry.artifacts[0][key]=true;code(value,'E_PLUS_ARTIFACT_FIELDS');}});
test('closed scalar subject and data-only types return exact governed codes',()=>{for(const [mutate,expected] of [[v=>{v.governance_event_ref='';},'E_PLUS_INPUT_INVALID'],[v=>{v.subject_type='HUMAN_DECISION';},'E_PLUS_INPUT_INVALID'],[v=>{v.registry.artifacts[0].digest='bad';},'E_PLUS_ARTIFACT_INVALID'],[v=>{v.registry.artifacts[0].subject_refs[0].subject_ref=1;},'E_PLUS_SUBJECT_INVALID']]){const value=input();mutate(value);code(value,expected);}const custom=Object.create({inherited:true});for(const hostile of [new Date(0),new Map(),custom,()=>true,undefined,1n,Number.NaN,Number.POSITIVE_INFINITY,Symbol('hostile')]){const value=input();value.registry.artifacts[0].content_base64=hostile;assert.doesNotThrow(()=>evaluateConstitutiveEPlus(value));code(value,'E_PLUS_INVALID_DATA');}});
test('base64 transport is canonical bounded and checked before decoding',()=>{const oversizedCanonical=Buffer.alloc(262145).toString('base64');for(const content of ['***','YQ','x'.repeat(524289),oversizedCanonical]){const value=input();value.registry.artifacts[0].content_base64=content;code(value,'E_PLUS_CONTENT_BASE64_INVALID');}});
test('sparse arrays fail closed without partial incorporation',()=>{const value=input();value.registry.artifacts=new Array(2);value.registry.artifacts[1]=artifact();code(value,'E_PLUS_INVALID_DATA');});
test('getters are never executed',()=>{let calls=0;const value=input();Object.defineProperty(value.registry.artifacts[0],'content_base64',{enumerable:true,get(){calls++;return contentBase64;}});code(value,'E_PLUS_INVALID_DATA');assert.equal(calls,0);});
test('Proxy traps are never executed',()=>{let traps=0;const value=input();value.registry=new Proxy(value.registry,{ownKeys(){traps++;return[];},getOwnPropertyDescriptor(){traps++;return undefined;}});code(value,'E_PLUS_INVALID_DATA');assert.equal(traps,0);});
test('circular data fails closed',()=>{const value=input();value.registry.self=value.registry;code(value,'E_PLUS_CIRCULAR_DATA');});
test('depth and node budgets fail closed',()=>{const deep=input();let cursor=deep.registry;for(let index=0;index<40;index++){cursor.extra={};cursor=cursor.extra;}code(deep,'E_PLUS_DEPTH_LIMIT');const wide=input();wide.registry.extra=Array.from({length:4096},()=>null);code(wide,'E_PLUS_NODE_LIMIT');});
test('capture clones input and freezes every retained binding',()=>{const value=input(),source=value.registry,before=structuredClone(source),captured=captureEPlusRegistry(source);source.artifacts[0].version='changed';source.governance_events[0].subject_refs[0].subject_ref='changed';assert.equal(captured.artifacts[0].version,before.artifacts[0].version);assert.equal(captured.governance_events[0].subject_refs[0].subject_type,before.governance_events[0].subject_refs[0].subject_type);assert.equal(captured.governance_events[0].subject_refs[0].subject_ref,before.governance_events[0].subject_refs[0].subject_ref);assert.equal(Object.isFrozen(captured),true);assert.equal(Object.isFrozen(captured.artifacts[0]),true);assert.throws(()=>{captured.artifacts[0].version='mutated';});});
test('evaluation is deterministic with exact capture and replay hashes',()=>{const first=evaluateConstitutiveEPlus(input()),second=evaluateConstitutiveEPlus(input());assert.deepEqual(first,second);assert.equal(first.capture_digest,'2e86ed5b994ce121cf19dcc75182f11f0a93ba12f20d7112236cfe805ac7e6de');assert.equal(first.replay_digest,'67f077b38ed4a39c4dcc6b6ab5edfa0b0fad46978d6f0e335c67e9c5a4d096a4');assert.equal(first.binding.artifact_digest,digest);});
test('replay and raw octet digest bind only the exact supported proof',()=>{assert.equal(digestEPlusContentBase64(contentBase64),digest);const evaluated=evaluateConstitutiveEPlus(input());assert.equal(replayConstitutiveEPlus(input(),evaluated.replay_digest).matches,true);assert.equal(replayConstitutiveEPlus(input(),'a'.repeat(64)).matches,false);const missing=input();missing.governance_event_ref='missing';assert.equal(replayConstitutiveEPlus(missing,evaluated.replay_digest).matches,false);});

test('capture encoding uses versioned collection boundaries', () => {
  const value = input();
  const { artifacts: [a], governance_events: [e] } = value.registry;
  const ref = e.evidence_refs[0];
  const encodeSubjects = entries => entries.map(({ subject_type, subject_ref }) => [subject_type, subject_ref]);
  const packet = ['JANUS_E_PLUS_CAPTURE_V2',
    [[a.system_of_record_ref, a.artifact_ref, a.version, a.digest, a.content_base64, encodeSubjects(a.subject_refs)]],
    [[e.event_ref, [[ref.system_of_record_ref, ref.artifact_ref, ref.version, ref.digest]], encodeSubjects(e.subject_refs)]]];
  const captured = captureEPlusRegistry(value.registry);
  assert.equal(captured.capture_digest, createHash('sha256').update(JSON.stringify(packet)).digest('hex'));
  const reorderedKeys = { governance_events: value.registry.governance_events, artifacts: value.registry.artifacts };
  assert.equal(captureEPlusRegistry(reorderedKeys).capture_digest, captured.capture_digest);
});

test('E-plus replay distinguishes ordinary registry changes and declines historical fingerprints', () => {
  const value = input();
  const original = evaluateConstitutiveEPlus(value);
  const positionalChanges = [
    registry => registry.governance_events.push({ ...event(), event_ref: 'other-governance-event' }),
    registry => registry.artifacts.push({ ...artifact(), artifact_ref: 'other-artifact' }),
    registry => registry.governance_events[0].subject_refs.push(subject('CLAIM', 'additional-claim')),
    registry => registry.artifacts[0].subject_refs.push(subject('CLAIM', 'additional-claim'))
  ];
  for (const change of positionalChanges) {
    const changed = input();
    change(changed.registry);
    const checked = evaluateConstitutiveEPlus(changed);
    assert.deepEqual(checked.binding, original.binding);
    assert.notEqual(checked.capture_digest, original.capture_digest);
    assert.equal(replayConstitutiveEPlus(changed, original.replay_digest).matches, false);
  }
  const historical = 'c702b50aa7e64dcee1406b6adf6521453701a04d61b84dc0b588c9393209911e';
  assert.equal(replayConstitutiveEPlus(value, historical).matches, false);
  assert.equal(replayConstitutiveEPlus(value, original.replay_digest).matches, true);
});

test('E-plus limits the encoded packet including collection metadata', () => {
  const value = input();
  const payload = Buffer.alloc(196608).toString('base64');
  const digest = digestEPlusContentBase64(payload);
  Object.assign(value.registry.artifacts[0], {content_base64: payload, digest});
  value.registry.governance_events[0].evidence_refs[0].digest = digest;
  code(value, 'E_PLUS_BYTE_LIMIT');
});
