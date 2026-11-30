import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { runSchemaFoundation,schemaFoundationOutput,validateDependencyLock,readContainedJson,loadManifestFoundation } from '../lib/schema-validator.mjs';
import { validateCatalog,validateProfileConsistency,structuralCoverageIds,projectionCoverageIds } from '../lib/contract.mjs';
const toolDir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),repoRoot=path.resolve(toolDir,'../..');
const json=rel=>JSON.parse(fs.readFileSync(path.join(repoRoot,rel),'utf8'));
test('D084-only-own-time',()=>{
 const root=path.join(repoRoot,'conformance/core-lite-v0.2');
 const schemas=json('conformance/core-lite-v0.2/schemas/manifest.json');
 const fixtures=json('conformance/core-lite-v0.2/fixtures/manifest.json');
 const foundation=loadManifestFoundation(root,schemas,fixtures);
 const positive=foundation.cases.find(item=>item.case_id==='omission-detected-valid-minimal');
 const negative=foundation.cases.find(item=>item.case_id==='omission-detected-occurred-at-forbidden');
 const schema=foundation.schemas.find(item=>item.$id===positive.schema_id);
 const requirement='JN-CORE-0_2-REQ-D084';
 assert.ok(positive.requirement_ids.includes(requirement));
 assert.deepEqual(negative.requirement_ids,[requirement]);
 assert.equal(negative.schema_id,positive.schema_id);
 assert.ok(Object.hasOwn(negative.instance,'occurred_at'));
 assert.deepEqual(negative.instance,{...positive.instance,occurred_at:negative.instance.occurred_at});
 assert.ok(schema.allOf[1].required.includes('recorded_at'));
 const compile=omitGuard=>{
  const ajv=new Ajv2020({strict:true,allErrors:true,validateSchema:true,$data:false,coerceTypes:false,useDefaults:false,removeAdditional:false});
  for(const item of foundation.schemas){
   const input=structuredClone(item);
   if(omitGuard&&input.$id===schema.$id)delete input.allOf[1].not;
   ajv.addSchema(input,input.$id);
  }
  return ajv.getSchema(schema.$id);
 };
 const validate=compile(false);
 assert.equal(validate(positive.instance),true);
 assert.equal(validate({...positive.instance,extension_label:'trace'}),true);
 const withoutTimeGuard=compile(true);
 const misplacedSearchTime={...positive.instance,search_executed_at:'2026-11-08T00:00:05Z'};
 for(const instance of [negative.instance,misplacedSearchTime]){
  assert.equal(validate(instance),false);
  assert.deepEqual(validate.errors.map(({instancePath,keyword,schemaPath})=>({instancePath,keyword,schemaPath})),[
   {instancePath:'',keyword:'not',schemaPath:'#/allOf/1/not'},
  ]);
  assert.equal(withoutTimeGuard(instance),true);
 }
});
test('exact dependency envelope and deterministic schema output',()=>{const lock=validateDependencyLock();assert.equal(lock.lockfileVersion,3);assert.deepEqual(lock.packages.map(x=>x.name),['ajv','fast-deep-equal','fast-uri','json-schema-traverse','require-from-string']);assert.equal(schemaFoundationOutput(),schemaFoundationOutput());});
test('all manifest fixtures pass under strict Ajv 2020-12',()=>{const result=runSchemaFoundation();assert.equal(result.classification,'SCHEMA_FOUNDATION_PASS_NOT_CONFORMANCE');assert.equal(result.conformance_claimed,false);assert.equal(result.reciprocal_traceability,true);assert.equal(result.schema_count,18);assert.equal(result.fixture_count,93);assert.ok(result.results.every(x=>x.result==='PASS'));});
test('fixture contract and coverage traceability are exact',()=>{const{catalog,matrix}=validateCatalog();const fixtureManifest=JSON.parse(fs.readFileSync(path.join(repoRoot,'conformance/core-lite-v0.2/fixtures/manifest.json'),'utf8')),omission=json('conformance/core-lite-v0.2/fixtures/omission-detected.cases.json'),d078=catalog.requirements.find(x=>x.requirement_id==='JN-CORE-0_2-REQ-D078'),entry=matrix.entries.find(x=>x.requirement_id===d078.requirement_id),positive=omission.cases.find(x=>x.case_id==='omission-detected-valid-minimal'),negative=omission.cases.find(x=>x.case_id==='omission-detected-wrong-event-type');assert.equal(fixtureManifest.authority,'AUTHORITATIVE_FOR_FIXTURE_EXECUTION');assert.equal(fixtureManifest.case_count,93);assert.equal(structuralCoverageIds.length,48);assert.equal(projectionCoverageIds.length,0);assert.deepEqual(d078.schema_refs,['https://janus.invalid/conformance/core-lite-v0.2/omission-detected.schema.json']);assert.deepEqual(d078.positive_fixture_refs,[positive.case_id]);assert.deepEqual(d078.negative_fixture_refs,[negative.case_id]);assert.ok(positive.requirement_ids.includes(d078.requirement_id));assert.ok(negative.requirement_ids.includes(d078.requirement_id));assert.equal(positive.instance.event_type,'OMISSION_DETECTED');assert.notEqual(negative.instance.event_type,'OMISSION_DETECTED');assert.deepEqual(entry.positive_fixture_refs,d078.positive_fixture_refs);assert.deepEqual(entry.negative_fixture_refs,d078.negative_fixture_refs);for(const id of [...structuralCoverageIds,...projectionCoverageIds]){const r=catalog.requirements.find(x=>x.requirement_id===id),e=matrix.entries.find(x=>x.requirement_id===id);assert.ok(r&&e&&r.schema_refs.length&&r.positive_fixture_refs.length&&r.test_refs.length);}});
test('profile schemas do not claim forbidden Core semantics',()=>{const dir=path.join(repoRoot,'conformance/core-lite-v0.2/schemas');const text=fs.readdirSync(dir).filter(x=>x.endsWith('.schema.json')).map(x=>fs.readFileSync(path.join(dir,x),'utf8')).join('\n');for(const forbidden of ['HUMAN_VERDICT','AI_SUGGESTION','ACER','uniqueItems','additionalProperties'])assert.equal(text.includes(forbidden),false);assert.equal(text.includes('format'),false);});
test('profile truthfully binds the locked schema foundation and governed state',()=>{const{catalog,profile}=validateCatalog(),inputs={schemaManifest:json('conformance/core-lite-v0.2/schemas/manifest.json'),fixtureManifest:json('conformance/core-lite-v0.2/fixtures/manifest.json'),pkg:json('tools/core-conformance/package.json'),lock:json('tools/core-conformance/package-lock.json')};const rejects=(change,inputChange=()=>{})=>{const p=structuredClone(profile),i=structuredClone(inputs);change(p);inputChange(i);assert.throws(()=>validateProfileConsistency(p,catalog,i));};assert.equal(validateProfileConsistency(profile,catalog,inputs),true);rejects(p=>p.dependencies={ajv:'8.19.0'});rejects(()=>{},i=>i.pkg.dependencies={ajv:'8.19.0'});rejects(()=>{},i=>i.lock.packages[''].dependencies={ajv:'8.19.0'});rejects(p=>p.schema_foundation.direct_dependencies={ajv:'8.19.0'});rejects(p=>p.excluded.unshift('CONFORMANCE_EVENT_SCHEMAS'));rejects(p=>p.excluded.unshift('CONFORMANCE_FIXTURES'));rejects(p=>p.schema_foundation.schema_count++);rejects(p=>p.schema_foundation.fixture_case_count++);rejects(p=>p.schema_foundation.structurally_complete_requirements++);rejects(p=>p.schema_foundation.projection_covered_requirements++);rejects(p=>p.schema_foundation.conformance_claimed=true);rejects(p=>p.gate_state.lifecycle='CLOSED');rejects(p=>p.gate_state.technical_verdict='PASS');});
test('manifest resolver rejects traversal, symlinks, type confusion and inventory mutations',()=>{const temp=fs.mkdtempSync(path.join(os.tmpdir(),'janus-schema-containment-')),root=path.join(temp,'root'),outside=path.join(temp,'outside');try{fs.mkdirSync(path.join(root,'schemas'),{recursive:true});fs.mkdirSync(path.join(root,'fixtures'),{recursive:true});fs.mkdirSync(path.join(root,'nested','deep'),{recursive:true});fs.mkdirSync(path.join(root,'other'),{recursive:true});fs.mkdirSync(outside);const schema={$schema:'https://json-schema.org/draft/2020-12/schema',$id:'https://janus.invalid/test/a.schema.json',type:'object'};fs.writeFileSync(path.join(root,'schemas','a.schema.json'),JSON.stringify(schema));fs.writeFileSync(path.join(root,'fixtures','a.cases.json'),JSON.stringify({cases:[{case_id:'case-a'}]}));fs.writeFileSync(path.join(root,'nested','deep','valid.json'),JSON.stringify({valid:true}));fs.writeFileSync(path.join(root,'other','outside.schema.json'),JSON.stringify(schema));fs.writeFileSync(path.join(root,'other','outside.cases.json'),JSON.stringify({cases:[]}));fs.writeFileSync(path.join(outside,'linked.json'),JSON.stringify({linked:true}));fs.symlinkSync(path.join(outside,'linked.json'),path.join(root,'final-link.json'));fs.symlinkSync(outside,path.join(root,'intermediate-link'));
 assert.deepEqual(readContainedJson(root,'nested/deep/valid.json'),{valid:true});for(const value of ['../outside/linked.json','/etc/passwd','C:\\Windows\\system32','nested\\..\\outside','nested/\0bad.json','nested//deep/valid.json','nested/./deep/valid.json'])assert.throws(()=>readContainedJson(root,value));assert.throws(()=>readContainedJson(root,'final-link.json'));assert.throws(()=>readContainedJson(root,'intermediate-link/linked.json'));assert.throws(()=>readContainedJson(root,'nested'));assert.throws(()=>readContainedJson(root,'missing.json'));assert.throws(()=>readContainedJson(root,'other/outside.schema.json','schema'));assert.throws(()=>readContainedJson(root,'other/outside.cases.json','fixture'));
 const schemaManifest={schemas:[{schema_id:schema.$id,path:'schemas/a.schema.json'}]},fixtureManifest={fixture_files:['fixtures/a.cases.json'],case_count:1,case_ids:['case-a']};assert.equal(loadManifestFoundation(root,schemaManifest,fixtureManifest).cases.length,1);const mismatch=structuredClone(schemaManifest);mismatch.schemas[0].schema_id='https://janus.invalid/test/different.schema.json';assert.throws(()=>loadManifestFoundation(root,mismatch,fixtureManifest));const duplicatePath=structuredClone(schemaManifest);duplicatePath.schemas.push(structuredClone(duplicatePath.schemas[0]));assert.throws(()=>loadManifestFoundation(root,duplicatePath,fixtureManifest));fs.writeFileSync(path.join(root,'schemas','b.schema.json'),JSON.stringify(schema));const duplicateId={schemas:[...schemaManifest.schemas,{schema_id:schema.$id,path:'schemas/b.schema.json'}]};assert.throws(()=>loadManifestFoundation(root,duplicateId,fixtureManifest));const schemaB={...schema,$id:'https://janus.invalid/test/b.schema.json'};fs.writeFileSync(path.join(root,'schemas','b.schema.json'),JSON.stringify(schemaB));const twoSchemas={schemas:[...schemaManifest.schemas,{schema_id:schemaB.$id,path:'schemas/b.schema.json'}]};const duplicateFixture={...fixtureManifest,fixture_files:['fixtures/a.cases.json','fixtures/a.cases.json']};assert.throws(()=>loadManifestFoundation(root,twoSchemas,duplicateFixture));fs.writeFileSync(path.join(root,'fixtures','b.cases.json'),JSON.stringify({cases:[{case_id:'case-a'}]}));const duplicateCase={fixture_files:['fixtures/a.cases.json','fixtures/b.cases.json'],case_count:2,case_ids:['case-a','case-a']};assert.throws(()=>loadManifestFoundation(root,twoSchemas,duplicateCase));fs.writeFileSync(path.join(root,'fixtures','unlisted.cases.json'),JSON.stringify({cases:[]}));assert.throws(()=>loadManifestFoundation(root,twoSchemas,duplicateCase));}finally{fs.rmSync(temp,{recursive:true,force:true});}});

