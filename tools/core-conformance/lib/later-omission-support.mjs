import { TextDecoder } from 'node:util';
import { evaluateConstitutiveEPlus } from './e-plus-evaluator.mjs';
import { stableEvaluationData } from './e-minus-evaluator.mjs';

const jsonDecoder = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true});

// E+ binds registered bytes to a canonical subject. The fixture separately
// checks what those bytes say about the particular later fact or correction.
export function readBoundEvidenceMaterial(registry,governance_event_ref,subject_ref){
 if(!registry)return null;
 const checked=evaluateConstitutiveEPlus({registry,governance_event_ref,subject_type:'EVENT',subject_ref});
 if(checked.status!=='SUPPORTED')return null;
 const binding=checked.binding;
 const artifact=registry.artifacts.find(item=>item.system_of_record_ref===binding.system_of_record_ref&&
  item.artifact_ref===binding.artifact_ref&&item.version===binding.artifact_version);
 try{
  return {binding,material:JSON.parse(jsonDecoder.decode(Buffer.from(artifact.content_base64,'base64')))};
 }catch{
  return null;
 }
}

export function verifyLaterOmissionMaterial(registry,evidenceEvent,action,expected){
 const evidence=readBoundEvidenceMaterial(registry,evidenceEvent,action);
 if(!evidence)return {code:'LATER_SUPPORT_UNRESOLVED'};
 try{
  if(stableEvaluationData(evidence.material)===stableEvaluationData(expected))return {binding:evidence.binding};
 }catch{
  return {code:'LATER_SUPPORT_MATERIAL_MISMATCH'};
 }
 return {code:'LATER_SUPPORT_MATERIAL_MISMATCH'};
}
