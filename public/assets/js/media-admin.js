/* ================= LIVE SERVER (Cloudflare Worker) ================= */
/* hiddenCustomers is admin-only data: it is published to the Worker but the
   public /api/store response never contains it (see loadAdminStore). */
const PUB_KEYS=['products','categories','banners','coupons','blogs','pages'];
const API={on:false,key:null,fullStore:false,storeMissing:false,lastPub:'',pubGen:0,timer:null,status:'local',err:'',inboxAt:0,ordersAt:0,syncingOrders:false,pendingReviews:[],messages:[],returns:[],inventoryLogs:[],health:null,applying:false,
  async call(path,opt={}){
    const o={method:opt.method||'GET',headers:{'content-type':'application/json'},cache:'no-store'};
    if(opt.admin&&API.key)o.headers['x-admin-key']=API.key;
    if(opt.authToken)o.headers.authorization='Bearer '+opt.authToken;
    if(opt.body!==undefined)o.body=JSON.stringify(opt.body);
    const ctrl=new AbortController(), t=setTimeout(()=>ctrl.abort(),opt.timeout||15000); o.signal=ctrl.signal;
    try{
      const r=await fetch(path,o); let j={};
      try{ j=await r.json(); }catch(e){ j={error:'Website se sahi jawab nahi aaya — dobara try karo.'}; }
      /* Round 14 — server ke jawab wala status shabd (jaise return ka
         "Requested") HTTP number se overwrite na ho: pehle serverStatus
         me bacha lo, fir j.status par HTTP number rakho (401/429 wali
         jaanch har jagah waisi hi chalti rahegi). */
      if(typeof j.status==='string')j.serverStatus=j.status;
      j.httpStatus=r.status; j.status=r.status; j.ok=r.ok&&j.ok!==false; if(!j.ok&&!j.error)j.error='Request failed ('+r.status+')';
      return j;
    }catch(e){ return {ok:false,offline:true,error:'Could not reach our server. Please check your internet and try again.'}; }
    finally{ clearTimeout(t); }
  },
  async init(){
    if(!/^https?:$/.test(location.protocol)){API.initDone=true;return;}
    const s=await API.call('/api/store',{timeout:8000});          // one request: data + server status
    API.initDone=true;
    if(!s.ok){                                                     // no server → site keeps working as before
      /* Server nahi mila: draft se wapas laga coupon local jaanch se parakho */
      if(typeof CO_COUPON!=='undefined'&&CO_COUPON&&
         typeof revalidateRestoredCoupon==='function')
        revalidateRestoredCoupon(CO_COUPON_OBJ||{code:CO_COUPON},true);
      /* Thanks screen server ke intezaar me loading par thi — ab
         imaandaar sandesh dikhe, local jhootha total nahi */
      if(/^\/thanks\//.test(appPath()))paint();
      return;
    }
    API.on=true; API.health={mail:s.mail,admin:s.admin};
    try{ API.key=sessionStorage.getItem('go_admin_key'); }catch(e){}
    const wasAdmin=DB.admin; if(DB.admin&&!API.key){ DB.admin=false; save(); }
    let changed=wasAdmin!==DB.admin;
    if(s.store&&Array.isArray(s.store.products)){
      if(s.v!==DB.storeVer){ applyStore(s.store); DB.storeVer=s.v; save(); changed=true; }
    } else API.storeMissing=true;
    API.lastPub=API.storeMissing?'':pubString();
    API.status=API.storeMissing?'unpublished':'live';
    if(changed||appPath().startsWith('/csboss')||/contact/.test(appPath()))softRepaint(true);
    /* Thanks screen: server taiyaar — ab order ka milan shuru ho */
    if(/^\/thanks\//.test(appPath()))paint();
    /* Pehla paint API init se pehle hota hai, isliye account/checkout par
       loyalty card "load ho rahi hai" par atka reh sakta tha — API online
       hote hi card bharo. */
    if(DB.session&&typeof fillLoyaltyUI==='function'&&/^\/(account|checkout)/.test(appPath()))fillLoyaltyUI();
    /* Refresh par coupon draft se wapas laga tha, par us samay server
       taiyaar nahi tha — ab server se dobara jaanch pakki karo. */
    if(typeof CO_COUPON!=='undefined'&&CO_COUPON&&
       typeof revalidateRestoredCoupon==='function')
      revalidateRestoredCoupon(CO_COUPON_OBJ||{code:CO_COUPON});
    API.watch();
    if(DB.admin&&API.key)loadAdminStore();
    // API and Supabase initialise in parallel. Once the Worker is online, sync any already-active session too.
    try{if(typeof sb!=='undefined'&&sb&&typeof SB!=='undefined'){const x=await sb.auth.getSession();const sess=x&&x.data&&x.data.session;if(sess){SB.syncAccount(sess);if(typeof WISH!=='undefined')WISH.onLogin(sess);}}}catch(e){}
  },
  /* keep every open page in step with the admin panel, without a refresh */
  watch(){
    const tick=async()=>{
      if(document.visibilityState!=='visible'||DB.admin)return;
      if(API.checking){ API.recheck=true; return; }
      API.checking=true; API.recheck=false;
      try{
        const r=await API.call('/api/version',{timeout:6000});
        if(r.ok&&r.v&&r.v!==DB.storeVer){
          const s=await API.call('/api/store');
          if(s.ok&&s.store&&Array.isArray(s.store.products)){ applyStore(s.store); DB.storeVer=s.v; save(); softRepaint(); }
        }
      } finally { API.checking=false; if(API.recheck){ API.recheck=false; setTimeout(tick,300); } }
    };
    setInterval(tick,15000);
    document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible')tick(); });
    window.addEventListener('focus',tick);
  }
};

/* ---------- managed website media ----------
   Admin uploads are stored by the Worker in KV and referenced by /media/<id>.
   When the published store stops referencing an older managed image, the Worker deletes it. */
function isManagedMediaUrl(u){
  try{const x=new URL(String(u||''),location.origin);return /^\/media\/[A-Za-z0-9-]+$/.test(x.pathname);}catch(e){return false;}
}
async function uploadManagedMedia(dataUrl){
  if(!dataUrl)return '';
  if(!API.on||!DB.admin||!API.key)return dataUrl; // local preview fallback
  const r=await API.call('/api/admin/media',{method:'POST',admin:true,body:{dataUrl},timeout:60000});
  if(!r.ok)throw new Error(r.error||'Image upload failed');
  return r.url||'';
}
/* Photo WebP me badal kar bhejo (25 Dec fix): halki photo, tez page.
   Crop tool pehle se WebP banata hai — wo waisa hi jayega. JPEG photo
   browser me hi canvas se WebP (quality 0.82, zyada se zyada 1600px)
   banegi; jo browser WebP na bana paye, wahan asal photo jayegi.
   PNG (logo, pardarshi) ko haath nahi lagta. */
function webpDataUrl(dataUrl){
  return new Promise(resolve=>{
    if(!/^data:image\/jpe?g[;,]/i.test(String(dataUrl||''))){resolve(dataUrl);return;}
    const img=new Image();
    img.onload=()=>{ try{
        const max=1600,sc=Math.min(1,max/Math.max(img.width,img.height));
        const cv=document.createElement('canvas');
        cv.width=Math.max(1,Math.round(img.width*sc));cv.height=Math.max(1,Math.round(img.height*sc));
        cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
        const out=cv.toDataURL('image/webp',0.82);
        resolve(out.indexOf('data:image/webp')===0&&out.length<dataUrl.length?out:dataUrl);
      }catch(e){resolve(dataUrl);} };
    img.onerror=()=>resolve(dataUrl);
    img.src=dataUrl;
  });
}
async function storeImageValue(dataUrl,currentUrl){
  if(!dataUrl)return currentUrl||'';
  return uploadManagedMedia(await webpDataUrl(dataUrl));
}

/* repaint in place: keep the scroll position, never interrupt someone typing or a popup */
let REPAINT_WAITING=false, FORM_DIRTY=false;
document.addEventListener('input',e=>{
  /* Round 17 — jo khana malik ne khud type kiya, use nishan lagao:
     auto-taza (softRepaint) use kabhi nahi mitayega, chahe Escape/
     dhaki tap ke baad repaint aaye. */
  if(e.target&&e.target.dataset&&/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&e.target.closest&&e.target.closest('#root'))
    e.target.dataset.goTyped='1';
  /* Round 16 — admin search me type karna "bhara form" nahi hai:
     pehle search type karte hi FORM_DIRTY chipak jata tha aur naya
     order bina refresh kabhi list me aata hi nahi tha. */
  if(e.target&&e.target.closest&&e.target.closest('#root form')&&!e.target.closest('.admin-search'))FORM_DIRTY=true;
  if(e.target&&e.target.closest&&e.target.closest('#appForm')){
    const f=e.target.closest('#appForm'), k=document.getElementById('apKicker'), t=document.getElementById('apTitle'), p=document.getElementById('apSub');
    if(k)k.textContent=(f.querySelector('[name="heroKicker"]')||{}).value||'';
    if(t)t.textContent=(f.querySelector('[name="heroTitle"]')||{}).value||'';
    if(p)p.textContent=(f.querySelector('[name="heroSub"]')||{}).value||'';
  }
});
function softRepaint(force){
  if(FORM_DIRTY&&!force)return false;    // someone is filling a form — new data shows on their next page
  const busy=document.querySelector('#layer .ov,#layer .drawer')||(document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)&&document.activeElement.closest('#root form'));
  if(busy&&!force){ if(!REPAINT_WAITING){ REPAINT_WAITING=true; const again=()=>{ REPAINT_WAITING=false; softRepaint(); };
      document.addEventListener('focusout',()=>setTimeout(again,300),{once:true}); } return false; }
  /* Round 17 — auto-taza se pehle malik ka type kiya search/form
     bacha lo, repaint ke baad wahi wapas rakho. Pehle: search type
     karke ~15s rukne par repaint focusout ke peeche chipak jata tha,
     fir Escape/dhaki tap par repaint chal kar likha mita deta tha.
     Ab Escape/dhaki tap sirf band karta hai, likha bana rehta hai
     aur dobara khulne par focusin use select kar deta hai. */
  const typed=[...document.querySelectorAll('#root [data-go-typed="1"]')].map(el=>{
    const form=el.closest('form');
    return {key:(form?(form.id||form.dataset.act||form.className):'')+'|'+(el.id||el.name||el.className),
      value:el.value,checked:el.checked,focused:document.activeElement===el,
      selStart:el.selectionStart,selEnd:el.selectionEnd};
  });
  const y=window.scrollY; paint(); window.scrollTo(0,y);
  if(typed.length){
    const now=[...document.querySelectorAll('#root input,#root textarea,#root select')];
    typed.forEach(t=>{
      const el=now.find(x=>{const f=x.closest('form');
        return ((f?(f.id||f.dataset.act||f.className):'')+'|'+(x.id||x.name||x.className))===t.key;});
      if(!el)return;
      if(el.type==='checkbox'||el.type==='radio')el.checked=t.checked; else el.value=t.value;
      el.dataset.goTyped='1';
      const sf=el.closest('.admin-search');
      if(sf)sf.classList.toggle('has-q',!!String(el.value||'').trim());
      if(t.focused){ try{el.focus(); if(t.selStart!=null)el.setSelectionRange(t.selStart,t.selEnd);}catch(e){} }
    });
  }
  return true;
}
/* Round 16 — admin khula ho aur naya order aaye to saaf ishara:
   list khud taza ho jaye to bhi (search laga ho / dusra page ho /
   form bhara ho) malik ko pata chale. Banner tap par taza hoga;
   bhara form malik ki haan bina kabhi nahi udega, search haal bhi
   tap se pehle bana rahega. */
let NEW_ORDER_PENDING=0;
function hideNewOrderBar(){ NEW_ORDER_PENDING=0; const b=document.getElementById('goNewOrderBar'); if(b)b.remove(); }
function showNewOrderBar(){
  if(!DB.admin||!document.body.classList.contains('is-admin')){hideNewOrderBar();return;}
  let bar=document.getElementById('goNewOrderBar');
  if(!bar){ bar=document.createElement('div'); bar.id='goNewOrderBar'; bar.setAttribute('role','alert');
    bar.innerHTML='<button type="button" class="go-new-order-main"></button>'
      +'<button type="button" class="go-new-order-x" aria-label="Ye ishara band karo">✕</button>';
    document.body.appendChild(bar);
    bar.querySelector('.go-new-order-x').onclick=hideNewOrderBar;
    bar.querySelector('.go-new-order-main').onclick=()=>{
      if(document.querySelector('#layer .ov,#layer .drawer')){
        toast('Khula form pehle band ya save karo, fir ye dabao — naya order aa jayega'); return; }
      if(FORM_DIRTY&&!confirm('Form me bhara hua hai. List taza karne par wo mit sakta hai. Phir bhi taza karein?'))return;
      FORM_DIRTY=false;
      const cur=(typeof route==='function')?route():{seg:[],query:''};
      hideNewOrderBar();
      if(cur.seg[0]==='csboss'&&cur.seg[1]==='orders'){
        const keep=new URLSearchParams(cur.query||'');
        if(keep.get('q')){ keep.delete('q'); const qs=keep.toString();
          go('#/csboss/orders'+(qs?'?'+qs:'')); }
        else softRepaint(true);
      }else go('#/csboss/orders');
    };
  }
  const cur=(typeof route==='function')?route():{seg:[],query:''};
  const onOrders=cur.seg[0]==='csboss'&&cur.seg[1]==='orders';
  const searching=onOrders&&!!new URLSearchParams(cur.query||'').get('q');
  bar.querySelector('.go-new-order-main').textContent=
    '🔔 Naya order aaya hai'+(NEW_ORDER_PENDING>1?' ('+NEW_ORDER_PENDING+')':'')
    +(searching?' — search saaf karke dekho':onOrders?' — list taza karo':' — Orders dekho');
}
function publicSettings(){ const {adminPass,adminEmail,...rest}=DB.settings; return rest; }
function pubString(){
  const o={}; PUB_KEYS.forEach(k=>o[k]=DB[k]);
  o.hiddenCustomers=DB.hiddenCustomers||[];
  o.reviews=(DB.reviews||[]).filter(r=>r.status==='Published').map(({_key,_pending,...r})=>r);
  o.settings=publicSettings(); return JSON.stringify(o);
}
function applyStore(st){
  API.applying=true;
  /* Round 12 — public store me band cheez aati hi nahi. Admin ka poora
     store load ho chuka ho to public data use kabhi na badle, warna
     band product admin se ud jayega aur publish par server se bhi. */
  PUB_KEYS.forEach(k=>{ if(DB.admin&&API.fullStore)return; if(Array.isArray(st[k]))DB[k]=st[k]; });
  if(Array.isArray(DB.coupons))DB.coupons.forEach(k=>{k.code=String(k.code||'').toUpperCase();if(k.firstOrderOnly===undefined)k.firstOrderOnly=(k.code==='FREESHIP');if(k.code==='FREESHIP')k.firstOrderOnly=true;if(k.homePromo===undefined)k.homePromo=false;});
  if(Array.isArray(st.reviews))DB.reviews=st.reviews;
  if(st.settings){ const keep={adminPass:DB.settings.adminPass,adminEmail:DB.settings.adminEmail}; DB.settings=Object.assign({},DB.settings,st.settings,keep); }
  if(typeof pruneUnavailableCart==='function')pruneUnavailableCart();
  else DB.cart=DB.cart.filter(l=>prod(l.id)&&prod(l.id).active!==false);
  if(typeof scrubStoreData==='function')scrubStoreData(DB);
  save(); API.applying=false;
}
/* Signed-in admin only: fetch the full stored store (every coupon incl. secret
   ones + hidden customers). Without this the admin would publish back only the
   public promo coupons and wipe the rest — schedulePublish refuses until loaded. */
async function loadAdminStore(){
  if(!API.on||!API.key)return false;
  const key=API.key, gen=API.pubGen;
  const r=await API.call('/api/admin/store',{admin:true});
  if(API.key!==key)return false;                 // signed out (or switched) while loading
  if(API.pubGen!==gen)return API.fullStore;      // a publish landed meanwhile — this reply is stale
  if(!r.ok)return false;
  if(r.store===null){
    /* Fresh/empty KV: the server holds no store at all, so there is no secret
       coupon or hidden customer a publish could wipe. Allow the first publish
       (this is what makes the first admin sign-in publish the website data).
       When a store DOES exist on the server the guard below stays strict:
       fullStore only turns true after its coupons/hiddenCustomers are loaded. */
    API.fullStore=true; API.storeMissing=true; API.lastPub=''; API.status='unpublished'; pubBadge();
    return true;
  }
  if(!r.store)return false;
  /* Round 12 — admin ko POORA store: band product/category/banner/
     blog/page bhi, taaki admin me dikhe aur badla ja sake. Public
     /api/store me ye sab nahi aata. */
  PUB_KEYS.forEach(k=>{ if(Array.isArray(r.store[k]))DB[k]=r.store[k]; });
  if(Array.isArray(r.store.reviews))DB.reviews=r.store.reviews;
  if(r.store.settings){ const keep={adminPass:DB.settings.adminPass,adminEmail:DB.settings.adminEmail};
    DB.settings=Object.assign({},DB.settings,r.store.settings,keep); }
  if(typeof scrubStoreData==='function')scrubStoreData(DB);
  if(Array.isArray(r.store.hiddenCustomers))DB.hiddenCustomers=r.store.hiddenCustomers;
  API.fullStore=true; API.storeMissing=false;
  if(API.status==='unpublished')API.status='live';
  syncPublishBanner();
  try{localStorage.setItem(KEY,JSON.stringify(DB));}catch(e){}
  API.lastPub=pubString();
  return true;
}
function schedulePublish(force){
  if(!API.on||!DB.admin||!API.key||API.applying)return;
  if(!API.fullStore){ loadAdminStore().then(ok=>{ if(ok)schedulePublish(force); }); return; }
  if(!force&&pubString()===API.lastPub)return;
  API.status='saving'; pubBadge();
  clearTimeout(API.timer);
  API.timer=setTimeout(async()=>{
    const cur=pubString();
    const r=await API.call('/api/store',{method:'PUT',admin:true,body:JSON.parse(cur),timeout:45000});
    if(r.ok){ API.lastPub=cur; API.status='live'; API.storeMissing=false; API.err=''; API.pubGen++; DB.storeVer=r.updatedAt; try{localStorage.setItem(KEY,JSON.stringify(DB));}catch(e){}  syncPublishBanner(); }
    else{ API.status='error'; API.err=r.error||'Could not publish.';
      if(r.status===401){ toast('Admin password changed — please sign in again',true); adminSignOut(); return; } }
    pubBadge(); if(API.status==='error')toast('Not saved to the live website: '+API.err,true);
  },700);
}
/* Round 9 — publish poora hote hi "Publish your store data" banner
   turant hate. Pehle badge Live ho jata tha par banner refresh tak
   atka rehta tha, Publish dabane par bhi nahi jata tha. */
function syncPublishBanner(){
  if(API.storeMissing)return;
  const b=document.getElementById('publishBanner'); if(b)b.remove();
}
function pubBadge(){
  const el=document.getElementById('pubBadge'); if(!el)return;
  el.outerHTML=pubBadgeHTML();
}
function pubBadgeHTML(){
  /* Phone par chhota roop (pub-short) dikhta hai — pehle badge phone
     par poora chhupa tha, malik ko save pakka hone ki khabar nahi
     milti thi. Badi screen par poora shabd jaisa tha waisa. */
  if(!API.on)return `<span id="pubBadge" class="pill grey" title="Changes stay in this browser only"><span class="pub-full">● Preview mode</span><span class="pub-short">● Preview</span></span>`;
  const m={live:['green','● Live — all saved','● Live · saved'],saving:['amber','● Saving…','● Saving…'],error:['red','● Not saved — tap to retry','● Not saved — tap'],unpublished:['amber','● Not published yet','● Not published']}[API.status]||['grey','● '+API.status,'● '+API.status];
  return `<span id="pubBadge" class="pill ${m[0]}" ${API.status==='error'||API.status==='unpublished'?'data-act="publishNow" style="cursor:pointer"':''}><span class="pub-full">${m[1]}</span><span class="pub-short">${m[2]}</span></span>`;
}
function adminSignOut(){ DB.admin=false; API.key=null; API.fullStore=false;
  hideNewOrderBar(); /* Round 17 — admin patti customer screen par kabhi nahi */
  try{sessionStorage.removeItem('go_admin_key');}catch(e){}
  /* Admin drafts (coupon code tak pad sakta hai) sign-out par saaf */
  try{Object.keys(localStorage).filter(k=>k.startsWith('go_admin_draft_')).forEach(k=>localStorage.removeItem(k));}catch(e){}
  /* customer data must not stay in this browser after admin sign-out */
  DB.orders=[];DB.customers=[];DB.subscribers=[];DB.hiddenCustomers=[];
  DB.registeredEmails=[];DB.registeredAccounts=[];
  API.messages=[];API.returns=[];API.pendingReviews=[];API.inventoryLogs=[];API.loyalty=null;API.loyaltyAt=0;
  /* Band cheez ka data is browser me public ke liye na bache */
  if(typeof stripInactivePublic==='function')stripInactivePublic();
  save(); go('#/'); }
/* Round 14 — customer ka asal sheher: order me alag city khana ho to
   wahi; purane order me pata "..., Sheher, State PIN" roop me hai to
   sheher dusra-aakhri hissa hai (aakhri hissa state hota tha, wahi
   CITY column me galti se dikhta tha). Sheher na mile to khali —
   state ko sheher bol kar jhooth nahi. */
function orderCity(o){
  if(o&&String(o.city||'').trim())return String(o.city).trim();
  const parts=String((o&&o.address)||'').split(',').map(x=>x.replace(/\b[1-9][0-9]{5}\b/g,'').trim()).filter(Boolean);
  if(!parts.length)return '';
  const state=String((o&&o.state)||'').trim().toLowerCase();
  const last=parts[parts.length-1];
  if(parts.length>=2&&(last.toLowerCase()===state||(typeof INDIAN_STATES!=='undefined'&&INDIAN_STATES.some(s=>s.toLowerCase()===last.toLowerCase()))))
    return parts[parts.length-2];
  if(last.toLowerCase()===state)return '';
  return parts.length>=2?last:'';
}
function deriveCustomers(orders){
  const m=new Map();
  orders.forEach(o=>{ const k=(o.email||'').toLowerCase(); if(!k)return;
    const c=m.get(k)||{id:'c_'+k,name:o.name,email:k,phone:o.phone,city:orderCity(o),state:o.state||'',orders:0,spent:0,joined:o.date,registered:false,accountId:''};
    c.orders++; if(o.status!=='Cancelled')c.spent+=o.total; if(o.date<c.joined)c.joined=o.date;
    if(o.accountRegistered||o.accountId){c.registered=true;c.accountId=o.accountId||c.accountId;}
    m.set(k,c); });
  const hidden=new Set((DB.hiddenCustomers||[]).map(x=>String(x).toLowerCase()));
  return [...m.values()].filter(c=>!hidden.has((c.email||'').toLowerCase())).sort((a,b)=>b.spent-a.spent);
}
async function loadInbox(force){
  if(!API.on||!API.key||!DB.admin)return;
  if(!API.fullStore)loadAdminStore();
  if(!force&&Date.now()-API.inboxAt<12000)return;
  API.inboxAt=Date.now();
  const r=await API.call('/api/admin/inbox',{admin:true});
  if(!DB.admin||!API.key)return; /* sign out ho gaya beech me — admin data/patti wapas nahi */
  if(!r.ok){if(r.status===401){adminSignOut();toast('Please sign in to the admin panel again',true);}return;}
  const prevOrderIds=new Set((DB.orders||[]).map(o=>String(o.id)));
  const freshOrders=(r.orders||[]).filter(o=>!prevOrderIds.has(String(o.id)));
  DB.orders=(r.orders||[]).map(o=>({...o}));DB.subscribers=(r.subscribers||[]).map(s=>({id:s._key,email:s.email,date:s.date}));
  DB.customers=deriveCustomers(DB.orders);API.pendingReviews=(r.reviews||[]).map(x=>({...x,_pending:true}));API.messages=r.messages||[];API.returns=r.returns||[];API.inventoryLogs=r.inventoryLogs||[];
  try{const live=await API.call('/api/store',{timeout:8000});
    if(live.ok&&live.v!==DB.storeVer){ DB.storeVer=live.v;
      /* Admin hai to poora store (band cheez samet) admin raaste se hi
         taza ho — public data admin ka data kabhi na badle. */
      if(DB.admin&&API.key)await loadAdminStore();
      else if(live.store&&Array.isArray(live.store.products))applyStore(live.store); }}catch(e){}
  try{const r2=await API.call('/api/admin/customers',{admin:true});if(r2.ok){DB.registeredEmails=(r2.emails||[]).map(x=>String(x).toLowerCase());DB.registeredAccounts=r2.accounts||[];}}catch(e){}
  save();
  if(appPath().startsWith('/csboss')){
    const repainted=softRepaint();
    /* Pehli load par purane order "naye" nahi bolenge; uske baad
       aaya har naya order ishara dega. List khud taza ho gayi ho
       aur malik Orders par bina search ke ho to sirf toast kaafi
       hai — naya order saamne dikh raha hai. */
    if(API.inboxSeen&&freshOrders.length){
      const cur=(typeof route==='function')?route():{seg:[],query:''};
      const onOrders=cur.seg[0]==='csboss'&&cur.seg[1]==='orders';
      const searching=onOrders&&!!new URLSearchParams(cur.query||'').get('q');
      if(repainted&&onOrders&&!searching)toast('🔔 Naya order aaya hai — list me sabse upar hai');
      else{ NEW_ORDER_PENDING+=freshOrders.length; showNewOrderBar(); }
    }
  }
  API.inboxSeen=true;
}
async function updateOrder(o,patch){
  if(!o)return false;const prev={...o};Object.assign(o,patch);save();paint();
  if(API.on&&o._key){const r=await API.call('/api/admin/item/'+encodeURIComponent(o._key),{method:'PATCH',admin:true,body:patch});if(!r.ok){Object.keys(o).forEach(k=>delete o[k]);Object.assign(o,prev);save();paint();toast('Could not update the order: '+r.error,true);return false;}Object.assign(o,r.item||patch);o._refund=r.refund||null;o._refundError=r.refundError||'';save();paint();if(API.on)loadInbox(true);}
  return true;
}
async function setOrderStatus(o,status){return updateOrder(o,{status});}
async function deleteItem(key){ if(!API.on||!key)return true; const r=await API.call('/api/admin/item/'+encodeURIComponent(key),{method:'DELETE',admin:true}); if(!r.ok)toast(r.error,true); return r.ok; }
/* photos: shrink before saving so the website stays fast */
/* Universal helper: any admin photo upload can use this to auto-fit to an exact
   width x height, however large/small/odd-shaped the source photo is — it scales
   to cover the target box and crops the overflow, centered, so nothing is ever rejected. */
function fitImage(file,w,h,done){
  if(!file||!/^image\//.test(file.type)){toast('Please choose a photo file',true);return;}
  const fr=new FileReader();
  fr.onload=()=>{ const img=new Image(); img.onload=()=>{
      const cv=document.createElement('canvas'); cv.width=w; cv.height=h;
      const cx=cv.getContext('2d'); cx.fillStyle='#fff'; cx.fillRect(0,0,w,h);
      const sc=Math.max(w/img.width,h/img.height), iw=img.width*sc, ih=img.height*sc;
      cx.drawImage(img,(w-iw)/2,(h-ih)/2,iw,ih);
      let out=cv.toDataURL('image/webp',0.82);
      if(out.indexOf('data:image/webp')!==0)out=cv.toDataURL('image/jpeg',0.82);
      done(out); };
    img.onerror=()=>toast('That photo could not be read',true); img.src=fr.result; };
  fr.readAsDataURL(file);
}
function readImage(file,done){
  if(!file||!/^image\//.test(file.type)){toast('Please choose a photo file',true);return;}
  const fr=new FileReader();
  fr.onload=()=>{ const img=new Image(); img.onload=()=>{
      const max=1600, sc=Math.min(1,max/Math.max(img.width,img.height));
      const cv=document.createElement('canvas'); cv.width=Math.round(img.width*sc); cv.height=Math.round(img.height*sc);
      const cx=cv.getContext('2d'); cx.fillStyle='#fff'; cx.fillRect(0,0,cv.width,cv.height); cx.drawImage(img,0,0,cv.width,cv.height);
      let out=cv.toDataURL('image/webp',0.82);
      if(out.indexOf('data:image/webp')!==0)out=cv.toDataURL('image/jpeg',0.82);
      done(out); };
    img.onerror=()=>toast('That photo could not be read',true); img.src=fr.result; };
  fr.readAsDataURL(file);
}
function readReviewImage(file,done){
  if(!file||!/^image\//.test(file.type)){toast('Please choose a photo file',true);return;}
  const fr=new FileReader();
  fr.onload=()=>{const img=new Image();img.onload=()=>{
    const max=680,sc=Math.min(1,max/Math.max(img.width,img.height));
    const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(img.width*sc));cv.height=Math.max(1,Math.round(img.height*sc));
    const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,cv.width,cv.height);cx.drawImage(img,0,0,cv.width,cv.height);
    let out=cv.toDataURL('image/webp',0.82);
    if(out.indexOf('data:image/webp')!==0)out=cv.toDataURL('image/jpeg',0.70);
    if(out.length>155000)out=cv.toDataURL('image/jpeg',0.70);
    if(out.length>155000){toast('Photo is still too large. Please choose a smaller image.',true);return;}done(out);
  };img.onerror=()=>toast('That photo could not be read',true);img.src=fr.result;};fr.readAsDataURL(file);
}
/* coupon messages shown under the box */
let CPN_MSG=null;
let CO_STEP=1, CO_COUPON='', CO_COUPON_OBJ=null;
/* Loyalty surprise gift: CO_LOYALTY is only the customer's tick at checkout.
   The gift item and its ₹0 price are decided by the server — the browser
   never learns what the item is, it only ever shows "Surprise gift". */
let CO_LOYALTY=false;
const LOYALTY={data:null,forEmail:'',loading:null,failed:false,
  async load(force){
    if(!API.on||!DB.session||!DB.session.email)return null;
    const email=String(DB.session.email).toLowerCase();
    if(!force&&LOYALTY.data&&LOYALTY.forEmail===email)return LOYALTY.data;
    if(LOYALTY.loading&&!force)return LOYALTY.loading;
    LOYALTY.loading=(async()=>{
      try{
        /* Token ka intezaar bandha ho — warna card "load ho rahi hai" par atka rahega. */
        const tok=(typeof SB!=='undefined')
          ?await Promise.race([SB.accessToken(),new Promise(r=>setTimeout(()=>r(''),4000))]):'';
        if(!tok){LOYALTY.failed=true;return null;}
        const r=await API.call('/api/account/loyalty',{authToken:tok,timeout:10000});
        if(!r.ok||!r.loyalty){LOYALTY.failed=true;return null;}
        if(!DB.session||String(DB.session.email||'').toLowerCase()!==email)return null; /* signed out / switched meanwhile */
        LOYALTY.data=r.loyalty; LOYALTY.forEmail=email; LOYALTY.failed=false;
        return LOYALTY.data;
      }catch(e){ LOYALTY.failed=true; return null; }
      finally{ LOYALTY.loading=null; }
    })();
    return LOYALTY.loading;
  },
  clear(){ LOYALTY.data=null; LOYALTY.forEmail=''; LOYALTY.loading=null; LOYALTY.failed=false; CO_LOYALTY=false; }
};
function couponFirstOrderOnly(c){return !!(c&&(c.firstOrderOnly||String(c.code||'').toUpperCase()==='FREESHIP'));}
function homePromoCoupon(){return (DB.coupons||[]).find(k=>k.active&&k.homePromo)||null;}
function freeShipPromoCoupon(){return (DB.coupons||[]).find(k=>k.active&&String(k.code||'').toUpperCase()==='FREESHIP')||null;}
function homeHeroSlides(){
  const defs=SEED().settings.homeSlides;
  const saved=(DB.settings&&Array.isArray(DB.settings.homeSlides))?DB.settings.homeSlides:[];
  return defs.map((d,i)=>Object.assign({},d,saved.find(x=>x&&x.id===d.id)||saved[i]||{}));
}
function initHomeHeroSlider(root=document){
  const wrap=root.querySelector('[data-home-slider]');
  if(window.__homeHeroTimer){clearInterval(window.__homeHeroTimer);window.__homeHeroTimer=null;}
  if(!wrap)return;
  const slides=[...wrap.querySelectorAll('.home-slide')];
  const dots=[...wrap.querySelectorAll('.home-dot')];
  let i=+wrap.dataset.index||0;
  const set=(next)=>{
    i=(next+slides.length)%slides.length;
    wrap.dataset.index=i;
    slides.forEach((el,idx)=>el.classList.toggle('is-active',idx===i));
    dots.forEach((el,idx)=>el.classList.toggle('is-active',idx===i));
  };
  wrap.__setHomeHero=set;
  set(i);
  window.__homeHeroTimer=setInterval(()=>set(i+1),5200);
  wrap.addEventListener('mouseenter',()=>{if(window.__homeHeroTimer){clearInterval(window.__homeHeroTimer);window.__homeHeroTimer=null;}});
  wrap.addEventListener('mouseleave',()=>{if(!window.__homeHeroTimer)window.__homeHeroTimer=setInterval(()=>set(i+1),5200);});
  let x0=null;
  wrap.addEventListener('touchstart',e=>{x0=e.touches&&e.touches[0]?e.touches[0].clientX:null;},{passive:true});
  wrap.addEventListener('touchend',e=>{if(x0==null)return;const x1=e.changedTouches&&e.changedTouches[0]?e.changedTouches[0].clientX:x0;const dx=x1-x0;x0=null;if(Math.abs(dx)>44)set(i+(dx<0?1:-1));},{passive:true});
}
function couponPromoText(k){
  if(!k)return '';
  const first=couponFirstOrderOnly(k)?' · first order only':'';
  const min=Number(k.min||0)>0?` · min ${money(k.min)}`:'';
  return k.type==='percent'?`Use ${k.code} · ${k.value}% off${first}${min}`:`Use ${k.code} · Free delivery${first}${min}`;
}
function priorOrderForEmail(email){
  email=String(email||'').trim().toLowerCase(); if(!email)return false;
  return (DB.orders||[]).some(o=>String(o.email||'').trim().toLowerCase()===email);
}
/* Lamba code error me poora wapas nahi bhejte — chhota karke dikhao. */
function shortCouponCode(code){
  code=String(code||'');
  return code.length>14?code.slice(0,14)+'…':code;
}
/* Kisi bhi coupon ke saath total kitna hoga — laga hua coupon badle
   bina hisaab. Coupon badalne se pehle purana vs naya total isi se
   tolte hain, taaki total badhne par pehle chetaavni jaye. */
function couponAmountsFor(c){
  const sub=cartSubtotal(), s=DB.settings;
  let off=0, ship=0; /* delivery daam me shamil */
  if(c){if(c.type==='percent')off=Math.round(sub*c.value/100);if(c.type==='ship')ship=0;}
  return {sub,c:c||null,off,ship,total:Math.max(0,sub-off+ship)};
}
/* Coupon lagne ka sandesh hamesha asal haal bole: delivery pehle se
   free thi (bade order par ya purane coupon se) to "ab free hai"
   ulta padta tha; percent coupon ke badle delivery charge wapas
   jud jaye to sirf "bachat" bolna bhi ulta tha. */
function couponAppliedText(c,prevObj){
  const sub=cartSubtotal(), s=DB.settings, shown=shortCouponCode(c.code);
  /* Purana coupon hatkar laga ho to total bhi bolo — warna barabar/
     badhe total par sirf "bachat" sunai deta tha. */
  const totalNote=prevObj?` Total ab ${money(couponAmountsFor(c).total)} hai.`:'';
  if(c.type==='ship'){
    const alreadyFree=sub>=s.freeShipAbove||!(+s.shipFee>0)||(prevObj&&prevObj.type==='ship');
    if(alreadyFree)return `“${shown}” lag gaya — delivery pehle se free thi, is coupon se delivery par aur bachat nahi hui.${totalNote}`;
    return `“${shown}” lag gaya — delivery ab free hai (${money(s.shipFee)} ki bachat).${totalNote}`;
  }
  const saving=Math.round(sub*c.value/100);
  const shipBack=prevObj&&prevObj.type==='ship'&&sub<s.freeShipAbove&&+s.shipFee>0;
  if(shipBack)return `“${shown}” lag gaya — ${money(saving)} ki chhoot mili, lekin delivery charge ${money(s.shipFee)} wapas jud gaya.${totalNote}`;
  if(!(saving>0))return `“${shown}” lag gaya — is order par isse koi bachat nahi hui.${totalNote}`;
  return `“${shown}” lag gaya — is order par ${money(saving)} ki bachat.`;
}
function couponCheck(code,email){
  code=(code||'').trim().toUpperCase(); const sub=cartSubtotal(), shown=shortCouponCode(code);
  if(!code)return {ok:false,text:'Pehle coupon code likho, fir Apply dabao.'};
  if(code==='FREESHIP')return {ok:false,text:'Delivery pehle se FREE hai — har product ke daam me delivery shamil hai, isliye FREESHIP code ki zaroorat nahi hai.'};
  const any=DB.coupons.find(x=>String(x.code||'').toUpperCase()===code);
  /* Galat aur band dono par ek jaisa aam sandesh (server jaisa hi) —
     guess se pata na chale ki code asal hai */
  if(!any||!any.active)return {ok:false,text:`“${shown}” is order par nahi lag sakta. Code check karke dobara try karo.`};
  if(couponFirstOrderOnly(any)&&priorOrderForEmail(email))return {ok:false,text:`“${shown}” nahi lagega — is email se pehla order ho chuka hai, aur “${shown}” sirf pehle order par hai.`};
  if(sub<any.min)return {ok:false,text:`“${shown}” ${money(any.min)} ya usse bade order par lagta hai — ${money(any.min-sub)} ka aur jodo, fir lag jayega.`};
  return {ok:true,code,coupon:any,text:couponAppliedText(any,null)};
}
/* Sahi dusra coupon lagana: total ghate/barabar rahe to seedha badlo;
   total BADHE to pehle chetaavni — mana/X/Escape par purana coupon
   aur wahi total bana rahe, khane me bhi purana code wapas aaye.
   (GREEN10 ₹628 ke baad FREESHIP ₹698 chup-chaap lag jata tha.) */
function commitCheckoutCoupon(c,prevCode,prevObj){
  const prev=prevCode?(prevObj||(DB.coupons||[]).find(k=>String(k.code||'').toUpperCase()===prevCode&&k.active)||null):null;
  const oldTotal=couponAmountsFor(prev).total, newTotal=couponAmountsFor(c).total;
  const doApply=()=>{
    CO_COUPON=c.code; CO_COUPON_OBJ=c;
    CPN_MSG={ok:true,code:c.code,text:couponAppliedText(c,prev)};
    if(typeof persistCheckoutCoupon==='function')persistCheckoutCoupon();
    updateCheckoutSummary();
  };
  if(prevCode&&newTotal>oldTotal&&typeof confirmBox==='function'){
    confirmBox(`“${shortCouponCode(c.code)}” lagane se total ${money(oldTotal)} se ${money(newTotal)} ho jayega (${money(newTotal-oldTotal)} zyada), kyunki “${shortCouponCode(prevCode)}” wala fayda hat jayega. Pakka badalna hai?`,
      doApply,
      {title:'Total badh jayega',
       yesLabel:`Haan, ${shortCouponCode(c.code)} lagao`,
       noLabel:`Nahi, ${shortCouponCode(prevCode)} rakho`,
       onNo:()=>{
         CO_COUPON=prevCode; CO_COUPON_OBJ=prevObj;
         const inp=document.getElementById('cpn'); if(inp)inp.value=prevCode;
         CPN_MSG={ok:true,code:prevCode,text:`Theek hai — “${shortCouponCode(prevCode)}” laga raha, total ${money(oldTotal)} hi hai.`};
         updateCheckoutSummary();
       }});
    return;
  }
  doApply();
}
function clearCheckoutCoupon(updateUI=true){
  CO_COUPON=''; CO_COUPON_OBJ=null; CPN_MSG=null; if(DB)DB.coupon='';
  /* Draft se bhi saaf — refresh par hata hua coupon wapas na aaye */
  if(typeof persistCheckoutCoupon==='function')persistCheckoutCoupon();
  if(updateUI)updateCheckoutSummary();
}
/* Basket badalne par coupon chup-chaap kabhi na hate: minimum pura hai to
   coupon bana rahe (discount naye total par), minimum se neeche gaya to
   saaf wajah ke saath hatao — toast + coupon box ke neeche sandesh. */
function recheckCouponAfterCartChange(){
  if(!CO_COUPON)return;
  const c=CO_COUPON_OBJ||DB.coupons.find(k=>String(k.code||'').toUpperCase()===CO_COUPON&&k.active);
  const sub=cartSubtotal(), min=Number((c&&c.min)||0);
  if(!DB.cart.length){
    const code=CO_COUPON; clearCheckoutCoupon(false);
    CPN_MSG={ok:false,code,text:`Basket khali ho gaya, isliye coupon “${shortCouponCode(code)}” hat gaya.`};
    updateCheckoutSummary(); return;
  }
  if(sub<min){
    const code=CO_COUPON; clearCheckoutCoupon(false);
    CPN_MSG={ok:false,code,text:`Coupon “${shortCouponCode(code)}” hat gaya — ye ${money(min)} ya usse bade order par lagta hai, ab basket ${money(sub)} ka hai. ${money(min-sub)} ka aur jodkar dobara laga sakte ho.`};
    updateCheckoutSummary();
    if(typeof toast==='function')toast(`Coupon ${shortCouponCode(code)} hat gaya — basket ${money(min)} se kam ho gaya`,true);
    return;
  }
  updateCheckoutSummary();
}
function checkoutAmounts(){
  const c=CO_COUPON&&(CO_COUPON_OBJ||DB.coupons.find(k=>String(k.code||'').toUpperCase()===CO_COUPON&&k.active));
  return couponAmountsFor(c||null);
}
/* Round 11 — email badalte hi lage hue first-order coupon (FREESHIP)
   ki dobara jaanch: purana email kar do to coupon laga rehta tha aur
   aakhri kadam par server rokta tha. Ab email poora likhte hi jaanch
   hoti hai; na bane to coupon saaf sandesh ke saath hat jata hai aur
   total turant sahi ho jata hai. Aam coupon par email ka asar nahi. */
let COUPON_EMAIL_SEQ=0,COUPON_EMAIL_TIMER=null;
function recheckCouponAfterEmailChange(){
  if(!CO_COUPON)return;
  const c=CO_COUPON_OBJ||(DB.coupons||[]).find(k=>String(k.code||'').toUpperCase()===CO_COUPON);
  if(!c||!couponFirstOrderOnly(c))return;
  const email=checkoutEmail(), code=CO_COUPON;
  if(!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(email))return;
  const seq=++COUPON_EMAIL_SEQ;
  const drop=(why)=>{
    if(seq!==COUPON_EMAIL_SEQ||CO_COUPON!==code)return;
    clearCheckoutCoupon(false);
    CPN_MSG={ok:false,code,text:`Coupon “${shortCouponCode(code)}” hat gaya — ${why} Total ab sahi wala dikh raha hai.`};
    const inp=document.getElementById('cpn'); if(inp)inp.value='';
    updateCheckoutSummary();
    if(typeof toast==='function')toast(`Coupon ${shortCouponCode(code)} hat gaya — ye email pehle order wala nahi hai`,true);
  };
  if(typeof API!=='undefined'&&API.on){
    API.call('/api/coupons/validate',{method:'POST',body:{code,email,subtotal:cartSubtotal()}})
      .then(r=>{ if(!r.ok)drop('is email se pehla order ho chuka hai, aur ye coupon sirf pehle order par hai.'); })
      .catch(()=>{});
  }else if(typeof priorOrderForEmail==='function'&&priorOrderForEmail(email)){
    drop('is email se pehla order ho chuka hai, aur ye coupon sirf pehle order par hai.');
  }
}
function scheduleCouponEmailRecheck(){
  clearTimeout(COUPON_EMAIL_TIMER);
  COUPON_EMAIL_TIMER=setTimeout(recheckCouponAfterEmailChange,700);
}
function checkoutEmail(){
  const f=document.getElementById('coForm');
  return String((f&&f.elements&&f.elements.email&&f.elements.email.value)||(DB.session&&DB.session.email)||'').trim().toLowerCase();
}
function updateCheckoutSummary(){
  const a=checkoutAmounts();
  document.querySelectorAll('[data-co-subtotal]').forEach(x=>x.textContent=money(a.sub));
  document.querySelectorAll('[data-co-delivery]').forEach(x=>x.textContent=a.ship?money(a.ship):'Free');
  document.querySelectorAll('[data-co-total]').forEach(x=>x.textContent=money(a.total));
  /* Discount line har step par (Basket/Summary/Payment) — total kam
     dikhe to wajah bhi dikhe. FREESHIP par bachat delivery me hai,
     wahan line "Delivery FREE" ke roop me dikhti hai. */
  document.querySelectorAll('[data-co-discount]').forEach(dr=>{
    const show=!!(a.c&&(a.off||a.c.type==='ship'));
    dr.style.display=show?'flex':'none';
    const lab=dr.querySelector('[data-co-discount-label]');
    if(lab)lab.textContent=a.c?('Coupon discount ('+a.c.code+')'):'Coupon discount';
    const v=dr.querySelector('b');
    if(v)v.textContent=a.off?('− '+money(a.off)):'Delivery FREE';
  });
  document.querySelectorAll('[data-co-gift]').forEach(x=>x.style.display=CO_LOYALTY?'flex':'none');
  /* Round 14 — Step 4 ki coupon line bhi asal haal bole: coupon lagne
     ke baad bhi purani "pichhle step me lagao" line chipki rehti thi
     kyunki step badalne par page dobara paint nahi hota. */
  const fc=document.getElementById('coFinalCouponNote');
  if(fc)fc.innerHTML=a.c?`Coupon <b>${esc(a.c.code)}</b> laga hua hai — bachat total me jud gayi hai.`:'Coupon lagana hai to pichhle step (Order summary) me lagao.';
  const ar=document.getElementById('couponAppliedRow');
  if(ar)ar.innerHTML=a.c?`<span class="checkout-coupon-ok">${ic('check',13)} ${esc(a.c.code)} applied</span><button type="button" class="checkout-text-btn" data-act="removeCoupon">Remove</button>`:'';
  const msg=document.getElementById('cpnMsg');
  if(msg){msg.className='cpn-msg '+(CPN_MSG?(CPN_MSG.tone||(CPN_MSG.ok?'good':'bad')):'');msg.textContent=CPN_MSG?CPN_MSG.text:'';}
  /* Coupon hat gaya (minimum/automatic/manual) to khane me uska code
     likha na reh jaye — graahak ko lagta tha coupon abhi bhi laga hai.
     Sirf wahi code saaf karo jo hata hai; naya likha code na mitao. */
  const cpnInp=document.getElementById('cpn');
  /* keepInput wala fail (jaise FREESHIP bina email) par code khane me
     bana rahe — email bharne ke baad dobara likhna na pade. Sirf
     hata hua coupon (manual/minimum) khane se saaf hota hai. */
  if(cpnInp&&!CO_COUPON&&CPN_MSG&&!CPN_MSG.ok&&CPN_MSG.code&&!CPN_MSG.keepInput&&
     cpnInp.value.trim().toUpperCase()===String(CPN_MSG.code).toUpperCase())cpnInp.value='';
  const btn=document.getElementById('coPlaceOrder');
  const sel=document.querySelector('#coForm input[name=pay]:checked');
  const method={Razorpay:'rp',Cashfree:'cf',COD:'cod'}[sel&&sel.value]||checkoutFirstPay(DB.settings);
  if(btn){btn.innerHTML=checkoutPayButtonLabel(method,a.total);}
  const mc=document.getElementById('coPayMicrocopy'); if(mc)mc.textContent=checkoutPayMicrocopy(method);
}
const CO_STEP_KEY='go_co_step';
function savedCheckoutStep(){
  try{const n=+sessionStorage.getItem(CO_STEP_KEY);return n>=1&&n<=4?n:1;}catch(e){return 1;}
}
function checkoutShowStep(step,backward=false,histMode='push',keepToast=false){
  step=Math.max(1,Math.min(4,+step||1));
  /* Round 13 — step badalte hi purana error toast saaf: pichhle step ki
     galti naye step (Summary/Payment) ke upar chipki nahi rahegi.
     Pin-block wala khaas sandesh keepToast se bacha rehta hai. */
  if(!keepToast&&typeof clearErrorToasts==='function')clearErrorToasts();
  /* Going back a step keeps the applied coupon — it is re-checked by the
     server at order time anyway. Silently dropping it raised the total. */
  CO_STEP=step;
  try{sessionStorage.setItem(CO_STEP_KEY,String(step));}catch(e){}
  /* Browser Back step-by-step peeche jaye: har aage wala step ek history
     entry hai. Step 1 par koi entry nahi — wahan Back asal peeche wala
     page (basket/shop) le jata hai. */
  try{
    if(histMode==='push'&&step>1&&(!history.state||history.state.coStep!==step))
      history.pushState({coStep:step},'',location.href);
    else if(histMode==='replace')
      history.replaceState({coStep:step},'',location.href);
  }catch(e){}
  document.querySelectorAll('[data-co-panel]').forEach(p=>p.classList.toggle('active',+p.dataset.coPanel===step));
  /* Gole ka nishan haal se mel khaye: poora hua step = ✓, chal raha ya
     aane wala = uska number. Sirf rang badalne se Back par active gole
     me purana ✓ aur Payment par Summary gole me 3 reh jata tha. */
  document.querySelectorAll('[data-co-step]').forEach(x=>{const n=+x.dataset.coStep;
    x.classList.toggle('active',n===step);x.classList.toggle('done',n<step);
    const dot=x.querySelector('.checkout-step-dot');
    if(dot)dot.innerHTML=n<step?ic('check',13):String(n);});
  updateCheckoutSummary();
  /* 19 Dec — Payment panel dikhte hi Turnstile widget wahi bane.
     Pehle widget chhupe panel me render hokar fail/stale ho jata tha. */
  if(step===4&&typeof renderTurnstileWidgets==='function')
    requestAnimationFrame(()=>renderTurnstileWidgets());
  /* Round 11 — step badalte hi (Continue/Back/Forward) screen step ke
     upar se dikhe: heading + progress kabhi screen se upar na rahein.
     Smooth scroll Back/Forward par browser ki purani jagah-wapsi se
     haar jata tha aur screen beech me atki rehti thi — ab turant
     (instant) upar, aur agle frame me ek baar phir pakka. */
  const flow=document.querySelector('.checkout-flow');
  if(flow){
    const toTop=()=>{
      const hdr=document.querySelector('.hdr');
      const strip=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--toast-h'))||0;
      const y=flow.getBoundingClientRect().top+window.scrollY-(hdr?hdr.offsetHeight:62)-strip-6;
      window.scrollTo({top:Math.max(0,y),behavior:'instant'});
    };
    toTop();
    if(window.requestAnimationFrame)requestAnimationFrame(toTop);
  }
}
function validateCheckoutAddress(){
  const box=document.querySelector('[data-co-panel="2"]'); if(!box)return true;
  let first=null,ok=true,pinBlocked=false,truncCut=false; box.querySelectorAll('[data-v]').forEach(i=>{if(!markField(i)){ok=false;if(!first)first=i;}});
  /* Round 13 — kata pata theek kiye bina Continue nahi: khane ke neeche
     laal note pehle se wajah bol raha hai, isliye upar dohra toast nahi,
     sirf wahi khana dikhao. */
  const cutNote=box.querySelector('.trunc-note[data-mode="cut"]');
  if(cutNote){
    const cutInp=cutNote.closest('.field')?cutNote.closest('.field').querySelector('input,textarea'):null;
    if(cutInp){cutInp.classList.add('bad');ok=false;truncCut=true;if(!first)first=cutInp;}
  }
  if(typeof checkPin==='function'){
    const pin=box.querySelector('[name="pin"]'), r=pin?checkPin(pin.value):null;
    /* Farzi pincode (000000/999999) bhi yahi ruke — sirf blocked nahi.
       Product/cart/checkout teeno jagah ek hi jaanch, ek hi sandesh. */
    if(r&&!r.ok){ ok=false; first=first||pin; pinBlocked=true;
      if(pin)pin.classList.add('bad');
      const msg=document.getElementById('pinMsg'); if(msg)msg.innerHTML=pinEstimateHTML(pin.value);
      toast(r.text,true);
    }
  }
  if(first){first.focus(); first.scrollIntoView({block:'center',behavior:'smooth'});
    /* Inline laal nishan ke saath toast bhi — bina toast ke graahak ko
       pata hi nahi chalta tha ki Continue kyu nahi badha. Pin-blocked
       wala khaas sandesh pehle hi toast ho chuka hai, dohra nahi. */
    if(!(pinBlocked)&&!truncCut)toast('Laal nishan wale khane theek karo',true,null,{cls:'field-err-toast'});}
  /* Pin-sheher mel na khaye to chetaavni dikhao, order roko mat */
  if(typeof syncPinCityWarning==='function')syncPinCityWarning();
  /* Address theek hai to lage coupon ki email-jaanch bhi abhi pakki —
     Summary par total sahi wala hi dikhe */
  if(ok&&typeof recheckCouponAfterEmailChange==='function')recheckCouponAfterEmailChange();
  return ok;
}
let COUPON_APPLY_AT=0;
async function applyCheckoutCoupon(){
  /* Tez double-tap: dusra Apply pehle wale safal sandesh ko
     "pehle se laga hai" se badal deta tha — 700ms guard. */
  if(Date.now()-COUPON_APPLY_AT<700)return;
  COUPON_APPLY_AT=Date.now();
  const inp=document.getElementById('cpn'); if(!inp)return;
  const code=(inp.value||'').trim().toUpperCase().slice(0,40), email=checkoutEmail(), sub=cartSubtotal();
  const prevCode=CO_COUPON, prevObj=CO_COUPON_OBJ;
  /* A wrong/expired second code must NEVER silently remove a coupon that is
     already applied — keep it, keep the total, and say so clearly. */
  const fail=(text)=>{
    CO_COUPON=prevCode; CO_COUPON_OBJ=prevObj;
    CPN_MSG={ok:false,code,keepInput:true,text:text+(prevCode?` Tumhara coupon ${shortCouponCode(prevCode)} abhi bhi laga hai — total wahi hai.`:'')};
    /* Round 11 — galat code khane me chipka na rahe jabki chip par
       laga coupon (FREESHIP) dikh raha hai: khane me laga code wapas.
       Koi coupon laga na ho to likha code bacha rahe (spelling theek
       karke dobara Apply ho sake, jaise FREESHIP bina email wala). */
    if(prevCode)inp.value=prevCode;
    updateCheckoutSummary();
  };
  if(!code){fail('Pehle coupon code likho, fir Apply dabao.');return;}
  if(code===prevCode){CPN_MSG={ok:true,code,text:`“${shortCouponCode(code)}” pehle se laga hua hai.`};
    if(typeof persistCheckoutCoupon==='function')persistCheckoutCoupon();
    updateCheckoutSummary();return;}
  const local=(DB.coupons||[]).find(x=>String(x.code||'').toUpperCase()===code&&x.active);
  if(local&&!couponFirstOrderOnly(local)&&API.on===false){
    const res=couponCheck(code,email);
    if(!res.ok){fail(res.text);return;}
    commitCheckoutCoupon(local,prevCode,prevObj); return;
  }
  if(!API.on){
    const res=couponCheck(code,email);
    if(!res.ok){fail(res.text);return;}
    commitCheckoutCoupon(res.coupon,prevCode,prevObj); return;
  }
  const b=document.querySelector('[data-act="applyCoupon"]'); if(b){b.disabled=true;b.textContent='Checking…';}
  const vr=await API.call('/api/coupons/validate',{method:'POST',body:{code,email,subtotal:sub}});
  if(b){b.disabled=false;b.textContent='Apply';}
  if(!vr.ok){fail(vr.error||'Ye coupon is order par nahi lag sakta.');return;}
  const c={code:vr.code,type:vr.type,value:vr.value,min:vr.min,active:true};
  commitCheckoutCoupon(c,prevCode,prevObj);
}
function thankYouCard(name,email,kind){
  const first=esc(String(name||'').trim().split(' ')[0]||'friend');
  const body=kind==='contact'
    ?`Your message has reached our nursery. A real person from our team will read it and reply to <b>${esc(email)}</b> within one working day.`
    :`You are now part of the Green Ocean community. Plant care tips and new arrivals will reach <b>${esc(email)}</b>.`;
  return `<div class="thanks-card" role="status">
    <span class="thanks-badge">
      <span class="thanks-sparkle s1"></span><span class="thanks-sparkle s2"></span>
      <span class="thanks-sparkle s3"></span><span class="thanks-sparkle s4"></span>
      <span class="thanks-leaf"><img src="${src('img:logo')}" alt="${esc(DB.settings.store||'Green Ocean')}"></span>
    </span>
    <h3>Thank you, ${first}!</h3>
    <p>${body}</p>
    ${kind==='contact'?`<div class="thanks-divider"><span>${ic('leaf',14)}</span></div>
    <p class="thanks-small">Need a faster answer? Call or WhatsApp us on</p>
    <p class="thanks-phone">${ic('phone',16)} ${esc(DB.settings.phone)}</p>
    <button class="btn btn-primary thanks-cta" data-act="contactAgain">Send another message ${ic('arrow',17)}</button>`:''}</div>`;
}


function admMessages(){
  const list=API.on?API.messages:[];
  return adminShell('messages',`${!API.on?`<div class="panel empty">${ic('mail',28)}<h3>Messages arrive once the website is live</h3>
      <p>Live website (greenocean.co.in) par contact-form se aaya har sandesh yahan aur aapke Gmail me dikhega.</p></div>`:
    list.length?list.map(m=>`<div class="panel" style="margin-bottom:10px;${m.read?'':'border-color:#9FCBB0;background:#F6FBF7'}">
      <div class="card-h"><div><b>${esc(m.name)}</b> ${m.read?'':'<span class="pill green">New</span>'}<br>
        <small style="color:var(--muted)">${esc(m.email)} · ${esc(m.phone)} · ${esc(m.date)}</small></div></div>
      <p style="margin:0 0 12px;white-space:pre-wrap">${esc(m.msg)}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <a class="btn btn-primary btn-sq btn-sm" href="mailto:${esc(m.email)}?subject=${encodeURIComponent('Re: your message to Green Ocean')}">${ic('mail',14)} Reply by email</a>
        ${typeof waMeLink==='function'&&waMeLink(m.phone)?`<a class="btn btn-line btn-sq btn-sm" target="_blank" rel="noopener" href="${esc(waMeLink(m.phone))}">${ic('phone',14)} WhatsApp</a>`:''}
        ${m.read?'':`<button class="btn btn-soft btn-sq btn-sm" data-msg-read="${esc(m._key)}">${ic('check',14)} Mark as read</button>`}
        <button class="btn btn-danger btn-sq btn-sm adm-icon-btn" data-msg-del="${esc(m._key)}" aria-label="Delete message from ${esc(m.name)}">${ic('trash',13)}</button></div></div>`).join(''):
      `<div class="panel empty">${ic('mail',28)}<h3>No messages yet</h3><p>Messages from the Contact page will appear here.</p></div>`}`,
    'Messages',API.on?`${list.filter(m=>!m.read).length} unread · also sent to your email`:'Contact-form messages');
}