test('deterministic-scope-field-guards',()=>{
 const dir='conformance/core-lite-v0.2/';
 const schema=json(dir+'schemas/deterministic-search-scope.schema.json');
 const [positive,...negatives]=json(dir+'fixtures/deterministic-search-scope.cases.json').cases;
 const compile=value=>new Ajv2020({strict:true,allErrors:true,coerceTypes:false,useDefaults:false,removeAdditional:false}).compile(value);
 const validate=compile(schema);
 assert.equal(validate(positive.instance),true);
 assert.equal(negatives.length,7);
 const fields=['source_ref','subject_ref','filters','window','cutoff_ordinal','procedure_ref','procedure_version'];
 for(const [index,fixture] of negatives.entries()){
  const field=fields[index],nested=fixture.expected_instance_path==='/sources/0';
  const control=structuredClone(positive.instance);
  delete (nested?control.sources[0]:control)[field];
  assert.deepEqual(control,fixture.instance);
  assert.equal(validate(fixture.instance),false);
  assert.deepEqual(validate.errors.map(({keyword,instancePath,params})=>[keyword,instancePath,params.missingProperty]),
   [['required',fixture.expected_instance_path,field]]);
  const ablated=structuredClone(schema);
  const group=nested?ablated.properties.sources.items:ablated;
  group.required=group.required.filter(item=>item!==field);
  assert.equal(compile(ablated)(fixture.instance),true);
 }
});

