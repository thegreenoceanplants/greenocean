/* ================= ROUTER ================= */
function migrateLegacyHashRoute(){
  if(location.hash&&location.hash.startsWith('#/csboss'))return false;
  /* The old owner route is closed: #/admin never opens the panel any more. */
  if(location.hash&&(location.hash==='#/admin'||location.hash.startsWith('#/admin/')||location.hash.startsWith('#/admin?'))){
    history.replaceState({},'','/');return true;
  }
  if(location.hash&&location.hash.startsWith('#/')){
    const target=location.hash.slice(1)||'/';history.replaceState({},'',target);return true;
  }
  return false;
}
function normalizeDirectAdminRoute(){
  const p=location.pathname||'/';
  if(p==='/csboss'||p.startsWith('/csboss/')){
    const q=location.search||'';
    history.replaceState({},'', '/#'+p+q);
  } else if(p==='/admin'||p.startsWith('/admin/')){
    history.replaceState({},'', '/');
  }
}
function route(){
  const ah=adminHashPath();
  if(ah){
    const cut=ah.indexOf('?');
    const path=cut>=0?ah.slice(0,cut):ah;
    const query=cut>=0?ah.slice(cut+1):'';
    return {seg:path.split('/').filter(Boolean),query,path};
  }
  const path=location.pathname||'/';
  const query=(location.search||'').replace(/^\?/,'');
  const seg=path.split('/').filter(Boolean);
  return {seg,query,path};
}
function upgradeInternalLinks(scope){
  (scope||document).querySelectorAll('a[href^="#/"]').forEach(a=>{
    const raw=a.getAttribute('href')||'';
    if(raw.startsWith('#/csboss'))return;
    if(raw==='#/admin'||raw.startsWith('#/admin/')){a.setAttribute('href','/');return;}
    a.setAttribute('href',cleanRouteTarget(raw));
  });
}
function seoBase(){
  const d=String((DB.settings&&DB.settings.domain)||'').trim().replace(/\/+$/,'');
  if(/^https?:\/\//i.test(d))return d;
  if(/(^|\.)greenocean\.co\.in$/i.test(location.hostname))return 'https://www.greenocean.co.in';
  return location.origin;
}
function absoluteAsset(v){const u=src(v)||v||'';if(!u)return '';try{return new URL(u,seoBase()).href}catch(e){return u}}
function setMeta(name,value,property=false){let q=property?`meta[property="${name}"]`:`meta[name="${name}"]`,m=document.querySelector(q);if(!m){m=document.createElement('meta');if(property)m.setAttribute('property',name);else m.setAttribute('name',name);document.head.appendChild(m);}m.setAttribute('content',value||'');}
function setCanonical(url){let l=document.querySelector('link[rel="canonical"]');if(!l){l=document.createElement('link');l.rel='canonical';document.head.appendChild(l);}l.href=url;setMeta('og:url',url,true);}
function putJSONLD(nodes){document.querySelectorAll('script[data-go-schema],script[data-ssr-schema]').forEach(x=>x.remove());(nodes||[]).filter(Boolean).forEach((node,i)=>{const sc=document.createElement('script');sc.type='application/ld+json';sc.dataset.goSchema=String(i);sc.textContent=JSON.stringify(node);document.head.appendChild(sc);});}
function businessSchema(){const s=DB.settings,b=seoBase();return {'@context':'https://schema.org','@type':'LocalBusiness','@id':b+'/#business',name:s.store||'Green Ocean',url:b+'/',logo:absoluteAsset('img:logo'),image:absoluteAsset('img:hero'),telephone:s.phone||'',email:s.email||'',address:{'@type':'PostalAddress',streetAddress:'Balihari',addressLocality:'Dhanbad',addressRegion:'Jharkhand',postalCode:'828116',addressCountry:'IN'},priceRange:'₹₹'};}
function crumbSchema(items){return {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:items.map((x,i)=>({'@type':'ListItem',position:i+1,name:x[0],item:seoBase()+x[1]}))};}
function productSchema(p){
  const b=seoBase(),revs=(DB.reviews||[]).filter(r=>r.status==='Published'&&r.product===p.name),obj={'@context':'https://schema.org','@type':'Product','@id':b+'/product/'+encodeURIComponent(p.id)+'#product',name:p.name,description:p.desc||p.sub||'',image:[absoluteAsset(p.img)].filter(Boolean),sku:String(p.sku||p.id),brand:{'@type':'Brand',name:'Green Ocean'},offers:{'@type':'Offer',url:b+'/product/'+encodeURIComponent(p.id),priceCurrency:'INR',price:Number(p.price||0).toFixed(2),availability:p.stock>0?'https://schema.org/InStock':'https://schema.org/OutOfStock',itemCondition:'https://schema.org/NewCondition',seller:{'@id':b+'/#business'}}};
  if(revs.length){const avg=revs.reduce((a,r)=>a+Number(r.rating||0),0)/revs.length;obj.aggregateRating={'@type':'AggregateRating',ratingValue:avg.toFixed(1),reviewCount:revs.length};obj.review=revs.slice(0,8).map(r=>({'@type':'Review',author:{'@type':'Person',name:r.name},datePublished:r.date,reviewBody:r.text,reviewRating:{'@type':'Rating',ratingValue:Number(r.rating||0),bestRating:5,worstRating:1},...(r.photo?{image:r.photo}:{})}));}
  return obj;
}
function categorySchema(c,list){const b=seoBase();return {'@context':'https://schema.org','@type':'CollectionPage',name:c?c.name:'Plants, Planters & Gardening',url:b+location.pathname+location.search,mainEntity:{'@type':'ItemList',itemListElement:list.slice(0,24).map((p,i)=>({'@type':'ListItem',position:i+1,url:b+'/product/'+encodeURIComponent(p.id),name:p.name}))}};}
function faqSchema(p){const blocks=String((p&&p.body)||'').split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean),qa=blocks.map(block=>{const m=block.match(/^(.+?)\s+[—–-]\s+([\s\S]+)$/);return m?{q:m[1].trim(),a:m[2].trim()}:null;}).filter(Boolean);return qa.length?{'@context':'https://schema.org','@type':'FAQPage',mainEntity:qa.map(x=>({'@type':'Question',name:x.q,acceptedAnswer:{'@type':'Answer',text:x.a}}))}:null;}
function applyPageSEO(seg,query){
  const known=['shop','product','cart','wishlist','checkout','thanks','orders','track','account','login','signup','page','blog','sitemap','csboss'];
  const notFound=!!seg[0]&&!known.includes(seg[0]);
  const b=seoBase(),pub=!notFound&&!['csboss','admin','track','account','orders','cart','checkout','thanks','login','signup','wishlist'].includes(seg[0]||'');
  const robots=pub?'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1':'noindex,follow';setMeta('robots',robots);
  let title=DB.settings.metaTitle||'Green Ocean — Plants, Planters & Gifts',desc=DB.settings.metaDesc||'Healthy nursery-fresh plants, planters and gifts delivered across India.';
  if(notFound){title='Page Not Found | Green Ocean';desc='Ye page nahi mila — shayad link purana hai. Green Ocean ke ghar se phir shuru karo.';}
  /* Footer gear se admin login: tab title sahi ho, "Page Not Found" nahi */
  if(seg[0]==='csboss'){title=(DB.admin?'Admin Dashboard':'Admin Login')+' | Green Ocean';desc='Green Ocean store admin.';}
  const cleanPath=(location.pathname||'/').replace(/\/+$/,'')||'/';
  let url=b+cleanPath,schemas=[];
  if(pub)schemas.push(businessSchema());
  if(!seg[0]){title='Green Ocean — Buy Indoor Plants, Planters & Plant Gifts Online';schemas.push(crumbSchema([['Home','/']]));}
  else if(seg[0]==='product'){
    const p=prod(seg[1]);if(p&&p.active!==false){const c=(cat(p.cat)&&cat(p.cat).active!==false)?cat(p.cat):null;title=p.seoTitle||`${p.name} | Buy Online at Green Ocean`;desc=p.seoDesc||p.desc||p.sub||desc;schemas.push(productSchema(p));schemas.push(crumbSchema([['Home','/'],['Shop','/shop'],[c?c.name:'Category','/shop?cat='+encodeURIComponent(p.cat)],[p.name,'/product/'+encodeURIComponent(p.id)]]));}
  } else if(seg[0]==='shop'){
    const q=new URLSearchParams(query),rawCat=cat(q.get('cat')),c=rawCat&&rawCat.active!==false?rawCat:null;const list=DB.products.filter(p=>p.active!==false&&(!c||p.cat===c.id));if(c)url=b+'/shop?cat='+encodeURIComponent(c.id);title=c?(c.seoTitle||`${c.name} | Green Ocean Online Nursery`):'Shop Plants, Planters & Gardening | Green Ocean';desc=c?(c.seoDesc||c.desc||`Shop ${c.name} from Green Ocean.`):'Shop nursery-fresh plants, planters, gardening essentials and plant gifts from Green Ocean.';schemas.push(categorySchema(c,list));schemas.push(crumbSchema(c?[['Home','/'],['Shop','/shop'],[c.name,'/shop?cat='+encodeURIComponent(c.id)]]:[['Home','/'],['Shop','/shop']]));
  } else if(seg[0]==='page'){
    const p=DB.pages.find(x=>x.slug===seg[1]&&x.active!==false);if(p){title=p.seoTitle||`${p.title} | Green Ocean`;desc=p.seoDesc||String(p.body||'').replace(/\s+/g,' ').slice(0,155)||desc;schemas.push(crumbSchema([['Home','/'],[p.title,'/page/'+encodeURIComponent(p.slug)]]));if(p.slug==='faq')schemas.push(faqSchema(p));}
  } else if(seg[0]==='blog'){
    const post=seg[1]&&DB.blogs.find(x=>x.id===seg[1]&&x.active!==false);title=post?(post.seoTitle||`${post.title} | Green Ocean Plant Care`):'Green Ocean Plant Care — Guides & Tips';desc=post?(post.seoDesc||(post.excerpt||post.body||'').replace(/\s+/g,' ').slice(0,155)):'Practical plant care guides for watering, light, repotting and healthier indoor plants.';schemas.push(crumbSchema(post?[['Home','/'],['Plant Care','/blog'],[post.title,'/blog/'+encodeURIComponent(post.id)]]:[['Home','/'],['Plant Care','/blog']]));
  }
  document.title=title;setMeta('description',desc);setMeta('og:title',title,true);setMeta('og:description',desc,true);setMeta('og:type',seg[0]==='product'?'product':'website',true);setCanonical(url);putJSONLD(schemas);
}
function initPremiumMotion(scope){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const nodes=[...(scope||document).querySelectorAll('.card,.trust-i,.pdp-trust-item,.review-card,.blog-card,.story-trust-item,.story-step-v2')].slice(0,40);if(!nodes.length)return;document.body.classList.add('motion-ready');nodes.forEach(n=>n.classList.add('premium-reveal'));
  if(!('IntersectionObserver'in window)){nodes.forEach(n=>n.classList.add('is-visible'));return;}
  const io=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){x.target.classList.add('is-visible');io.unobserve(x.target);}}),{rootMargin:'0px 0px -4% 0px',threshold:.08});nodes.forEach(n=>io.observe(n));
}
let LAST_MAIN_PAGE='';
let LAST_PAINT_PATH='';
let GA_LAST_PATH='';
let PENDING_CO_STEP=null; /* popstate se aaya checkout step (DOM abhi dusra page hai) */
/* Fresh load / naya tab: laga coupon sirf checkout me wapas aata tha —
   basket page, drawer aur sticky total bina discount dikhte the
   (₹798 vs checkout ₹718) aur FREESHIP hint phir aa jata tha. Ab pehle
   paint par hi, kisi bhi page par, draft wala coupon wapas lagta hai
   aur server se dobara jaanch hoti hai; na lage to wajah toast +
   basket sandesh me saaf dikhti hai, total chup-chaap nahi badalta. */
let COUPON_RESTORED=false;
function restoreSavedCoupon(){
  if(COUPON_RESTORED||typeof CO_COUPON==='undefined')return;
  if(!DB||!DB.cart||!DB.cart.length)return; /* khali basket: draft checkout-entry par saaf hoga */
  COUPON_RESTORED=true;
  if(CO_COUPON)return;
  const saved=savedCheckoutCoupon();
  if(!saved)return;
  CO_COUPON=saved.code; CO_COUPON_OBJ=saved;
  CPN_MSG={ok:true,code:saved.code,
    text:`Coupon “${typeof shortCouponCode==='function'?shortCouponCode(saved.code):saved.code}” wapas lag gaya hai — total wahi hai jo pehle tha.`};
  revalidateRestoredCoupon(saved);
}
/* Coupon badle (restore/drop/dusra tab) to jo satah khuli hai wahi
   turant sahi total dikhaye — checkout summary, khula basket drawer,
   basket page ka sticky total. */
