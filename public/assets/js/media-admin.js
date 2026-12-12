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
      try{ j=await r.json(); }catch(e){ j={error:'The server gave an unexpected reply.'}; }
      j.status=r.status; j.ok=r.ok&&j.ok!==false; if(!j.ok&&!j.error)j.error='Request failed ('+r.status+')';
      return j;
    }catch(e){ return {ok:false,offline:true,error:'Could not reach our server. Please check your internet and try again.'}; }
    finally{ clearTimeout(t); }
  },
  async init(){
    if(!/^https?:$/.test(location.protocol))return;
    const s=await API.call('/api/store',{timeout:8000});          // one request: data + server status
    if(!s.ok)return;                                               // no server → site keeps working as before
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
async function storeImageValue(dataUrl,currentUrl){
  if(!dataUrl)return currentUrl||'';
  return uploadManagedMedia(dataUrl);
}

/* repaint in place: keep the scroll position, never interrupt someone typing or a popup */
let REPAINT_WAITING=false, FORM_DIRTY=false;
document.addEventListener('input',e=>{ 
  if(e.target&&e.target.closest&&e.target.closest('#root form'))FORM_DIRTY=true;
  if(e.target&&e.target.closest&&e.target.closest('#appForm')){
    const f=e.target.closest('#appForm'), k=document.getElementById('apKicker'), t=document.getElementById('apTitle'), p=document.getElementById('apSub');
    if(k)k.textContent=(f.querySelector('[name="heroKicker"]')||{}).value||'';
    if(t)t.textContent=(f.querySelector('[name="heroTitle"]')||{}).value||'';
    if(p)p.textContent=(f.querySelector('[name="heroSub"]')||{}).value||'';
  }
});
function softRepaint(force){
  if(FORM_DIRTY&&!force)return;          // someone is filling a form — new data shows on their next page
  const busy=document.querySelector('#layer .ov,#layer .drawer')||(document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)&&document.activeElement.closest('#root form'));
  if(busy&&!force){ if(!REPAINT_WAITING){ REPAINT_WAITING=true; const again=()=>{ REPAINT_WAITING=false; softRepaint(); };
      document.addEventListener('focusout',()=>setTimeout(again,300),{once:true}); } return; }
  const y=window.scrollY; paint(); window.scrollTo(0,y);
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
  PUB_KEYS.forEach(k=>{ if(k==='coupons'&&DB.admin&&API.fullStore)return; if(Array.isArray(st[k]))DB[k]=st[k]; });
  if(Array.isArray(DB.coupons))DB.coupons.forEach(k=>{k.code=String(k.code||'').toUpperCase();if(k.firstOrderOnly===undefined)k.firstOrderOnly=(k.code==='FREESHIP');if(k.code==='FREESHIP')k.firstOrderOnly=true;if(k.homePromo===undefined)k.homePromo=false;});
  if(Array.isArray(st.reviews))DB.reviews=st.reviews;
  if(st.settings){ const keep={adminPass:DB.settings.adminPass,adminEmail:DB.settings.adminEmail}; DB.settings=Object.assign({},DB.settings,st.settings,keep); }
  DB.cart=DB.cart.filter(l=>prod(l.id)&&prod(l.id).active!==false);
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
  if(Array.isArray(r.store.coupons))DB.coupons=r.store.coupons;
  if(typeof scrubStoreData==='function')scrubStoreData(DB);
  if(Array.isArray(r.store.hiddenCustomers))DB.hiddenCustomers=r.store.hiddenCustomers;
  API.fullStore=true; API.storeMissing=false;
  if(API.status==='unpublished')API.status='live';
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
    if(r.ok){ API.lastPub=cur; API.status='live'; API.storeMissing=false; API.err=''; API.pubGen++; DB.storeVer=r.updatedAt; try{localStorage.setItem(KEY,JSON.stringify(DB));}catch(e){} }
    else{ API.status='error'; API.err=r.error||'Could not publish.';
      if(r.status===401){ toast('Admin password changed — please sign in again',true); adminSignOut(); return; } }
    pubBadge(); if(API.status==='error')toast('Not saved to the live website: '+API.err,true);
  },700);
}
function pubBadge(){
  const el=document.getElementById('pubBadge'); if(!el)return;
  el.outerHTML=pubBadgeHTML();
}
function pubBadgeHTML(){
  if(!API.on)return `<span id="pubBadge" class="pill grey" title="Changes stay in this browser only">● Preview mode</span>`;
  const m={live:['green','● Live — all saved'],saving:['amber','● Saving…'],error:['red','● Not saved — tap to retry'],unpublished:['amber','● Not published yet']}[API.status]||['grey','● '+API.status];
  return `<span id="pubBadge" class="pill ${m[0]}" ${API.status==='error'||API.status==='unpublished'?'data-act="publishNow" style="cursor:pointer"':''}>${m[1]}</span>`;
}
function adminSignOut(){ DB.admin=false; API.key=null; API.fullStore=false;
  try{sessionStorage.removeItem('go_admin_key');}catch(e){}
  /* customer data must not stay in this browser after admin sign-out */
  DB.orders=[];DB.customers=[];DB.subscribers=[];DB.hiddenCustomers=[];
  DB.registeredEmails=[];DB.registeredAccounts=[];
  API.messages=[];API.returns=[];API.pendingReviews=[];API.inventoryLogs=[];API.loyalty=null;API.loyaltyAt=0;
  save(); go('#/'); }
