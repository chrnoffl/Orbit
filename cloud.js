'use strict';
/* Orbit V2: optional bring-your-own-Supabase sync using REST + Supabase Auth.
   Only publishable/anon API keys are accepted. Row-level security is mandatory. */
const CLOUD_CFG = 'orbit-cloud-cfg';
const CLOUD_SEEN = 'orbit-cloud-intro-v2';
const CLOUD_SESSION = 'orbit-cloud-session-v2';
const CLOUD_SQL = `create table if not exists public.orbit_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.orbit_data enable row level security;
revoke all on public.orbit_data from anon;
grant select, insert, update, delete on public.orbit_data to authenticated;
drop policy if exists "Users select their own Orbit data" on public.orbit_data;
drop policy if exists "Users insert their own Orbit data" on public.orbit_data;
drop policy if exists "Users update their own Orbit data" on public.orbit_data;
create policy "Users select their own Orbit data" on public.orbit_data
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users insert their own Orbit data" on public.orbit_data
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update their own Orbit data" on public.orbit_data
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);`;
const Cloud = (()=>{
 let cfg=null, auth=null, revision=null, dirty=false, busy=false, timer=null, connected=false;
 const status=(s)=>{$('#syncText').textContent=s};
 const message=(s)=>{$('#wErr').textContent=s};
 const get=(k)=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
 const put=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
 const valid=(url,key)=>{
  try {const u=new URL(url);return u.protocol==='https:'&&/^[a-z0-9-]+\.supabase\.co$/.test(u.hostname)&&u.pathname==='/'&&key.length>=20&&!/service_role|sb_secret_/i.test(key)}catch{return false}
 };
 async function req(path,options={}){
  if(!cfg)throw Error('Cloud project is not configured');
  const headers={'apikey':cfg.key,'Content-Type':'application/json',...options.headers};
  if(auth?.access_token)headers.Authorization='Bearer '+auth.access_token;
  const res=await fetch(cfg.url+path,{...options,headers});
  let json;try{json=await res.json()}catch{json=null}
  if(!res.ok)throw Error(json?.msg||json?.error_description||json?.message||`Supabase request failed (${res.status})`);
  return json;
 }
 async function refresh(){
  if(!auth?.refresh_token)throw Error('Sign in again to resume sync');
  const next=await req('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:auth.refresh_token})});
  auth=next;put(CLOUD_SESSION,auth);
 }
 async function authed(path,opts){
  if(auth?.expires_at && Date.now()/1000>auth.expires_at-90)await refresh();
  try{return await req(path,opts)}catch(e){if(/JWT expired|invalid JWT/i.test(e.message)){await refresh();return req(path,opts)}throw e}
 }
 const collection=()=>'/rest/v1/orbit_data?user_id=eq.'+encodeURIComponent(auth.user.id);
 async function fetchRow(){const rows=await authed(collection()+'&select=payload,updated_at',{headers:{Accept:'application/json'}});return rows?.[0]||null}
 function setFromRemote(payload){state=clean(payload);localStorage.setItem(KEY,JSON.stringify(state));dirty=false;renderAll()}
 async function pull(){
  if(!connected||dirty||busy)return;
  try{const remote=await fetchRow();if(remote&&remote.updated_at!==revision){setFromRemote(remote.payload);revision=remote.updated_at;status('Cloud synced')}}catch(e){status('Sync offline — changes stay on device')}
 }
 async function upload(){
  if(!connected||!dirty||busy)return;
  busy=true;status('Syncing…');
  try{
   const remote=await fetchRow();
   if(remote && revision!==remote.updated_at){
    status('Cloud conflict — action required');
    const useLocal=confirm('Orbit has newer cloud data from another device. Press OK to keep this device’s data in the cloud, or Cancel to load cloud data. Export a backup first if you need both versions.');
    if(!useLocal){setFromRemote(remote.payload);revision=remote.updated_at;status('Loaded cloud changes');return}
   }
   const stamp=new Date().toISOString();
   let written;
   if(remote){
    written=await authed(collection()+'&updated_at=eq.'+encodeURIComponent(remote.updated_at)+'&select=updated_at',{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({payload:state,updated_at:stamp})});
    if(!written?.length){status('Sync conflict — retry needed');return}
   }else{
    written=await authed('/rest/v1/orbit_data?on_conflict=user_id&select=updated_at',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify({user_id:auth.user.id,payload:state,updated_at:stamp})});
    if(!written?.length){status('Another device created cloud data — retry sync');return}
   }
   revision=written[0].updated_at;
   dirty=false;status('Cloud synced');
  }catch(e){status('Sync failed — data saved locally');console.warn('Orbit sync error',e.message)}
  finally{busy=false;render()}
 }
 function changed(){if(!connected){status('Saved on this device');return}dirty=true;status('Pending cloud sync');clearTimeout(timer);timer=setTimeout(upload,700)}
 function render(){
  const e=$('#cloudCard');if(!e)return;
  e.innerHTML=`<div class="head"><h2>Cloud synchronization</h2></div><p class="muted">${connected?'Connected to your own Supabase account.':'Keep Orbit on one device, or connect your own Supabase project to sync across devices.'}</p><div class="actions"><button class="btn primary" data-act="cloud-setup">${connected?'Change account / project':'Set up Supabase'}</button>${connected?'<button class="btn" data-act="cloud-pull">Check for updates</button><button class="btn danger" data-act="cloud-signout">Disconnect</button>':''}</div>`;
 }
 function wizard(){
  $('#sqlText').textContent=CLOUD_SQL;
  $('#siteUrl').textContent=location.origin;
  $('#wUrl').value=cfg?.url||'';
  $('#wKey').value=cfg?.key||'';
  message('');$('#wizard').showModal();
 }
 function wizardClose(){localStorage.setItem(CLOUD_SEEN,'1');$('#wizard').close()}
 async function authenticate(signup){
  message('');let url=$('#wUrl').value.trim().replace(/\/$/,''),key=$('#wKey').value.trim(),email=$('#wEmail').value.trim(),password=$('#wPassword').value;
  if(!valid(url+'/',key))return message('Enter a valid Supabase Project URL and a public anon/publishable key (not a secret key).');
  if(!email||password.length<6)return message('Enter your account email and a password of at least 6 characters.');
  const previous=cfg;cfg={url,key};
  try{
   const endpoint=signup?'/auth/v1/signup':'/auth/v1/token?grant_type=password';
   const result=await req(endpoint,{method:'POST',body:JSON.stringify({email,password})});
   if(!result.access_token){cfg=previous;return message('Account created. Confirm your email if required, then choose Sign in & connect.')}
   if(!result.user?.id)throw Error('No authenticated user returned');
   auth={...result,expires_at:Math.floor(Date.now()/1000)+result.expires_in};
   // Never overwrite a cloud record without letting the user choose which data to keep.
   const remote=await fetchRow();
   if(remote&&hasLocalData()){
    const local=confirm('Cloud data already exists. OK = keep your current device data and upload it; Cancel = load the existing cloud data. You can export a JSON backup first from Settings.');
    if(local){revision=remote.updated_at;dirty=true}else{setFromRemote(remote.payload);revision=remote.updated_at}
   }else if(remote){setFromRemote(remote.payload);revision=remote.updated_at}
   else {revision=null;dirty=true}
   put(CLOUD_CFG,cfg);put(CLOUD_SESSION,auth);connected=true;wizardClose();render();
   if(dirty)await upload();else status('Cloud synced');
   toast('Supabase connected');renderAll();
  }catch(e){cfg=previous;auth=null;connected=false;message(e.message);render()}
 }
 async function resume(){
  const saved=get(CLOUD_CFG),savedAuth=get(CLOUD_SESSION);
  if(!saved||!savedAuth)return false;
  if(!valid(saved.url+'/',saved.key))return false;
  cfg=saved;auth=savedAuth;
  try{if(auth.expires_at&&Date.now()/1000>auth.expires_at-90)await refresh();
   if(!auth.user?.id)throw Error('Sign in again');
   const remote=await fetchRow();
   connected=true;
   if(remote){revision=remote.updated_at;
    // Do not silently overwrite unsynced local changes from a previous session.
    if(!hasLocalData())setFromRemote(remote.payload);
    else if(JSON.stringify(state)!==JSON.stringify(clean(remote.payload))){
     if(confirm('Orbit found differences between this device and Supabase. OK = use cloud data. Cancel = keep local data and upload it.'))setFromRemote(remote.payload);
     else {dirty=true;await upload()}
    }
   }else{dirty=true;await upload()}
   if(!dirty)status('Cloud synced');render();return true;
  }catch(e){status('Cloud unavailable — local data safe');render();return false}
 }
 async function signout(){if(!confirm('Disconnect Supabase on this browser? Your local Orbit data remains available.'))return;connected=false;auth=null;revision=null;dirty=false;clearTimeout(timer);localStorage.removeItem(CLOUD_SESSION);localStorage.removeItem(CLOUD_CFG);status('Saved on this device');render();toast('Cloud disconnected')}
 Object.assign(ACT,{
  'cloud-setup':wizard,'cloud-pull':()=>pull(),'cloud-signout':signout,
  'w-close':wizardClose,'w-skip':wizardClose,
  'w-copy':()=>{navigator.clipboard.writeText(CLOUD_SQL).then(()=>toast('SQL copied')).catch(()=>toast('Copy SQL manually from the box'))},
  'w-test':()=>authenticate(false),'w-signup':()=>authenticate(true)
 });
 window.addEventListener('focus',pull);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)pull()});
 render();
 resume().finally(()=>{if(!get(CLOUD_CFG)&&!localStorage.getItem(CLOUD_SEEN))wizard()});
 return {changed,render};
})();
window.Cloud=Cloud;
