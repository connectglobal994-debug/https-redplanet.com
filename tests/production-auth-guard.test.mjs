import test from 'node:test';
import assert from 'node:assert/strict';
import {databaseTargetAllowed,PRODUCTION_DATABASE_HOST,DEVELOPMENT_DATABASE_HOST} from '../lib/deploymentDatabase.mjs';
import {retryDeadline,restoredRetryDeadline,emailErrorKind} from '../lib/accountEmailRetry.ts';
test('production runtime and canonical hosts never accept a development endpoint',()=>{
 const dev={SUPABASE_URL:'https://'+DEVELOPMENT_DATABASE_HOST};
 const prod={SUPABASE_URL:'https://'+PRODUCTION_DATABASE_HOST};
 assert.equal(databaseTargetAllowed({...dev,VERCEL_ENV:'production'}),false);
 assert.equal(databaseTargetAllowed({...dev,VERCEL_ENV:'preview'},'www.xxxredplanet.com'),false);
 assert.equal(databaseTargetAllowed({...dev,VERCEL_ENV:'preview'},'xxxredplanet.com'),false);
 assert.equal(databaseTargetAllowed({...prod,VERCEL_ENV:'production'}),true);
 assert.equal(databaseTargetAllowed({...dev,VERCEL_ENV:'preview'},'redplanet-preview.vercel.app'),true);
 for(const bad of ['', 'http://'+PRODUCTION_DATABASE_HOST,'https://'+PRODUCTION_DATABASE_HOST+'.evil.invalid','https://'+PRODUCTION_DATABASE_HOST+'/wrong','https://user@'+PRODUCTION_DATABASE_HOST]){
  assert.equal(databaseTargetAllowed({VERCEL_ENV:'production',SUPABASE_URL:bad}),false);
 }
});
test('resend cooldown persists on refresh but expires and supports a longer provider interval',()=>{
 const now=100000;
 assert.equal(retryDeadline(now),now+60000);
 assert.equal(retryDeadline(now,180),now+180000);
 assert.equal(restoredRetryDeadline(String(now+60000),now+1000),now+60000);
 assert.equal(restoredRetryDeadline(String(now+60000),now+61000),0);
 assert.equal(restoredRetryDeadline('bogus',now),0);
 assert.equal(emailErrorKind({status:429}),'rate-limit');
 assert.equal(emailErrorKind({code:'email_not_confirmed'}),'unconfirmed');
 assert.equal(emailErrorKind({code:'email_address_not_authorized'}),'delivery');
});
