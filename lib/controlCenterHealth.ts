export type HealthStatus='checking'|'online'|'attention'|'restricted';
export function interpretHealth(endpoint:string,data:Record<string,unknown>):{status:HealthStatus;detail:string}|null{
 const status=String(data.status||'');
 if(['unavailable','not_configured','needs_setup','paused'].includes(status))return {status:'attention',detail:'Service configuration or data connection needs attention.'};
 if(endpoint==='/api/automations'){
  const workflows=Array.isArray(data.workflows)?data.workflows:[];
  const enabled=workflows.filter(w=>w?.enabled===true&&w?.readiness?.ready===true).length;
  const integration=data.integration as {dispatchReady?:boolean}|undefined;
  const pending=Array.isArray(data.pendingRuns)?data.pendingRuns.length:0;
  return {status:integration?.dispatchReady&&workflows.length>0&&enabled===workflows.length?'online':'attention',detail:enabled+' / '+workflows.length+' workflows enabled and ready · '+pending+' awaiting approval · '+(integration?.dispatchReady?'Dispatch configured, not execution-tested':'Dispatch paused or unconfigured')};
 }
 if(endpoint==='/api/chat/status')return {status:data.modelModeAvailable===true?'online':'attention',detail:data.modelModeAvailable===true?'Model access configured; response not tested.':'Reference mode only; live model or usage controls not ready.'};
 if(endpoint==='/api/billing/stripe/status')return {status:'attention',detail:data.configured===true?'Sandbox configured; live payments unverified.':'Stripe sandbox not configured for this deployment; live billing remains off.'};
 if(endpoint==='/api/trading/workspace')return {status:'attention',detail:'Demo workspace responds. Live broker execution is unavailable.'};
 if(endpoint==='/api/operations/kpis'&&Array.isArray(data.kpis))return {status:data.kpis.length?'online':'attention',detail:data.kpis.length+' accessible goals'+(data.kpis.length?' · review progress':' · assign goals to begin tracking')};
 const catalogue=data.articles??data.jobs??data.platforms??data.tracks;
 if(Array.isArray(catalogue))return {status:catalogue.length?'online':'attention',detail:catalogue.length?catalogue.length+' records returned':'API responds; catalogue is currently empty'};
 return null;
}
