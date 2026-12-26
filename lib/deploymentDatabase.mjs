// Project references are public routing identifiers, not credentials.
export const PRODUCTION_DATABASE_HOST='zvrlblrjrjklypxwjkyf.supabase.co';
export const DEVELOPMENT_DATABASE_HOST='jizyoxviuaegmihezaih.supabase.co';
const publicHosts=new Set(['xxxredplanet.com','www.xxxredplanet.com']);
/** @param {NodeJS.ProcessEnv} env @param {string} [hostname] */
export function databaseTargetAllowed(env,hostname=''){
 if(env.VERCEL_ENV!=='production'&&!publicHosts.has(hostname.toLowerCase()))return true;
 try{
  const url=new URL(env.SUPABASE_URL||'');
  return url.protocol==='https:'&&url.hostname===PRODUCTION_DATABASE_HOST&&!url.username&&!url.password&&!url.port&&url.pathname==='/'&&!url.search&&!url.hash;
 }catch{return false;}
}