function deriveCustomers(orders){
  const m=new Map();
  orders.forEach(o=>{ const k=(o.email||'').toLowerCase(); if(!k)return;
    const c=m.get(k)||{id:'c_'+k,name:o.name,email:k,phone:o.phone,city:(o.address||'').split(',').slice(-1)[0].replace(/[0-9]/g,'').trim(),orders:0,spent:0,joined:o.date,registered:false,accountId:''};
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
  if(!r.ok){if(r.status===401){adminSignOut();toast('Please sign in to the admin panel again',true);}return;}
  DB.orders=(r.orders||[]).map(o=>({...o}));DB.subscribers=(r.subscribers||[]).map(s=>({id:s._key,email:s.email,date:s.date}));
  DB.customers=deriveCustomers(DB.orders);API.pendingReviews=(r.reviews||[]).map(x=>({...x,_pending:true}));API.messages=r.messages||[];API.returns=r.returns||[];API.inventoryLogs=r.inventoryLogs||[];
  try{const live=await API.call('/api/store',{timeout:8000});if(live.ok&&live.store&&Array.isArray(live.store.products)&&live.v!==DB.storeVer){applyStore(live.store);DB.storeVer=live.v;}}catch(e){}
  try{const r2=await API.call('/api/admin/customers',{admin:true});if(r2.ok){DB.registeredEmails=(r2.emails||[]).map(x=>String(x).toLowerCase());DB.registeredAccounts=r2.accounts||[];}}catch(e){}
  save();if(appPath().startsWith('/csboss'))softRepaint();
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
      done(cv.toDataURL('image/webp',0.9)); };
    img.onerror=()=>toast('That photo could not be read',true); img.src=fr.result; };
  fr.readAsDataURL(file);
}
function readImage(file,done){
  if(!file||!/^image\//.test(file.type)){toast('Please choose a photo file',true);return;}
  const fr=new FileReader();
  fr.onload=()=>{ const img=new Image(); img.onload=()=>{
      const max=1000, sc=Math.min(1,max/Math.max(img.width,img.height));
      const cv=document.createElement('canvas'); cv.width=Math.round(img.width*sc); cv.height=Math.round(img.height*sc);
      const cx=cv.getContext('2d'); cx.fillStyle='#fff'; cx.fillRect(0,0,cv.width,cv.height); cx.drawImage(img,0,0,cv.width,cv.height);
      done(cv.toDataURL('image/jpeg',0.82)); };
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
    const out=cv.toDataURL('image/jpeg',0.70);if(out.length>155000){toast('Photo is still too large. Please choose a smaller image.',true);return;}done(out);
  };img.onerror=()=>toast('That photo could not be read',true);img.src=fr.result;};fr.readAsDataURL(file);
}
/* coupon messages shown under the box */
let CPN_MSG=null;
let CO_STEP=1, CO_COUPON='', CO_COUPON_OBJ=null;
/* Loyalty surprise gift: CO_LOYALTY is only the customer's tick at checkout.
   The gift item and its ₹0 price are decided by the server — the browser
   never learns what the item is, it only ever shows "Surprise gift". */
