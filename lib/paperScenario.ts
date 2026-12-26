/** Hypothetical cash-settled, USD-quoted arithmetic only. Never places an order. */
export type PaperScenario={side:'long'|'short';entry:number;stop:number;target:number;units:number;costs:number};
export function paperScenario(s:PaperScenario){
  const {side,entry,stop,target,units,costs}=s;
  if(!['long','short'].includes(side)||![entry,stop,target,units,costs].every(Number.isFinite)||[entry,stop,target,units].some(v=>v<=0||v>1e9)||costs<0||costs>1e9)return null;
  const direction=side==='long'?1:-1;
  if((entry-stop)*direction<=0||(target-entry)*direction<=0)return null;
  const loss=Math.abs(entry-stop)*units+costs;
  const gain=Math.abs(target-entry)*units-costs;
  const exposure=entry*units;
  if(![loss,gain,exposure].every(v=>Number.isFinite(v)&&Math.abs(v)<=1e12)||loss<=0)return null;
  return {loss,gain,exposure,ratio:gain/loss};
}
