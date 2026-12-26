import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {demoRiskPreview} from '../lib/demoRisk.ts';
import {COURSES,passedCourse} from '../lib/academyCurriculum.ts';
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('demo calculation is precise and fails closed for invalid bounds',()=>{
 assert.deepEqual(demoRiskPreview(10000,{riskPerTradePct:.5,maxDailyLossPct:2,maxOpenPositions:3}),{trade:50,daily:200,combined:150});
 for(const config of [{riskPerTradePct:3,maxDailyLossPct:4,maxOpenPositions:1},{riskPerTradePct:1,maxDailyLossPct:.5,maxOpenPositions:1},{riskPerTradePct:.5,maxDailyLossPct:2,maxOpenPositions:1.5}]) assert.equal(demoRiskPreview(10000,config),null);
 assert.equal(demoRiskPreview(NaN,{riskPerTradePct:.5,maxDailyLossPct:2,maxOpenPositions:1}),null);
});
test('academy completion accepts only an exact published practice answer',()=>{
 for(const course of COURSES){assert.equal(passedCourse(course.code,course.correct),true);assert.equal(passedCourse(course.code,(course.correct+1)%3),false);assert.equal(passedCourse(course.code,String(course.correct)),false);}
 assert.equal(passedCourse('unknown',0),false);
});
test('new workspace endpoints preserve authenticated user scope and role limits',()=>{
 const academy=file('app/api/academy/route.ts'),kpi=file('app/api/operations/kpis/route.ts'),rest=file('lib/workspaceData.ts');
 assert.match(academy,/user_id:id/);assert.match(academy,/sameOrigin\(request\)/);assert.match(academy,/passedCourse\(body.code,body.answer\)/);
 assert.match(kpi,/roles.includes\('administrator'\)/);assert.match(kpi,/owner_id=eq\./);assert.match(kpi,/current_value:b.current/);
 assert.match(rest,/isPublicSupabaseKey\(key\)/);assert.match(rest,/Authorization','Bearer '\+token/);
});
test('growth and trading have usable inputs without triggering external actions',()=>{
 const growth=file('components/GrowthPlanner.tsx'),trade=file('components/TradingWorkbench.tsx'),api=file('app/api/trading/workspace/route.ts');
 assert.match(growth,/account count/);assert.match(growth,/service request, not an OAuth connection or a purchase/);
 assert.match(trade,/method:'PUT'/);assert.match(api,/bot_enabled: false/);assert.match(api,/executionAvailable: false/);
});
test('chat navigation, user bubble alignment and explicit model choice survive redesign',()=>{
 const ai=file('app/ai/page.tsx');
 assert.match(ai,/lg:grid-cols-\[260px_minmax\(0,1fr\)\]/);
 assert.match(ai,/m.role === 'user' \? 'justify-start' : 'justify-end'/);
 assert.match(ai,/allowExternalLLM:aiMode==='model'/);assert.match(ai,/Pins are kept on this device/);
 assert.match(ai,/Projects & research/);assert.match(ai,/VoiceRecorder/);
});
