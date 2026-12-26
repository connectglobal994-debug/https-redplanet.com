'use client';
import {useState} from 'react';
import {REHEARSALS,rehearsalDefaults,rehearseWorkflow} from '@/lib/automationRehearsal';

export default function AutomationRehearsal(){
  const [key,setKey]=useState('daily_news_digest');
  const [values,setValues]=useState(()=>rehearsalDefaults('daily_news_digest'));
  const [result,setResult]=useState<ReturnType<typeof rehearseWorkflow>|null>(null);
  const [error,setError]=useState('');
  const config=REHEARSALS.find(item=>item.key===key)!;
  function reset(next:string){setKey(next);setValues(rehearsalDefaults(next));setResult(null);setError('');}
  return <section id="workflow-rehearsal" className="mt-8 scroll-mt-24 rounded-3xl border border-white/10 bg-white/[0.025] p-5 sm:p-7">
    <h2 className="text-xl font-semibold">Workflow rehearsal</h2>
    <p className="mt-2 text-sm leading-6 text-neutral-400">Try the nine workflows and a planned email draft using sample inputs. These local previews do not call n8n, an AI model, social accounts, a broker or email servers. No inputs are saved.</p>
    <div className="mt-5 grid gap-5 lg:grid-cols-2">
      <form className="space-y-4" onSubmit={e=>{e.preventDefault();setError('');setResult(null);try{setResult(rehearseWorkflow(key,values));}catch(cause){setError(cause instanceof Error?cause.message:'Invalid sample.');}}}>
        <label className="block text-sm font-medium">Workflow<select value={key} onChange={e=>reset(e.target.value)} className="mt-2 w-full rounded-xl border border-white/15 bg-[#13141b] p-3 text-sm text-white">{REHEARSALS.map(item=><option key={item.key} value={item.key}>{item.label}{item.planned?' (planned)':''}</option>)}</select></label>
        <p className="text-xs leading-5 text-neutral-400">{config.description}</p>
        {config.fields.map(field=><label key={field.key} className="block text-sm font-medium">{field.label}{field.multiline?<textarea required rows={4} maxLength={2000} value={values[field.key]} onChange={e=>{setValues(v=>({...v,[field.key]:e.target.value}));setResult(null);}} className="mt-2 block w-full rounded-xl border border-white/15 bg-black/30 p-3 text-sm"/>:<input required maxLength={2000} value={values[field.key]} onChange={e=>{setValues(v=>({...v,[field.key]:e.target.value}));setResult(null);}} className="mt-2 block w-full rounded-xl border border-white/15 bg-black/30 p-3 text-sm"/>}</label>)}
        <div className="flex flex-wrap gap-3"><button type="submit" className="rounded-xl bg-neonCyan px-5 py-3 text-sm font-bold text-deepSpace">Run rehearsal</button><button type="button" onClick={()=>reset(key)} className="rounded-xl border border-white/15 px-5 py-3 text-sm">Reset sample</button></div>
        {error&&<p role="alert" className="text-sm text-red-300">{error}</p>}
      </form>
      <div className="rounded-2xl border border-white/10 bg-black/30 p-5" aria-live="polite">
        <p className="text-sm font-semibold">Review output</p>
        {result?<><p className="mt-3 text-xs font-medium text-neonCyan">Preview generated · no dispatch</p><pre className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-neutral-200">{result.output}</pre></>:<p className="mt-4 text-sm leading-6 text-neutral-400">Run a sample to see the draft, calculation or proposed review action here.</p>}
      </div>
    </div>
    <p className="mt-4 text-xs text-neutral-400">Use fictional examples, not customer information or credentials. Real automation requires provider authorization, acceptance testing and administrator approval.</p>
  </section>;
}
