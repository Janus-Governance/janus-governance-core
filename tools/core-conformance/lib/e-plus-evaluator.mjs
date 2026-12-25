import crypto from 'node:crypto';
import { types } from 'node:util';

const MAX_DEPTH=32,MAX_NODES=4096,MAX_BYTES=262144;
const DIGEST=/^[0-9a-f]{64}$/;
const INPUT_KEYS=['governance_event_ref','registry','subject_ref','subject_type'];
const REGISTRY_KEYS=['artifacts','governance_events'];
const ARTIFACT_KEYS=['artifact_ref','content_base64','digest','subject_refs','system_of_record_ref','version'];
const EVENT_KEYS=['event_ref','evidence_refs','subject_refs'];
const EVIDENCE_KEYS=['artifact_ref','digest','system_of_record_ref','version'];
const SUBJECT_KEYS=['subject_ref','subject_type'];
const SUBJECT_TYPES=new Set(['CLAIM','EVENT']);
const forbiddenOracleKeys=new Set(['recorded','immutable','resolvable','supports_claim','supported','truth','sufficient']);
const sha=value=>crypto.createHash('sha256').update(value).digest('hex');
const own=(value,key)=>Object.getOwnPropertyDescriptor(value,key);
const fail=code=>{throw new TypeError(code);};
function normalize(value,tracker={seen:new Set(),nodes:0},depth=0){if(depth>MAX_DEPTH)fail('E_PLUS_DEPTH_LIMIT');tracker.nodes++;if(tracker.nodes>MAX_NODES)fail('E_PLUS_NODE_LIMIT');if(value===null||typeof value==='string'||typeof value==='boolean')return value;if(typeof value==='number'){if(Number.isFinite(value))return value;fail('E_PLUS_INVALID_DATA');}if(typeof value!=='object'||types.isProxy(value))fail('E_PLUS_INVALID_DATA');if(tracker.seen.has(value))fail('E_PLUS_CIRCULAR_DATA');tracker.seen.add(value);const array=Array.isArray(value),prototype=Object.getPrototypeOf(value);if(array?prototype!==Array.prototype:prototype!==Object.prototype&&prototype!==null)fail('E_PLUS_INVALID_DATA');const descriptors=Object.getOwnPropertyDescriptors(value),keys=Reflect.ownKeys(descriptors),copy=array?new Array(value.length):Object.create(null);if(keys.some(key=>typeof key==='symbol'))fail('E_PLUS_INVALID_DATA');for(const key of keys){if(array&&key==='length')continue;const descriptor=own(descriptors,key)?.value;if(!descriptor||!own(descriptor,'value')||descriptor.enumerable!==true||own(descriptor,'get')||own(descriptor,'set'))fail('E_PLUS_INVALID_DATA');if(array&&(!/^(0|[1-9]\d*)$/.test(key)||Number(key)>=value.length))fail('E_PLUS_INVALID_DATA');Object.defineProperty(copy,key,{value:normalize(descriptor.value,tracker,depth+1),enumerable:true,writable:true,configurable:true});}if(array&&Object.keys(descriptors).filter(key=>key!=='length').length!==value.length)fail('E_PLUS_INVALID_DATA');tracker.seen.delete(value);return copy;}
function freeze(value){if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const descriptor of Object.values(Object.getOwnPropertyDescriptors(value)))if(own(descriptor,'value'))freeze(descriptor.value);Object.freeze(value);}return value;}
const exactKeys=(value,expected,code='E_PLUS_FIELDS')=>{if(!value||typeof value!=='object'||Array.isArray(value)||JSON.stringify(Object.keys(value).sort())!==JSON.stringify([...expected].sort()))fail(code);};
const scalar=(value,code)=>{if(typeof value!=='string'||!value.length||/[\u0000-\u001f\u007f]/u.test(value)||Buffer.byteLength(value)>4096)fail(code);return value;};
function subject(value){exactKeys(value,SUBJECT_KEYS,'E_PLUS_SUBJECT_FIELDS');scalar(value.subject_ref,'E_PLUS_SUBJECT_INVALID');if(!SUBJECT_TYPES.has(value.subject_type))fail('E_PLUS_SUBJECT_INVALID');return value;}
function subjects(values){if(!Array.isArray(values)||!values.length)fail('E_PLUS_SUBJECTS_INVALID');for(const value of values)subject(value);const keys=values.map(value=>`${value.subject_type}\u0000${value.subject_ref}`);if(new Set(keys).size!==keys.length)fail('E_PLUS_SUBJECTS_AMBIGUOUS');return values;}
function rawBytes(base64){if(typeof base64!=='string'||base64.length>MAX_BYTES*2||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/u.test(base64))fail('E_PLUS_CONTENT_BASE64_INVALID');const padding=base64.endsWith('==')?2:base64.endsWith('=')?1:0,decodedLength=base64.length/4*3-padding;if(decodedLength>MAX_BYTES)fail('E_PLUS_CONTENT_BASE64_INVALID');const raw=Buffer.from(base64,'base64');if(raw.length!==decodedLength||raw.toString('base64')!==base64)fail('E_PLUS_CONTENT_BASE64_INVALID');return raw;}
// Encode only fixed-order records and nested arrays from the validated profile.
function hashPacket(packet) {
 const hash = crypto.createHash('sha256');
 let byteLength = 0;
 function append(text) {
  byteLength += Buffer.byteLength(text, 'utf8');
  if (byteLength > MAX_BYTES) fail('E_PLUS_BYTE_LIMIT');
  hash.update(text, 'utf8');
 }
 function encode(value) {
  if (!Array.isArray(value)) {
   append(JSON.stringify(value));
   return;
  }
  append('[');
  for (const [index, item] of value.entries()) {
   if (index) append(',');
   encode(item);
  }
  append(']');
 }
 encode(packet);
 return hash.digest('hex');
}

