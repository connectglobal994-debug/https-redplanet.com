// Only aggregate counts are projected to Notion. Never include trigger text, account IDs or provider errors.
type Database = <T>(path:string, init?: RequestInit)=>Promise<T>;
type Workflow = {id:string; workflow_key:string; enabled:boolean; status:string};
type Run = {id:string; workflow_id:string; status:string; created_at:string; result:unknown};
const queues = new Set(['human_escalation','support','sales','general']);
const states = new Set(['awaiting_approval','queued','running','succeeded','failed','blocked','cancelled']);
export function triageSummary(value:unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const row=value as Record<string,unknown>;
  if(typeof row.queue !== 'string' || !queues.has(row.queue) || row.outboundSent !== false ||
     row.requiresHumanReview !== true || typeof row.synthetic !== 'boolean')return null;
  return {queue:row.queue,synthetic:row.synthetic};
}
export async function readWorkflowSummary(admin:Database, environment:string|undefined) {
  const [workflows,runs]=await Promise.all([
    admin<Workflow[]>('rp_automation_workflows?select=id,workflow_key,enabled,status&limit=101',{signal:AbortSignal.timeout(6000)}),
    admin<Run[]>('rp_automation_runs?select=id,workflow_id,status,created_at,result&order=created_at.desc,id.desc&limit=20',{signal:AbortSignal.timeout(6000)}),
  ]);
  if(!Array.isArray(workflows)||!workflows.length||workflows.length>100||!Array.isArray(runs)||runs.length>20||
    runs.some(run=>!states.has(run.status)))throw Error('Could not verify the workflow records.');
  const enabled=workflows.filter(w=>w.enabled && w.status==='enabled').length;
  const recent=runs.map(r=>{
    const workflow=workflows.find(w=>w.id===r.workflow_id);
    return {id:r.id, workflowId:r.workflow_id,createdAt:r.created_at,status:r.status,
      triage:workflow?.workflow_key==='whatsapp_inquiry_triage' && r.status==='succeeded'?triageSummary(r.result):null};
  });
  const count=(...statuses:string[])=>recent.filter(run=>statuses.includes(run.status)).length;
  const stamp=new Date().toISOString();
  const scope=environment==='production'?'Production':environment==='preview'?'Preview':'Development';
  const snapshot=[
    'Red Planet workflow status',
    scope+' · '+stamp,
    enabled+' of '+workflows.length+' workflows enabled',
    recent.length===0?'No runs recorded.':[
      'Latest '+recent.length+' runs (including tests)',
      count('awaiting_approval')+' awaiting approval',count('queued','running')+' in progress',
      count('succeeded')+' succeeded',count('failed','blocked')+' failed or blocked',count('cancelled')+' cancelled',
    ].join(' · '),
  ].join('\n');
  return {snapshot,recent};
}
export type WorkflowSummary=Awaited<ReturnType<typeof readWorkflowSummary>>;
