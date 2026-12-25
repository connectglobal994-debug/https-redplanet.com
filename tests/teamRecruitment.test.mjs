import test from 'node:test';
import assert from 'node:assert/strict';
import { applicationInput, offerInput, signaturePatch, recentPasswordAuth, CONSENT_VERSION, TEAM_ROLES } from '../lib/teamRecruitment.ts';
const app={roleKey:'video_editor',fullName:'Fixture Applicant',experience:'Synthetic work experience only',availability:'Test timezone',portfolioUrl:'https://www.youtube.com/watch?v=synthetic',consent:true};
test('all seven recruitment areas are available',()=>assert.equal(TEAM_ROLES.length,7));
test('requires consent, legitimate role and professional details',()=>{
  assert.equal(applicationInput(app).full_name,'Fixture Applicant');
  assert.equal(applicationInput({...app,roleKey:'administrator'}),null);
  assert.equal(applicationInput({...app,consent:false}),null);
  assert.equal(applicationInput({...app,experience:'x'}),null);
});
test('portfolio URLs accept public YouTube links and reject unsafe or credential links',()=>{
  assert.ok(applicationInput(app));
  for(const url of ['http://example.com','javascript:alert(1)','https://person:secret@example.com','https://example.test?token=secret','https://localhost','https://example.test#access_token=secret']) assert.equal(applicationInput({...app,portfolioUrl:url}),null);
});
const body='Synthetic example, no legal effect. Fixture Company, Fixture Signer and Fixture Applicant. '+ 'Lorem ipsum test fixture '.repeat(12);
const offer={title:'Synthetic offer',companyLegalName:'Fixture Company',companySignerName:'Fixture Signer',body,termsConfirmed:true};
test('offer validates completed terms and exact legal identities; template remains a draft',()=>{
  assert.ok(offerInput(offer,'Fixture Applicant'));
  assert.equal(offerInput({...offer,termsConfirmed:false},'Fixture Applicant'),null);
  assert.equal(offerInput({...offer,body:body+' ___'},'Fixture Applicant'),null);
  assert.equal(offerInput({...offer,body:body+' jurisdiction to be confirmed'},'Fixture Applicant'),null);
  assert.equal(offerInput(offer,'Wrong Applicant'),null);
});
const doc={id:'doc',applicant_id:'applicant',issuer_user_id:'issuer',status:'issued',body_hash:'a'.repeat(64),contractor_name:'Fixture Applicant',company_signer_name:'Fixture Signer',consent_version:CONSENT_VERSION};
const now='2026-12-26T00:00:00.000Z';
const sign={signature:'Fixture Applicant',bodyHash:doc.body_hash,consent:true};
test('contractor can sign only matching offer with consent, recent auth and enabled release',()=>{
  const actor={userId:'applicant',canIssue:false,recentAuth:true};
  assert.equal(signaturePatch(doc,actor,sign,now,true).status,'contractor_signed');
  for(const e of [{...sign,signature:'Wrong Name'},{...sign,consent:false},{...sign,bodyHash:'other'}]) assert.equal(signaturePatch(doc,actor,e,now,true),null);
  assert.equal(signaturePatch(doc,{...actor,recentAuth:false},sign,now,true),null);
  assert.equal(signaturePatch(doc,actor,sign,now,false),null);
  assert.equal(signaturePatch(doc,{...actor,userId:'other'},sign,now,true),null);
});
test('only issuing owner may countersign after applicant; cannot re-sign terminal state',()=>{
  const owner={userId:'issuer',canIssue:true,recentAuth:true};
  const input={...sign,signature:'Fixture Signer'};
  assert.equal(signaturePatch(doc,owner,input,now,true),null);
  const first={...doc,status:'contractor_signed'};
  assert.equal(signaturePatch(first,owner,input,now,true).status,'signed');
  assert.equal(signaturePatch(first,{...owner,userId:'other'},input,now,true),null);
  assert.equal(signaturePatch(first,{...owner,canIssue:false},input,now,true),null);
  assert.equal(signaturePatch({...doc,status:'signed'},owner,input,now,true),null);
});
test('freshness uses verified auth claims, not a flag supplied by the signature form',()=>{
  const at=Date.parse(now);
  assert.equal(recentPasswordAuth({amr:[{method:'password',timestamp:at/1000-60}]},at),true);
  assert.equal(recentPasswordAuth({amr:[{method:'password',timestamp:at/1000-901}]},at),false);
  assert.equal(recentPasswordAuth({amr:[{method:'password',timestamp:at/1000+1}]},at),false);
  assert.equal(recentPasswordAuth({recentAuth:true},at),false);
});