function refreshCouponSurfaces(){
  if(typeof updateCheckoutSummary==='function')updateCheckoutSummary();
  const drawer=document.querySelector('#layer .drawer');
  if(drawer&&typeof openCart==='function'&&
     (drawer.querySelector('.drawer-h h3')||{}).textContent==='Your Basket')openCart();
  else if(typeof appPath==='function'&&appPath()==='/cart'&&typeof paint==='function'){
    const y=window.scrollY; paint(); window.scrollTo(0,y);
  }
}
function resetCheckoutFlow(entering){
  /* Checkout me ghuste samay refresh/Home se pehle wala step AUR laga
     coupon dono wapas lao — coupon chup-chaap udne se total bina bole
     badh jata tha. Coupon checkout draft me bachta hai, wapas aane par
     server se dobara jaanch hoti hai; galat nikle to saaf sandesh ke
     saath hat-ta hai. Order ke baad draft saaf (placeOrder). */
  CO_LOYALTY=false;
  if(!entering)return; /* bahar jaane par coupon bacha rahe — cart/drawer me bhi wahi total dikhe */
  CO_STEP=(DB&&DB.cart.length&&typeof savedCheckoutStep==='function')
    ?(PENDING_CO_STEP||savedCheckoutStep()):1;
  PENDING_CO_STEP=null;
  if(DB&&DB.cart.length){
    const saved=(typeof savedCheckoutCoupon==='function')?savedCheckoutCoupon():null;
    if(saved&&CO_COUPON===saved.code){
      /* Fresh load par restoreSavedCoupon pehle hi laga + jaanch chuka hai */
    }else if(saved){
      CO_COUPON=saved.code; CO_COUPON_OBJ=saved;
      CPN_MSG={ok:true,code:saved.code,
        text:`Coupon “${typeof shortCouponCode==='function'?shortCouponCode(saved.code):saved.code}” wapas lag gaya hai — total wahi hai jo pehle tha.`};
      if(typeof revalidateRestoredCoupon==='function')revalidateRestoredCoupon(saved);
    }else if(CO_COUPON&&typeof persistCheckoutCoupon==='function'){
      persistCheckoutCoupon();
    }
  }else{
    /* Basket khali: coupon ka koi matlab nahi, draft se bhi saaf */
    CO_COUPON='';CO_COUPON_OBJ=null;CPN_MSG=null;if(DB)DB.coupon='';
    if(typeof persistCheckoutCoupon==='function')persistCheckoutCoupon();
  }
  /* Back chain: har step ki apni history entry ho, taaki Back hamesha
     step-by-step peeche jaye (Summary→Address→Basket→pehla page),
     seedha Home na jaye aur URL/screen kabhi alag na hon.
     Refresh/popstate par entry pehle se sahi hai — dobara nahi banani.
     Nayi entry (drawer/Home se aaye) par step 1..N ki chain banao. */
  try{
    const st=history.state;
    if(!(st&&st.coStep===CO_STEP)){
      history.replaceState({coStep:1},'',location.href);
      for(let step=2;step<=CO_STEP;step++)history.pushState({coStep:step},'',location.href);
    }
  }catch(e){}
}
/* Checkout draft: typed address + laga coupon survive back / refresh /
   leaving midway, in this browser only. Cleared after a successful order. */
const CO_DRAFT_KEY='go_checkout_draft';
function readCheckoutDraftRaw(){
  try{const x=JSON.parse(localStorage.getItem(CO_DRAFT_KEY)||'null');
    if(!x||!x.d)return null;
    if(x.at&&Date.now()-x.at>7*24*60*60*1000){localStorage.removeItem(CO_DRAFT_KEY);return null;}
    return x;}catch(e){return null;}
}
function writeCheckoutDraft(d){
  try{localStorage.setItem(CO_DRAFT_KEY,JSON.stringify({at:Date.now(),d}));}catch(e){}
}
function couponDraftValue(){
  if(typeof CO_COUPON==='undefined'||!CO_COUPON)return null;
  const c=(typeof CO_COUPON_OBJ!=='undefined'&&CO_COUPON_OBJ)||
    (DB&&DB.coupons||[]).find(k=>String(k.code||'').toUpperCase()===CO_COUPON);
  if(!c)return {code:CO_COUPON,type:'percent',value:0,min:0};
  return {code:CO_COUPON,type:c.type==='ship'?'ship':'percent',
    value:Math.max(0,Math.min(90,Number(c.value)||0)),min:Math.max(0,Number(c.min)||0),
    firstOrderOnly:!!(c.firstOrderOnly||CO_COUPON==='FREESHIP'),active:true};
}
function persistCheckoutCoupon(){
  const x=readCheckoutDraftRaw(), d=x?x.d:{};
  const c=couponDraftValue();
  if(c)d.coupon=c; else delete d.coupon;
  if(Object.keys(d).length)writeCheckoutDraft(d);
  else clearCheckoutDraft();
}
function savedCheckoutCoupon(){
  const x=readCheckoutDraftRaw(), c=x&&x.d&&x.d.coupon;
  if(!c||typeof c!=='object')return null;
  const code=String(c.code||'').trim().toUpperCase().slice(0,40);
  if(!code)return null;
  return {code,type:c.type==='ship'?'ship':'percent',
    value:Math.max(0,Math.min(90,Number(c.value)||0)),min:Math.max(0,Number(c.min)||0),
    firstOrderOnly:!!(c.firstOrderOnly||code==='FREESHIP'),active:true};
}
function saveCheckoutDraft(form){
  if(!form)return;
  const x=readCheckoutDraftRaw(), d=x?x.d:{};
  ['name','phone','email','address','city','state','pin','note'].forEach(n=>{
    const el=form.querySelector('[name="'+n+'"]'); if(el)d[n]=el.value; });
  /* Round 12 — payment chunav bhi draft me: refresh/Back/Forward par
     COD chuna hua wapas aaye, default Razorpay chup-chaap nahi */
  const payEl=form.querySelector('input[name="pay"]:checked');
  if(payEl)d.pay=payEl.value;
  const c=couponDraftValue();
  if(c)d.coupon=c; else delete d.coupon;
  if(Object.values(d).some(v=>v&&typeof v==='object'||String(v||'').trim()))
    writeCheckoutDraft(d);
}
function loadCheckoutDraft(){
  const x=readCheckoutDraftRaw();
  return x?x.d:null;
}
function clearCheckoutDraft(){ try{localStorage.removeItem(CO_DRAFT_KEY);}catch(e){} }
/* 16 Dec — delivery pincode ek jagah save ho: guest + session (local)
   + checkout draft, taaki product/cart/checkout teeno jagah wahi
   pincode dikhe. Profile server par nahi badalta — ye sirf is
   browser ka delivery chunaav hai, pata badalna account se hoga. */
function saveDeliveryPin(pin){
  DB.guest=Object.assign({},DB.guest||{},{pin});
  if(DB.session)DB.session.pin=pin;
  save();
  const x=readCheckoutDraftRaw();
  if(x&&x.d){x.d.pin=pin;writeCheckoutDraft(x.d);}
}
/* Round 12 — har checkout koshish ki ek orderKey (idempotency):
   draft me bachi rehti hai taaki double-tap/retry/refresh ke baad
   dobara bhejna wahi order de, duplicate nahi. Safal order par
   draft saaf hota hai, isliye asal agla order nayi key leta hai. */
function checkoutOrderKey(){
  const x=readCheckoutDraftRaw(), d=x?x.d:{};
  if(!/^[A-Za-z0-9-]{16,80}$/.test(d.orderKey||'')){
    d.orderKey=(window.crypto&&crypto.randomUUID)?crypto.randomUUID()
      :'go-'+Date.now()+'-'+Math.random().toString(36).slice(2,14);
    writeCheckoutDraft(d);
  }
  return d.orderKey;
}
/* Round 17 — pehla order ban chuka ho aur graahak pakka naya order
   bhejne ko haan bole, tabhi nayi key; mana bole to koi naya nahi. */
function rotateCheckoutOrderKey(){
  const x=readCheckoutDraftRaw(), d=x?x.d:{};
  d.orderKey=(window.crypto&&crypto.randomUUID)?crypto.randomUUID()
    :'go-'+Date.now()+'-'+Math.random().toString(36).slice(2,14);
  writeCheckoutDraft(d);
  return d.orderKey;
}
/* Draft se wapas laga coupon server se dobara jaancho. Galat nikle
   (band ho gaya / minimum / pehla order ho chuka) to coupon hatao aur
   saaf sandesh do — total chup-chaap kabhi na badle. Server na mile
   (offline/rate-limit) ya email abhi na ho to coupon bana rahe, antim
   jaanch order ke samay server karega hi. */
async function revalidateRestoredCoupon(saved,forceLocal){
  const code=saved.code;
  const drop=(text)=>{
    if(CO_COUPON!==code)return; /* beech me customer ne coupon badal diya */
    CO_COUPON='';CO_COUPON_OBJ=null;if(DB)DB.coupon='';
    CPN_MSG={ok:false,code,text};
    persistCheckoutCoupon();
    refreshCouponSurfaces();
    if(typeof toast==='function')toast(text,true);
  };
  const draft=loadCheckoutDraft()||{};
  const email=String(draft.email||(DB.session&&DB.session.email)||'').trim().toLowerCase();
  const sub=(typeof cartSubtotal==='function')?cartSubtotal():0;
  if(typeof API==='undefined'||!API.on){
    /* Page khulte hi API init adhura hota hai — us samay local jaanch
       secret coupon ko galat hata sakti hai. Server ka jawab aane do;
       API.init safal ho to server jaanch, fail ho to local jaanch. */
    if(!forceLocal&&typeof API!=='undefined'&&!API.initDone)return;
    if(typeof couponCheck==='function'){
      const res=couponCheck(code,email);
      if(!res.ok){drop(res.text);return;}
      if(CO_COUPON===code){CO_COUPON_OBJ=res.coupon||saved;
        refreshCouponSurfaces();}
    }
    return;
  }
  const vr=await API.call('/api/coupons/validate',{method:'POST',body:{code,email,subtotal:sub}});
  if(CO_COUPON!==code)return;
  if(vr.ok){
    CO_COUPON_OBJ={code:vr.code,type:vr.type,value:vr.value,min:vr.min,active:true,
      firstOrderOnly:!!vr.firstOrderOnly};
    persistCheckoutCoupon();
    refreshCouponSurfaces();
    return;
  }
  if(vr.offline||vr.status===429||/email likho/.test(vr.error||''))return; /* jaanch adhuri — coupon bana rahe */
  drop(vr.error||'Ye coupon is order par nahi lag sakta.');
}
function paint(){
  if(typeof pruneUnavailableCart==='function'&&!location.hash.startsWith('#/csboss'))
    pruneUnavailableCart();
  restoreSavedCoupon();
  const {seg,query}=route();
  const mainPage=seg[0]||'home';
  /* Round 16 — admin page dobara bane to purana "form bhara hai"
     nishan saaf: save ke baad bhi chipka rehta tha aur naya order
     bina refresh kabhi dikhta hi nahi tha. Modal form busy-jaanch
     se alag surakshit hai. */
  if(seg[0]==='csboss'&&typeof FORM_DIRTY!=='undefined')FORM_DIRTY=false;
  /* Round 13 — page badalte hi purana error toast saaf (safal/Undo toast
     bana rahega). Wahi page dobara paint ho (wishlist remove) to toast
     nahi udega. */
  const paintPath=seg.join('/');
  if(LAST_PAINT_PATH&&LAST_PAINT_PATH!==paintPath&&typeof clearErrorToasts==='function')clearErrorToasts();
  LAST_PAINT_PATH=paintPath;
  if(mainPage==='checkout'&&LAST_MAIN_PAGE!=='checkout')resetCheckoutFlow(true);
  if(mainPage!=='checkout'&&LAST_MAIN_PAGE==='checkout')resetCheckoutFlow(false);
  LAST_MAIN_PAGE=mainPage;
  if(mainPage!=='csboss'){ const gaPath=location.pathname+location.search;
    if(gaPath!==GA_LAST_PATH){ GA_LAST_PATH=gaPath; gaEvent('page_view',{page_path:gaPath,page_title:document.title}); metaEvent('PageView');
      if(mainPage==='checkout'&&DB.cart.length){ gaEvent('begin_checkout',{currency:'INR',value:cartSubtotal(),
        items:DB.cart.map(l=>{const p=prod(l.id);return{item_id:l.id,item_name:p?p.name:l.id,price:p?p.price:0,quantity:l.qty};})});
        metaEvent('InitiateCheckout',{content_ids:DB.cart.map(l=>l.id),content_type:'product',currency:'INR',value:cartSubtotal(),num_items:cartCount()}); } } }
  const root=$('#root'); let html='';
  if(seg[0]==='csboss'){
    if(!DB.admin){html=adminLogin();}
    else{
      const page=seg[1]||'dashboard';
      const map={dashboard:admDashboard,products:()=>admProducts(query),categories:admCategories,orders:()=>admOrders(query),returns:admReturns,
        customers:()=>admCustomers(query),loyalty:admLoyalty,inventory:()=>admInventory(query),banners:admBanners,offers:admOffers,blog:admBlog,reviews:admReviews,
        pages:admPages,content:admContent,newsletter:admNewsletter,messages:admMessages,chat:admChat,settings:admSettings,appearance:admAppearance,media:admMedia,reports:admReports,account:admAccount};
      html=(map[page]||admDashboard)();
    }
  } else {
    switch(seg[0]){
      case undefined: html=viewHome(); break;
      case 'shop': html=viewShop(query); break;
      case 'product': html=viewProduct(seg[1]); break;
      case 'cart': html=viewCart(); break;
      case 'wishlist': html=viewWishlist(); break;
      case 'checkout': html=viewCheckout(); break;
      case 'thanks': html=viewThanks(seg[1]); break;
      case 'orders': html=viewOrders(); break;
      case 'track': html=viewTrack(query); break;
      case 'account': html=viewAccount(); break;
      case 'login': html=DB.session?viewAccount():viewLogin(); break;
      case 'signup': html=DB.session?viewAccount():viewSignup(); break;
      case 'page': html=viewPage(seg[1]); break;
      case 'blog': html=viewBlog(seg[1]); break;
      case 'sitemap': html=viewSitemap(); break;
      /* Galat hash/raasta chup-chaap home nahi kholega — "page nahi
         mila" sandesh + ghar button. Purana #/admin pehle hi migrate
         hokar band raaste par ghar jata hai, wo vyavhaar waisa hi. */
      default: html=viewNotFound();
    }
  }
  root.innerHTML=html+(seg[0]!=='csboss'&&typeof waFloatHTML==='function'?waFloatHTML():'');
  if(typeof chatSync==='function')chatSync(seg[0]);
  if(typeof initAccountNavMore==='function')initAccountNavMore();
  document.body.classList.toggle('is-checkout',seg[0]==='checkout');
  document.body.classList.toggle('is-product',seg[0]==='product');
  document.body.classList.toggle('is-auth',seg[0]==='login'||seg[0]==='signup');
  document.body.classList.toggle('is-admin',seg[0]==='csboss');
  /* Round 17 — admin se bahar (sign out / storefront) jaate hi naya-
     order patti saaf; customer screen par admin khabar kabhi nahi. */
  if((seg[0]!=='csboss'||!DB.admin)&&typeof hideNewOrderBar==='function')hideNewOrderBar();
  if(seg[0]!=='cart')document.body.classList.remove('has-cart-bar');
  upgradeInternalLinks(root);
  if(typeof renderTurnstileWidgets==='function')renderTurnstileWidgets();
  document.documentElement.style.setProperty('--green-800',DB.settings.theme||'#0F4632');
  applyMediaAssets();
  applyPageSEO(seg,query);
  if(seg[0]!=='csboss')requestAnimationFrame(()=>{initPremiumMotion(root);initHomeHeroSlider(root);if(typeof initTicker==='function')initTicker();});
  if(seg[0]==='csboss'&&DB.admin&&query.includes('new=1')){
    const p=seg[1];
    if(p==='products')productForm('new'); if(p==='offers')couponForm('new'); if(p==='banners')bannerForm('new');
  }
  const q=(new URLSearchParams(query)).get('q');
  if(q){const i=document.querySelector('.search input'); if(i){i.value=q;
    const f=i.closest('.admin-search'); if(f)f.classList.add('has-q');}}
  if(seg[0]==='csboss'&&DB.admin&&API.on)loadInbox(false);
  if(seg[0]==='csboss'&&seg[1]==='settings'&&DB.admin&&typeof fillBackupPanel==='function')fillBackupPanel();
  if((seg[0]==='orders'||seg[0]==='account')&&DB.session&&API.on)setTimeout(()=>syncMyOrders(false),0);
  if((seg[0]==='account'||seg[0]==='checkout')&&DB.session&&API.on&&typeof fillLoyaltyUI==='function')setTimeout(()=>fillLoyaltyUI(),0);
}
let NAV_DEPTH=0;
/* Round 11 — Back/Forward par browser purani scroll-jagah khud wapas
   na laye: har screen hum khud upar se dikhate hain (checkout step
   beech me atka rehta tha, heading/progress screen se upar). */
