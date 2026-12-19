/* ================= SUPABASE AUTH ================= */
const SUPABASE_URL='https://kkuxyrwklyszargqfgzw.supabase.co';
const SUPABASE_ANON_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtrdXh5cndrbHlzemFyZ3FmZ3p3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAwNjg5MDMsImV4cCI6MjEwNTY0NDkwM30.mgUkIgAU51nTgua8TxDmJ8gOwXOQQ4acDLpv1diQGYY';
const sb=(window.supabase&&window.supabase.createClient)?window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,
  {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'pkce'}}):null;

/* Cloudflare Turnstile — bot protection on signup/login/OTP. Create a widget at
   https://dash.cloudflare.com → Turnstile, paste the Site Key below, and add the
   matching Secret Key in Supabase → Authentication → Attack Protection → Captcha (Turnstile).
   Leaves auth working normally (no token sent) until a real site key is set. */
const TURNSTILE_SITE_KEY='0x4AAAAAAFKvq_fI3mc0CMCh';
function turnstileWidgetsReady(){return typeof turnstile!=='undefined'&&TURNSTILE_SITE_KEY;}
function turnstileVisible(el){
  /* 19 Dec fix: checkout ke chaaro step ek saath DOM me hain, Payment
     panel shuru me display:none hai. Widget chhupe panel me render ho
     jata tha — challenge wahi fail/stale hota tha aur graahak ke tick
     par "Verification failed" aata tha. Widget sirf tab bane jab
     container screen par asal me dikh raha ho. */
  return !!(el&&el.getClientRects&&el.getClientRects().length);
}
function turnstileErrorNote(el,code){
  let note=el.parentNode&&el.parentNode.querySelector('.ts-error-note');
  if(!code){ if(note)note.remove(); return; }
  if(!note&&el.parentNode){ note=document.createElement('p'); note.className='ts-error-note';
    note.style.cssText='margin:-6px 0 12px;text-align:center;font-size:11.5px;color:#B3261E';
    el.parentNode.insertBefore(note,el.nextSibling); }
  if(note)note.textContent='Security check fail hua (code '+code+') — ek baar fir tick karo.';
}
let TS_LOAD_TRIES=0;
function renderTurnstileWidgets(){
  if(!turnstileWidgetsReady()){
    /* api.js async hai — script aane se pehle render bulaya gaya ho to
       thodi der khud dobara koshish karo, widget gayab na rahe. */
    if(TURNSTILE_SITE_KEY&&TS_LOAD_TRIES<40){ TS_LOAD_TRIES++;
      setTimeout(renderTurnstileWidgets,250); }
    return;
  }
  TS_LOAD_TRIES=0;
  document.querySelectorAll('.cf-turnstile').forEach(el=>{
    if(!turnstileVisible(el))return;
    if(el.dataset.rendered){
      /* Panel fir dikha aur pichhli baar error aaya tha to taza
         challenge do — purana fail chipka na rahe. */
      if(el.dataset.tsError&&el.dataset.widgetId){
        el.dataset.tsError=''; el.dataset.token='';
        try{turnstile.reset(el.dataset.widgetId);}catch(e){}
      }
      return;
    }
    el.setAttribute('data-rendered','1');
    try{ const id=turnstile.render(el,{sitekey:TURNSTILE_SITE_KEY,theme:'light',retry:'auto','refresh-expired':'auto',callback:t=>{el.dataset.token=t;el.dataset.tsError='';turnstileErrorNote(el,'');},'expired-callback':()=>{el.dataset.token='';},'error-callback':code=>{el.dataset.token='';el.dataset.tsError=String(code||'');turnstileErrorNote(el,el.dataset.tsError);if(window.console)console.warn('Turnstile error',code);return false;}});
      el.dataset.widgetId=id; }catch(e){ el.removeAttribute('data-rendered'); }
  });
}
function turnstileToken(containerId){ if(!TURNSTILE_SITE_KEY)return undefined; const el=document.getElementById(containerId); return (el&&el.dataset.token)||''; }
function resetTurnstile(containerId){ const el=document.getElementById(containerId); if(el&&el.dataset.widgetId&&typeof turnstile!=='undefined'){ try{turnstile.reset(el.dataset.widgetId);}catch(e){} el.dataset.token=''; } }

