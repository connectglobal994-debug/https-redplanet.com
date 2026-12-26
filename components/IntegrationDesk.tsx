'use client';
import {useState,useEffect,useCallback} from 'react';
import type {ComposioStatus,ComposioToolkit} from '@/lib/composioConnection';
import type {WorkflowSummary} from '@/lib/workflowSummary';

type Desk = {
  connections:ComposioStatus[];summary:WorkflowSummary|null;
  inboundConfigured:boolean;automaticSync:boolean;transport:boolean;
  whatsappMissing:string[];notionUrl:string|null;
};
type Props = {workflows:{id:string;name:string}[];revision:number};
const labels={notion:'Notion',gmail:'Gmail',whatsapp:'WhatsApp Business'};
const statuses={needs_setup:'Setup required',disconnected:'Awaiting authorization',ambiguous:'Choose one account in settings',unavailable:'Verification unavailable',connected:'Authorized'};
const button='rounded-xl border border-white/20 px-4 py-2.5 text-sm font-semibold transition hover:border-neonCyan hover:text-neonCyan disabled:cursor-wait disabled:opacity-50';
const action='rounded-xl bg-neonCyan px-4 py-2.5 text-sm font-semibold text-deepSpace hover:brightness-110 disabled:opacity-50';
const descriptions={
  notion:'Share workflow totals with the team. Customer messages and account details stay out of the report.',
  gmail:'Authorize the team mailbox for future draft review. This desk does not read or send email.',
  whatsapp:'Verify the business number before approving incoming inquiries for n8n classification.',
};