test('versioned-expectation-field-guards',()=>{
 const dir='conformance/core-lite-v0.2/';
 const schema=json(dir+'schemas/versioned-e-minus-expectation.schema.json');
 const [positive,...negatives]=json(dir+'fixtures/versioned-e-minus-expectation.cases.json').cases;
 const compile=value=>new Ajv2020({strict:true,allErrors:true,coerceTypes:false,useDefaults:false,removeAdditional:false}).compile(value);
 const validate=compile(schema);
 assert.equal(validate(positive.instance),true);
 assert.equal(negatives.length,3);
 const fields=['provenance_version','through_ordinal','ordinal'];
 for(const [index,fixture] of negatives.entries()){
  const field=fields[index],parent=fixture.expected_instance_path.slice(1);
  const control=structuredClone(positive.instance);
  delete (parent?control[parent]:control)[field];
  assert.deepEqual(control,fixture.instance);
  assert.equal(validate(fixture.instance),false);
  assert.deepEqual(validate.errors.map(({keyword,instancePath,params})=>[keyword,instancePath,params.missingProperty]),
   [['required',fixture.expected_instance_path,field]]);
  const ablated=structuredClone(schema);
  const group=parent?ablated.properties[parent]:ablated;
  group.required=group.required.filter(item=>item!==field);
  assert.equal(compile(ablated)(fixture.instance),true);
 }
});