try{if('scrollRestoration' in history)history.scrollRestoration='manual';}catch(e){}
window.addEventListener('popstate',e=>{
  /* Back/Forward par URL aur screen hamesha mel khayein:
     - checkout ke andar Back = pichhla step
     - dusre page se Back/Forward karke checkout entry par aao to
       checkout screen usi step par bane (pehle URL /checkout hota tha
       aur screen Home chipki rehti thi) */
  const {seg}=route();
  if(seg[0]==='checkout'){
    FORM_DIRTY=false;closeLayer(true);
    const step=(e.state&&e.state.coStep)||null;
    if(document.querySelector('[data-co-panel]')&&typeof checkoutShowStep==='function'){
      LAST_MAIN_PAGE='checkout';
      checkoutShowStep(step||(typeof savedCheckoutStep==='function'?savedCheckoutStep():1),true,'none');
    }else{
      PENDING_CO_STEP=step;window.scrollTo(0,0);paint();
    }
    return;
  }
  FORM_DIRTY=false;closeLayer(true);window.scrollTo(0,0);paint();
});
window.addEventListener('hashchange',()=>{
  if(location.hash&&location.hash.startsWith('#/csboss')){FORM_DIRTY=false;closeLayer(true);window.scrollTo(0,0);paint();return;}
  if(migrateLegacyHashRoute()){FORM_DIRTY=false;closeLayer(true);window.scrollTo(0,0);paint();}
});

/* ================= EVENTS ================= */
let CO_NAV_LOCK_UNTIL=0,CO_PLACING=false;
/* Round 15 — band search par X dabate hi focus se form phail jata tha
   aur X jagah badal kar tap se bhag jata tha (tap kha jata tha).
   X par mousedown roko: focus nahi badlega, click wahi lagega.
   Round 16 — tap se PEHLE ka haal yaad rakho: mousedown par input
   focus ho jata hai, isliye click par activeElement dekhna jhooth
   bolta tha (band pill ke beech tap karne par khulta hi nahi tha). */
let ADM_SEARCH_WAS_FOCUSED=false;
document.addEventListener('mousedown',e=>{
  const f=e.target.closest&&e.target.closest('.admin-search');
  if(f){const inp=f.querySelector('input');
    ADM_SEARCH_WAS_FOCUSED=!!inp&&document.activeElement===inp;
    if(e.target.closest('.adm-search-x'))e.preventDefault();}
});
/* Round 16 — dobara khulne par purana likha select ho jaye: type
   karte hi badal jayega, "Band" ke aage "Secret" jud kar
   "BandSecret" nahi banega. Search laga haal/list nahi bigdega —
   Enter dabane par hi naya search lagega. */