function captureDigest(artifacts, governanceEvents) {
 const subjectTuples = subjects => subjects.map(({subject_type, subject_ref}) => [subject_type, subject_ref]);
 const artifactTuples = artifacts.map(artifact => [
  artifact.system_of_record_ref, artifact.artifact_ref, artifact.version, artifact.digest,
  artifact.content_base64, subjectTuples(artifact.subject_refs)
 ]);
 const eventTuples = governanceEvents.map(event => [
  event.event_ref, event.evidence_refs.map(ref => [ref.system_of_record_ref, ref.artifact_ref, ref.version, ref.digest]),
  subjectTuples(event.subject_refs)
 ]);
 return hashPacket(['JANUS_E_PLUS_CAPTURE_V2', artifactTuples, eventTuples]);
}
const result=(code,details={})=>freeze(normalize({status:code==='E_PLUS_ARTIFACT_SUPPORT_VERIFIED'?'SUPPORTED':'INDETERMINATE',code,...details}));
export function digestEPlusContentBase64(contentBase64){return sha(rawBytes(contentBase64));}
export function captureEPlusRegistry(registry){const safe=normalize(registry);exactKeys(safe,REGISTRY_KEYS,'E_PLUS_REGISTRY_FIELDS');if(!Array.isArray(safe.artifacts)||!Array.isArray(safe.governance_events))fail('E_PLUS_REGISTRY_NOT_ARRAY');const artifacts=[];for(const artifact of safe.artifacts){exactKeys(artifact,ARTIFACT_KEYS,'E_PLUS_ARTIFACT_FIELDS');for(const key of Object.keys(artifact))if(forbiddenOracleKeys.has(key))fail('E_PLUS_CALLER_ORACLE_FORBIDDEN');scalar(artifact.system_of_record_ref,'E_PLUS_ARTIFACT_INVALID');scalar(artifact.artifact_ref,'E_PLUS_ARTIFACT_INVALID');scalar(artifact.version,'E_PLUS_ARTIFACT_INVALID');if(typeof artifact.digest!=='string'||!DIGEST.test(artifact.digest))fail('E_PLUS_ARTIFACT_INVALID');subjects(artifact.subject_refs);const raw=rawBytes(artifact.content_base64);artifacts.push({...artifact,content_byte_length:raw.length,content_digest:sha(raw)});}const governanceEvents=[];for(const event of safe.governance_events){exactKeys(event,EVENT_KEYS,'E_PLUS_EVENT_FIELDS');scalar(event.event_ref,'E_PLUS_EVENT_INVALID');subjects(event.subject_refs);if(!Array.isArray(event.evidence_refs)||event.evidence_refs.length!==1)fail('E_PLUS_EVENT_EVIDENCE_INVALID');for(const reference of event.evidence_refs){exactKeys(reference,EVIDENCE_KEYS,'E_PLUS_EVIDENCE_FIELDS');scalar(reference.system_of_record_ref,'E_PLUS_EVIDENCE_INVALID');scalar(reference.artifact_ref,'E_PLUS_EVIDENCE_INVALID');scalar(reference.version,'E_PLUS_EVIDENCE_INVALID');if(typeof reference.digest!=='string'||!DIGEST.test(reference.digest))fail('E_PLUS_EVIDENCE_INVALID');}governanceEvents.push(event);}return freeze(normalize({artifacts,governance_events:governanceEvents,capture_digest:captureDigest(artifacts,governanceEvents)}));}
export function evaluateConstitutiveEPlus(input){try{const safe=normalize(input);exactKeys(safe,INPUT_KEYS);scalar(safe.governance_event_ref,'E_PLUS_INPUT_INVALID');scalar(safe.subject_ref,'E_PLUS_INPUT_INVALID');if(!SUBJECT_TYPES.has(safe.subject_type))fail('E_PLUS_INPUT_INVALID');const captured=captureEPlusRegistry(safe.registry),events=captured.governance_events.filter(item=>item.event_ref===safe.governance_event_ref);if(!events.length)return result('E_PLUS_GOVERNANCE_EVENT_NOT_FOUND',{capture_digest:captured.capture_digest});if(events.length!==1)return result('E_PLUS_GOVERNANCE_EVENT_AMBIGUOUS',{capture_digest:captured.capture_digest});const event=events[0],subjectKey=`${safe.subject_type}\u0000${safe.subject_ref}`;if(!event.subject_refs.some(item=>`${item.subject_type}\u0000${item.subject_ref}`===subjectKey))return result('E_PLUS_EVENT_SUBJECT_LINK_MISMATCH',{capture_digest:captured.capture_digest});const reference=event.evidence_refs[0],matches=captured.artifacts.filter(item=>item.system_of_record_ref===reference.system_of_record_ref&&item.artifact_ref===reference.artifact_ref&&item.version===reference.version);if(!matches.length)return result('E_PLUS_ARTIFACT_NOT_RECORDED',{capture_digest:captured.capture_digest});if(matches.length!==1)return result('E_PLUS_ARTIFACT_AMBIGUOUS',{capture_digest:captured.capture_digest});const artifact=matches[0];if(artifact.digest!==reference.digest||artifact.content_digest!==artifact.digest)return result('E_PLUS_ARTIFACT_DIGEST_MISMATCH',{capture_digest:captured.capture_digest});if(!artifact.subject_refs.some(item=>`${item.subject_type}\u0000${item.subject_ref}`===subjectKey))return result('E_PLUS_ARTIFACT_SUBJECT_LINK_MISMATCH',{capture_digest:captured.capture_digest});const binding={governance_event_ref:event.event_ref,subject_type:safe.subject_type,subject_ref:safe.subject_ref,system_of_record_ref:reference.system_of_record_ref,artifact_ref:reference.artifact_ref,artifact_version:reference.version,artifact_digest:reference.digest,content_byte_length:artifact.content_byte_length};const replayDigest=hashPacket(['JANUS_E_PLUS_REPLAY_V2', captured.capture_digest, [binding.governance_event_ref, binding.subject_type, binding.subject_ref, binding.system_of_record_ref, binding.artifact_ref, binding.artifact_version, binding.artifact_digest, binding.content_byte_length]]);return result('E_PLUS_ARTIFACT_SUPPORT_VERIFIED',{binding,capture_digest:captured.capture_digest,replay_digest:replayDigest,assertion_boundary:'RECORDED_ARTIFACT_REFERENCE_SUPPORT_ONLY'});}catch(error){return result(error instanceof TypeError&&typeof error.message==='string'&&error.message.startsWith('E_PLUS_')?error.message:'E_PLUS_INVALID_DATA');}}
export function replayConstitutiveEPlus(input,expectedReplayDigest){const evaluated=evaluateConstitutiveEPlus(input);return freeze(normalize({matches:evaluated.status==='SUPPORTED'&&typeof expectedReplayDigest==='string'&&DIGEST.test(expectedReplayDigest)&&evaluated.replay_digest===expectedReplayDigest,status:evaluated.status,code:evaluated.code,replay_digest:evaluated.replay_digest??null}));}