test('qualified-omission-reference-field-guards',()=>{
 const dir='conformance/core-lite-v0.2/';
 const schema=json(dir+'schemas/qualified-omission-references.schema.json');
 const [positive,...negatives]=json(dir+'fixtures/qualified-omission-references.cases.json').cases;
 const compile=value=>{
  const ajv=new Ajv2020({strict:true,allErrors:true,coerceTypes:false,useDefaults:false,removeAdditional:false});
  for(const name of ['profile-defs','audit-event','omission-detected']){
   ajv.addSchema(json(dir+'schemas/'+name+'.schema.json'));
  }
  return ajv.compile(value);
 };
 const validate=compile(schema);
 assert.equal(validate(positive.instance),true);
 assert.equal(negatives.length,3);
 const fields=['expectation_version','scope_version','cutoff_ordinal'];
 for(const [index,fixture] of negatives.entries()){
  const field=fields[index],nested=fixture.expected_instance_path==='/assertion_boundary/cutoffs/0';
  const control=structuredClone(positive.instance);
  delete (nested?control.assertion_boundary.cutoffs[0]:control)[field];
  assert.deepEqual(control,fixture.instance);
  assert.equal(validate(fixture.instance),false);
  assert.deepEqual(validate.errors.map(({keyword,instancePath,params})=>[keyword,instancePath,params.missingProperty]),
   [['required',fixture.expected_instance_path,field]]);
  const ablated=structuredClone(schema),constraints=ablated.allOf[1];
  const group=nested?constraints.properties.assertion_boundary.properties.cutoffs.items:constraints;
  group.required=group.required.filter(item=>item!==field);
  assert.equal(compile(ablated)(fixture.instance),true);
 }
});