let CO_LOYALTY=false;
const LOYALTY={data:null,forEmail:'',loading:null,
  async load(force){
    if(!API.on||!DB.session||!DB.session.email)return null;
    const email=String(DB.session.email).toLowerCase();
    if(!force&&LOYALTY.data&&LOYALTY.forEmail===email)return LOYALTY.data;
    if(LOYALTY.loading&&!force)return LOYALTY.loading;
    LOYALTY.loading=(async()=>{
      try{
        const tok=(typeof SB!=='undefined')?await SB.accessToken():'';
        if(!tok)return null;
        const r=await API.call('/api/account/loyalty',{authToken:tok,timeout:10000});
        if(!r.ok||!r.loyalty)return null;
        if(!DB.session||String(DB.session.email||'').toLowerCase()!==email)return null; /* signed out / switched meanwhile */
        LOYALTY.data=r.loyalty; LOYALTY.forEmail=email;
        return LOYALTY.data;
      }catch(e){ return null; }
      finally{ LOYALTY.loading=null; }
    })();
    return LOYALTY.loading;
  },
  clear(){ LOYALTY.data=null; LOYALTY.forEmail=''; LOYALTY.loading=null; CO_LOYALTY=false; }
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
function couponCheck(code,email){
  code=(code||'').trim().toUpperCase(); const sub=cartSubtotal();
  if(!code)return {ok:false,text:'Please type a coupon code first.'};
  const any=DB.coupons.find(x=>String(x.code||'').toUpperCase()===code);
  if(!any)return {ok:false,text:`“${code}” is not a valid coupon code. Please check the spelling and try again.`};
  if(!any.active)return {ok:false,text:`“${code}” has expired and can no longer be used.`};
  if(couponFirstOrderOnly(any)&&priorOrderForEmail(email))return {ok:false,text:`“${code}” is a one-time first-order offer and has already been used for this customer.`};
  if(sub<any.min)return {ok:false,text:`“${code}” works on orders of ${money(any.min)} or more — add ${money(any.min-sub)} more to use it.`};
  const saving=any.type==='percent'?Math.round(sub*any.value/100):0;
  return {ok:true,code,coupon:any,text:any.type==='percent'?`“${code}” applied — you save ${money(saving)} on this order.`:`“${code}” applied — delivery is now free.`};
}
function clearCheckoutCoupon(updateUI=true){
  CO_COUPON=''; CO_COUPON_OBJ=null; CPN_MSG=null; if(DB)DB.coupon='';
  if(updateUI)updateCheckoutSummary();
}
function checkoutAmounts(){
  const sub=cartSubtotal(), s=DB.settings;
  const c=CO_COUPON&&(CO_COUPON_OBJ||DB.coupons.find(k=>String(k.code||'').toUpperCase()===CO_COUPON&&k.active));
  let off=0, ship=sub>=s.freeShipAbove?0:s.shipFee;
  if(c){if(c.type==='percent')off=Math.round(sub*c.value/100);if(c.type==='ship')ship=0;}
  return {sub,c,off,ship,total:Math.max(0,sub-off+ship)};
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
  const dr=document.getElementById('coDiscountRow'); if(dr){dr.style.display=a.off?'flex':'none';const v=dr.querySelector('b');if(v)v.textContent='− '+money(a.off);}
  document.querySelectorAll('[data-co-gift]').forEach(x=>x.style.display=CO_LOYALTY?'flex':'none');
  const ar=document.getElementById('couponAppliedRow');
  if(ar)ar.innerHTML=a.c?`<span class="checkout-coupon-ok">${ic('check',13)} ${esc(a.c.code)} applied</span><button type="button" class="checkout-text-btn" data-act="removeCoupon">Remove</button>`:'';
  const msg=document.getElementById('cpnMsg');
  if(msg){msg.className='cpn-msg '+(CPN_MSG?(CPN_MSG.ok?'good':'bad'):'');msg.textContent=CPN_MSG?CPN_MSG.text:'';}
  const btn=document.getElementById('coPlaceOrder');
  const sel=document.querySelector('#coForm input[name=pay]:checked');
  const method={Razorpay:'rp',Cashfree:'cf',COD:'cod'}[sel&&sel.value]||checkoutFirstPay(DB.settings);
  if(btn){btn.innerHTML=checkoutPayButtonLabel(method,a.total);}
  const mc=document.getElementById('coPayMicrocopy'); if(mc)mc.textContent=checkoutPayMicrocopy(method);
}
function checkoutShowStep(step,backward=false){
  step=Math.max(1,Math.min(4,+step||1));
  if(backward&&step<CO_STEP)clearCheckoutCoupon(false);
  CO_STEP=step;
  document.querySelectorAll('[data-co-panel]').forEach(p=>p.classList.toggle('active',+p.dataset.coPanel===step));
  document.querySelectorAll('[data-co-step]').forEach(x=>{const n=+x.dataset.coStep;x.classList.toggle('active',n===step);x.classList.toggle('done',n<step);});
  updateCheckoutSummary();
  const top=document.querySelector('.checkout-flow'); if(top)top.scrollIntoView({behavior:'smooth',block:'start'});
}
function validateCheckoutAddress(){
  const box=document.querySelector('[data-co-panel="2"]'); if(!box)return true;
  let first=null,ok=true; box.querySelectorAll('[data-v]').forEach(i=>{if(!markField(i)){ok=false;if(!first)first=i;}});
  if(ok&&typeof checkPin==='function'){
    const pin=box.querySelector('[name="pin"]'), r=pin?checkPin(pin.value):null;
    if(r&&r.blocked){ ok=false; first=pin;
      const msg=document.getElementById('pinMsg'); if(msg)msg.innerHTML=pinEstimateHTML(pin.value);
      toast(r.text,true);
    }
  }
  if(first)first.focus(); return ok;
}
async function applyCheckoutCoupon(){
  const inp=document.getElementById('cpn'); if(!inp)return;
  const code=(inp.value||'').trim().toUpperCase(), email=checkoutEmail(), sub=cartSubtotal();
  if(!code){CO_COUPON='';CO_COUPON_OBJ=null;CPN_MSG={ok:false,code,text:'Please type a coupon code first.'};updateCheckoutSummary();return;}
  const local=(DB.coupons||[]).find(x=>String(x.code||'').toUpperCase()===code&&x.active);
  /* Public promo coupons can be checked locally; anything else (secret coupons
     are never sent to the browser) is validated by the server. */
  if(local&&!couponFirstOrderOnly(local)&&API.on===false){
    const res=couponCheck(code,email);
    CO_COUPON=res.ok?res.code:''; CO_COUPON_OBJ=res.ok?local:null; CPN_MSG=res.ok?res:{...res,code};
    updateCheckoutSummary(); return;
  }
  if(!API.on){
    const res=couponCheck(code,email);
    CO_COUPON=res.ok?res.code:''; CO_COUPON_OBJ=res.ok?res.coupon:null; CPN_MSG=res.ok?res:{...res,code};
    updateCheckoutSummary(); return;
  }
  const b=document.querySelector('[data-act="applyCoupon"]'); if(b){b.disabled=true;b.textContent='Checking…';}
  const vr=await API.call('/api/coupons/validate',{method:'POST',body:{code,email,subtotal:sub}});
  if(b){b.disabled=false;b.textContent='Apply';}
  if(!vr.ok){CO_COUPON='';CO_COUPON_OBJ=null;CPN_MSG={ok:false,code,text:vr.error||'This coupon cannot be used on this order.'};updateCheckoutSummary();return;}
  const c={code:vr.code,type:vr.type,value:vr.value,min:vr.min,active:true};
  const saving=c.type==='percent'?Math.round(sub*c.value/100):0;
  CO_COUPON=c.code; CO_COUPON_OBJ=c;
  CPN_MSG={ok:true,code:c.code,text:c.type==='percent'?`“${c.code}” applied — you save ${money(saving)} on this order.`:`“${c.code}” applied — delivery is now free.`};
  updateCheckoutSummary();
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
      <p>When the website runs on greenocean.co.in with the server connected, every contact-form message shows up here and in your Gmail.</p></div>`:
    list.length?list.map(m=>`<div class="panel" style="margin-bottom:10px;${m.read?'':'border-color:#9FCBB0;background:#F6FBF7'}">
      <div class="card-h"><div><b>${esc(m.name)}</b> ${m.read?'':'<span class="pill green">New</span>'}<br>
        <small style="color:var(--muted)">${esc(m.email)} · ${esc(m.phone)} · ${esc(m.date)}</small></div></div>
      <p style="margin:0 0 12px;white-space:pre-wrap">${esc(m.msg)}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <a class="btn btn-primary btn-sq btn-sm" href="mailto:${esc(m.email)}?subject=${encodeURIComponent('Re: your message to Green Ocean')}">${ic('mail',14)} Reply by email</a>
        <a class="btn btn-line btn-sq btn-sm" target="_blank" rel="noopener" href="https://wa.me/91${esc(m.phone)}">${ic('phone',14)} WhatsApp</a>
        ${m.read?'':`<button class="btn btn-soft btn-sq btn-sm" data-msg-read="${esc(m._key)}">${ic('check',14)} Mark as read</button>`}
        <button class="btn btn-danger btn-sq btn-sm" data-msg-del="${esc(m._key)}">${ic('trash',13)}</button></div></div>`).join(''):
      `<div class="panel empty">${ic('mail',28)}<h3>No messages yet</h3><p>Messages from the Contact page will appear here.</p></div>`}`,
    'Messages',API.on?`${list.filter(m=>!m.read).length} unread · also sent to your email`:'Contact-form messages');
}