function sbError(e){
  const m=(e&&e.message)||'Something went wrong. Please try again.';
  if(/already registered/i.test(m))return 'That email already has an account — sign in instead';
  if(/Invalid login credentials/i.test(m))return 'That email/mobile number or password is not right';
  if(/email not confirmed/i.test(m))return 'Please confirm your email first, then sign in.';
  if(/Password should be/i.test(m))return 'Password must be at least 8 characters';
  if(/rate limit|too many/i.test(m))return 'Too many attempts — please wait a minute and try again';
  if(/Token has expired|invalid/i.test(m))return 'That code is wrong or has expired — please try again';
  return m;
}

/* ================= ACCOUNT WISHLIST =================
   Guest wishlist lives in this browser (DB.wish, wishOwner=''). On sign-in
   it merges into the account list saved on the server, so the same list
   appears on any phone/browser. While signed in every add/remove is saved
   to the server at once. If the server cannot be reached nothing breaks:
   the browser copy keeps working, wishDirty/wishMergePending stay set, and
   sync retries on the next toggle, sign-in, or when the browser is back
   online. On sign-out the browser copy is wiped so the next person on a
   shared phone never sees it. */
const WISH={
  gen:0,busy:false,again:false,syncedFor:'',
  clean(list){ return [...new Set((Array.isArray(list)?list:[]).filter(x=>typeof x==='string'&&x))].slice(0,200); },
  onLogin(session){
    if(!session||!session.user||!session.user.id)return;
    const uid=session.user.id;
    /* a list left by a DIFFERENT account is never merged into this one */
    if(DB.wishOwner&&DB.wishOwner!==uid){DB.wish=[];DB.wishOwner='';DB.wishDirty=false;DB.wishMergePending=false;}
    if(DB.wishOwner!==uid)DB.wishMergePending=true; /* guest list still has to union with the account list */
    save();
    WISH.sync(session);
  },
  onSignOut(){
    WISH.gen++; /* any reply still in flight must not repaint the old list */
    WISH.syncedFor='';
    DB.wish=[];DB.wishOwner='';DB.wishDirty=false;DB.wishMergePending=false;
  },
  push(){ if(DB.session&&DB.session.id)WISH.sync(null); },
  async sync(session){
    if(WISH.busy){WISH.again=true;return;}
    const uid=(session&&session.user&&session.user.id)||(DB.session&&DB.session.id)||'';
    if(!uid||typeof API==='undefined')return;
    if(DB.wishOwner&&DB.wishOwner!==uid){DB.wish=[];DB.wishOwner='';DB.wishDirty=false;DB.wishMergePending=true;save();if(typeof paint==='function')paint();}
    WISH.busy=true;
    const gen=WISH.gen;
    try{
      const tok=(session&&session.access_token)||await SB.accessToken();
      if(!tok)return;
      if(gen!==WISH.gen||!DB.session||DB.session.id!==uid)return;
      let mode;
      if(DB.wishMergePending||DB.wishOwner!==uid)mode='merge';
      else if(DB.wishDirty)mode='put';
      else if(WISH.syncedFor===uid)return; /* already fetched on this page load */
      else mode='get';
      const snapshot=[...DB.wish];
      const r=mode==='get'
        ? await API.call('/api/account/wishlist',{authToken:tok,timeout:10000})
        : await API.call(mode==='merge'?'/api/account/wishlist/merge':'/api/account/wishlist',
            {method:mode==='merge'?'POST':'PUT',authToken:tok,body:{items:snapshot},timeout:10000});
      /* signed out or switched account while waiting: drop the reply */
      if(gen!==WISH.gen||!DB.session||DB.session.id!==uid)return;
      if(!r.ok||!Array.isArray(r.items))return; /* offline: browser copy + flags stay, retry later */
      const server=WISH.clean(r.items);
      /* toggles made while the request was in flight are the newest intent:
         apply just that difference on top of the server list */
      const added=DB.wish.filter(id=>!snapshot.includes(id));
      const removed=snapshot.filter(id=>!DB.wish.includes(id));
      const final=WISH.clean(server.filter(id=>!removed.includes(id)).concat(added));
      DB.wish=final;DB.wishOwner=uid;DB.wishMergePending=false;
      DB.wishDirty=JSON.stringify(final)!==JSON.stringify(server);
      if(!DB.wishDirty)WISH.syncedFor=uid; else WISH.again=true;
      save();if(typeof paint==='function')paint();
    }catch(e){ /* wishlist sync must never break the shop */ }
    finally{
      WISH.busy=false;
      if(WISH.again){WISH.again=false;WISH.sync(null);}
    }
  }
};
window.addEventListener('online',()=>WISH.push());

