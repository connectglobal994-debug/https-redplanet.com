import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nairobiDate,validDate,taskInput,officeSummary} from '../lib/officeWorkspace.ts';
import {interpretHealth} from '../lib/controlCenterHealth.ts';
test('Office date and task inputs respect Nairobi day and date validity',()=>{
 assert.equal(nairobiDate(new Date('2026-12-25T21:05:00Z')),'2026-12-26');
 assert.equal(validDate('2026-02-30'),false);
 assert.equal(validDate('2026-02-28'),true);
 assert.deepEqual(taskInput({title:' Draft ',description:'',priority:'high',dueDate:null}),{title:'Draft',description:null,priority:'high',due_at:null});
 assert.equal(taskInput({title:' ',description:'',priority:'high',dueDate:null}),null);
 assert.equal(taskInput({title:'Task',description:'',priority:'unknown',dueDate:null}),null);
});
test('Brief ranks open overdue, blocked, urgent tasks; excludes completed',()=>{
 const tasks=[{id:'1',status:'done',priority:'urgent',due_at:'2026-12-01'},{id:'2',status:'todo',priority:'urgent',due_at:null},{id:'3',status:'blocked',priority:'low',due_at:null},{id:'4',status:'doing',priority:'low',due_at:'2026-12-25'}];
 const result=officeSummary(tasks,'2026-12-26');assert.equal(result.open,3);assert.equal(result.done,1);assert.equal(result.overdue,1);assert.equal(result.blocked,1);assert.deepEqual(result.next.map(t=>t.id),['4','3','2']);
});
test('Health checks distinguish configured APIs from commercial operation',()=>{
 assert.equal(interpretHealth('/api/automations',{workflows:[{enabled:false,readiness:{ready:true}}],integration:{dispatchReady:true}}).status,'attention');
 assert.equal(interpretHealth('/api/automations',{workflows:[{enabled:true,readiness:{ready:true}}],integration:{dispatchReady:true}}).status,'online');
 assert.equal(interpretHealth('/api/automations',{workflows:[],integration:{dispatchReady:true}}).status,'attention');
 assert.equal(interpretHealth('/api/billing/stripe/status',{configured:true}).status,'attention');
 assert.equal(interpretHealth('/api/chat/status',{modelModeAvailable:false}).status,'attention');
 assert.equal(interpretHealth('/api/operations/kpis',{kpis:[]}).status,'attention');
 assert.equal(interpretHealth('/api/trading/workspace',{executionAvailable:false}).status,'attention');
});
test('Office routes use verified current account, RLS, and same-origin writes',()=>{
 const api=readFileSync(new URL('../app/api/office/route.ts',import.meta.url),'utf8');
 assert.match(api,/getAuthenticatedUserId\(request\)/);
 assert.match(api,/assignee_id=eq\.'\+id/);assert.match(api,/assignee_id:id,created_by:id/);
 assert.match(api,/user_id:id,update_date:today/);assert.equal((api.match(/sameOrigin\(request\)/g)||[]).length,2);
 assert.doesNotMatch(api,/supabaseAdmin|SERVICE_ROLE/);
});