test('canonical-log-record-fields',()=>{
 const dir='conformance/core-lite-v0.2/';
 const manifest=json(dir+'schemas/manifest.json');
 const definitions=manifest.schemas.map(item=>json(dir+item.path));
 const cases=json(dir+'fixtures/canonical-log-records.cases.json').cases;
 const fields={
  'canonical-management-receipt-missing-material':['canonical-management-receipt-valid','warehouse_ref'],
  'canonical-management-adjustment-missing-material':['canonical-management-adjustment-valid','warehouse_ref'],
  'canonical-schema-missing-version':['canonical-schema-management-v2','version'],
  'canonical-schema-missing-definition-field':['canonical-schema-management-v2','record_kind'],
  'canonical-audit-finding-missing-material':['canonical-audit-finding-valid','deficiency'],
  'canonical-audit-governance-event-missing-material':['canonical-audit-governance-event-valid','proof_ref']
 };
 const compile=(schemaId,ablate)=>{
  const ajv=new Ajv2020({strict:true,allErrors:true,coerceTypes:false,useDefaults:false,removeAdditional:false});
  for(const definition of definitions){
   const schema=structuredClone(definition);
   if(ablate&&schema.$id===schemaId)ablate(schema);
   ajv.addSchema(schema,schema.$id);
  }
  return ajv.getSchema(schemaId);
 };
 for(const fixture of cases){
  const validate=compile(fixture.schema_id);
  if(fixture.polarity==='VALID'){
   assert.equal(validate(fixture.instance),true);
   continue;
  }
  const [peer,field]=fields[fixture.case_id];
  const parent=fixture.expected_instance_path.slice(1);
  const control=structuredClone(cases.find(item=>item.case_id===peer).instance);
  delete (parent?control[parent]:control)[field];
  assert.deepEqual(control,fixture.instance);
  assert.equal(validate(fixture.instance),false);
  assert.deepEqual(validate.errors.map(({keyword,instancePath,params})=>[keyword,instancePath,params.missingProperty]),
   [['required',fixture.expected_instance_path,field]]);
  const mutated=compile(fixture.schema_id,schema=>{
   const group=parent?schema.properties[parent]:field==='proof_ref'?schema.allOf[1]:schema;
   group.required=group.required.filter(item=>item!==field);
  });
  assert.equal(mutated(fixture.instance),true);
 }
});

test('evidence-material-role-separation',()=>{
 const dir='conformance/core-lite-v0.2/';
 const cases=json(dir+'fixtures/evidence-material.cases.json').cases;
 const fields=['inspected_records','system_of_record_ref'];
 for(const [index,field] of fields.entries()){
  const [positive,negative]=cases.slice(2*index,2*index+2);
  const foreign=cases[2*(1-index)].instance;
  assert.deepEqual(negative.instance,{...positive.instance,[field]:foreign[field]});
  const schema=json(dir+'schemas/'+positive.schema_id.split('/').at(-1));
  const compile=value=>new Ajv2020({strict:true,allErrors:true,coerceTypes:false,useDefaults:false,removeAdditional:false}).compile(value);
  const validate=compile(schema);
  assert.equal(validate(positive.instance),true);
  assert.equal(validate(foreign),false);
  assert.equal(validate(negative.instance),false);
  assert.deepEqual(validate.errors.map(({keyword,instancePath,schemaPath})=>[keyword,instancePath,schemaPath]),[['not','','#/not']]);
  const {not:roleGuard,...ablated}=schema;
  assert.deepEqual(roleGuard,{type:'object',properties:{[field]:{}},required:[field]});
  for(const present of [null,false,0,'',[],{}]){
   assert.equal(validate({...positive.instance,[field]:present}),false);
   assert.deepEqual(validate.errors.map(({keyword,instancePath,schemaPath})=>[keyword,instancePath,schemaPath]),[['not','','#/not']]);
  }
  assert.equal(compile(ablated)(negative.instance),true);
 }
});

