// Deterministic, local-only previews. Never execute these as production workflows.
type Field = { key: string; label: string; sample: string; multiline?: boolean };
type Rehearsal = { key: string; label: string; description: string; fields: Field[]; planned?: boolean };
const field = (key: string,label: string,sample: string,multiline = false): Field => ({key,label,sample,multiline});
export const REHEARSALS: readonly Rehearsal[] = [
  {key:'daily_news_digest',label:'Daily news digest',description:'Prepare a digest from supplied sample headlines.',fields:[field('headline','Headline','Studio launches a new creator programme'),field('notes','Editorial notes','Applications open next week. Confirm details with the editor.',true)]},
  {key:'instagram_content_drafts',label:'Instagram draft',description:'Prepare a caption for editorial review.',fields:[field('topic','Campaign','Studio behind the scenes'),field('message','Key message','Meet the team creating our next release.',true)]},
  {key:'instagram_approved_publish',label:'Instagram publishing',description:'Review a proposed caption and target account; nothing is posted.',fields:[field('account','Account label','Demo studio account'),field('caption','Approved caption preview','A new creative chapter begins.',true)]},
  {key:'knowledge_catalog_refresh',label:'Knowledge catalogue',description:'Inspect material before a future indexing operation.',fields:[field('title','Document title','Studio operating handbook'),field('content','Sample document','All projects need an owner, a review date and signed approval.',true)]},
  {key:'music_upload_alert',label:'Music upload alert',description:'Compose an internal catalogue notification.',fields:[field('track','Track','Sample release'),field('artist','Artist','Demo artist')]},
  {key:'performance_signals',label:'Performance signals',description:'Compare two entered metrics without fetching analytics.',fields:[field('previous','Previous period','100'),field('current','Current period','125')]},
  {key:'platform_health_monitor',label:'Platform health',description:'Interpret an example HTTP response, not a live availability test.',fields:[field('service','Service','Sample API'),field('status','HTTP status','200')]},
  {key:'trading_risk_monitor',label:'Trading risk monitor',description:'Inspect a demo heartbeat. No broker connection or order execution.',fields:[field('heartbeat','Heartbeat age in seconds','35'),field('threshold','Maximum age in seconds','60')]},
  {key:'whatsapp_inquiry_triage',label:'WhatsApp inquiry',description:'Classify a sample message and suggest a human review queue.',fields:[field('message','Sample inquiry','I would like to know the price for your studio services.',true)]},
  {key:'email_draft_review',label:'Email draft & review',description:'Prepare a draft for manual review. Email provider connection is planned.',planned:true,fields:[field('subject','Subject','Project update'),field('message','Key message','Our team has completed the latest review. Please share any feedback.',true)]},
];

export function rehearsalDefaults(key: string): Record<string,string> {
  return Object.fromEntries((REHEARSALS.find(item=>item.key===key)?.fields??[]).map(item=>[item.key,item.sample]));
}

export function rehearseWorkflow(key: string, values: unknown) {
  const config=REHEARSALS.find(item=>item.key===key);
  if(!config||!values||typeof values!=='object'||Array.isArray(values))throw Error('Choose a supported workflow and enter its fields.');
  const raw=values as Record<string,unknown>;
  if(Object.keys(raw).length!==config.fields.length||config.fields.some(f=>!Object.hasOwn(raw,f.key)||typeof raw[f.key]!=='string'||!(raw[f.key] as string).trim()||(raw[f.key] as string).length>2000))throw Error('Complete every field (maximum 2,000 characters each).');
  const input=Object.fromEntries(config.fields.map(f=>[f.key,(raw[f.key] as string).trim()]));
  if(Object.values(input).some(v=>/(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:sb_secret_|sk-(?:proj-)?)[A-Za-z0-9_-]{12,})/.test(v)))throw Error('Remove private keys and credentials from the sample.');
  function amount(name:string,max=1e9) {
    if(!/^\d+(?:\.\d+)?$/.test(input[name]??''))throw Error('Enter a valid non-negative number.');
    const n=Number(input[name]);if(!Number.isFinite(n)||n>max)throw Error('Number is out of range.');return n;
  }
  let output:string;
  switch(key){
    case 'daily_news_digest':output='NEWS BRIEF\n'+input.headline+'\n\n'+input.notes+'\n\nEditorial review: confirm source and facts before publication.';break;
    case 'instagram_content_drafts':output=input.topic+'\n\n'+input.message+'\n\nReview the visual, permissions and campaign timing before scheduling.';break;
    case 'instagram_approved_publish':output='Account: '+input.account+'\nCaption: '+input.caption+'\n\nPublication requires account authorization and a separate approved run.';break;
    case 'knowledge_catalog_refresh':output=input.title+'\n'+(input.content??'').length+' characters · '+Math.ceil((input.content??'').length/800)+' proposed 800-character chunks\n\nReview ownership and accuracy before indexing.';break;
    case 'music_upload_alert':output='Catalogue review: '+input.track+' — '+input.artist+'\nConfirm licensing and availability before sending a notification.';break;
    case 'performance_signals': {const before=amount('previous'),after=amount('current');output='Previous: '+before+'\nCurrent: '+after+'\nChange: '+(after-before)+'\nRelative change: '+(before===0?'Not defined from zero':((after-before)/before*100).toFixed(2)+'%');break;}
    case 'platform_health_monitor':{const code=amount('status',599);if(!Number.isInteger(code)||code<100)throw Error('Enter a valid HTTP status from 100 to 599.');output=input.service+' · HTTP '+code+'\n'+(code>=200&&code<300?'Sample response is successful.':code>=400?'Sample response needs investigation.':'Sample response is informational or a redirect.')+'\nNot a live probe.';break;}
    case 'trading_risk_monitor':{const age=amount('heartbeat',86400),limit=amount('threshold',86400);if(limit<=0)throw Error('Set a positive heartbeat threshold.');output='Heartbeat age: '+age+'s / limit: '+limit+'s\n'+(age>limit?'STALE — escalate to operator.':'Within sample threshold.')+'\nDemo only; no trades or broker calls.';break;}
    case 'whatsapp_inquiry_triage':{const m=(input.message??'').toLowerCase();const queue=/refund|complaint|fraud|urgent|unsafe/.test(m)?'Human escalation':/price|cost|quote|pricing/.test(m)?'Sales enquiry':/help|support|issue/.test(m)?'Customer care':'General enquiries';output='Suggested queue: '+queue+'\nDraft acknowledgement: Thank you for reaching out. Our team will review your message and follow up.';break;}
    case 'email_draft_review':output='Subject: '+input.subject+'\n\nHello,\n\n'+input.message+'\n\nRegards,\nRed Planet';break;
    default:throw Error('Unsupported workflow.');
  }
  return {label:config.label,output,dispatched:false as const,persisted:false as const};
}
