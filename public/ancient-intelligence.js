import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
let client=null;
const $=id=>document.getElementById(id);
const setStatus=(id,message)=>{const el=$(id);if(el)el.textContent=message;};
let currentUser=null;
const safe=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function formObject(form){return Object.fromEntries(new FormData(form).entries());}
async function initialize(){
 try {
  if(window.RP_SUPABASE_CONFIG_READY) await window.RP_SUPABASE_CONFIG_READY;
  const cfg=window.RP_SUPABASE_CONFIG||{};
  if(!cfg.url||!cfg.anonKey) throw new Error("Supabase public runtime configuration is unavailable.");
  client=createClient(cfg.url,cfg.anonKey);
 } catch(error) {
  setStatus("connection-status","Secure workspace unavailable · "+(error?.message||"configuration error"));
  return;
 }
 const {data,error}=await client.auth.getUser();
 if(error||!data.user){setStatus("connection-status","Sign in to save private progress · preview content available");return;}
 currentUser=data.user;setStatus("connection-status","Secure workspace connected · "+(data.user.email||"authenticated member"));
 await Promise.all([loadProfile(),loadKnowledge(),loadMission()]);
}
async function loadProfile(){
 const {data,error}=await client.from("rp_ai_operator_profiles").select("*").eq("user_id",currentUser.id).maybeSingle();
 if(error){setStatus("profile-status","Profile table unavailable. Apply the Ancient Intelligence migration.");return;}
 if(!data)return;
 const form=$("profile-form");
 for(const key of ["interests","ambition","strengths","learning_style","mastery_goals"])if(form.elements[key])form.elements[key].value=data[key]||form.elements[key].value;
}
async function loadKnowledge(){
 const root=$("knowledge-list");
 const {data,error}=await client.from("rp_ai_operator_knowledge").select("id,title,category,body,created_at").order("created_at",{ascending:false}).limit(50);
 if(error){root.innerHTML='<div class="empty">Private library unavailable. Check the database migration and account permissions.</div>';return;}
 root.innerHTML=data.length?data.map(item=>'<article class="knowledge-item"><small>'+safe(item.category)+' · '+new Date(item.created_at).toLocaleDateString()+'</small><h3>'+safe(item.title)+'</h3><p>'+safe(item.body)+'</p></article>').join(""):'<div class="empty">Your private library is empty. Add a discovery when you have one worth retaining.</div>';
}
async function loadMission(){
 const {data,error}=await client.from("rp_ai_missions").select("status").eq("mission_code","architects-eye").maybeSingle();
 if(!error&&data)$("mission-status").value=data.status;
}
$("profile-form").addEventListener("submit",async event=>{
 event.preventDefault();if(!currentUser){setStatus("profile-status","Sign in first, then save your profile.");return;}
 const payload={user_id:currentUser.id,...formObject(event.currentTarget),updated_at:new Date().toISOString()};
 const {error}=await client.from("rp_ai_operator_profiles").upsert(payload,{onConflict:"user_id"});
 setStatus("profile-status",error?"Could not save: "+error.message:"Operator profile saved to your private workspace.");
});
$("knowledge-form").addEventListener("submit",async event=>{
 event.preventDefault();if(!currentUser){setStatus("knowledge-status","Sign in first, then add to your private library.");return;}
 const payload={user_id:currentUser.id,...formObject(event.currentTarget)};
 const {error}=await client.from("rp_ai_operator_knowledge").insert(payload);
 if(error){setStatus("knowledge-status","Could not save: "+error.message);return;}
 event.currentTarget.reset();setStatus("knowledge-status","Discovery added to your private library.");await loadKnowledge();
});
$("save-mission").addEventListener("click",async()=>{
 if(!currentUser){setStatus("mission-message","Sign in to save mission progress.");return;}
 const status=$("mission-status").value;
 const {error}=await client.from("rp_ai_missions").upsert({user_id:currentUser.id,mission_code:"architects-eye",title:"The Architect's Eye — Find the real bottleneck",status,updated_at:new Date().toISOString()},{onConflict:"user_id,mission_code"});
 setStatus("mission-message",error?"Could not save: "+error.message:"Mission status saved.");
});
$("reflection-form").addEventListener("submit",async event=>{
 event.preventDefault();if(!currentUser){setStatus("reflection-status","Sign in to save your private reflection.");return;}
 const {error}=await client.from("rp_ai_reflections").insert({user_id:currentUser.id,mission_code:"architects-eye",body:formObject(event.currentTarget).body});
 if(error){setStatus("reflection-status","Could not save: "+error.message);return;}
 event.currentTarget.reset();setStatus("reflection-status","Reflection saved privately.");
});
$("assistant-form").addEventListener("submit",async event=>{
 event.preventDefault();if(!currentUser){setStatus("assistant-status","Sign in to use the private AI assistant.");return;}
 const prompt=$("assistant-prompt").value.trim();const button=event.currentTarget.querySelector("button");button.disabled=true;$("assistant-answer").textContent="Thinking through the question…";setStatus("assistant-status","");
 try{
  const {data,error}=await client.functions.invoke("ancient-intelligence",{body:{message:prompt}});
  if(error)throw error;
  $("assistant-answer").textContent=data.answer||"No answer was returned.";
 }catch(error){$("assistant-answer").textContent=error.message||"The assistant is unavailable. Check the server-side function and provider configuration.";}
 finally{button.disabled=false;}
});
initialize();