const SB={
  ready:false,
  async syncAccount(session){
    if(!session||!session.access_token||!session.user||!API.on)return {ok:false};
    try{
      const r=await API.call('/api/account/sync',{method:'POST',authToken:session.access_token,body:{}});
      if(r.ok&&r.account){
        const em=String(r.account.email||'').toLowerCase();
        DB.registeredEmails=Array.from(new Set([...(DB.registeredEmails||[]).map(x=>String(x).toLowerCase()),em].filter(Boolean)));
        DB.registeredAccounts=Array.isArray(DB.registeredAccounts)?DB.registeredAccounts:[];
        const i=DB.registeredAccounts.findIndex(x=>String(x.email||'').toLowerCase()===em);
        if(i>=0)DB.registeredAccounts[i]=r.account;else DB.registeredAccounts.unshift(r.account);
        const c=(DB.customers||[]).find(x=>String(x.email||'').toLowerCase()===em);if(c){c.registered=true;c.accountId=r.account.id||c.accountId||'';}
        save();
        if(appPath().startsWith('/csboss/customers'))softRepaint();
      }
      return r;
    }catch(e){return {ok:false,error:String(e&&e.message||e)};}
  },
  async profileToSession(user){
    if(!user)return null;
    let prof=null;
    try{ const r=await sb.from('profiles').select('*').eq('id',user.id).maybeSingle(); prof=r.data; }catch(e){}
    const meta=user.user_metadata||{};
    return {id:user.id,
      name:(prof&&prof.name)||meta.name||meta.full_name||(user.email||'').split('@')[0],
      email:user.email||(prof&&prof.email)||'',
      phone:(prof&&prof.phone)||user.phone||'',
      address:(prof&&prof.address)||'',city:(prof&&prof.city)||'',pin:(prof&&prof.pin)||''};
  },
  async applySession(session){
    if(!session){
      /* Signed out (or session expired / signed out in another tab): an
         account wishlist must not stay visible on this device. A guest
         list (no account was signed in) is kept as before. */
      const hadAccount=!!(DB.session||DB.wishOwner);
      DB.session=null; DB.sessionTemp=false;
      if(hadAccount)WISH.onSignOut();
      save();
      if(typeof paint==='function')paint();
      return;
    }
    // Make the signed-in state available immediately. Do not block login on the profiles table.
    const user=session.user, meta=user.user_metadata||{};
    DB.session={id:user.id,
      name:meta.name||meta.full_name||(user.email||'').split('@')[0],
      email:user.email||'',phone:meta.phone||user.phone||'',address:'',city:'',pin:''};
    /* merge the guest wishlist into this account (or fetch the account
       list); runs in the background and never blocks sign-in */
    WISH.onLogin(session);
    save();
    if(typeof paint==='function')paint();
    // Verify this Supabase session with the Worker and remember the account in KV.
    // This makes old/existing registered customers show as Registered in admin after their next session/login.
    setTimeout(()=>SB.syncAccount(session),0);
    // Hydrate optional profile fields in the background; auth must still work if this table is slow/unavailable.
    setTimeout(async()=>{
      try{
        const r=await sb.from('profiles').select('*').eq('id',user.id).maybeSingle();
        const prof=r&&r.data;
        if(prof&&DB.session&&DB.session.id===user.id){
          Object.assign(DB.session,{
            name:prof.name||DB.session.name,email:user.email||prof.email||DB.session.email,
            phone:prof.phone||DB.session.phone,address:prof.address||'',city:prof.city||'',pin:prof.pin||''
          });
          save(); if(typeof paint==='function')paint();
        }
      }catch(e){}
    },0);
  },
  async init(){
    if(!sb){ console.warn('Supabase failed to load — check your connection.'); return; }
    try{
      const {data:{session}}=await sb.auth.getSession();
      if(session)await SB.applySession(session);
    }catch(e){}
    sb.auth.onAuthStateChange((event,session)=>{
      if(event==='PASSWORD_RECOVERY'){ IS_RECOVERY=true; }
      // Defer Supabase/profile work until the auth callback has returned.
      // Running another Supabase query directly inside onAuthStateChange can stall sign-in.
      setTimeout(async()=>{
        try{
          await SB.applySession(session);
          if(event==='PASSWORD_RECOVERY'&&session){ go('#/account'); paint(); toast('Set a new password to finish resetting your account'); return; }
          if(event==='SIGNED_IN'&&session){
            if(!DB.customers.some(c=>c.email===DB.session.email))
              DB.customers.unshift({id:DB.session.id,name:DB.session.name,email:DB.session.email,phone:DB.session.phone,city:'',orders:0,spent:0,joined:today()});
            const nx=DB.afterLogin; DB.afterLogin=''; save();
            if(location.pathname==='/login'||location.pathname==='/signup')go(nx==='checkout'?'#/checkout':'#/account');
            welcomeToast(DB.session.name);
          }
        }catch(e){ console.error('Auth session update failed',e); }
      },0);
    });
    SB.ready=true;
  },
  async accessToken(){
    try{ if(!sb)return ''; const {data}=await sb.auth.getSession();
      return (data&&data.session&&data.session.access_token)||''; }catch(e){ return ''; }
  },
  async signUp({name,email,phone,pass,captchaToken}){
    if(!sb)return {ok:false,error:'Accounts are temporarily unavailable — please try again shortly.'};
    const {data,error}=await sb.auth.signUp({email,password:pass,
      options:{data:{name,phone},emailRedirectTo:location.origin+location.pathname,...(captchaToken?{captchaToken}:{})}});
    if(error)return {ok:false,error:sbError(error)};
    if(data && data.user && !data.session) return {ok:true,needsConfirm:true};
    return {ok:true};
  },
  async signIn({login,pass,captchaToken}){
    if(!sb)return {ok:false,error:'Accounts are temporarily unavailable — please try again shortly.'};
    let email=login.trim();
    const digits=email.replace(/[^0-9]/g,'');
    if(/^[6-9][0-9]{9}$/.test(digits)){
      /* Phone -> account lookup happens on the Worker; the email behind a
         mobile number is never sent to the browser. */
      if(typeof API==='undefined'||!API.on)return {ok:false,error:'Mobile sign-in needs the live website. Please sign in with your email.'};
      const r=await API.call('/api/auth/phone-signin',{method:'POST',body:{phone:digits,pass,captchaToken:captchaToken||''}});
      if(!r.ok||!r.session)return {ok:false,error:r.error||'That mobile number or password is not right'};
      const {data,error}=await sb.auth.setSession(r.session);
      if(error||!data||!data.session)return {ok:false,error:'Sign-in succeeded but no session was returned. Please try again.'};
      return {ok:true,session:data.session,user:data.user};
    }
    const {data,error}=await sb.auth.signInWithPassword({email,password:pass,...(captchaToken?{options:{captchaToken}}:{})});
    if(error)return {ok:false,error:sbError(error)};
    if(!data||!data.session)return {ok:false,error:'Sign-in succeeded but no session was returned. Please try again.'};
    return {ok:true,session:data.session,user:data.user};
  },
  async signInWithGoogle(){
    if(!sb)return;
    await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});
  },
  async sendOtp(email,captchaToken){
    if(!sb)return {ok:false,error:'Accounts are temporarily unavailable — please try again shortly.'};
    const {error}=await sb.auth.signInWithOtp({email,options:{shouldCreateUser:true,...(captchaToken?{captchaToken}:{})}});
    if(error)return {ok:false,error:sbError(error)};
    return {ok:true};
  },
  async verifyOtp(email,token){
    const {error}=await sb.auth.verifyOtp({email,token,type:'email'});
    if(error)return {ok:false,error:sbError(error)};
    return {ok:true};
  },
  async resetPassword(email){
    if(!sb)return {ok:false,error:'Accounts are temporarily unavailable — please try again shortly.'};
    const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+'/account'});
    if(error)return {ok:false,error:sbError(error)};
    return {ok:true};
  },
  async updatePassword(newPass,oldPass){
    const opts=IS_RECOVERY?{password:newPass}:{password:newPass,currentPassword:oldPass};
    const {error}=await sb.auth.updateUser(opts);
    if(error)return {ok:false,error:sbError(error)};
    IS_RECOVERY=false;
    return {ok:true};
  },
  async updateProfile(fields){
    const u=DB.session; if(!u||!sb)return {ok:false,error:'Not signed in'};
    const clean={}; for(const k of ['name','phone','address','city','state','pin']) if(k in fields) clean[k]=fields[k];
    const {error}=await sb.from('profiles').update({...clean,updated_at:new Date().toISOString()}).eq('id',u.id);
    if(error)return {ok:false,error:sbError(error)};
    return {ok:true};
  },
  async signOut(){ if(sb)await sb.auth.signOut(); }
};
let OTP_SENT_EMAIL='';
let IS_RECOVERY=false;
