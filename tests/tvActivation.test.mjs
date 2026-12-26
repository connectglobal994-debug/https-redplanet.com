import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {tvStorageUrl,encodedTVPath,programDue,verifiedLiveUrl} from '../lib/tvPlaybackPolicy.ts';
import {verifyMuxSignature} from '../lib/muxWebhookPolicy.ts';
import {workflowReadiness,safeAutomationPayload} from '../lib/automationReleasePolicy.ts';
const base='https://fixture.supabase.co',path='owner/media/source.mp4';
test('storage signature path normalizes relative, full and prefixed URLs',()=>{
 for(const url of ['/object/sign/rp-tv-media/'+path+'?token=test','/storage/v1/object/sign/rp-tv-media/'+path+'?token=test',base+'/storage/v1/object/sign/rp-tv-media/'+path+'?token=test']) assert.equal(tvStorageUrl(url,base,path,'sign'),base+'/storage/v1/object/sign/rp-tv-media/'+path+'?token=test');
});
test('reject cross-origin, wrong bucket, wrong object, tokenless and traversing storage paths',()=>{
 for(const url of ['https://evil.invalid/storage/v1/object/sign/rp-tv-media/'+path+'?token=test','/object/sign/private/'+path+'?token=test','/object/sign/rp-tv-media/other?token=test','/object/sign/rp-tv-media/'+path,'//evil.invalid/object/sign/rp-tv-media/'+path])assert.equal(tvStorageUrl(url,base,path,'sign'),null);
 assert.equal(encodedTVPath('owner/../file'),null);assert.equal(encodedTVPath('/root'),null);
});
test('signed upload only targets expected private object',()=>assert.equal(tvStorageUrl('/object/upload/sign/rp-tv-media/'+path,base,path,'upload/sign','test'),base+'/storage/v1/object/upload/sign/rp-tv-media/'+path+'?token=test'));
test('future and invalid programme schedules are not playable',()=>{const now=Date.parse('2026-12-26T00:00:00Z');assert.equal(programDue(null,now),true);assert.equal(programDue('2026-12-25T00:00:00Z',now),true);assert.equal(programDue('2027-01-01T00:00:00Z',now),false);assert.equal(programDue('bad',now),false);});
test('live playback requires configured provider, active stream and public playback policy',()=>{const stream={status:'active',playback_id:'fixture123',playback_policy:'public',test_mode:false};assert.equal(verifiedLiveUrl(stream,false,true),'https://stream.mux.com/fixture123.m3u8');assert.equal(verifiedLiveUrl(stream,false,false),null);assert.equal(verifiedLiveUrl({...stream,status:'idle'},false,true),null);assert.equal(verifiedLiveUrl({...stream,status:'disconnected'},false,true),null);assert.equal(verifiedLiveUrl({...stream,playback_policy:'signed'},false,true),null);assert.equal(verifiedLiveUrl({...stream,test_mode:true},false,true),null);assert.ok(verifiedLiveUrl({...stream,test_mode:true},true,true));});
test('Mux webhook HMAC rejects forged, stale and modified input',()=>{const raw='{"type":"fixture"}',secret='test-fixture-only';const sign=t=>'t='+t+',v1='+createHmac('sha256',secret).update(t+'.'+raw).digest('hex');const now=Math.floor(Date.now()/1000);assert.ok(verifyMuxSignature(raw,sign(now),secret));assert.equal(verifyMuxSignature(raw+' ',sign(now),secret),false);assert.equal(verifyMuxSignature(raw,sign(now-301),secret),false);assert.equal(verifyMuxSignature(raw,sign(now),'wrong'),false);});
const gates={daily_news_digest:'n8n',instagram_approved_publish:'meta_graph_api',instagram_content_drafts:'meta_graph_api',knowledge_catalog_refresh:'supabase_ai_knowledge',music_upload_alert:'n8n_telegram',performance_signals:'official_analytics_apis',platform_health_monitor:'vercel_supabase',trading_risk_monitor:'red_planet_trading_api',whatsapp_inquiry_triage:'whatsapp_cloud_api'};
for(const [key,provider] of Object.entries(gates)){test('activation preflight blocks unconfigured '+key,()=>{const r=workflowReadiness(key,provider,{},false,true);assert.equal(r.ready,false);assert.ok(r.missing.length>=3);});}
test('callback result cannot contain obvious credentials',()=>{assert.equal(safeAutomationPayload({result:'fixture'}),true);assert.equal(safeAutomationPayload({access_token:'fixture'}),false);assert.equal(safeAutomationPayload({data:'x'.repeat(17000)}),false);});

import {readFileSync} from 'node:fs';
test('TV CSP allows HTTPS Supabase and Mux playback while retaining frame and transport protection',()=>{const config=readFileSync(new URL('../next.config.js',import.meta.url),'utf8');assert.match(config,/media-src[^"\n]*https:\/\/\*\.supabase\.co[^"\n]*https:\/\/\*\.mux\.com/);assert.match(config,/img-src[^"\n]*https:\/\/\*\.supabase\.co/);assert.match(config,/connect-src[^"\n]*https:\/\/\*\.mux\.com/);assert.match(config,/frame-ancestors 'none'/);assert.match(config,/Strict-Transport-Security/);});
