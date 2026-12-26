'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import PaperScenarioDesk from './PaperScenarioDesk';
import {demoRiskPreview} from '@/lib/demoRisk';

const field='mt-2 block w-full rounded-xl border border-white/15 bg-black/30 px-3 py-3 text-white';
export default function TradingWorkbench(){
  const [balance,setBalance]=useState('10000');
  const [risk,setRisk]=useState('0.5');
  const [daily,setDaily]=useState('2');
  const [positions,setPositions]=useState('3');
  const [busy,setBusy]=useState(true);
  const [signed,setSigned]=useState(false);
  const [status,setStatus]=useState('Checking workspace…');
  const [loaded,setLoaded]=useState(false);
  const values={riskPerTradePct:Number(risk),maxDailyLossPct:Number(daily),maxOpenPositions:Number(positions)};
  const preview=demoRiskPreview(Number(balance),values);
  useEffect(()=>{let active=true;async function load(){
    try {await fetch('/api/account/session',{cache:'no-store'});const r=await fetch('/api/trading/workspace',{cache:'no-store'});const d=await r.json();if(!active)return;
      if(r.status===401){setSigned(false);setStatus('Sign in to save demo preferences. The calculator works without an account.');return;}
      if(!r.ok)throw Error(d.error||'Workspace unavailable.');setSigned(true);
      if(d.workspace){setRisk(String(d.workspace.risk_per_trade_pct));setDaily(String(d.workspace.max_daily_loss_pct));setPositions(String(d.workspace.max_open_positions));}
      setLoaded(true);setStatus(d.workspace?'Saved demo preferences loaded.':'Set your demo preferences.');
    }catch(e){if(active)setStatus(e instanceof Error?e.message:'Workspace unavailable.');}finally{if(active)setBusy(false);}
  }void load();return()=>{active=false};},[]);
  async function save(){if(!signed||!loaded||busy||!preview)return;setBusy(true);try{
    const r=await fetch('/api/trading/workspace',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});const d=await r.json();if(!r.ok)throw Error(d.error||'Could not save.');setStatus(d.message);
  }catch(e){setStatus(e instanceof Error?e.message:'Could not save.');}finally{setBusy(false);}}
  return <><section id="demo-workbench" className="grid gap-5 rounded-3xl border border-white/10 bg-[#11131c] p-5 sm:p-8 lg:grid-cols-2">
    <div><div className="text-emerald-300 text-xs font-semibold">DEMO · NO ORDERS</div><h2 className="mt-2 text-2xl font-bold">Risk planning desk</h2><p className="mt-2 text-sm text-neutral-400">Enter a hypothetical balance and risk limits. Preview a cash-risk budget, not a position sizing recommendation or live account balance.</p>
    <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();void save();}}>
      <label className="text-sm text-neutral-300">Hypothetical balance (USD)<input className={field} type="number" min="1" max="1000000000" step="0.01" value={balance} onChange={e=>setBalance(e.target.value)} required/></label>
      <label className="text-sm text-neutral-300">Risk per trade (%)<input className={field} type="number" min=".01" max="2" step=".01" value={risk} onChange={e=>setRisk(e.target.value)} required/></label>
      <label className="text-sm text-neutral-300">Daily loss cap (%)<input className={field} type="number" min=".1" max="5" step=".01" value={daily} onChange={e=>setDaily(e.target.value)} required/></label>
      <label className="text-sm text-neutral-300">Open position cap<input className={field} type="number" min="1" max="10" step="1" value={positions} onChange={e=>setPositions(e.target.value)} required/></label>
      {signed?<button disabled={busy||!loaded||!preview} className="rounded-xl bg-marsRed px-4 py-3 text-sm font-bold disabled:opacity-40">Save demo limits</button>:<Link href="/account" className="rounded-xl border border-white/15 px-4 py-3 text-center text-sm font-bold">Sign in to save</Link>}
    </form><p role="status" className="mt-4 text-xs text-neutral-400">{status}</p></div>
    <div className="rounded-2xl border border-white/10 bg-black/20 p-6"><h3 className="font-semibold">Risk preview</h3>{preview?<dl className="mt-6 space-y-5">{[['Per-trade budget',preview.trade],['Daily loss budget',preview.daily],['Combined planned risk before daily cap',preview.combined]].map(([label,value])=><div key={label}><dt className="text-sm text-neutral-400">{label}</dt><dd className="mt-1 text-3xl font-semibold tabular-nums">{Number(value).toLocaleString('en-US',{style:'currency',currency:'USD'})}</dd></div>)}</dl>:<p className="mt-5 text-amber-200">Enter valid positive values within the displayed limits. Daily cap must be at least the per-trade limit.</p>}
    {preview&&preview.combined>preview.daily&&<p className="mt-4 text-sm text-amber-300">Combined planned risk exceeds the daily cap.</p>}
    <p className="mt-5 text-xs text-neutral-500">This calculation excludes market movement, gaps, commissions and slippage. Preferences do not activate the bot.</p></div>
  </section><PaperScenarioDesk cashBudget={preview?.trade??null}/></>;
}