test('decision-role-review-material',()=>{
 const dir='conformance/core-lite-v0.2/';
 const schema=json(dir+'schemas/decision-role-review.schema.json');
 const cases=json(dir+'fixtures/decision-role-review.cases.json').cases;
 const compile=value=>new Ajv2020({strict:true,allErrors:true,coerceTypes:false,useDefaults:false,removeAdditional:false}).compile(value);
 const validate=compile(schema);
 const fields=[
  ['object_refs',null],
  ['evidence_refs','artifact_digest'],
  ['management_refs','units_received'],
  ['schema_ref','matching_object_refs']
 ];
 for(const [index,[role,missing]] of fields.entries()){
  const [positive,negative]=cases.slice(index*2,index*2+2);
  assert.equal(validate(positive.instance),true);
  assert.equal(validate(negative.instance),false);
  assert.deepEqual(validate.errors.map(({keyword,instancePath,params})=>[keyword,instancePath,params.missingProperty]),
   [[negative.expected_keyword,negative.expected_instance_path,missing??undefined]]);
  const withoutRoleGuard=structuredClone(schema);
  if(missing){
   const field=withoutRoleGuard.properties[role];
   const member=role==='schema_ref'?field:field.items;
   member.required=member.required.filter(name=>name!==missing);
  }else withoutRoleGuard.properties[role]=true;
  assert.equal(compile(withoutRoleGuard)(negative.instance),true);
 }
});

test('governed-temporal-material',()=>{
 const dir='conformance/core-lite-v0.2/';
 const cases=json(dir+'fixtures/temporal-source.cases.json').cases;
 const compile=spec=>new Ajv2020({strict:true,allErrors:true,coerceTypes:false,useDefaults:false,removeAdditional:false}).compile(spec);
 for(const [index,field] of ['occurred_at','recorded_at','search_executed_at'].entries()){
  const [positive,negative]=cases.slice(2*index,2*index+2);
  const spec=json(dir+'schemas/'+positive.schema_id.split('/').at(-1));
  const {[field]:reading,...missing}=positive.instance;
  assert.ok(reading);
  assert.deepEqual(missing,negative.instance);
  const verify=compile(spec);
  assert.equal(verify(positive.instance),true);
  assert.equal(verify(negative.instance),false);
  assert.deepEqual(verify.errors.map(({keyword,instancePath,params})=>[keyword,instancePath,params.missingProperty]),[['required','',field]]);
  spec.required=spec.required.filter(key=>key!==field);
  assert.equal(compile(spec)(negative.instance),true);
 }
});

test('accountability-material-link',()=>{
 const dir='conformance/core-lite-v0.2/';
 const schema=json(dir+'schemas/accountability-record.schema.json');
 const [positive,negative]=json(dir+'fixtures/accountability-record.cases.json').cases;
 const compile=value=>new Ajv2020({strict:true,allErrors:true,coerceTypes:false,useDefaults:false,removeAdditional:false}).compile(value);
 const validate=compile(schema);
 const missing=structuredClone(positive.instance);
 delete missing.act_evidence.artifact_digest;
 assert.deepEqual(missing,negative.instance);
 assert.equal(validate(positive.instance),true);
 assert.equal(validate(negative.instance),false);
 assert.deepEqual(validate.errors.map(({keyword,instancePath,params})=>[keyword,instancePath,params.missingProperty]),
  [['required','/act_evidence','artifact_digest']]);
 schema.properties.act_evidence.required=schema.properties.act_evidence.required.filter(key=>key!=='artifact_digest');
 assert.equal(compile(schema)(negative.instance),true);
});