document.addEventListener('focusin',e=>{
  const inp=e.target.closest&&e.target.closest('.admin-search input');
  if(!inp)return;
  const x=inp.closest('.admin-search').querySelector('.adm-search-x');
  if(x)x.setAttribute('aria-label',window.innerWidth<=700?'Search band karo':'Search saaf karo aur band karo');
  if(inp.value)requestAnimationFrame(()=>{try{inp.select();}catch(err){}});
});
document.addEventListener('focusout',e=>{
  const inp=e.target.closest&&e.target.closest('.admin-search input');
  if(!inp)return;
  const x=inp.closest('.admin-search').querySelector('.adm-search-x');
  if(x)x.setAttribute('aria-label','Search saaf karo aur band karo');
});
document.addEventListener('click',e=>{
  /* Round 14 — admin search ke icon/box par kahin bhi tap ho to khana
     khule aur focus ho (phone par icon tap pehle kuch karta hi nahi tha) */
  const admSearch=e.target.closest&&e.target.closest('.admin-search');
  if(admSearch){
    const inp=admSearch.querySelector('input');
    if(e.target.closest&&e.target.closest('.adm-search-x')){
      e.preventDefault();
      /* Round 16 — phone par khula search poori patti dhak leta hai:
         X usi jagah padta hai jahan Sign out tha. Wahan tap ka matlab
         "band karo" ho sakta hai, "likha saaf karo" nahi. Isliye khule
         haal me X sirf band karega, search bana rahega; band haal me
         X apni asal jagah par tap ho tabhi saaf karega. Desktop par
         kuch dhaka nahi hota, X hamesha saaf karega. Keyboard se
         (detail 0) X chalaya jaye to wo jaan-bujh kar hai — saaf. */
      if(window.innerWidth<=700&&ADM_SEARCH_WAS_FOCUSED&&e.detail!==0){
        ADM_SEARCH_WAS_FOCUSED=false;
        if(inp)inp.blur();
        return;
      }
      ADM_SEARCH_WAS_FOCUSED=false;
      if(inp)inp.value='';
      admSearch.classList.remove('has-q');
      if(inp)inp.blur();
      /* Search laga tha to wahi page bina search ke — poori list wapas,
         aur upar ke button turant tap layak (focus band hai). */
      const cur=route();
      if(cur.seg[0]==='csboss'&&new URLSearchParams(cur.query||'').get('q')){
        const keep=new URLSearchParams(cur.query||'');keep.delete('q');
        const qs=keep.toString();
        go('#/csboss/'+(cur.seg[1]||'dashboard')+(qs?'?'+qs:''));}
      return;
    }
    if(e.target.tagName!=='INPUT'){
      /* Khula search dhake hue hisse (burger/Sign out ki jagah) par
         tap ho to sirf band karo — likha/search bana rahega, pehla
         tap kha nahi jayega, band hote hi button dikhenge. */
      if(inp&&ADM_SEARCH_WAS_FOCUSED){e.preventDefault();ADM_SEARCH_WAS_FOCUSED=false;inp.blur();return;}
      if(inp){e.preventDefault();inp.focus();}
    }
    ADM_SEARCH_WAS_FOCUSED=false;
  }
  if(!(e.target.closest&&e.target.closest('form[data-act="search"]')))closeSearchSugg();
  if(e.target.classList&&e.target.classList.contains('ov')){
    /* Guarded admin forms never close on an outside click — typed work is safe. */
    if(typeof modalGuard!=='undefined'&&modalGuard){toast(typeof modalGuard!=='undefined'&&modalGuard&&modalGuard.draftKey?'Use the Cancel button to close this form — your typed details are saved as a draft.':'Use the Cancel button to close this form.');return;}
    closeLayer();return;}
  const internal=e.target.closest&&e.target.closest('a[href^="/"]');
  /* data-act wale link (Forgot password jaise) pehle apna kaam karein —
     sirf page badalna unka kaam nahi hai. */
  if(internal&&!internal.dataset.act&&internal.target!=='_blank'&&!internal.hasAttribute('download')){e.preventDefault();
    if(internal.dataset.loyaltyLogin!==undefined){DB.afterLogin='loyalty';save();}
    if(internal.dataset.close!==undefined)closeLayer();go(internal.getAttribute('href'));return;}
  const t=e.target.closest('[data-close]:not(.ov),[data-add],[data-buy],[data-wish],[data-qty],[data-rm],[data-link],[data-act],[data-edit-product],[data-del-product],[data-toggle-product],[data-edit-cat],[data-del-cat],[data-view-order],[data-fulfill-order],[data-request-return],[data-view-return],[data-return-status],[data-advance],[data-cancel-admin],[data-cancel],[data-reorder],[data-view-cust],[data-del-cust],[data-adjust-stock],[data-stock-save],[data-edit-banner],[data-edit-campaign-banner],[data-del-banner],[data-toggle-banner],[data-edit-media],[data-reset-media],[data-edit-coupon],[data-del-coupon],[data-toggle-coupon],[data-edit-blog],[data-del-blog],[data-edit-page],[data-del-page],[data-pub-review],[data-hide-review],[data-del-review],[data-del-sub],[data-brand],[data-msg-read],[data-msg-del]');
  if(!t)return;
  const d=t.dataset;
  if(d.close!==undefined){closeLayer(); if(t.tagName!=='A')return; return;}
  if(d.add){e.preventDefault();const q=document.getElementById('pdpQty'),pinI=document.getElementById('pinInput'),pinM=document.getElementById('pinMsg');const pinV=pinI?pinI.value:'',pinH=pinM?pinM.innerHTML:'';addToCart(d.add,q&&q.dataset.id===d.add?Math.max(1,+q.textContent||1):undefined,true);const ni=document.getElementById('pinInput'),nm=document.getElementById('pinMsg');if(ni&&pinV)ni.value=pinV;if(nm&&pinH)nm.innerHTML=pinH;return;}
  if(d.buy){e.preventDefault();const q=document.getElementById('pdpQty');addToCart(d.buy,q&&q.dataset.id===d.buy?Math.max(1,+q.textContent||1):undefined,true);closeLayer();go('#/checkout');return;}
  if(d.wish){e.preventDefault();toggleWish(d.wish);return;}
  if(d.qty){e.preventDefault();const l=DB.cart.find(i=>i.id===d.qty);setQty(d.qty,l.qty+(+d.d));if($('.drawer'))openCart();return;}
  if(d.rm){e.preventDefault();setQty(d.rm,0);if($('.drawer'))openCart();return;}
  if(d.link){e.preventDefault();closeLayer();go(d.link);return;}
  if(d.cancel){confirmBox('Cancel order #'+d.cancel+'? Reserved stock will be released.',async()=>{
    const o=DB.orders.find(x=>x.id===d.cancel);if(!o)return;
    if(API.on&&DB.session){const r=await API.call('/api/orders/cancel',{method:'POST',authToken:await SB.accessToken(),body:{id:o.id,email:DB.session.email,phone:String(o.phone||'').replace(/[^0-9]/g,'')}});if(!r.ok){toast(r.error,true);return;}Object.assign(o,r.order||{status:'Cancelled'});}
    else{o.status='Cancelled';o.items.forEach(i=>{const p=prod(i.id);if(p)p.stock+=i.qty;});}
    save();paint();toast('Order cancelled');});return;}
  if(d.reorder){const o=DB.orders.find(x=>x.id===d.reorder);
    o.items.forEach(i=>{if(!i.loyaltyReward&&prod(i.id))addToCart(i.id,i.qty);}); go('#/cart'); return;}
  /* --- admin --- */
  if(d.editProduct){productForm(d.editProduct);return;}
  if(d.delProduct){const p=prod(d.delProduct);confirmBox('Delete “'+p.name+'” from the store?',()=>{
    DB.products=DB.products.filter(x=>x.id!==d.delProduct);save();paint();toast('Product deleted');});return;}
  if(d.toggleProduct){const p=prod(d.toggleProduct);p.active=!p.active;save();paint();toast(p.active?'Now visible':'Hidden from website');return;}
  if(d.editCat){catForm(d.editCat);return;}
  if(d.delCat){confirmBox('Delete this category? Products stay, but lose their group.',()=>{
    DB.categories=DB.categories.filter(x=>x.id!==d.delCat);save();paint();toast('Category deleted');});return;}
  if(d.viewOrder){orderView(d.viewOrder);return;}
  if(d.fulfillOrder){fulfillmentModal(d.fulfillOrder);return;}
  if(d.requestReturn){requestReturn(d.requestReturn);return;}
  if(d.viewReturn){returnView(d.viewReturn);return;}
  if(d.returnStatus){updateReturn(d.returnKey,d.returnStatus);return;}
  if(d.advance){const o=DB.orders.find(x=>x.id===d.advance);const i=STEPS.indexOf(o.status);
    closeLayer(); setOrderStatus(o,STEPS[Math.min(i+1,2)]||'Processing').then(ok=>{if(ok)toast('Order marked '+o.status);});return;}
  if(d.cancelAdmin){const o=DB.orders.find(x=>x.id===d.cancelAdmin); closeLayer(); setOrderStatus(o,'Cancelled').then(ok=>{if(ok)toast('Order cancelled');});return;}
  if(d.msgRead){const m=API.messages.find(x=>x._key===d.msgRead); if(m){m.read=true;paint();
    API.call('/api/admin/item/'+encodeURIComponent(m._key),{method:'PATCH',admin:true,body:{read:true}});} return;}
  if(d.msgDel){confirmBox('Delete this message?',async()=>{ if(await deleteItem(d.msgDel)){API.messages=API.messages.filter(x=>x._key!==d.msgDel);paint();toast('Message deleted');} });return;}
  if(d.viewCust){const c=DB.customers.find(x=>x.id===d.viewCust); if(!c)return;
    const his=DB.orders.filter(o=>(o.email||'').toLowerCase()===(c.email||'').toLowerCase());
    openModal(c.name,`<p style="margin:0 0 10px;color:var(--muted);font-size:13.5px">${esc(c.email)} · ${esc(c.phone)} · ${esc(c.city)}</p>
      <div class="sumrow"><span>Orders</span><b>${c.orders}</b></div><div class="sumrow"><span>Lifetime spend</span><b>${money(c.spent)}</b></div>
      <div class="sumrow"><span>Customer since</span><b>${esc(c.joined)}</b></div>
      <h4 style="margin:14px 0 6px">Order history</h4>
      ${his.length?his.map(o=>`<div class="orow"><b>#${esc(o.id)}</b><span style="flex:1">${esc(o.date)}</span><b>${money(o.total)}</b>
        <span class="pill ${o.status==='Delivered'?'green':'amber'}">${esc(o.status)}</span></div>`).join(''):'<p style="color:var(--muted);font-size:13px">No orders stored in this store yet.</p>'}`,
      `<button class="btn btn-danger btn-sq" data-del-cust="${esc(c.id)}">Remove from list</button><button class="btn btn-line btn-sq" data-close="1">Close</button>`);return;}
  if(d.delCust){const c=DB.customers.find(x=>x.id===d.delCust); if(!c)return;
    closeLayer(); confirmBox('Remove '+c.name+' from the Customers list? Past orders and their sign-in account will not be deleted.',()=>{
      DB.hiddenCustomers=DB.hiddenCustomers||[]; const em=(c.email||'').toLowerCase(); if(em&&!DB.hiddenCustomers.includes(em))DB.hiddenCustomers.push(em);
      DB.customers=DB.customers.filter(x=>x.id!==c.id); save(); paint(); toast('Customer removed from the admin list'); });return;}
  if(d.adjustStock){const p=prod(d.adjustStock);if(!p)return;
    openModal('Adjust stock — '+p.name,`<div class="field"><label>Available units <span class="req" aria-hidden="true">*</span></label><input class="inp" id="stockAdjustInput" type="number" min="0" step="1" value="${+p.stock||0}"></div><div class="field"><label>Reason <span class="req" aria-hidden="true">*</span></label><select class="inp" id="stockAdjustReason"><option>New stock received</option><option>Physical stock count</option><option>Damaged / unsellable stock</option><option>Correction</option><option>Other</option></select></div><p class="fulfill-note">Website orders already reserve inventory automatically. Use manual adjustment only for real stock changes or corrections.</p>`, `<button class="btn btn-line btn-sq" data-close="1">Cancel</button><button class="btn btn-primary btn-sq" id="stockAdjustSave">Save adjustment</button>`);
    $('#stockAdjustSave').onclick=async()=>{const inp=$('#stockAdjustInput'),reason=$('#stockAdjustReason').value,next=Math.max(0,Math.floor(+inp.value||0)),btn=$('#stockAdjustSave'),label=btn.textContent;btn.disabled=true;btn.textContent='Saving…';
      if(API.on){const r=await API.call('/api/admin/stock/'+encodeURIComponent(p.id),{method:'PATCH',admin:true,body:{stock:next,reason}});btn.disabled=false;btn.textContent=label;if(!r.ok){toast(r.error,true);return;}p.stock=next;DB.storeVer=r.updatedAt||DB.storeVer;closeLayer();save();paint();toast(p.name+' stock updated');loadInbox(true);}
      else{p.stock=next;save();closeLayer();paint();toast(p.name+' stock adjusted locally');}};return;}
  if(d.editBanner){bannerForm(d.editBanner);return;}
  if(d.editCampaignBanner){campaignBannerForm(d.editCampaignBanner);return;}
  if(d.editMedia){mediaForm(d.editMedia);return;}
  if(d.resetMedia){confirmBox('Restore the original website image?',()=>mediaReset(d.resetMedia));return;}
  if(d.delBanner){confirmBox('Delete this banner?',()=>{DB.banners=DB.banners.filter(x=>x.id!==d.delBanner);save();paint();toast('Banner deleted');});return;}
  if(d.toggleBanner){const b=DB.banners.find(x=>x.id===d.toggleBanner);if(!b)return;b.active=!b.active;save();paint();toast(b.active?'Banner on kar diya':'Banner band kar diya — customer ko nahi dikhega');return;}
  if(d.editCoupon){couponForm(d.editCoupon);return;}
  if(d.delCoupon){confirmBox('Delete this coupon?',()=>{DB.coupons=DB.coupons.filter(x=>x.id!==d.delCoupon);save();paint();toast('Coupon deleted');});return;}
  if(d.toggleCoupon){const k=DB.coupons.find(x=>x.id===d.toggleCoupon);k.active=!k.active;save();paint();return;}
  if(d.editBlog){blogForm(d.editBlog);return;}
  if(d.delBlog){confirmBox('Delete this post?',()=>{DB.blogs=DB.blogs.filter(x=>x.id!==d.delBlog);save();paint();toast('Post deleted');});return;}
  if(d.editPage){pageForm(d.editPage);return;}
  if(d.delPage){confirmBox('Delete this page?',()=>{DB.pages=DB.pages.filter(x=>x.id!==d.delPage);save();paint();toast('Page deleted');});return;}
  if(d.pubReview){
    const pend=(API.pendingReviews||[]).find(x=>x.id===d.pubReview);
    if(pend){ const {_key,_pending,...clean}=pend; clean.status='Published'; DB.reviews.unshift(clean); rateProduct(clean,1);
      API.pendingReviews=API.pendingReviews.filter(x=>x!==pend); save(); paint(); deleteItem(_key); toast('Review published on the website'); return; }
    const rv=DB.reviews.find(x=>x.id===d.pubReview); rv.status='Published'; rateProduct(rv,1); save();paint();toast('Review published');return;}
  if(d.hideReview){const rv=DB.reviews.find(x=>x.id===d.hideReview); rv.status='Pending'; rateProduct(rv,-1); save();paint();return;}
  if(d.delReview){confirmBox('Delete this review?',()=>{
    const pend=(API.pendingReviews||[]).find(x=>x.id===d.delReview);
    if(pend){ API.pendingReviews=API.pendingReviews.filter(x=>x!==pend); deleteItem(pend._key); paint(); return; }
    const rv=DB.reviews.find(x=>x.id===d.delReview); if(rv&&rv.status==='Published')rateProduct(rv,-1);
    DB.reviews=DB.reviews.filter(x=>x.id!==d.delReview);save();paint();});return;}
  if(d.delSub){const key=d.delSub; DB.subscribers=DB.subscribers.filter(x=>x.id!==key);save();paint();
    if(API.on&&/^sub:/.test(key))deleteItem(key); toast('Removed');return;}
  if(d.brand){DB.settings.theme=d.brand;save();paint();toast('Brand colour updated');return;}
  /* --- named actions --- */
  switch(d.act){
    case 'back': { closeLayer();
      if(NAV_DEPTH>0){NAV_DEPTH-=2;history.back();} else go(d.href||'#/'); break;}
    case 'backupRun': {
      if(!API.on){toast('Backup live website par chalta hai',true);break;}
      toast('Backup ban raha hai…');
      API.call('/api/admin/backups/run',{method:'POST',admin:true,timeout:60000}).then(r=>{
        if(r.ok){toast('Backup ban gaya — '+r.keyCount+' record surakshit');if(typeof fillBackupPanel==='function')fillBackupPanel();}
        else toast(r.error||'Backup nahi bana',true);});
      break;}
    case 'backupRestore': {
      const date=t.dataset.date||'';
      confirmBox(date+' wala backup wapas laun? Us tareekh ke baad ke badlav hat jayenge. Maujooda data ka snapshot pehle ban jayega.',()=>{
        toast('Restore ho raha hai…');
        API.call('/api/admin/backups/restore',{method:'POST',admin:true,body:{date,confirm:true},timeout:60000}).then(r=>{
          if(r.ok){toast('Restore ho gaya — page dobara load karo');setTimeout(()=>location.reload(),1200);}
          else toast(r.error||'Restore nahi hua',true);});
      });
      break;}
    case 'sitemap': {
      const dom=(document.querySelector('[name="domain"]')||{}).value||'';
      if(!/^https?:\/\//.test(dom.trim())){toast('Add your website address first, like https://greenocean.in',true);break;}
      DB.settings.domain=dom.trim(); save();
      try{const a=document.createElement('a');
        a.href='data:application/xml;charset=utf-8,'+encodeURIComponent(sitemapXML(dom));
        a.download='sitemap.xml';a.click();toast('Google wali page list download ho gayi');}
      catch(e){toast('Could not download here',true);}
      break;}
    case 'accountNavMore': { const nav=document.querySelector('.account-nav');
      if(nav){/* Round 13 — ek tap me aakhri option (Help) poora dikhe:
        patti seedha end tak scroll ho, aadha kata link na rahe */
        nav.scrollBy({left:nav.scrollWidth,behavior:'smooth'});
        setTimeout(()=>{if(typeof syncAccountNavMore==='function')syncAccountNavMore();},450);} break; }
    case 'accountEdit': { const n=document.getElementById('accountName'); if(n){n.focus();n.select();} break; }
    case 'accountMenu': openModal('Account',`<div style="display:grid;gap:10px"><a class="btn btn-line btn-sq btn-block" href="#/orders" data-close="1">${ic('bag',16)} My orders</a><button class="btn btn-danger btn-sq btn-block" data-act="logout">Sign out</button></div>`,''); break;
    case 'cart': openCart(); break;
    case 'heroPrev': { const box=document.querySelector('[data-home-slider]'); if(box&&box.__setHomeHero){const i=+box.dataset.index||0; box.__setHomeHero(i-1);} break; }
    case 'heroNext': { const box=document.querySelector('[data-home-slider]'); if(box&&box.__setHomeHero){const i=+box.dataset.index||0; box.__setHomeHero(i+1);} break; }
    case 'heroDot': { const box=document.querySelector('[data-home-slider]'); if(box&&box.__setHomeHero){box.__setHomeHero(+d.i||0);} break; }
    case 'menu': openDrawer('Menu',`<form class="search" data-act="search" style="display:flex;max-width:none;margin:0 0 12px"><span>${ic('search',16)}</span>
        <input name="q" placeholder="Search plants, planters..." aria-label="Search products" maxlength="80"></form>
      ${NAV_MAIN.map(n=>`<a class="mline" href="${n[1]}" data-close="1" style="${navOn(n[2])?'color:var(--green-700);font-weight:700':''}">${n[0]}</a>`).join('')}
      <a class="mline" href="#/track" data-close="1">${ic('truck',17)} Track Order</a>
      <a class="mline" href="#/orders" data-close="1">${ic('bag',17)} My Orders</a>
      <a class="mline" href="#/wishlist" data-close="1">${ic('heart',17)} Wishlist</a>
      <a class="mline" href="${DB.session?'#/account':'#/login'}" data-close="1" ${DB.session?'':'data-loyalty-login="1"'}>${ic('gift',17)} Loyalty Card — 5 stamp = FREE gift</a>
      <p class="hinglish-help">Har order par 1 loyalty stamp, 5 stamp par muft surprise gift. Pehle order par <b>FREESHIP</b> code se delivery free.</p>`,'','left');
      break;
    case 'searchOpen': {
      const popular=DB.products.filter(x=>x.active!==false).slice(0,6);
      openDrawer('Search plants',`<form class="search" data-act="search" style="display:flex;max-width:none;margin:0 0 6px"><span>${ic('search',16)}</span>
        <input name="q" placeholder="Plant ka naam likho — jaise Money Plant" aria-label="Search products" maxlength="80"></form>
        <p class="hinglish-help">Spelling thodi galat ho jaye to bhi milta-julta plant dikha denge.</p>
        <h4 style="margin:16px 0 8px;font-size:13px">Mashhoor plants</h4>
        <div class="search-suggest">${popular.map(x=>`<a href="#/product/${x.id}" data-close="1">${esc(x.name)}</a>`).join('')}</div>`,'','left');
      const i=document.querySelector('.drawer .search input'); if(i)i.focus();
      break; }
    case 'admMenu': $('#side').classList.toggle('open'); break;
    case 'admLogout': adminSignOut();toast('Signed out of admin'); break;
    case 'eye': { const inp=t.parentElement.querySelector('input'); const show=inp.type==='password';
      inp.type=show?'text':'password'; t.innerHTML=ic(show?'eyeoff':'eye',18); t.setAttribute('aria-label',show?'Hide password':'Show password'); break; }
    case 'authTab': AUTH_TAB=d.tab||'pw'; OTP_SENT_EMAIL=''; paint(); break;
    case 'otpChangeEmail': e.preventDefault(); OTP_SENT_EMAIL=''; paint(); break;
    case 'forgot': e.preventDefault();
      /* Login khane me bhara email yahan pehle se bhara aaye — dobara
         likhna na pade. Sirf email jaisa ho tabhi (mobile number nahi). */
      const fpPrefill=(()=>{const li=document.querySelector('#liForm [name="email"],#otpForm [name="email"]');
        const v=li?String(li.value||'').trim():'';return v.includes('@')?v:'';})();
      openModal('Reset your password',
      `<div class="form-err-box" id="fpErr" role="alert"></div><div class="field"><label>Email address <span class="req" aria-hidden="true">*</span></label><input class="inp" id="fpEmail" type="email" placeholder="Email on your account" value="${esc(fpPrefill)}"><small class="hint">Reset link isi email par jayega.</small></div>
       <p style="margin:8px 0 0;font-size:12.5px;color:var(--muted)">We'll email you a link to set a new password. Signed up with only a mobile number? Message us on WhatsApp instead.</p>`,
      `<a class="btn btn-line btn-sq" target="_blank" rel="noopener" href="https://wa.me/${waNumber()}?text=${encodeURIComponent('Hi Green Ocean, I forgot my website password. My registered mobile number is ')}">${ic('phone',15)} WhatsApp</a>
       <button class="btn btn-primary btn-sq" id="fpSend">Send reset link</button>`);
      $('#fpSend').onclick=async()=>{
        const em=($('#fpEmail').value||'').trim(); const chk=RULES.email(em);
        const fpErr=$('#fpErr');
        if(chk!==true){if(fpErr)fpErr.textContent=chk;return;} /* error ek hi jagah — form box */
        const btn=$('#fpSend'); btn.disabled=true; btn.textContent='Sending…';
        const res=await SB.resetPassword(em);
        btn.disabled=false; btn.textContent='Send reset link';
        if(!res.ok){if(fpErr)fpErr.textContent=res.error;return;}
        closeLayer(); toast('Check your inbox for the reset link');};
      break;
    case 'socialLogin':
      if((d.p||'Google')==='Google'){ SB.signInWithGoogle(); break; }
      openModal('Continue with Apple',`<p style="margin:0;line-height:1.6">Apple sign-in isn't available yet. Please use email/mobile, OTP, or Google for now.</p>`,
        `<button class="btn btn-primary btn-sq" data-close="1">OK</button>`); break;
    case 'syncInventory': { if(!API.on){toast('Preview mode uses the inventory saved in this browser');break;} toast('Syncing live inventory…'); loadInbox(true); break; }
    case 'publishNow': schedulePublish(true); toast('Publishing to the live website…'); break;
    case 'contactAgain': paint(); break;
    case 'logout': if(typeof WISH!=='undefined')WISH.onSignOut(); if(typeof LOYALTY!=='undefined')LOYALTY.clear(); SB.signOut();DB.afterLogin='';DB.session=null;DB.sessionTemp=false;DB.cart=[];DB.wish=[];DB.wishOwner='';DB.wishDirty=false;DB.wishMergePending=false;DB.coupon='';CO_COUPON='';CO_COUPON_OBJ=null;CPN_MSG=null;CO_STEP=1;
      /* personal data must not stay in this browser after sign-out (shared phones!) */
      DB.orders=[];DB.customers=[];DB.registeredEmails=[];DB.registeredAccounts=[];DB.guest=null;
      try{sessionStorage.removeItem('go_sess');sessionStorage.removeItem('go_co_step');}catch(e){}
      clearCheckoutDraft();
      save();go('/');toast('Signed out — your data cleared from this device'); break;
    case 'openShopFilter': {
      const f=document.getElementById('shopFilters'), sh=document.getElementById('shopFilterShade');
      if(f){f.classList.add('open');sh&&sh.classList.add('open');document.body.classList.add('filter-lock');
        if(d.panel==='sort')setTimeout(()=>{const g=f.querySelector('[data-filter-group="sort"]');if(g)g.scrollIntoView({block:'start',behavior:'smooth'});},80);}
      break;}
    case 'closeShopFilter': {
      const f=document.getElementById('shopFilters'), sh=document.getElementById('shopFilterShade');
      f&&f.classList.remove('open');sh&&sh.classList.remove('open');document.body.classList.remove('filter-lock');break;}
    case 'applyFilter': {
      const p=new URLSearchParams();
      const g=n=>{const el=document.querySelector(`#shopFilters input[name="${n}"]:checked`);return el?el.value:'';};
      const current=route(); const old=new URLSearchParams(current.query||''); if(old.get('q'))p.set('q',old.get('q'));
      if(g('cat'))p.set('cat',g('cat')); if(g('max'))p.set('max',g('max')); if(g('sort')&&g('sort')!=='pop')p.set('sort',g('sort'));
      document.body.classList.remove('filter-lock');
      go('#/shop'+(p.toString()?'?'+p:'')); break;}
    case 'clearFilter': document.body.classList.remove('filter-lock'); go('#/shop'); break;
    case 'checkoutNext': {
      /* Round 8 — tez double-tap: dusra tap naye panel ke Continue par
         pad kar Summary/Coupon step skip kar deta tha. Ek tap = ek
         step: step badalne ke 600ms ke andar dusra step-tap nahi
         chalega (Back/Apply/Place order par bhi yahi guard). */
      if(Date.now()<CO_NAV_LOCK_UNTIL)break;
      const step=+d.step||Math.min(4,CO_STEP+1);
      if(step!==CO_STEP+1)break; /* purane panel ka stale button */
      if(CO_STEP===2&&!validateCheckoutAddress())break;
      CO_NAV_LOCK_UNTIL=Date.now()+600;
      checkoutShowStep(step,false); break;}
    case 'checkoutBack': {
      if(Date.now()<CO_NAV_LOCK_UNTIL)break;
      CO_NAV_LOCK_UNTIL=Date.now()+600;
      /* Button wala Back bhi browser Back jaisa hi chale, taaki history
         aur step hamesha mel khayein. "Edit basket" seedha basket le
         jata hai (jitne step peeche, utni history entry peeche).
         Entry na ho (seedha link/refresh) to step seedha badal do. */
      const target=+d.step||Math.max(1,CO_STEP-1);
      if(history.state&&history.state.coStep>target)history.go(-(history.state.coStep-target));
      else checkoutShowStep(target,true,'replace');
      break;}
    case 'applyCoupon': e.preventDefault(); applyCheckoutCoupon(); break;
    case 'loyaltyRetry': if(typeof LOYALTY!=='undefined')LOYALTY.clear(); fillLoyaltyUI(); break;
    case 'pdpQty': { const q=document.getElementById('pdpQty'); if(q){const max=+q.dataset.max||1;q.textContent=Math.min(max,Math.max(1,(+q.textContent||1)+(+d.d||0)));} break;}
    case 'pinCheck': { const inp=document.getElementById('pinInput'),msg=document.getElementById('pinMsg');
      if(inp&&msg){msg.innerHTML=pinEstimateHTML(inp.value);const pin=String(inp.value||'').replace(/[^0-9]/g,'');if(/^[1-9][0-9]{5}$/.test(pin)&&checkPin(pin).ok)saveDeliveryPin(pin);} break;}
    case 'cartPinChange': { const ed=document.getElementById('cartPinEdit-'+d.ctx),inp=document.getElementById('cartPinInput-'+d.ctx);
      if(ed){ed.hidden=false;if(inp){inp.focus();inp.select();}} break;}
    case 'cartPinCheck': { const inp=document.getElementById('cartPinInput-'+d.ctx),msg=document.getElementById('cartPinMsg-'+d.ctx);
      if(inp&&msg){const pin=String(inp.value||'').replace(/[^0-9]/g,''),r=checkPin(pin);
        if(!r.ok){msg.innerHTML=`<span class="pin-bad">${esc(r.text)}</span>`;inp.focus();break;}
        saveDeliveryPin(pin);
        if(d.ctx==='drawer')openCart(); else paint();
        toast('Delivery pincode set to '+pin);} break;}
    case 'removeCoupon': { const gone=CO_COUPON; clearCheckoutCoupon(false);
      if(gone)CPN_MSG={ok:false,tone:'neutral',code:gone,text:`Coupon “${typeof shortCouponCode==='function'?shortCouponCode(gone):gone}” hata diya gaya hai.`};
      updateCheckoutSummary(); const ci=document.getElementById('cpn'); if(ci)ci.value=''; break; }
    case 'writeReview': {
      let reviewPhoto='';
      openModal('Write a review',`<form id="rForm" novalidate><div class="field"><label>Your name <span class="req" aria-hidden="true">*</span></label><input class="inp" name="name" data-v="name" data-label="Your name" maxlength="60" placeholder="Enter your full name" value="${esc((DB.session&&DB.session.name)||'')}"></div>
        <div class="field"><label>Rating <span class="req" aria-hidden="true">*</span></label><select class="inp" name="rating">${[5,4,3,2,1].map(n=>`<option value="${n}">${n} star${n>1?'s':''}</option>`).join('')}</select></div>
        <div class="field"><label>Your review <span class="req" aria-hidden="true">*</span></label><textarea class="inp" name="text" data-v="text" data-label="Review" placeholder="How did your plant arrive?"></textarea></div>
        <div class="field"><label>Add a real product photo <span style="font-weight:500;color:var(--muted)">(optional)</span></label><div class="review-photo-input"><input class="inp" type="file" accept="image/*" id="rPhoto"><img id="rPhotoPreview" class="review-photo-preview" alt="Review photo preview"></div><div class="photo-note">${ic('image',14)} <span>Photos are compressed before upload for faster mobile loading. Only publish photos you took or have permission to share.</span></div></div>
        <input type="hidden" name="product" value="${esc(d.p)}"></form>`,
        `<button class="btn btn-line btn-sq" data-close="1">Cancel</button><button class="btn btn-primary btn-sq" id="rSave">Submit review</button>`);
      const rp=$('#rPhoto'),preview=$('#rPhotoPreview');if(rp)rp.onchange=e=>{const file=e.target.files&&e.target.files[0];if(!file)return;readReviewImage(file,u=>{reviewPhoto=u;if(preview){preview.src=u;preview.style.display='block';}toast('Photo ready');});};
      $('#rSave').onclick=async()=>{const f=$('#rForm'); if(!validateForm(f))return;
        const v=Object.fromEntries(new FormData(f).entries());
        if(API.on){ const btn=$('#rSave'); btn.disabled=true; btn.textContent='Sending…';
          const res=await API.call('/api/reviews',{method:'POST',body:{product:v.product,name:v.name,rating:+v.rating,text:v.text,photo:reviewPhoto}});
          if(!res.ok){btn.disabled=false;btn.textContent='Submit review';toast(res.error,true);return;} }
        else DB.reviews.unshift({id:uid('r'),product:v.product,name:v.name,rating:+v.rating,text:v.text,photo:reviewPhoto,date:today(),status:'Pending'});
        save();closeLayer('saved');toast('Thank you, '+v.name.split(' ')[0]+'! Your review will appear once our team checks it.');};
      break;}
    case 'exportOrders': {
      const rows=[['Order','Customer','Phone','Total','Payment','Status','Date']].concat(
        DB.orders.map(o=>[o.id,o.name,o.phone,o.total,o.pay,o.status,o.date]));
      download('orders.csv',rows.map(r=>r.join(',')).join('\n')); break;}
    case 'exportSubs': download('subscribers.csv',DB.subscribers.map(s=>s.email).join('\n')); break;
    case 'launch': confirmBox('Remove all sample orders, customers, accounts, reviews and subscribers? Products, banners and pages stay.',()=>{
      DB.orders=[];DB.customers=[];DB.users=[];DB.reviews=[];DB.subscribers=[];DB.session=null;DB.cart=[];DB.wish=[];DB.coupon='';
      DB.products.forEach(p=>{p.rating=0;p.reviews=0;}); DB.counter=1001; DB.launched=true; save(); paint();
      toast('Sample data removed — your store is ready for real customers');}); break;
    case 'reset':
      if(API.on){ confirmBox('Throw away changes in this browser and load the live website data?',async()=>{
        const s=await API.call('/api/store'); if(s.ok&&s.store){applyStore(s.store);API.lastPub=pubString();API.status='live';paint();toast('Loaded the live website data');}
        else toast(s.error||'Nothing published yet',true);}); break; }
    case 'reset': confirmBox('Reset the whole store back to demo content?',()=>{resetAll();go('#/csboss/dashboard');paint();toast('Store reset');}); break;
    case 'notif': {const rows=(API.messages||[]).filter(m=>!m.read).map(m=>`<div class="orow"><b>✉️</b><span style="flex:1">${esc(m.name)} sent a message</span><a class="link-more" href="#/csboss/messages" data-close="1">Open</a></div>`).join('')+DB.orders.filter(o=>['Processing','Packed'].includes(o.status)).map(o=>`<div class="orow"><b>#${esc(o.id)}</b><span style="flex:1">${esc(o.name)} · ${esc(o.status)}</span><a class="link-more" href="#/csboss/orders" data-close="1">Open</a></div>`).join('')+(API.returns||[]).filter(r=>['Requested','Under review'].includes(r.status)).map(r=>`<div class="orow"><b>↩</b><span style="flex:1">${esc(r.id)} · ${esc(r.status)}</span><a class="link-more" href="#/csboss/returns" data-close="1">Review</a></div>`).join('');openModal('Notifications',rows||'<div class="empty">Nothing new right now.</div>',`<button class="btn btn-line btn-sq" data-close="1">Close</button>`);break;}
  }
});
function download(name,text){
  try{const a=document.createElement('a');
    a.href='data:text/csv;charset=utf-8,'+encodeURIComponent(text);a.download=name;a.click();toast('Downloaded '+name);}
  catch(e){toast('Could not download here',true);}
}
function rateProduct(rv,dir){
  const p=DB.products.find(x=>x.name===rv.product); if(!p)return;
  const n=p.reviews||0, sum=(p.rating||0)*n + dir*rv.rating, m=Math.max(0,n+dir);
  p.reviews=m; p.rating=m?Math.round(sum/m*10)/10:0;
}
async function payWithRazorpay(items,d){
  const order=await API.call('/api/payment/razorpay/order',{method:'POST',authToken:(DB.session&&typeof SB!=='undefined')?await SB.accessToken():'',body:{...d,items,orderKey:checkoutOrderKey(),coupon:CO_COUPON||'',loyaltyReward:!!CO_LOYALTY}});
  if(!order.ok)return order.code==='order_key_conflict'&&order.needsConfirm?{__orderConflict:order}:order.error;
  if(typeof Razorpay==='undefined')return 'Payment could not load. Please check your connection and try again.';
  return new Promise(resolve=>{
    let settled=false;
    const rz=new Razorpay({ key:order.key, amount:order.amount, currency:'INR', name:(DB.settings.store||'Green Ocean'),
      description:'Order payment', order_id:order.orderId, prefill:{name:d.name,email:d.email,contact:d.phone},
      theme:{color:'#14532d'},
      handler:(resp)=>{ settled=true; resolve({razorpay_order_id:resp.razorpay_order_id,razorpay_payment_id:resp.razorpay_payment_id,razorpay_signature:resp.razorpay_signature}); },
      modal:{ondismiss:()=>{ if(!settled)resolve(false); }} });
    rz.on('payment.failed',()=>{ settled=true; resolve(false); });
    rz.open();
  });
}
async function payWithCashfree(items,d){
  const order=await API.call('/api/payment/cashfree/order',{method:'POST',authToken:(DB.session&&typeof SB!=='undefined')?await SB.accessToken():'',body:{...d,items,orderKey:checkoutOrderKey(),coupon:CO_COUPON||'',loyaltyReward:!!CO_LOYALTY}});
  if(!order.ok)return order.code==='order_key_conflict'&&order.needsConfirm?{__orderConflict:order}:order.error;
  if(typeof Cashfree==='undefined')return 'Payment could not load. Please check your connection and try again.';
  try{
    const cashfree=Cashfree({mode:'production'});
    const result=await cashfree.checkout({paymentSessionId:order.sessionId,redirectTarget:'_modal'});
    if(result&&result.error)return false;
    return {cashfree_order_id:order.orderId};
  }catch(e){ return false; }
}
async function submitOrderLive(f,confirmedNew){
  const d=Object.fromEntries(new FormData(f).entries());
  const wa=DB.settings.orderMode==='whatsapp'&&d.pay==='COD';
  const btn=f.querySelector('button[type="submit"]');
  if(!btn.dataset.label)btn.dataset.label=btn.innerHTML;
  const label=btn.dataset.label;
  const items=DB.cart.map(l=>{const p=prod(l.id);return{id:l.id,qty:l.qty,name:p&&p.name,price:p&&p.price,art:p&&p.art};});
  btn.disabled=true; btn.innerHTML='Placing your order…'; $('#coErr').innerHTML='';
  const win=wa?window.open('','_blank'):null;
  const showErr=(msg)=>{ if(win)win.close(); CO_PLACING=false; btn.disabled=false; btn.innerHTML=label; if(typeof resetTurnstile==='function')resetTurnstile('ts-checkout');
    $('#coErr').innerHTML=`<div class="form-err" role="alert">${esc(msg)}</div>`; $('#coErr').scrollIntoView({block:'center'}); };
  /* Same key par badla payload: pehla order ban chuka hai — graahak se
     saaf puchho. Haan = nayi key se naya order; mana = koi naya nahi. */
  const askNewOrder=(conf)=>{
    if(win)win.close();
    confirmBox('Pehla order ban chuka hai (order '+conf.existingOrderId+'). Ye naya order usse alag hai — naya order pakka bhejun?',
      ()=>{ rotateCheckoutOrderKey(); submitOrderLive(f,true); },
      {title:'Naya order bhejun?',yesLabel:'Haan, naya order bhejo',noLabel:'Nahi, rehne do',
       onNo:()=>showErr('Naya order nahi bheja gaya. Pehla order '+conf.existingOrderId+' bana hua hai.')});
  };
  if(d.pay==='Razorpay'||d.pay==='Cashfree'){
    btn.innerHTML='Opening payment…';
    const proof=d.pay==='Razorpay'?await payWithRazorpay(items,d):await payWithCashfree(items,d);
    if(proof&&proof.__orderConflict){ if(!confirmedNew)askNewOrder(proof.__orderConflict); else showErr(proof.__orderConflict.error); return; }
    if(typeof proof==='string'){ showErr(proof); return; }
    if(!proof){ showErr('Payment was not completed. Your order was not placed — no amount was charged.'); return; }
    Object.assign(d,proof);
    btn.innerHTML='Placing your order…';
  }
  let authToken='';
  if(sb&&DB.session&&DB.session.id){try{const s=await sb.auth.getSession();authToken=s&&s.data&&s.data.session&&s.data.session.access_token||'';}catch(e){}}
  const res=await API.call('/api/orders',{method:'POST',authToken,body:{...d,orderKey:checkoutOrderKey(),coupon:CO_COUPON||'',loyaltyReward:!!CO_LOYALTY,via:wa?'WhatsApp':'Website',items,turnstileToken:(typeof turnstileToken==='function'?turnstileToken('ts-checkout'):'')||''}});
  if(!res.ok&&res.code==='order_key_conflict'&&res.needsConfirm&&!confirmedNew){ askNewOrder(res); return; }
  if(!res.ok){ showErr(res.error); return; }
  CO_PLACING=false; const id=placeOrder(f,res);
  const o=DB.orders.find(x=>x.id===id);
  if(win&&o){ try{ win.location.href=orderWhatsAppLink(o); }catch(e){} }
}
/* ---------- change events ---------- */
document.addEventListener('change',e=>{
  if(e.target.id==='coLoyalty'){CO_LOYALTY=!!e.target.checked;updateCheckoutSummary();return;}
  if(e.target.name==='pay'&&e.target.closest('#coForm')){
    saveCheckoutDraft(document.getElementById('coForm'));
    const map={Razorpay:'rp',Cashfree:'cf',COD:'cod'}, method=map[e.target.value]||'cod';
    const btn=$('#coPlaceOrder'); if(btn)btn.innerHTML=checkoutPayButtonLabel(method,checkoutAmounts().total);
    const mc=$('#coPayMicrocopy'); if(mc)mc.textContent=checkoutPayMicrocopy(method);
  }
  if(e.target.type==='checkbox'&&e.target.dataset.v)markField(e.target);
  if(e.target.dataset.range){DASH_RANGE=+e.target.value;paint();return;}
  const st=e.target.dataset.status;
  if(st){const o=DB.orders.find(x=>x.id===st); const val=e.target.value;
    if(val==='Cancelled'&&!o._key)o.items.forEach(i=>{const p=prod(i.id);if(p)p.stock+=i.qty;});
    setOrderStatus(o,val).then(ok=>{if(ok)toast('Order #'+st+' is now '+val);});}
});
/* ---------- form submits ---------- */
document.addEventListener('submit',async e=>{
  const f=e.target, act=f.dataset.act;
  if(typeof clearFormErr==='function')clearFormErr(f); /* naya submit, purana error saaf */
  if(typeof clearErrorToasts==='function')clearErrorToasts(); /* purana laal toast bhi saaf */
  if(act==='search'){e.preventDefault();const q=String(new FormData(f).get('q')||'').slice(0,80);closeLayer(true);go('#/shop?q='+encodeURIComponent(q));return;}
  if(act==='trackForm'){e.preventDefault();
    const d=Object.fromEntries(new FormData(f).entries());
    const id=String(d.id||'').trim().toUpperCase(), phone=String(d.phone||'').replace(/[^0-9]/g,'');
    const err=document.getElementById('trackErr'), out=document.getElementById('trackResult');
    const btn=f.querySelector('button[type="submit"]'), label=btn?btn.textContent:'';
    if(!id){ if(err)err.textContent='Order ID likho — ye confirmation email me mila tha.'; return; }
    if(!normalizePhone(phone)){ if(err)err.textContent='Poora 10-digit mobile number dalo — wahi jo order karte samay diya tha. Sirf aakhri 4-5 digit se order nahi khulega.'; return; }
    if(err)err.textContent=''; if(out)out.innerHTML='';
    if(btn){btn.disabled=true;btn.textContent='Finding your order…';}
    const done=()=>{ if(btn){btn.disabled=false;btn.textContent=label;} };
    if(API.on){
      API.call('/api/orders/track',{method:'POST',body:{id,phone}}).then(r=>{
        done();
        if(!r.ok){ if(err)err.textContent=r.error; return; }
        if(out)out.innerHTML=trackResultHTML(r.order);
      });
    } else {
      done();
      const local=DB.orders.find(o=>String(o.id).toUpperCase()===id&&normalizePhone(o.phone)===normalizePhone(phone));
      if(local&&out)out.innerHTML=trackResultHTML(local);
      else if(err)err.textContent='Is order ID aur mobile number se koi order nahi mila. Dono check karke dobara try karo.';
    }
    return;}
  if(act==='admSearch'){e.preventDefault();
    const q=String(new FormData(f).get('q')||'').trim();
    const inp=f.querySelector('input'); if(inp)inp.blur(); /* band — upar ke button turant tap layak */
    const cur=route(); const page=cur.seg[0]==='csboss'?(cur.seg[1]||'dashboard'):'dashboard';
    /* Orders/Customers/Products/Inventory par wahi page dhundhega;
       baaki page par placeholder saaf product bolta hai, wahi jayega. */
    const target=['orders','customers','products','inventory'].includes(page)?page:'products';
    const keep=new URLSearchParams();
    if(target==='orders'){const st=new URLSearchParams(cur.query||'').get('status');if(st&&st!=='All')keep.set('status',st);}
    if(q)keep.set('q',q);
    const qs=keep.toString();
    go('#/csboss/'+target+(qs?'?'+qs:''));
    return;}
  if(act==='subscribe'){e.preventDefault(); if(!validateForm(f))return; const em=new FormData(f).get('email').trim().toLowerCase();
    const who=(DB.session&&DB.session.name)||em.split('@')[0].replace(/[^a-z]/gi,' ').trim()||'friend';
    const done=()=>{ const box=f.parentElement; f.remove(); box.insertAdjacentHTML('beforeend',thankYouCard(who,em,'news')); };
    if(API.on){ const b=f.querySelector('button'); b.disabled=true; b.textContent='Joining…';
      API.call('/api/subscribe',{method:'POST',body:{email:em}}).then(res=>{
        if(!res.ok){b.disabled=false;b.textContent='Subscribe';toast(res.error,true);return;}
        done(); }); return; }
    if(!DB.subscribers.some(s=>s.email===em))DB.subscribers.unshift({id:uid('s'),email:em,date:today()});
    save(); done(); return;}
  if(act==='contactForm'){e.preventDefault(); if(!validateForm(f))return;
    const d=Object.fromEntries(new FormData(f).entries());
    const text=`Message from ${location.host||'greenocean.co.in'}\nName: ${d.name}\nEmail: ${d.email}\nMobile: ${d.phone}\n\n${d.msg}`;
    const via=(e.submitter&&e.submitter.dataset.via)||(API.on?'api':'wa');
    if(via==='api'){ const b=f.querySelector('[data-via="api"]'); b.disabled=true; b.innerHTML='Sending…';
      API.call('/api/contact',{method:'POST',body:d}).then(res=>{
        if(!res.ok){ b.disabled=false; b.innerHTML='Send message'; toast(res.error,true); return; }
        f.outerHTML=thankYouCard(d.name,d.email,'contact'); window.scrollTo({top:0,behavior:'smooth'}); });
      return; }
    if(via==='mail') location.href='mailto:'+DB.settings.email+'?subject='+encodeURIComponent('Website enquiry from '+d.name)+'&body='+encodeURIComponent(text);
    else window.open('https://wa.me/'+waNumber()+'?text='+encodeURIComponent(text),'_blank','noopener');
    f.reset(); f.querySelectorAll('.inp').forEach(i=>i.classList.remove('good','bad'));
    toast(via==='mail'?'Your email app is opening — press send there':'WhatsApp is opening — press send there');return;}
  if(act==='campaign'){e.preventDefault(); if(!validateForm(f))return;
    const d=Object.fromEntries(new FormData(f).entries()),sending=d.mode==='send';
    const btn=f.querySelector(`button[value="${d.mode}"]`),label=btn?btn.textContent:'';
    if(btn){btn.disabled=true;btn.textContent=sending?'Sending…':'Saving…';}
    const r=await API.call(sending?'/api/admin/newsletter/send':'/api/admin/newsletter/draft',
      {method:sending?'POST':'PUT',admin:true,body:{subject:d.subject,body:d.body},timeout:20000});
    if(btn){btn.disabled=false;btn.textContent=label;}
    if(!r.ok){toast(r.error,true);return;}
    if(sending){f.reset();toast('Campaign queued for '+r.recipients+' subscriber'+(r.recipients===1?'':'s'));}
    else toast('Draft saved');
    API.newsAt=0; if(typeof loadInbox==='function')loadInbox(true); return;}
  if(f.id==='admForm'){e.preventDefault(); if(!validateForm(f))return; const d=Object.fromEntries(new FormData(f).entries());
    if(API.on){
      if(d.user.trim().toLowerCase()!=='csboss'){formErr('admForm','Username or password is wrong — please check and try again.');return;}
      const b=f.querySelector('button[type="submit"]'); b.disabled=true; b.textContent='Checking…';
      API.key=d.pass;
      API.call('/api/admin/check',{method:'POST',admin:true,body:{}}).then(res=>{
        b.disabled=false; b.textContent='Sign in';
        if(!res.ok){ API.key=null; formErr('admForm',res.status===503?'Admin login wala hissa abhi on nahi hai — jisne website banayi hai use batao.':(res.status===429?res.error:'Username or password is wrong — please check and try again.')); return; }
        try{sessionStorage.setItem('go_admin_key',d.pass);}catch(e){}
        DB.admin=true; save(); go('#/csboss/dashboard'); paint(); loadAdminStore(); loadInbox(true); clearErrorToasts(); toast('Welcome back');
        if(API.storeMissing)schedulePublish(true); });
      return; }
    if(d.user.trim().toLowerCase()==='csboss'&&DB.settings.adminPass&&d.pass===DB.settings.adminPass){
      DB.admin=true;save();go('#/csboss/dashboard');paint();clearErrorToasts();toast('Welcome back');}
    else formErr('admForm','Username or password is wrong — please check and try again.');
    return;}
  if(f.id==='coForm'){e.preventDefault();
    if(CO_PLACING)return; /* double-tap par do order kabhi nahi */
    CO_PLACING=true;
    const phEl=f.querySelector('[name="phone"]');
    if(phEl){const n=normalizePhone(phEl.value); if(n)phEl.value=n;}
    if(!validateForm(f)){CO_PLACING=false;
      /* Galti jis step par hai wahi step dikhao — gift note (Step 4) ki
         galti par Address step par bhejna uljhan tha */
      const bad=f.querySelector('.inp.bad');
      const badPanel=bad&&bad.closest('[data-co-panel]')?+bad.closest('[data-co-panel]').dataset.coPanel:2;
      checkoutShowStep(badPanel||2,false,'replace');return;}
    const coPin=new FormData(f).get('pin'), pinRes=typeof checkPin==='function'?checkPin(coPin):null;
    if(pinRes&&pinRes.blocked){ CO_PLACING=false; toast(pinRes.text,true); checkoutShowStep(2,true,'replace',true);
      const msg=document.getElementById('pinMsg'); if(msg)msg.innerHTML=pinEstimateHTML(coPin); return; }
    if(API.on){ submitOrderLive(f); return; }
    CO_PLACING=false; const id=placeOrder(f);
    if(DB.settings.orderMode==='whatsapp'&&new FormData(f).get('pay')==='COD'){const o=DB.orders.find(x=>x.id===id); if(o)window.open(orderWhatsAppLink(o),'_blank','noopener');}
    return;}
  if(f.id==='suForm'){e.preventDefault(); if(!validateForm(f))return;
    const d=Object.fromEntries(new FormData(f).entries());
    const btn=f.querySelector('button[type="submit"]'),label=btn.innerHTML; btn.disabled=true; btn.innerHTML='Creating account…';
    const res=await SB.signUp({name:d.name.trim(),email:d.email.trim().toLowerCase(),phone:d.phone,pass:d.pass,captchaToken:turnstileToken('ts-signup')});
    btn.disabled=false; btn.innerHTML=label;
    if(!res.ok){resetTurnstile('ts-signup'); formErr('suForm',res.error); if(/already has an account/.test(res.error))setTimeout(()=>go('#/login'),1600); return;}
    if(res.needsConfirm){ openModal('Confirm your email',`<p style="margin:0;line-height:1.6">We've sent a confirmation link to <b>${esc(d.email)}</b>. Please open it, then come back and sign in.</p>`,
      `<button class="btn btn-primary btn-sq" data-close="1">OK</button>`); go('#/login'); return; }
    return;}
  if(f.id==='liForm'){e.preventDefault(); if(!validateForm(f))return;
    const d=Object.fromEntries(new FormData(f).entries());
    const btn=f.querySelector('button[type="submit"]'),label=btn.innerHTML; btn.disabled=true; btn.innerHTML='Signing in…';
    if(!d.remember)DB.sessionTemp=true;
    const res=await SB.signIn({login:d.email,pass:d.pass,captchaToken:turnstileToken('ts-login')});
    btn.disabled=false; btn.innerHTML=label;
    if(!res.ok){resetTurnstile('ts-login'); formErr('liForm',res.error+' — password bhool gaye ho to neeche “Forgot password?” dabao.');return;}
    // Do not depend only on the auth-state event: apply the returned session and navigate now.
    await SB.applySession(res.session);
    if(DB.session&&!DB.customers.some(c=>c.email===DB.session.email))
      DB.customers.unshift({id:DB.session.id,name:DB.session.name,email:DB.session.email,phone:DB.session.phone,city:'',orders:0,spent:0,joined:today()});
    const nx=DB.afterLogin; DB.afterLogin=''; save();
    try{sessionStorage.setItem('go_sess','1');}catch(e){}
    go(nx==='checkout'?'#/checkout':'#/account');
    welcomeToast(DB.session&&DB.session.name);
    return;}
  if(f.id==='otpForm'){e.preventDefault();
    const d=Object.fromEntries(new FormData(f).entries());
    const btn=f.querySelector('button'),label=btn.innerHTML;
    if(!OTP_SENT_EMAIL){
      const chk=RULES.email(d.email); if(chk!==true){formErr('otpForm',chk);return;}
      btn.disabled=true; btn.innerHTML='Sending…';
      const res=await SB.sendOtp(d.email.trim().toLowerCase(),turnstileToken('ts-otp'));
      btn.disabled=false; btn.innerHTML=label;
      if(!res.ok){resetTurnstile('ts-otp'); formErr('otpForm',res.error);return;}
      OTP_SENT_EMAIL=d.email.trim().toLowerCase(); paint(); toast('Code sent — check your email'); return;
    }
    if(!/^[0-9]{6}$/.test((d.token||'').trim())){formErr('otpForm','Enter the 6-digit code from your email.');return;}
    btn.disabled=true; btn.innerHTML='Verifying…';
    const res=await SB.verifyOtp(OTP_SENT_EMAIL,d.token.trim());
    btn.disabled=false; btn.innerHTML=label;
    if(!res.ok){formErr('otpForm',res.error);return;}
    OTP_SENT_EMAIL=''; try{sessionStorage.setItem('go_sess','1');}catch(e){}
    return;}
  if(f.id==='acForm'){e.preventDefault(); if(!validateForm(f))return;
    const d=Object.fromEntries(new FormData(f).entries());
    const btn=f.querySelector('button'),label=btn.innerHTML; btn.disabled=true; btn.innerHTML='Saving…';
    const res=await SB.updateProfile({name:d.name,phone:d.phone,address:d.address,city:d.city,pin:d.pin});
    btn.disabled=false; btn.innerHTML=label;
    if(!res.ok){toast(res.error,true);return;}
    Object.assign(DB.session,{name:d.name,phone:d.phone,address:d.address,city:d.city,pin:d.pin});
    const c=DB.customers.find(x=>x.email===DB.session.email); if(c){c.name=d.name;c.phone=d.phone;c.city=d.city;}
    save();paint();toast('Details saved');return;}
  if(f.id==='pwForm'){e.preventDefault(); if(!validateForm(f))return;
    const d=Object.fromEntries(new FormData(f).entries());
    if(d.pass!==d.pass2){toast('New password and confirmation do not match',true);return;}
    const wasRecovery=IS_RECOVERY;
    const btn=f.querySelector('button[type="submit"]'),label=btn.innerHTML; btn.disabled=true; btn.innerHTML='Updating…';
    const res=await SB.updatePassword(d.pass,d.oldpass);
    btn.disabled=false; btn.innerHTML=label;
    if(!res.ok){toast(res.error,true);return;}
    f.reset(); f.querySelectorAll('.inp').forEach(i=>i.classList.remove('good','bad'));
    if(wasRecovery)paint();
    toast('Password updated');return;}
  if(f.id==='setForm'){e.preventDefault(); if(!validateForm(f))return;const d=Object.fromEntries(new FormData(f).entries());
    /* Round 16 — phone save turant "+91 98123 45678" roop me dikhe
       (pehle bina +91 dikhta tha, reload par sahi hota tha); social
       link bhi turant normalize (HTTPS bade akshar -> https). */
    Object.assign(DB.settings,{store:d.store,tag:d.tag,email:d.email,phone:(typeof formatShopPhone==='function'&&formatShopPhone(d.phone))||d.phone,address:d.address,gst:d.gst,
      freeShipAbove:+d.freeShipAbove,shipFee:+d.shipFee,razorpayEnabled:!!d.razorpayEnabled,cashfreeEnabled:!!d.cashfreeEnabled,codEnabled:!!d.codEnabled,
      metaTitle:d.metaTitle,metaDesc:d.metaDesc,domain:(typeof normalizeWebUrl==='function'?normalizeWebUrl(d.domain):(d.domain||'').trim()),orderMode:d.orderMode==='online'?'online':'whatsapp',
      instagram:(typeof normalizeWebUrl==='function'?normalizeWebUrl(d.instagram):(d.instagram||'').trim()),facebook:(typeof normalizeWebUrl==='function'?normalizeWebUrl(d.facebook):(d.facebook||'').trim()),youtube:(typeof normalizeWebUrl==='function'?normalizeWebUrl(d.youtube):(d.youtube||'').trim())});
    const pinZones=String(d.pinZones||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(x=>{
      const p=x.split('|');return {prefix:String(p[0]||'').replace(/[^0-9]/g,'').slice(0,6),
        days:String(p[1]||'').trim().slice(0,12),label:String(p.slice(2).join('|')||'').trim().slice(0,60)};
    }).filter(z=>z.prefix&&z.days);
    DB.settings.pinZones=pinZones;
    DB.settings.pinDaysMin=Math.max(1,Math.min(30,+d.pinDaysMin||4));
    DB.settings.pinDaysMax=Math.max(DB.settings.pinDaysMin,Math.min(30,+d.pinDaysMax||7));
    DB.settings.pinBlocked=String(d.pinBlocked||'').split(/[\s,]+/).map(x=>x.replace(/[^0-9]/g,'')).filter(Boolean).join(',');
    save();paint();toast('Settings saved');return;}
  if(f.id==='appForm'){e.preventDefault(); if(!validateForm(f))return;const d=Object.fromEntries(new FormData(f).entries());
    Object.assign(DB.settings,{heroKicker:d.heroKicker,heroTitle:d.heroTitle,heroSub:d.heroSub});
    if(DB.banners[0])DB.banners[0].title=d.heroTitle;
    save();paint();toast('Homepage updated');return;}
  if(f.id==='accForm'){e.preventDefault(); if(!validateForm(f))return;const d=Object.fromEntries(new FormData(f).entries());
    DB.settings.adminEmail=d.adminEmail;DB.settings.adminPass=d.adminPass;save();toast('Admin login updated');return;}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){
  const admInp=e.target&&e.target.closest&&e.target.closest('.admin-search input');
  if(admInp){e.preventDefault();admInp.blur();return;}
  const f=document.getElementById('shopFilters'),sh=document.getElementById('shopFilterShade');if(f&&f.classList.contains('open')){f.classList.remove('open');sh&&sh.classList.remove('open');document.body.classList.remove('filter-lock');return;}closeLayer();}
  if(e.key==='Enter'&&e.target&&e.target.id==='cpn'){e.preventDefault();const b=document.querySelector('[data-act="applyCoupon"]');if(b)b.click();}
  if(e.key==='Enter'&&e.target&&/^cartPinInput-/.test(e.target.id||'')){e.preventDefault();const ctx=e.target.id.replace('cartPinInput-','');const b=document.querySelector('[data-act="cartPinCheck"][data-ctx="'+ctx+'"]');if(b)b.click();}
  if(e.key==='Enter'&&e.target&&e.target.id==='pinInput'){e.preventDefault();const b=document.querySelector('[data-act="pinCheck"]');if(b)b.click();}});
/* Search sujhav: likhte hi milte-julte plants dikhen (debounce ke saath),
   Enter ka intezaar nahi. Tap par seedha product khulta hai. */
let SEARCH_SUGG_TIMER=null;
function closeSearchSugg(except){
  document.querySelectorAll('.search-sugg').forEach(el=>{if(el!==except)el.remove();});
}
function showSearchSugg(form,q){
  closeSearchSugg();
  q=String(q||'').trim();
  if(q.length<2)return;
  const pool=(DB.products||[]).filter(p=>p.active!==false);
  const found=typeof searchMatchProducts==='function'?searchMatchProducts(q,pool):{list:[]};
  const hits=(found.list||[]).slice(0,6);
  const box=document.createElement('div'); box.className='search-sugg'; box.setAttribute('role','listbox');
  /* Round 15 — lamba search (500 akshar) vaakya tod deta tha: naam
     kata chhota dikhao, aur link+bindu ek saath rakho taaki akela
     "." agli line par na gire. */
  const shown=q.length>24?q.slice(0,24).trimEnd()+'…':q;
  box.innerHTML=hits.length
    ? hits.map(p=>`<a href="#/product/${p.id}" role="option">${pic(p)}<span><b>${esc(p.name)}</b><small>${esc(p.sub||'')}</small></span><span class="ss-price">${money(p.price)}</span></a>`).join('')
      +`<a href="#/shop?q=${encodeURIComponent(q)}" role="option"><span><b>“${esc(shown)}” ke saare result dekho</b></span><span class="ss-price">→</span></a>`
    : `<div class="ss-none">“${esc(shown)}” naam ka plant abhi nahi mila. Spelling thodi badal kar dekho, ya <span style="white-space:nowrap"><a href="#/shop" style="color:var(--green-700);font-weight:700">saare plants dekho</a>.</span></div>`;
  /* Drawer me form gol pill hai — sujhav andar rakhne se poora form gol
     ghaira ban jata tha. Wahan sujhav form ke theek neeche rakho. */
  if(form.closest('.drawer'))form.after(box);
  else form.appendChild(box);
}
document.addEventListener('input',e=>{
  const admF=e.target&&e.target.closest&&e.target.closest('.admin-search');
  if(admF)admF.classList.toggle('has-q',!!String(e.target.value||'').trim());
  const sf=e.target&&e.target.closest&&e.target.closest('form[data-act="search"]');
  if(sf&&e.target.name==='q'){
    clearTimeout(SEARCH_SUGG_TIMER);
    const q=e.target.value;
    SEARCH_SUGG_TIMER=setTimeout(()=>showSearchSugg(sf,q),180);
  }
  if(e.target&&e.target.closest&&e.target.closest('#coForm'))saveCheckoutDraft(document.getElementById('coForm'));
  /* 19 Dec — customer khud City/State badle to us pin ke liye nishan:
     wahi pin dobara type hone par uska badlav na mite, lekin draft
     ka purana galat State (khud na badla ho) pin se theek ho jaye. */
  if(e.target&&['city','state'].includes(e.target.name)&&e.target.closest&&e.target.closest('#coForm,#acForm')){
    const mf=e.target.closest('form'), mp=mf&&mf.querySelector('[name="pin"]');
    if(mf&&mp)mf.dataset[e.target.name==='city'?'pinCityManual':'pinStateManual']=
      String(mp.value||'').replace(/[^0-9]/g,'');
  }
  if(e.target&&e.target.name==='pin'&&e.target.closest('#coForm')){
    const msg=document.getElementById('pinMsg');
    if(msg)msg.innerHTML=String(e.target.value||'').replace(/[^0-9]/g,'').length===6?pinEstimateHTML(e.target.value):'';
    /* 17 Dec — asal pincode type/change hote hi City/State bhar jayein,
       aur bhara hua draft me bhi save ho (refresh par wapas mile) */
    const coF=document.getElementById('coForm');
    if(coF&&typeof autofillPinCityState==='function'&&autofillPinCityState(coF))saveCheckoutDraft(coF);
  }
  if(e.target&&e.target.name==='pin'&&e.target.closest&&e.target.closest('#acForm')&&
     typeof autofillPinCityState==='function')
    autofillPinCityState(document.getElementById('acForm'));
  if(e.target&&['pin','city','state'].includes(e.target.name)&&e.target.closest&&e.target.closest('#coForm')&&
     typeof syncPinCityWarning==='function')syncPinCityWarning();
  if(e.target&&e.target.id==='pinInput'&&e.key==='Enter')e.preventDefault();
  if(e.target&&e.target.id==='cpn'&&CPN_MSG){ CPN_MSG=null; const m=document.getElementById('cpnMsg'); if(m){m.textContent='';m.className='cpn-msg';} e.target.classList.remove('bad'); }
  /* Email badla to purana laal coupon sandesh ("is email se pehla
     order ho chuka hai" / "pehle email likho") chipka na rahe — email
     theek ho chuka ho sakta hai. Coupon code khane me bana rehta hai,
     Apply dobara dabane par naya faisla aayega. */
  if(e.target&&e.target.name==='email'&&e.target.closest&&e.target.closest('#coForm')&&CPN_MSG&&!CPN_MSG.ok){
    CPN_MSG=null; const m=document.getElementById('cpnMsg'); if(m){m.textContent='';m.className='cpn-msg';} }
  /* Round 11 — email badla to lage first-order coupon ki dobara jaanch
     (purana email = coupon hate, total sahi; aakhri kadam par rukawat nahi) */
  if(e.target&&e.target.name==='email'&&e.target.closest&&e.target.closest('#coForm')&&
     typeof scheduleCouponEmailRecheck==='function')scheduleCouponEmailRecheck(); });
document.addEventListener('change',e=>{
  if(e.target&&e.target.closest&&e.target.closest('#shopFilters'))shopFilterPreviewCount();
  /* State dropdown badlav par bhi manual nishan (input har browser me nahi aata) */
  if(e.target&&['city','state'].includes(e.target.name)&&e.target.closest&&e.target.closest('#coForm,#acForm')){
    const mf=e.target.closest('form'), mp=mf&&mf.querySelector('[name="pin"]');
    if(mf&&mp)mf.dataset[e.target.name==='city'?'pinCityManual':'pinStateManual']=
      String(mp.value||'').replace(/[^0-9]/g,'');
  }
  /* Browser autofill/paste se pincode aaye (input event na aaye) to bhi
     City/State bhar jayein — manual badlav wala niyam waisa hi hai */
  if(e.target&&e.target.name==='pin'&&e.target.closest&&e.target.closest('#coForm,#acForm')&&
     typeof autofillPinCityState==='function'){
    const f=e.target.closest('form');
    if(f&&autofillPinCityState(f)&&f.id==='coForm'){
      saveCheckoutDraft(f);
      if(typeof syncPinCityWarning==='function')syncPinCityWarning();
    }
  }
});
/* Dusre tab me cart/wishlist badle to ye tab bhi turant sync ho jaye —
   purana total kabhi na dikhe. */
window.addEventListener('storage',e=>{
  /* Dusre tab me coupon laga/hata to is tab ka total bhi wahi ho */
  if(e.key===CO_DRAFT_KEY){
    const saved=savedCheckoutCoupon();
    const code=saved?saved.code:'';
    if(code===(CO_COUPON||''))return;
    if(saved&&DB.cart.length){
      CO_COUPON=saved.code; CO_COUPON_OBJ=saved;
      CPN_MSG={ok:true,code:saved.code,text:`Coupon “${typeof shortCouponCode==='function'?shortCouponCode(saved.code):saved.code}” dusre tab se lag gaya hai.`};
    }else{
      const gone=CO_COUPON;
      CO_COUPON=''; CO_COUPON_OBJ=null; if(DB)DB.coupon='';
      CPN_MSG=gone?{ok:false,code:gone,text:`Coupon “${typeof shortCouponCode==='function'?shortCouponCode(gone):gone}” dusre tab se hat gaya hai.`}:null;
    }
    refreshCouponSurfaces();
    toast('Basket dusre tab se update ho gaya');
    return;
  }
  if(e.key!==KEY||!e.newValue)return;
  try{
    const other=JSON.parse(e.newValue);
    if(!other)return;
    let changed=false;
    if(JSON.stringify(other.cart)!==JSON.stringify(DB.cart)){DB.cart=Array.isArray(other.cart)?other.cart:[];changed=true;}
    if(JSON.stringify(other.wish)!==JSON.stringify(DB.wish)){DB.wish=Array.isArray(other.wish)?other.wish:[];changed=true;}
    if(!changed)return;
    const onAdmin=location.hash.startsWith('#/csboss');
    if(onAdmin){if(typeof updateCheckoutSummary==='function')updateCheckoutSummary();return;}
    /* Khula basket drawer bhi sync ho — pehle drawer khula hone par
       purana qty/total chipka reh jata tha. Modal khula ho to use
       na todo, sirf checkout summary sahi karo. */
    if(typeof recheckCouponAfterCartChange==='function')recheckCouponAfterCartChange();
    const drawer=document.querySelector('#layer .drawer');
    const basketDrawer=drawer&&(drawer.querySelector('.drawer-h h3')||{}).textContent==='Your Basket';
    if(basketDrawer){paint();openCart();toast('Basket dusre tab se update ho gaya');}
    else if(document.querySelector('#layer .ov')){if(typeof updateCheckoutSummary==='function')updateCheckoutSummary();}
    else{paint();toast('Basket dusre tab se update ho gaya');}
  }catch(err){}
});
window.addEventListener('beforeunload',()=>{
  const f=document.getElementById('coForm'); if(f)saveCheckoutDraft(f);
});
/* ---------- boot ---------- */
normalizeDirectAdminRoute();
migrateLegacyHashRoute();
load(); paint(); API.init(); SB.init();
// Keep merchant data fresh while the admin is open. Inventory updates from new orders
// become visible automatically; no manual page refresh is required.
setInterval(()=>{if(DB.admin&&API.on&&document.visibilityState==='visible')loadInbox(true);},15000);