export default function IntegrationDesk({workflows,revision}:Props) {
  const [desk,setDesk]=useState<Desk|null>(null);
  const [busy,setBusy]=useState('');
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [link,setLink]=useState<{toolkit:ComposioToolkit;url:string}|null>(null);
  const refresh=useCallback(async(signal?:AbortSignal)=>{
    setBusy('refresh');setError('');setLink(null);setNotice('');
    try{
      const response=await fetch('/api/integrations/desk',{cache:'no-store',signal});
      if(!response.ok)throw Error('Connection status unavailable. Check your administrator session.');
      const data=await response.json();
      if(!signal?.aborted)setDesk(data);
    }catch(e){
      if(!signal?.aborted){setDesk(null);setError(e instanceof Error?e.message:'Unable to load connections.');}
    }finally{if(!signal?.aborted)setBusy('');}
  },[]);
  useEffect(()=>{const c=new AbortController();void refresh(c.signal);return()=>c.abort();},[refresh,revision]);

  async function perform(operation:'connect'|'verify'|'sync',toolkit:ComposioToolkit){
    setBusy(toolkit);setError('');setLink(null);setNotice('');
    try{
      const response=await fetch('/api/integrations/desk',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:operation,toolkit})});
      const data=await response.json();
      if(!response.ok)throw Error(data.error||'Operation could not be verified.');
      if(operation==='connect'&&typeof data.redirectUrl==='string'&&new URL(data.redirectUrl).origin==='https://connect.composio.dev'){
        setLink({toolkit,url:data.redirectUrl});
      }else if(operation==='verify'&&data.verified===true){
        setNotice(toolkit==='notion'?'Notion page access verified.':'WhatsApp Business phone ID verified.');
      }else if(operation==='sync'&&data.synced===true){
        setDesk(previous=>previous?.summary?{...previous,summary:{...previous.summary,snapshot:data.snapshot}}:previous);
        setNotice('Workflow counts saved to Notion.');
      }else throw Error('The provider response was incomplete.');
    }catch(e){setError(e instanceof Error?e.message:'Connection failed.');}
    finally{setBusy('');}
  }

  return <section id="connections" className="scroll-mt-24 mt-8 rounded-3xl border border-white/10 bg-white/[0.025] p-5 sm:p-7">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-2xl font-semibold tracking-tight">Connected services</h2>
      <button type="button" className={button} disabled={!!busy} onClick={()=>void refresh()}>{busy==='refresh'?'Checking…':'Check connections'}</button>
    </div>
    <p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-400">Use Composio to authorize each Red Planet account. After consent, return here and check connections again.</p>
    {desk&&<>
      <div className="mt-5 grid gap-4 md:grid-cols-3">{desk.connections.map(item=>
        <article className="flex min-w-0 flex-col rounded-2xl border border-white/10 bg-black/20 p-5" key={item.toolkit}>
          <h3 className="font-semibold">{labels[item.toolkit]}</h3>
          <p className={'mt-1 text-xs '+(item.connected?'text-emerald-300':'text-amber-200')}>{statuses[item.status]}</p>
          <p className="mt-3 text-sm leading-6 text-neutral-400">{descriptions[item.toolkit]}</p>
          {!!item.missing.length&&<details className="mt-3 text-xs text-neutral-400"><summary className="cursor-pointer text-white">Missing server settings</summary><ul className="mt-2 space-y-2 break-all font-mono">{item.missing.map(name=><li key={name}>{name}</li>)}</ul></details>}
          <div className="mt-auto flex flex-wrap gap-2 pt-5">
            {item.status==='disconnected'&&link?.toolkit!==item.toolkit&&<button type="button" disabled={!!busy} className={action} onClick={()=>void perform('connect',item.toolkit)}>Connect {labels[item.toolkit]}</button>}
            {link?.toolkit===item.toolkit&&<a href={link.url} className={action} target="_blank" rel="noreferrer">Continue to Composio ↗</a>}
            {item.status==='needs_setup'&&<a className={button} href="https://dashboard.composio.dev/" target="_blank" rel="noreferrer">Composio settings ↗</a>}
            {item.connected&&item.toolkit!=='gmail'&&<button type="button" disabled={!!busy} className={button} onClick={()=>void perform('verify',item.toolkit)}>Verify {item.toolkit==='notion'?'page':'number'}</button>}
            {item.toolkit==='notion'&&desk.notionUrl&&<a href={desk.notionUrl} className={button} target="_blank" rel="noreferrer">Open status page ↗</a>}
          </div>
        </article>)}</div>
      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <div className="min-w-0 rounded-2xl bg-black/25 p-5">
          <h3 className="font-semibold">Notion report</h3>
          {desk.summary?<pre className="mt-3 whitespace-pre-wrap break-words font-sans text-sm leading-6 text-neutral-300">{desk.summary.snapshot}</pre>:<p className="mt-3 text-sm text-amber-200">Workflow data unavailable. Check the database connection.</p>}
          <p className="mt-3 text-xs text-neutral-400">{desk.automaticSync?'Automatic updates requested after terminal n8n results.':'Automatic updates are off.'}</p>
          {desk.connections.some(c=>c.toolkit==='notion'&&c.connected)&&desk.summary&&desk.notionUrl&&<button type="button" disabled={!!busy} onClick={()=>void perform('sync','notion')} className={action+' mt-4'}>Sync latest counts to Notion</button>}
        </div>
        <div className="min-w-0 rounded-2xl bg-black/25 p-5">
          <h3 className="font-semibold">WhatsApp intake</h3>
          <p className="mt-3 text-sm leading-6 text-neutral-300">{desk.inboundConfigured?'Inbound settings present. Confirm delivery using a test inquiry.':'Inbound routing is paused or incomplete.'}</p>
          <p className="mt-2 text-xs text-neutral-400">Meta callback path</p>
          <code className="mt-1 block break-all text-xs leading-5 text-neutral-300">/api/integrations/whatsapp/webhook</code>
          {!!desk.whatsappMissing.length&&<details className="mt-3 text-xs text-neutral-400"><summary className="cursor-pointer text-white">Review setup requirements</summary><ul className="mt-2 space-y-1 break-words">{desk.whatsappMissing.map(name=><li key={name}>{name}</li>)}</ul></details>}
        </div>
      </div>
    </>}
    {busy&&busy!=='refresh'&&<p role="status" className="mt-4 text-sm text-neutral-300">Contacting provider…</p>}
    {notice&&<p role="status" className="mt-4 text-sm text-emerald-300">{notice}</p>}
    {error&&<p role="alert" className="mt-4 text-sm text-red-300">{error}</p>}
    {desk?.summary&&<div className="mt-6">
      <h3 className="font-semibold">Recent workflow runs</h3>
      {!desk.summary.recent.length&&<p className="mt-2 text-sm text-neutral-400">No runs recorded. Local rehearsals do not create runs.</p>}
      <ul className="mt-2 divide-y divide-white/10">{desk.summary.recent.map(run=><li key={run.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
        <div><p>{workflows.find(w=>w.id===run.workflowId)?.name??'Workflow'}</p>
        <p className="mt-1 text-xs text-neutral-400">{new Date(run.createdAt).toLocaleString()} · {run.id.slice(0,8)}</p>
        {run.triage&&<p className="mt-2 text-xs text-neonCyan">{run.triage.synthetic?'Test · ':''}{run.triage.queue.replaceAll('_',' ')} · Human review required · No reply sent</p>}</div>
        <span className="text-neutral-300">{run.status.replaceAll('_',' ')}</span>
      </li>)}</ul>
    </div>}
  </section>;
}
