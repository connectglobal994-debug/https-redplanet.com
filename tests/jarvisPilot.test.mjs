import test from 'node:test';
import assert from 'node:assert/strict';
import { acceptPilotResult, decidePilotBrief } from '../lib/jarvisPilot.ts';
const run={runId:'run1',workspaceId:'brand1',revision:0,stage:'research',spentMicros:0,sourceCount:0,briefVersion:null};
const control={paused:false,monthlyLimitMicros:1000,committedMicros:100,reservedMicros:50};
const event={runId:'run1',workspaceId:'brand1',expectedRevision:0,engine:'research',costMicros:10,sourceCount:2};
test('research proceeds only with sources',()=>{
  assert.equal(acceptPilotResult(run,{...event,sourceCount:0},control).ok,false);
  assert.equal(acceptPilotResult(run,event,control).run.stage,'strategy');
});
test('duplicate revision, other tenant, and skipped engine denied',()=>{
  for(const e of [{...event,workspaceId:'other'}, {...event,expectedRevision:1},{...event,engine:'creative'}]) assert.equal(acceptPilotResult(run,e,control).ok,false);
  const next=acceptPilotResult(run,event,control).run;
  assert.equal(acceptPilotResult(next,event,control).ok,false);
});
test('pause, invalid costs and budget overruns fail closed',()=>{
  for(const ctrl of [{...control,paused:true},{...control,monthlyLimitMicros:0},{...control,committedMicros:1001},{...control,reservedMicros:9}]) assert.equal(acceptPilotResult(run,event,ctrl).ok,false);
  assert.equal(acceptPilotResult(run,{...event,costMicros:-1},control).ok,false);
});
test('three-engine chain reaches human approval but never dispatches',()=>{
  const a=acceptPilotResult(run,event,control).run;
  const b=acceptPilotResult(a,{...event,expectedRevision:1,engine:'strategy'},control).run;
  const c=acceptPilotResult(b,{...event,expectedRevision:2,engine:'creative',briefVersion:'brief1'},control).run;
  assert.equal(c.stage,'awaiting_approval'); assert.equal(c.spentMicros,30);
  const d={workspaceId:'brand1',runId:'run1',expectedRevision:3,briefVersion:'brief1',approve:true};
  assert.equal(decidePilotBrief(c,d,{workspaceId:'other',verifiedReviewer:true},false).ok,false);
  assert.equal(decidePilotBrief(c,d,{workspaceId:'brand1',verifiedReviewer:false},false).ok,false);
  assert.equal(decidePilotBrief(c,{...d,briefVersion:'changed'},{workspaceId:'brand1',verifiedReviewer:true},false).ok,false);
  assert.equal(decidePilotBrief(c,d,{workspaceId:'brand1',verifiedReviewer:true},true).ok,false);
  const approved=decidePilotBrief(c,d,{workspaceId:'brand1',verifiedReviewer:true},false);
  assert.equal(approved.run.stage,'approved');
  assert.equal(decidePilotBrief(approved.run,d,{workspaceId:'brand1',verifiedReviewer:true},false).ok,false);
});
