/* ---------- back bar ---------- */
function backBar(label,href){
  return `<div style="margin-bottom:14px"><button class="btn btn-line btn-sq btn-sm back-bar-btn" data-act="back" data-href="${esc(href||'#/')}">
    ${ic('back',15)} ${esc(label||'Back')}</button></div>`;
}
/* Galat/purana link: chup-chaap home nahi — saaf sandesh + ghar ka raasta. */
function viewNotFound(){
  return header()+`<div class="wrap sec"><div class="panel empty" style="max-width:560px;margin:0 auto">
    ${ic('search',30)}<h3>Ye page nahi mila</h3>
    <p style="margin:0 0 16px">Shayad link purana hai ya galat likha gaya hai. Ghar se phir shuru karo — plants wahi milenge.</p>
    <a class="btn btn-primary btn-sq" href="#/">${ic('home',15)} Back to home</a>
    <a class="btn btn-line btn-sq" href="#/shop" style="margin-left:8px">Shop plants</a>
  </div></div>`+footer();
}
/* ---------- sitemap ---------- */
function viewSitemap(){
  const s=DB.settings;
  const group=(title,links)=>`<div class="panel" style="margin-bottom:12px">
    <h3 style="font-family:var(--serif);font-size:17px;margin:0 0 8px;font-weight:600">${esc(title)}</h3>
    ${links.map(l=>`<a class="mline" href="${l[1]}">${esc(l[0])}</a>`).join('')}</div>`;
  return header()+`<div class="wrap sec">
    ${backBar('Back','#/')}
    <div class="sec-head"><div><h2>Site Map</h2><p>Every page on ${esc(s.store)}, in one place.</p></div></div>
    <div class="grid grid-3" style="align-items:start">
      <div>
        ${group('Shop',[['All plants & planters','#/shop']].concat(DB.categories.filter(c=>c.active!==false).map(c=>[c.name,'#/shop?cat='+c.id])))}
        ${group('Plants',DB.products.filter(p=>p.active!==false).slice(0,8).map(p=>[p.name,'#/product/'+p.id]).concat([['View all products','#/shop']]))}
      </div>
      <div>
        ${group('Your account',[['Sign in','#/login'],['Create an account','#/signup'],['Your account','#/account'],
          ['Your orders','#/orders'],['Track your order','#/track'],['Wishlist','#/wishlist'],['Basket','#/cart'],['Checkout','#/checkout']])}
        ${group('Plant care blog',DB.blogs.filter(b=>b.active!==false).map(b=>[b.title,'#/blog/'+b.id]).concat([['All articles','#/blog']]))}
      </div>
      <div>
        ${group('Company & policies',DB.pages.filter(p=>p.active!==false).map(p=>[p.title,'#/page/'+p.slug]))}
        ${group('Follow us',[s.instagram?['Instagram',s.instagram]:null,s.facebook?['Facebook',s.facebook]:null,
          s.youtube?['YouTube',s.youtube]:null].filter(Boolean))}
      </div>
    </div></div>`+footer();
}
/* ---------- sitemap.xml for a real domain ---------- */
function sitemapXML(domain){
  const base=String(domain||'').trim().replace(/\/+$/,'');
  const paths=['/','/shop','/cart','/wishlist','/login','/signup','/orders','/account','/blog','/sitemap']
    .concat(DB.categories.filter(c=>c.active!==false).map(c=>'/shop?cat='+c.id))
    .concat(DB.products.filter(p=>p.active!==false).map(p=>'/product/'+p.id))
    .concat(DB.blogs.filter(b=>b.active!==false).map(b=>'/blog/'+b.id))
    .concat(DB.pages.filter(p=>p.active!==false).map(p=>'/page/'+p.slug));
  const d=today();
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map(u=>`  <url>
    <loc>${base}${u}</loc>
    <lastmod>${d}</lastmod>
    <changefreq>weekly</changefreq>
  </url>`).join('\n')}
</urlset>`;
}


/* ================= STOREFRONT ================= */
const NAV_MAIN=[['Home','#/','home'],['Plants','#/shop','plants'],['Planters','#/shop?cat=c4','planters'],
  ['Plant Care','#/blog','care'],['FAQ','#/page/faq','faq'],['Contact','#/page/contact','contact']];
function navOn(key){
  const h=appPath();
  if(key==='home')return h==='/'||h==='';
  if(key==='planters')return h.startsWith('/shop')&&/cat=c4/.test(h);
  if(key==='plants')return (h.startsWith('/shop')&&!/cat=c4/.test(h))||h.startsWith('/product');
  if(key==='care')return h.startsWith('/blog');
  if(key==='faq')return h.startsWith('/page/faq');
  if(key==='contact')return h.startsWith('/page/contact');
  return false;
}
function header(active){
  const s=DB.settings,c=siteContent();
  /* Ticker: ek sandesh poora dikhta hai, ruk kar fade se agla aata hai —
     ghumne wale ticker me FREESHIP aadha kata dikhta tha. */
  const ribbon=(c.ribbon||[]).filter(x=>x&&String(x.text||'').trim());
  const first=ribbon[0];
  const navItems=(c.nav&&c.nav.length)?c.nav:NAV_MAIN.map(n=>({label:n[0],link:n[1],key:n[2]}));
  return `<div class="strip" role="region" aria-label="Offers">
    <div class="strip-one" data-strip>${first?`<span>${ic(first.icon||'leaf',14)} ${first.bold?'<b>'+esc(contentText(first.text))+'</b>':esc(contentText(first.text))}</span>`:''}</div></div>
  <header class="hdr"><div class="wrap hdr-in">
    <button class="icon-btn burger" data-act="menu" aria-label="Open menu">${ic('menu',22)}</button>
    <a class="logo" href="#/"><img src="${src('img:logo')}" alt="${esc(s.store)}" style="height:48px;width:auto;display:block;object-fit:contain"></a>
    <nav class="nav" aria-label="Main">${navItems.map(n=>`<a href="${esc(safeLink(n.link))}" class="${navOn(n.key)?'on':''}" ${navOn(n.key)?'aria-current="page"':''}>${esc(n.label)}</a>`).join('')}</nav>
    <form class="search search-wrap" data-act="search"><span>${ic('search',16)}</span>
      <input name="q" placeholder="Search for plants, planters and more..." aria-label="Search products"></form>
    <div class="icons">
      <button class="icon-btn msearch" data-act="searchOpen" aria-label="Search products">${ic('search',20)}</button>
      ${DB.session?`<a class="usermenu" href="#/account" aria-label="Mera account${DB.session.name?' — '+esc(DB.session.name):''}">${ic('user',17)}<span class="usermenu-initials" aria-hidden="true">${esc(((DB.session.name||DB.session.email||'U').trim().split(/\s+/).map(x=>x[0]).join('').slice(0,2)||'U').toUpperCase())}</span><span class="usermenu-name">${esc((DB.session.name||'').split(' ')[0])}</span></a>`:
        `<a class="icon-btn" href="#/login" aria-label="Sign in">${ic('user',20)}</a>`}
      <a class="icon-btn" href="#/wishlist" aria-label="Wishlist">${ic('heart',20)}${DB.wish.length?`<span class="dot">${DB.wish.length}</span>`:''}</a>
      <button class="icon-btn" data-act="cart" aria-label="Basket">${ic('cart',20)}${cartCount()?`<span class="dot">${cartCount()}</span>`:''}</button>
    </div></div></header>`;
}
/* Ticker chalao: har sandesh ~4.2s poora dikhe, fir fade se agla.
   Reduced-motion par pehla sandesh sthir rehta hai. */
function initTicker(){
  if(window.__stripTimer){clearInterval(window.__stripTimer);window.__stripTimer=null;}
  const box=document.querySelector('[data-strip]'); if(!box)return;
  const c=siteContent(), ribbon=(c.ribbon||[]).filter(x=>x&&String(x.text||'').trim());
  if(ribbon.length<2)return;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  let i=0;
  window.__stripTimer=setInterval(()=>{
    if(!document.contains(box)){clearInterval(window.__stripTimer);window.__stripTimer=null;return;}
    box.classList.add('fading');
    setTimeout(()=>{
      i=(i+1)%ribbon.length;
      const x=ribbon[i];
      box.innerHTML=`<span>${ic(x.icon||'leaf',14)} ${x.bold?'<b>'+esc(contentText(x.text))+'</b>':esc(contentText(x.text))}</span>`;
      box.classList.remove('fading');
    },360);
  },4200);
}
function footer(){
  const s=DB.settings,c=siteContent(),f=c.footer||SITE_CONTENT_DEFAULTS.footer;
  /* Never show a dummy/placeholder contact, even for one paint: if the real
     details have not loaded (or were cleared in Admin), the link is hidden. */
  const phoneOk=s.phone&&!isDummyPhone(s.phone), emailOk=s.email&&!isDummyEmail(s.email),
        addrOk=s.address&&!isDummyAddress(s.address);
  return `<footer class="ft"><div class="wrap">
   <div class="ft-in">
    <div><div class="logo"><img src="${src('img:logo')}" alt="${esc(s.store)}" style="height:42px;width:auto;display:block;object-fit:contain"></div>
      <p style="font-size:12.5px;opacity:.8;max-width:30ch;margin:8px 0 0">${esc(s.tag)}.${addrOk?` Grown at our nursery in ${esc(s.address)}.`:' Grown at our own nursery.'}</p>
      <div class="soc">${s.instagram?`<a href="${esc(safeLink(s.instagram))}" target="_blank" rel="noopener" aria-label="Green Ocean on Instagram">${ic('instagram',16)}</a>`:''}${s.facebook?`<a href="${esc(safeLink(s.facebook))}" target="_blank" rel="noopener" aria-label="Green Ocean on Facebook">${ic('facebook',16)}</a>`:''}${s.youtube?`<a href="${esc(safeLink(s.youtube))}" target="_blank" rel="noopener" aria-label="Green Ocean on YouTube">${ic('youtube',16)}</a>`:''}</div></div>
    <div><h4>Shop</h4>${DB.categories.filter(x=>x.active!==false).map(c=>`<a href="#/shop?cat=${c.id}">${esc(c.name)}</a>`).join('')}</div>
    <div><h4>Company</h4>${(f.company||[]).map(x=>`<a href="${esc(safeLink(x[1]))}">${esc(x[0])}</a>`).join('')}</div>
    <div><h4>Support</h4>${(f.support||[]).map(x=>`<a href="${esc(safeLink(x[1]))}">${esc(x[0])}</a>`).join('')}</div>
    <div><h4>Talk to us</h4>${emailOk?`<a href="mailto:${esc(s.email)}">${esc(s.email)}</a>`:''}${phoneOk?`<a href="tel:${esc(s.phone.replace(/[^0-9+]/g,''))}">${esc(s.phone)}</a><a href="https://wa.me/${esc(waNumber())}" target="_blank" rel="noopener">WhatsApp us</a>`:''}</div>
   </div>
   <div class="ft-bot"><span>${esc(contentText(f.copyright||'© 2026 {store}. All rights reserved.'))}</span><span><a href="#/page/privacy" style="display:inline">Privacy Policy</a> · <a href="#/page/terms" style="display:inline">Terms & Conditions</a> · <a href="#/page/shipping" style="display:inline">Shipping Policy</a> · <a href="#/sitemap" style="display:inline">Site Map</a> · <a class="admin-link" href="#/csboss" aria-label="Store settings" title="Store settings" style="display:inline-flex;vertical-align:-4px">${ic('gear',17)}</a></span></div>
  </div></footer>`;
}
function card(p,opts){
  const w=DB.wish.includes(p.id), d=discount(p), rr=realRating(p);
  const badge=p.badge&&/%|OFF/i.test(p.badge)?(d>0?d+'% OFF':''):p.badge;
  return `<article class="card"><a class="ph" href="#/product/${p.id}">
    ${badge?`<span class="tag ${/OFF|%/.test(badge)?'off':''}">${esc(badge)}</span>`:''}
    ${p.stock<1?'<span class="tag out" style="left:auto;right:8px;top:auto;bottom:8px">Out of stock</span>':''}
    ${pic(p)}</a>
    <button class="wish ${w?'on':''}" data-wish="${p.id}" aria-label="${w?'Saved — tap to remove':'Save'} ${esc(p.name)}" aria-pressed="${w}">${ic('heart',16)}</button>
    <div class="bd">
      <h3><a href="#/product/${p.id}">${esc(p.name)}</a></h3>
      <span class="sub">${esc(p.sub||'')}</span>
      <div class="price"><b>${money(p.price)}</b>${p.mrp>p.price?`<s>${money(p.mrp)}</s>`:''}</div>
      ${rr.n>0?`<div class="stars">${stars(rr.avg)} <span>${rr.avg} (${rr.n} review${rr.n===1?'':'s'})</span></div>`:
        `<div class="stars stars-new"><span>New</span></div>`}
      ${p.stock<1?`<button class="btn btn-line btn-sq btn-sm btn-block" disabled>Out of stock</button>`:
        `<button class="btn btn-primary btn-sq btn-sm btn-block" data-add="${p.id}">Add to Basket</button>`}
      ${opts&&opts.wishRemove?`<button class="btn btn-line btn-sq btn-sm btn-block wish-remove" data-wish="${p.id}">Remove from wishlist</button>`:''}
    </div></article>`;
}
const TRUST=[['heart','Healthy Plants','7-Day Guarantee'],['truck','Pan-India Delivery','Safe & Secure'],
  ['home','Direct from Nursery','Balihari, Dhanbad'],['users','Customer Support','Order & Plant-Care Help']];

function viewHome(){
  const s=DB.settings,c=siteContent(),hc=c.home, live=DB.products.filter(p=>p.active!==false);
  const best=[...live].sort((a,b)=>(Number(!!b.featured)-Number(!!a.featured))||((+a.order||999)-(+b.order||999))).slice(0,5), promo=freeShipPromoCoupon()||homePromoCoupon(), slides=homeHeroSlides();
  const spaces=hc.spaces||SITE_CONTENT_DEFAULTS.home.spaces;
  const revs=DB.reviews.filter(r=>r.status==='Published').slice(0,3);
  return header('home')+`
  <section class="hero"><div class="wrap home-slider" data-home-slider data-index="0">
    <div class="home-slider-stage">
      ${slides.map((sl,idx)=>`<article class="home-slide ${idx===0?'is-active':''}" data-act="heroNext" aria-label="Homepage slide ${idx+1}">
        <img class="home-slide-img" width="979" height="322" src="${esc(src(sl.img))}" alt="${esc(sl.alt)}" ${idx===0?'loading="eager" fetchpriority="high"':'loading="lazy"'} decoding="async">
        <a class="home-slide-cta" href="${esc(safeLink(sl.link))}" aria-label="Open this collection"><span>${esc(({hs1:'Shop Indoor Plants',hs2:'Shop Indoor Plants',hs3:'View Collection',hs4:'Explore Gifts'})[sl.id]||'Shop plants')} →</span></a>
      </article>`).join('')}
    </div>
    <div class="home-slider-nav"><div class="home-dots">${slides.map((_,idx)=>`<button class="home-dot ${idx===0?'is-active':''}" data-act="heroDot" data-i="${idx}" aria-label="Go to slide ${idx+1}"></button>`).join('')}</div></div>
  </div></section>

  <div class="trust"><div class="wrap trust-in">${(hc.trust||TRUST).map(t=>`<div class="trust-i"><span class="cc">${ic(t[0],17)}</span>
    <span><b>${esc(t[1])}</b><small>${esc(t[2])}</small></span></div>`).join('')}</div></div>

  <section class="sec" style="padding-bottom:0"><div class="wrap">
    <div class="loyalty-home-band"><span>${ic('gift',26)}</span>
      <span><b>Loyalty card — har order par ek stamp, 5 stamp par FREE surprise gift</b>
      <small>Har complete order par 1 stamp milta hai. 5 stamp pure hote hi agle order me muft surprise gift (plant ya plant food) jud jayega. ${DB.session?'Aapke stamp Account page par dikhte hain.':'Account banane par stamp apne aap judte rahenge.'}</small></span>
      <a class="btn btn-sq" href="${DB.session?'#/account':'#/signup'}">${DB.session?'Mere stamp dekho':'Free account banao'}</a></div>
  </div></section>

  <section class="sec"><div class="wrap">
    <div class="sec-head"><h2>${esc(hc.categoryTitle)}</h2><a class="link-more" href="#/shop">${esc(hc.categoryMore)} ${ic('arrow',14)}</a></div>
    <div class="cats">${DB.categories.filter(c=>c.active!==false).map(c=>`<a class="cat" href="#/shop?cat=${c.id}"><span class="ring">${pic(c,'','eager')}</span><b>${esc(c.name)}</b></a>`).join('')}</div>
  </div></section>

  <section class="sec" style="padding-top:6px"><div class="wrap">
    <div class="sec-head"><h2>${esc(hc.bestTitle)}</h2><a class="link-more" href="#/shop">${esc(hc.bestMore)} ${ic('arrow',14)}</a></div>
    <div class="grid">${best.map(card).join('')}</div>
  </div></section>

  <section class="sec" style="padding-top:6px"><div class="wrap"><div class="promos">
    <a class="promo-img" href="${esc(safeLink(hc.promoPlantersLink))}" aria-label="Explore planters">${pic({img:'img:ban_planters',art:'planter',name:'Beautiful planters for modern homes'})}</a>
    <a class="promo-img" href="${esc(safeLink(hc.promoCombosLink))}" aria-label="Shop combos">${pic({img:'img:ban_combos',art:'combo',name:'Plant combos'})}</a>
  </div></div></section>

  <section class="sec" style="padding-top:6px"><div class="wrap"><div class="band">
    <div><h2 style="font-family:var(--serif);font-size:26px;margin:0 0 4px;font-weight:600">${esc(hc.selfTitle)}</h2>
      <p style="margin:0;color:var(--muted);font-size:14px">${esc(hc.selfSub)}</p>
      <div class="feats">${(hc.selfFeatures||[]).map(t=>`<div class="feat"><span class="cc">${ic(t[0]||'leaf',18)}</span><b>${esc(t[1])}</b>${t[2]?`<small>${esc(t[2])}</small>`:''}</div>`).join('')}</div>
      <a class="btn btn-primary btn-sq" style="margin-top:16px" href="${esc(safeLink(hc.selfLink))}">${esc(hc.selfCta)} ${ic('arrow',14)}</a></div>
    <div style="border-radius:var(--r);overflow:hidden;background:var(--green-50)">${pic({img:'img:selfwater_plant',art:'planter',name:'Self-watering planter'})}</div>
  </div></div></section>

  <section class="sec" style="padding-top:6px"><div class="wrap">
    <div class="sec-head"><div><h2>${esc(hc.spacesTitle)}</h2><p>${esc(hc.spacesSub)}</p></div></div>
    <div class="spaces">${spaces.map(sp=>`<a class="space" href="${esc(safeLink(sp[2]||'#/shop'))}"><img src="${src('img:'+sp[1])}" alt="${esc(sp[0])}" loading="lazy"><b>${esc(sp[0])}</b></a>`).join('')}</div>
  </div></section>

  <section class="sec" style="padding-top:6px"><div class="wrap">
    <div class="sec-head"><h2>${esc(contentText(hc.whyTitle))}</h2></div>
    <div class="trust-in" style="padding:0">${(hc.why||[]).map(t=>`<div class="trust-i">
      <span class="cc">${ic(t[0],17)}</span><span><b>${esc(t[1])}</b><small>${esc(t[2])}</small></span></div>`).join('')}</div>
  </div></section>

  ${revs.length?`<section class="sec" style="padding-top:6px"><div class="wrap">
    <div class="sec-head"><h2>${esc(hc.reviewsTitle)}</h2><a class="link-more" href="${esc(safeLink(hc.reviewsLink))}">${esc(hc.reviewsLinkText)} ${ic('arrow',14)}</a></div>
    <div class="tcards">${revs.map(r=>`<div class="tcard"><div class="stars">${stars(r.rating)}</div>
      <p style="margin-top:8px">“${esc(r.text)}”</p>
      <div class="who">${r.av?`<img class="av" style="object-fit:cover" src="${src(r.av)}" alt="">`:`<span class="av">${esc(r.name[0])}</span>`}
      <span><b style="font-size:13px">${esc(r.name)}</b><br><small style="color:var(--muted);font-size:11.5px">${esc(r.product)}</small></span></div></div>`).join('')}</div>
  </div></section>`:''}

  <section class="sec" style="padding-top:6px"><div class="wrap"><div class="news">
    <div><h3>${esc(hc.newsletterTitle)}</h3><p>${esc(hc.newsletterSub)}</p>
      <form data-act="subscribe" novalidate style="align-items:flex-start"><span class="field" style="flex:1;margin:0"><input class="inp" style="border-radius:var(--r-pill)" name="email" data-v="email" data-label="Email" placeholder="Enter your email address"></span>
      <button class="btn btn-ghost" style="background:#fff;border-color:#fff">Subscribe</button></form></div>
    <div style="text-align:center"><span class="script" style="color:#fff;font-size:30px;display:inline-block">${esc(hc.newsletterScript).replace(/\n/g,'<br>')}</span></div>
  </div></div></section>`+footer();
}

/* ---------- Shop ---------- */
/* Forgiving search: exact words first, then near-spellings ("mony plant"
   still finds Money Plant) and suggestions when nothing matches. */
function searchEditDist(a,b){
  if(Math.abs(a.length-b.length)>2)return 99;
  const dp=[];for(let i=0;i<=a.length;i++)dp[i]=[i];
  for(let j=0;j<=b.length;j++)dp[0][j]=j;
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)
    dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
  return dp[a.length][b.length];
}
/* Round 17 — Devanagari / aam Hindi naam bhi milein: "मनी प्लांट",
   "गुड़हल", "घृतकुमारी" likhne par wahi plant aaye jo English naam
   se aata hai. Sirf jaane-pehchane naam badle jate hain, andaza nahi. */
const SEARCH_NAME_ALIASES=[
  ['मनी प्लांट','money plant'],['मनीप्लांट','money plant'],['मनी','money'],
  ['स्नेक प्लांट','snake plant'],['सर्प पौधा','snake plant'],['नाग पौधा','snake plant'],
  ['नागफनी','snake plant cactus'],['स्नेक','snake'],
  ['पीस लिली','peace lily'],['पीस','peace'],['लिली','lily'],
  ['एलोवेरा','aloe vera'],['एलो वेरा','aloe vera'],['घृतकुमारी','aloe vera'],['घीक्वार','aloe vera'],
  ['एरेका पाम','areca palm'],['एरिका पाम','areca palm'],['एरेका','areca'],['एरिका','areca'],['पाम','palm'],
  ['हिबिस्कस','hibiscus'],['गुड़हल','hibiscus'],['गुडहल','hibiscus'],
  ['गुलाब','rose gulab'],['तुलसी','tulsi'],['जेड','jade'],['मोगरा','mogra'],
  ['चमेली','jasmine chameli'],['गेंदा','marigold genda'],['मेरीगोल्ड','marigold'],['मैरिगोल्ड','marigold'],
  ['ज़ेड ज़ेड','zz'],['जेडजेड','zz'],['कैक्टस','cactus'],['बांस','bamboo'],['नीम','neem'],
  ['चंपा','champa'],['ऑर्किड','orchid'],['मनी प्लांट','money plant'],
  ['टेराकोटा','terracotta'],['सेल्फ वाटरिंग','self watering'],['पॉटिंग सॉइल','potting soil'],
  ['कॉम्बो','combo'],['गमला','pot planter'],['गमले','pot planter'],['मिट्टी','soil'],
  ['पौधा','plant'],['पौधे','plant'],['पौधों','plant'],['प्लांट','plant'],
  ['ghritkumari','aloe vera'],['gudhal','hibiscus'],['areka','areca'],['erica palm','areca palm'],
  ['mani plant','money plant'],['snek plant','snake plant'],['elovera','aloe vera']];
function searchNormalizeName(text){
  let t=' '+String(text||'').toLowerCase().trim()+' ';
  for(const [from,to] of SEARCH_NAME_ALIASES)t=t.split(from).join(' '+to+' ');
  return t.replace(/\s+/g,' ').trim();
}
function searchMatchProducts(termRaw,pool){
  let term=searchNormalizeName(String(termRaw||'').slice(0,80));
  if(!term)return {list:pool,near:false,suggestions:[]};
  /* Graahak ke aam shabd: "sasta plant", "budget wala", "kam daam" —
     khaali natija nahi, saste plant pehle. Saath me plant ka naam bhi
     ho ("sasta snake plant") to wahi naam dhundho, saste kram me. */
  const cheapWords=['sasta','sasti','saste','budget','cheap','affordable','kam daam','kam price','low price','sasta wala','सस्ता','सस्ती'];
  const cheap=cheapWords.some(w=>(' '+term+' ').includes(' '+w+' ')||term===w);
  if(cheap){
    let rest=' '+term+' ';
    cheapWords.forEach(w=>{rest=rest.split(' '+w+' ').join(' ');});
    rest=rest.replace(/\b(plant|plants|wala|wali|ke|ka|ki|mein|andar|under|below)\b/g,' ').replace(/\s+/g,' ').trim();
    const byPrice=[...pool].sort((a,b)=>(+a.price||0)-(+b.price||0));
    if(!rest)return {list:byPrice,near:false,cheap:true,suggestions:[]};
    const inner=searchMatchProducts(rest,pool);
    if(inner.list.length)return {list:[...inner.list].sort((a,b)=>(+a.price||0)-(+b.price||0)),near:inner.near,cheap:true,suggestions:[]};
    return {list:byPrice,near:false,cheap:true,suggestions:[]};
  }
  const exact=pool.filter(p=>searchNormalizeName(p.name+' '+(p.sub||'')+' '+(p.desc||'')).includes(term));
  if(exact.length)return {list:exact,near:false,suggestions:[]};
  const qwords=term.split(/[^a-z0-9]+/).filter(w=>w.length>2);
  /* Aam shabd ("plant", "pot"...) ko kam vajan: "mony plant" par sirf
     "plant" match wale 5 bekaar plant sujhav me aa jate the. Asli
     pehchan wala shabd (mony~money) hi faisla karega. */
  const SEARCH_GENERIC=['plant','plants','pot','pots','set','combo','the','for','indoor','outdoor'];
  const scored=pool.map(p=>{
    const words=searchNormalizeName(p.name+' '+(p.sub||'')).split(/[^a-z0-9]+/).filter(Boolean);
    let score=0,distinct=0;
    qwords.forEach(q=>{ let best=0;
      words.forEach(w=>{ if(w===q)best=Math.max(best,3);
        else if(Math.min(w.length,q.length)>=3&&(w.startsWith(q)||q.startsWith(w)))best=Math.max(best,2);
        else if(q.length>=4&&w.length>=4&&searchEditDist(q,w)<=1)best=Math.max(best,2);
        else if(q.length>=5&&w.length>=5&&searchEditDist(q,w)<=2)best=Math.max(best,1); });
      if(SEARCH_GENERIC.includes(q))best=Math.min(best,1);
      else distinct=Math.max(distinct,best);
      score+=best; });
    return {p,score,distinct};
  }).filter(x=>x.score>=2&&(x.distinct>=2||qwords.every(q=>SEARCH_GENERIC.includes(q))))
    .sort((a,b)=>b.score-a.score);
  if(scored.length)return {list:scored.map(x=>x.p),near:true,suggestions:[]};
  const sug=pool.filter(p=>p.featured).concat(pool).filter((p,i,a)=>a.indexOf(p)===i).slice(0,5);
  return {list:[],near:false,suggestions:sug};
}
function viewShop(q){
  const params=new URLSearchParams(q||'');
  const catId=params.get('cat')||'', termRaw=params.get('q')||'', term=termRaw.toLowerCase(), sort=params.get('sort')||'pop', max=+(params.get('max')||0), c=cat(catId);
  let list=DB.products.filter(p=>p.active!==false);
  if(sort==='pop')list=[...list].sort((a,b)=>(Number(!!b.featured)-Number(!!a.featured))||((+a.order||999)-(+b.order||999))||(realRating(b).avg-realRating(a).avg));
  if(catId)list=(c&&c.active!==false)?list.filter(p=>p.cat===catId):[];
  const searchRes=term?searchMatchProducts(termRaw,list):null;
  if(searchRes)list=searchRes.list;
  if(max)list=list.filter(p=>p.price<=max);
  if(sort==='low')list=[...list].sort((a,b)=>a.price-b.price);
  if(sort==='high')list=[...list].sort((a,b)=>b.price-a.price);
  if(sort==='rating')list=[...list].sort((a,b)=>realRating(b).avg-realRating(a).avg||realRating(b).n-realRating(a).n);
  const sortMap={pop:'Most popular',low:'Price: Low to High',high:'Price: High to Low',rating:'Top rated'};
  const activeCount=(catId?1:0)+(max?1:0)+(sort!=='pop'?1:0);
  const shopHref=(changes={})=>{
    const p=new URLSearchParams();
    const state={cat:catId,q:termRaw,max:max?String(max):'',sort:sort!=='pop'?sort:''};
    Object.assign(state,changes);
    Object.entries(state).forEach(([k,v])=>{if(v!==''&&v!=null)p.set(k,String(v));});
    const qs=p.toString(); return '#/shop'+(qs?'?'+qs:'');
  };
  const badCat=!!catId&&!(c&&c.active!==false);
  const activeChips=[
    catId&&c&&c.active!==false?`<a class="shop-filter-chip" href="${shopHref({cat:''})}">${esc(c.name)} <span class="x">×</span></a>`:'',
    max?`<a class="shop-filter-chip" href="${shopHref({max:''})}">${money(max)} tak <span class="x">×</span></a>`:'',
    sort!=='pop'?`<a class="shop-filter-chip" href="${shopHref({sort:''})}">${esc(sortMap[sort]||'Sorted')} <span class="x">×</span></a>`:''
  ].filter(Boolean).join('');
  return header(catId==='c4'?'planters':'shop')+`<div class="wrap sec">
    ${backBar('Back to home','#/')}
    <div class="sec-head"><div><h2 class="shop-head-term">${badCat?'Category nahi mili':c&&c.active!==false?esc(c.name):(term?`Results for “${esc(termRaw.slice(0,80))}”`:'All Plants & Planters')}</h2>
      <p>${list.length} item${list.length===1?'':'s'}${c&&c.active!==false?' · '+esc(c.desc):''}${searchRes&&searchRes.cheap?' · saste plant pehle dikha rahe hain':searchRes&&searchRes.near?' · spelling milti-julti hai, ye plants dikha rahe hain':''}</p></div></div>

    <div class="shop-mobile-tools" aria-label="Shop controls">
      <button type="button" class="shop-tool-btn" data-act="openShopFilter" data-panel="filter">
        <span aria-hidden="true">${ic('stack',18)}</span><span>Filter</span>${activeCount?`<span class="tool-badge">${activeCount}</span>`:''}
      </button>
      <button type="button" class="shop-tool-btn" data-act="openShopFilter" data-panel="sort">
        <span aria-hidden="true" style="font-size:18px;line-height:1">↕</span><span>Sort</span><span class="tool-sub">${esc(sortMap[sort]||'Most popular')}</span>
      </button>
    </div>
    ${activeChips?`<div class="shop-active-chips" aria-label="Applied filters">${activeChips}<button class="shop-filter-chip" data-act="clearFilter" type="button" style="background:#fff;color:#6C7972">Clear all</button></div>`:''}

    <div class="shop">
      <aside class="panel filters" id="shopFilters" data-term="${esc(termRaw)}" aria-label="Product filters">
        <div class="filter-sheet-head">
          <span class="filter-handle" aria-hidden="true"></span>
          <div class="filter-sheet-title"><b>Filter &amp; Sort</b><small>Find the right plants faster</small></div>
          <button type="button" class="filter-close" data-act="closeShopFilter" aria-label="Close filters">${ic('x',18)}</button>
        </div>
        <div class="filter-body">
          <div class="fgroup" data-filter-group="category">
            <div class="filter-group-title"><b>Category</b><span>${DB.categories.filter(x=>x.active!==false).length} collections</span></div>
            <div class="filter-options">
              <label class="filter-option"><input type="radio" name="cat" value="" ${!catId?'checked':''}><span class="filter-radio"></span><span>All categories</span></label>
              ${DB.categories.filter(x=>x.active!==false).map(x=>`<label class="filter-option"><input type="radio" name="cat" value="${x.id}" ${catId===x.id?'checked':''}><span class="filter-radio"></span><span>${esc(x.name)}</span></label>`).join('')}
            </div>
          </div>
          <div class="fgroup" data-filter-group="budget">
            <div class="filter-group-title"><b>Budget</b><span>Price range</span></div>
            <div class="filter-options">
              ${[['',"Any price"],['299','₹299 tak'],['499','₹499 tak'],['999','₹999 tak']].map(o=>
                `<label class="filter-option"><input type="radio" name="max" value="${o[0]}" ${String(max||'')===o[0]?'checked':''}><span class="filter-radio"></span><span>${o[1]}</span></label>`).join('')}
            </div>
          </div>
          <div class="fgroup" data-filter-group="sort">
            <div class="filter-group-title"><b>Sort by</b><span>Product order</span></div>
            <div class="filter-options">
              ${[['pop','Most popular'],['low','Price: low to high'],['high','Price: high to low'],['rating','Top rated']].map(o=>
                `<label class="filter-option"><input type="radio" name="sort" value="${o[0]}" ${sort===o[0]?'checked':''}><span class="filter-radio"></span><span>${o[1]}</span></label>`).join('')}
            </div>
          </div>
        </div>
        <div class="filter-sheet-actions">
          <button class="btn btn-line btn-sq btn-block" data-act="clearFilter" type="button">Reset</button>
          <button class="btn btn-primary btn-sq btn-block" data-act="applyFilter" type="button"><span id="shopApplyCount">Show ${list.length} product${list.length===1?'':'s'}</span></button>
        </div>
      </aside>
      <button type="button" class="shop-filter-shade" id="shopFilterShade" data-act="closeShopFilter" aria-label="Close filter panel"></button>
      <div class="shop-products">${list.length?`<div class="grid grid-4">${list.map(card).join('')}</div>`:
        `<div class="empty panel">${ic('search',28)}${badCat
          ?`<h3>Ye category nahi mili</h3><p>Ye category ab uplabdh nahi hai — saare plants yahan dekho:</p>`
          :`<h3>“${esc(termRaw.length>24?termRaw.slice(0,24).trimEnd()+'…':termRaw)}” nahi mila</h3><p>Spelling check karke dobara try karo — ya in mashhoor plants se shuru karo:</p>`}
         ${searchRes&&searchRes.suggestions.length?`<div class="search-suggest">${searchRes.suggestions.map(p=>`<a href="#/product/${p.id}">${esc(p.name)}</a>`).join('')}</div>`:''}
         <p style="margin-top:14px"><button class="btn btn-primary btn-sq" data-act="clearFilter">Saare plants dekho</button></p></div>`}</div>
    </div></div>`+footer();
}

function shopFilterPreviewCount(){
  const f=document.getElementById('shopFilters'), out=document.getElementById('shopApplyCount');
  if(!f||!out)return;
  const pick=n=>{const el=f.querySelector(`input[name="${n}"]:checked`);return el?el.value:'';};
  const catId=pick('cat'), max=+(pick('max')||0), term=(f.dataset.term||'').toLowerCase();
  let list=DB.products.filter(p=>p.active!==false);
  if(catId){const cat=DB.categories.find(x=>x.id===catId);list=(cat&&cat.active!==false)?list.filter(p=>p.cat===catId):[];}
  const searchRes=term?searchMatchProducts(term,list):null;
  if(searchRes)list=searchRes.list;
  if(max)list=list.filter(p=>p.price<=max);
  out.textContent='Show '+list.length+' product'+(list.length===1?'':'s');
}

/* ---------- Product ---------- */
/* ---------- pincode delivery estimate ----------
   No courier API is connected, so this is an honest estimate from the nursery
   (Balihari, Dhanbad 828116), never a promise. The owner can override zones
   and block pincodes from Admin → Website Settings. */
const PIN_ZONES_DEFAULT=[
  {prefix:'828',days:'2–3',label:'Dhanbad & nearby'},
  {prefix:'82',days:'2–4',label:'Jharkhand'},
  {prefix:'83',days:'2–4',label:'Jharkhand'},
  {prefix:'81',days:'3–5',label:'Jharkhand / Bihar border'},
  {prefix:'80',days:'3–5',label:'Bihar'},
  {prefix:'85',days:'3–5',label:'Bihar'},
  {prefix:'70',days:'3–5',label:'Kolkata & West Bengal'},
  {prefix:'71',days:'3–5',label:'West Bengal'},
  {prefix:'72',days:'3–5',label:'West Bengal'},
  {prefix:'73',days:'4–6',label:'North Bengal / Assam side'},
  {prefix:'74',days:'3–5',label:'West Bengal'},
  {prefix:'75',days:'4–6',label:'Odisha'},
  {prefix:'76',days:'4–6',label:'Odisha'},
  {prefix:'77',days:'4–6',label:'Chhattisgarh'},
  {prefix:'78',days:'5–7',label:'Assam & North-East'},
  {prefix:'79',days:'5–7',label:'North-East'}];
function pinZones(){
  const z=DB.settings.pinZones;
  return (Array.isArray(z)&&z.length)?z:PIN_ZONES_DEFAULT;
}
function checkPin(pin){
  /* Sirf India: 6 ank, pehla 1-9. Akshar/videshi format (SW1A, 012345)
     yahi ruk jaye — cart, product, checkout teeno jagah yahi jaanch. */
  pin=String(pin||'').trim();
  if(!/^[1-9][0-9]{5}$/.test(pin))return {ok:false,text:'Enter a valid pincode.'};
  /* Sirf real pincode: asal list me na ho to farzi hai (999999, 111111).
     List load na ho payi ho to format par chhodo — server pakka rokega. */
  const info=(typeof realPinInfo==='function')?realPinInfo(pin):null;
  if(typeof realPinInfo==='function'&&!info)
    return {ok:false,text:'This pincode does not exist. Enter a valid pincode.'};
  const blocked=String(DB.settings.pinBlocked||'').split(/[\s,]+/).map(x=>x.trim()).filter(Boolean);
  if(blocked.some(b=>pin.startsWith(b)))
    return {ok:false,blocked:true,text:`Sorry, delivery is not available to ${pin} yet. Please contact us on WhatsApp at ${DB.settings.phone} and we will try to help.`};
  const zone=[...pinZones()].sort((a,b)=>String(b.prefix).length-String(a.prefix).length)
    .find(z=>pin.startsWith(String(z.prefix)));
  /* Ilaaka list me na ho to din admin settings (pinDaysMin/Max) se —
     code me pakka nahi. Admin badle to product/cart/checkout sab
     jagah apne aap badal jata hai. */
  const dMin=Math.max(1,Math.min(30,+DB.settings.pinDaysMin||4));
  const dMax=Math.max(dMin,Math.min(30,+DB.settings.pinDaysMax||7));
  const days=zone?zone.days:(dMin===dMax?String(dMin):dMin+'–'+dMax);
  /* Asal jila/rajya list se — andaz nahi, data pakka hai tabhi dikhta hai */
  const place=info?`${info.district}, ${info.state}`:(zone&&zone.label?zone.label:'');
  return {ok:true,days,place,text:`Delivery available to ${pin}${place?` · ${place}`:''}. Estimated delivery in ${days} working days after dispatch. The exact date will be confirmed after your order.`};
}
function pinEstimateHTML(pin){
  const r=checkPin(pin);
  return `<span class="${r.ok?'pin-ok':'pin-bad'}">${ic(r.ok?'truck':'pin',14)} ${esc(r.text)}</span>`;
}
/* 16 Dec — cart me delivery pincode: product page par dala pincode
   cart drawer + cart page dono me dikhe (Amazon/Kyari jaisa bharosa),
   Change se badla ja sake, na dala ho to wahi se dalne ka khana mile.
   Guest pin hi taaza chunaav hai; session pin purana saved pata hai. */
function savedPin(){
  const pin=String((DB.guest&&DB.guest.pin)||(DB.session&&DB.session.pin)||'').replace(/[^0-9]/g,'');
  if(!/^[1-9][0-9]{5}$/.test(pin))return '';
  /* Purana saved farzi pincode ab na dikhe, naya asal dalna pade */
  if(typeof isRealPin==='function'&&!isRealPin(pin))return '';
  return pin;
}
function cartPinHTML(ctx,a){
  const pin=savedPin(), r=pin?checkPin(pin):null;
  /* Charge bhi admin settings se: shipFee/freeShipAbove badle to
     ye line aur total dono saath badalte hain. */
  const charge=!a?'':a.ship>0
    ?` · delivery charge ${money(a.ship)} (FREE above ${money(DB.settings.freeShipAbove)})`
    :' · FREE delivery';
  const line=!pin?'':r.ok
    ?`<p class="cart-pin-line">${ic('truck',14)}<span>Delivery to <b>${esc(pin)}</b>${r.place?` · ${esc(r.place)}`:''} · estimated ${esc(r.days)} working days${charge}</span><button type="button" class="cart-pin-change" data-act="cartPinChange" data-ctx="${ctx}">Change</button></p>`
    :`<p class="cart-pin-line cart-pin-warn">${ic('pin',14)}<span>${esc(r.text)}</span><button type="button" class="cart-pin-change" data-act="cartPinChange" data-ctx="${ctx}">Change</button></p>`;
  return `<div class="cart-pin" id="cartPin-${ctx}">${line}
    <div class="cart-pin-edit" id="cartPinEdit-${ctx}"${pin?' hidden':''}>
      <label for="cartPinInput-${ctx}">${ic('pin',14)} ${pin?'New delivery pincode':'Enter your delivery pincode to see the delivery estimate'}</label>
      <div class="pin-check-row">
        <input class="inp" id="cartPinInput-${ctx}" inputmode="numeric" maxlength="6" placeholder="e.g. 828116" value="${esc(pin)}" aria-label="Delivery pincode">
        <button type="button" class="btn btn-line btn-sq" data-act="cartPinCheck" data-ctx="${ctx}">Check</button>
      </div>
      <div id="cartPinMsg-${ctx}" class="pin-msg" role="status"></div>
    </div></div>`;
}
/* Round 12 — pin-sheher mel jaanch: mashhoor pin prefix ka sheher
   pakka pata ho aur likha sheher usse alag ho to saaf chetaavni,
   lekin order rukta nahi (sheher ke aas-paas ke pin bhi hote hain).
   Sirf wahi prefix jahan sheher pakka hai — andaza kabhi nahi. */
const PIN_CITY={'828':['Dhanbad'],'827':['Bokaro'],'831':['Jamshedpur'],'834':['Ranchi'],
 '800':['Patna'],'110':['Delhi','New Delhi'],'400':['Mumbai'],'560':['Bengaluru','Bangalore'],
 '600':['Chennai'],'700':['Kolkata'],'500':['Hyderabad'],'411':['Pune'],'302':['Jaipur'],
 '226':['Lucknow'],'208':['Kanpur'],'201':['Noida','Ghaziabad'],'122':['Gurgaon','Gurugram'],
 '160':['Chandigarh'],'380':['Ahmedabad'],'682':['Kochi','Cochin'],'641':['Coimbatore'],
 '462':['Bhopal'],'452':['Indore'],'440':['Nagpur'],'395':['Surat'],'390':['Vadodara','Baroda'],
 '751':['Bhubaneswar'],'781':['Guwahati'],'695':['Thiruvananthapuram','Trivandrum']};
function pinCityWarning(pin,city){
  const p=String(pin||'').replace(/[^0-9]/g,''), c=String(city||'').trim();
  if(!/^[1-9][0-9]{5}$/.test(p)||c.length<2)return '';
  const want=PIN_CITY[p.slice(0,3)]; if(!want)return '';
  const norm=x=>x.toLowerCase().replace(/[^a-z]/g,'');
  if(want.some(w=>norm(w)===norm(c)))return '';
  /* 17 Dec — pincode se apne aap bhara jila (Mumbai Suburban, East
     Singhbhum) chetaavni na de; chetaavni sirf asal mel-na-khane par. */
  const info=(typeof realPinInfo==='function')?realPinInfo(p):null;
  if(info&&norm(pinCityName(info.district))===norm(c))return '';
  return `⚠ Pincode ${p} ${want[0]} ka lagta hai, lekin sheher “${c}” likha hai — ek baar check kar lo. Galat ho to theek kar do; order isse rukega nahi.`;
}
function syncPinCityWarning(){
  const f=document.getElementById('coForm'); if(!f)return '';
  const pin=f.querySelector('[name="pin"]'), city=f.querySelector('[name="city"]');
  const msg=document.getElementById('pinMsg'); if(!pin||!city||!msg)return '';
  const warn=pinCityWarning(pin.value,city.value);
  let el=document.getElementById('pinCityWarn');
  if(warn){
    if(!el){el=document.createElement('div');el.id='pinCityWarn';el.className='pin-city-warn';el.setAttribute('role','status');msg.after(el);}
    el.textContent=warn;
  }else if(el)el.remove();
  return warn;
}
/* 17 Dec — checkout me pincode asal ho to City/State apne aap bhar
   jayein (jila = city, rajya = state), customer ko khud na bharna
   pade. Jila naam saaf karke: "Bengaluru (Urban)" -> "Bengaluru",
   "North 24 Parganas" -> "North Parganas" — bhara naam city jaanch
   (akshar/space/./-) me kabhi na atke. Customer badal sakta hai. */
function pinCityName(district){
  const c=String(district||'').replace(/\([^)]*\)/g,' ').replace(/&/g,' and ')
    .replace(/[^A-Za-z .-]/g,' ').replace(/\s+/g,' ')
    .replace(/\s+([.-])/g,'$1').trim().replace(/^[.-]+|[.-]+$/g,'').trim();
  return (c||String(district||'').trim()).slice(0,60);
}
/* Asal pincode -> {city,state}; farzi/adhoora -> null (kuch na bharo,
   "This pincode does not exist..." sandesh jaisa hai waisa rahe). */
function pinCityState(pin){
  const p=String(pin||'').replace(/[^0-9]/g,'');
  if(typeof realPinInfo!=='function')return null;
  const info=realPinInfo(p); if(!info)return null;
  const state=(typeof INDIAN_STATES!=='undefined'&&INDIAN_STATES.includes(info.state))?info.state:'';
  return {city:pinCityName(info.district),state};
}
/* Form ke city/state pincode se bharo.
   - initialOnly (page khulte/draft restore par): sirf KHALI khane
     bharo — customer ka pehle likha sheher/state kabhi na mite.
   - pin type/badlane par (19 Dec sudhaar): pin naya ho to dono
     dobara bharo. Wahi pin dobara type ho tab bhi khali City
     bharo aur purana galat State theek karo — pehle same-pin par
     poora ruk jata tha, isliye draft ka purana State chipka rehta
     tha. Customer ne is baithak me khud City/State badla ho
     (router-events dataset me nishan lagata hai) to wahi bachega;
     bhara hua alag sheher (apna ilaaka) bhi nahi mitta.
   State khana na ho (account form) to sirf city bharta hai. */
function autofillPinCityState(form,initialOnly){
  if(!form||typeof pinCityState!=='function')return false;
  const pinEl=form.querySelector('[name="pin"]'); if(!pinEl)return false;
  const pin=String(pinEl.value||'').replace(/[^0-9]/g,'');
  const cs=pinCityState(pin); if(!cs)return false;
  const ds=form.dataset||{};
  const samePin=ds.pinAutofill===pin;
  const cityEl=form.querySelector('[name="city"]'), stateEl=form.querySelector('[name="state"]');
  let changed=false;
  /* City khali karna manual badlav nahi hai — khali khana pin dobara
     type hone par bharna chahiye (19 Dec live test me khali City
     chipka reh gaya tha). Bhara hua apna sheher hi bachega. */
  const cityManual=ds.pinCityManual===pin&&!!String(cityEl&&cityEl.value||'').trim(),
        stateManual=ds.pinStateManual===pin;
  if(cityEl&&cs.city&&cityEl.value!==cs.city&&!cityManual&&
     (initialOnly?!String(cityEl.value||'').trim()
       :(!samePin||!String(cityEl.value||'').trim()||cityEl.value===ds.pinAutofillCity))){
    cityEl.value=cs.city; changed=true;
  }
  if(stateEl&&cs.state&&stateEl.value!==cs.state&&!stateManual&&
     (initialOnly?!String(stateEl.value||'').trim():true)){
    stateEl.value=cs.state; changed=true;
  }
  if(form.dataset){
    form.dataset.pinAutofill=pin;
    if(cityEl)form.dataset.pinAutofillCity=cityEl.value;
    if(stateEl)form.dataset.pinAutofillState=stateEl.value;
  }
  /* Bhara khana purani laal galti ke saath na dikhe */
  [cityEl,stateEl].forEach(el=>{
    if(el&&el.classList&&el.classList.contains('bad')&&typeof markField==='function')markField(el);
  });
  return changed;
}
/* Round 14 — care chips Hinglish me dikhao. Sirf dikhane ka roop
   badalta hai, admin ki asal value/store data waisa hi rehta hai.
   Jaane-pehchane English mulya Hinglish me, anjaani value jaisi hai
   waisi hi dikhegi (jhootha anuvaad nahi). */
function careChipHi(v){
  const t=String(v||'').trim(); if(!t||t==='—')return t;
  const map=[
    [/^twice a week, keep (lightly|soil lightly) moist$/i,'Hafte me do baar, mitti halki nam rakho'],
    [/^twice a week, when top soil is dry$/i,'Hafte me do baar, upar ki mitti sookhi ho tab'],
    [/^twice a week$/i,'Hafte me do baar'],[/^once a week$/i,'Hafte me ek baar'],
    [/^weekly$/i,'Hafte me ek baar'],[/^daily in summer, when top soil is dry$/i,'Garmi me roz, upar ki mitti sookhi ho tab'],
    [/^daily in summer$/i,'Garmi me roz'],[/^daily$/i,'Roz'],
    [/^refill reservoir weekly$/i,'Reservoir hafte me ek baar bharo'],
    [/^every ([0-9]+[–-][0-9]+) days, when soil is dry$/i,'Har $1 din me, mitti sookhi ho tab'],
    [/^every ([0-9]+) days, when soil is dry$/i,'Har $1 din me, mitti sookhi ho tab'],
    [/^every ([0-9]+[–-][0-9]+) days$/i,'Har $1 din me'],
    [/^every ([0-9]+) days$/i,'Har $1 din me'],
    [/^water every ([0-9]+[–-][0-9]+) weeks, when soil is dry$/i,'Har $1 hafte me paani do, mitti sookhi ho tab'],
    [/^water only when soil is fully dry; avoid wetting the rosette$/i,'Mitti poori sookh jaye tabhi paani do, patto ke beech paani na jaye'],
    [/^water sparingly,? only when soil is fully dry$/i,'Kam paani do, mitti poori sookh jaye tabhi'],
    [/^water when the top soil feels dry — keep lightly moist, never soggy$/i,'Upar ki mitti sookhi lage tab paani do — halki nam rakho, keechad na bane'],
    [/^water when top soil is dry$/i,'Upar ki mitti sookhi ho tab paani do'],
    [/^bright indirect light \(morning sun is fine\)$/i,'Tez lekin seedhi-nahi roshni (subah ki halki dhoop chalegi)'],
    [/^bright indirect( light)?$/i,'Tez lekin seedhi-nahi roshni'],
    [/^indirect sunlight$/i,'Seedhi-nahi dhoop wali roshni'],
    [/^indirect$/i,'Seedhi-nahi roshni'],
    [/^low to bright indirect( light)?$/i,'Kam se tez seedhi-nahi roshni'],
    [/^low light fine$/i,'Kam roshni me bhi chalega'],
    [/^bright light with some morning sun$/i,'Tez roshni, subah ki kuch dhoop ke saath'],
    [/^bright light, some direct sun$/i,'Tez roshni, kuch seedhi dhoop bhi chalegi'],
    [/^bright light$/i,'Tez roshni'],
    [/^bright direct sun \(4–6 hours\)$/i,'Tez seedhi dhoop (4–6 ghante)'],
    [/^bright direct sun$/i,'Tez seedhi dhoop'],
    [/^full sun to bright light$/i,'Poori dhoop se tez roshni tak'],
    [/^full sun$/i,'Poori dhoop'],
    [/^shade to indirect( light)?$/i,'Chhaon se seedhi-nahi roshni tak'],
    [/^keep away from pets$/i,'Pets se door rakho'],
    [/^pet friendly$/i,'Pets ke liye surakshit'],
    [/^pet safe in small doses$/i,'Thodi matra me pets ke liye surakshit'],
    [/^mildly toxic if chewed$/i,'Chabaya jaye to halka zehreela ho sakta hai']
  ];
  for(const [re,to] of map)if(re.test(t))return t.replace(re,to);
  return t;
}
function viewProduct(id){
  const p=prod(id);
  /* Round 12 — band product seedha link se bhi nahi khulega: naam/
     keemat/stock kuch nahi, saaf "moved" page. Admin signed-in ho to
     preview dikhe, upar saaf patti ke saath ki ye band hai. */
  if(!p||(p.active===false&&!DB.admin))return header()+`<div class="wrap sec empty panel"><h3>That plant has moved</h3><p>Ye plant ab uplabdh nahi hai. Dusre plants yahan dekho:</p><a class="btn btn-primary btn-sq" href="#/shop">Back to shop</a></div>`+footer();
  const w=DB.wish.includes(p.id), related=DB.products.filter(x=>x.cat===p.cat&&x.id!==p.id&&x.active!==false).slice(0,4);
  const revs=DB.reviews.filter(r=>r.product===p.name&&r.status==='Published');
  return header('shop')+`<div class="wrap sec">
   ${p.active===false?`<p class="hinglish-help" role="status">⚠ Ye product band (hidden) hai — sirf admin preview me dikh raha hai, customer ko nahi dikhega.</p>`:''}
   ${backBar('Back to shop','#/shop')}
   <div class="crumbs" style="font-size:12.5px;color:var(--muted);margin-bottom:14px"><a href="#/">Home</a> › <a href="#/shop">Shop</a> › <a href="#/shop?cat=${p.cat}">${esc(((cat(p.cat)&&cat(p.cat).active!==false)?cat(p.cat):{}).name||'')}</a> › ${esc(p.name)}</div>
   <div class="pdp">
    <div class="big">${pic(p,'pdp-main-img','eager')}</div>
    <div>
      <div class="stars">${(()=>{const rr=realRating(p);return rr.n>0?`${stars(rr.avg)} <span>${rr.avg} · ${rr.n} review${rr.n===1?'':'s'}</span>`:'<span class="stars-new-pill">New</span>';})()}</div>
      <h1>${esc(p.name)}</h1>
      <p style="color:var(--muted);margin:0 0 10px">${esc(p.sub||'')}</p>
      <div class="price" style="font-size:20px"><b style="font-size:26px">${money(p.price)}</b>${p.mrp>p.price?`<s>${money(p.mrp)}</s><span class="pill green">${discount(p)}% off</span>`:''}</div>
      <p style="font-size:11.5px;color:var(--muted);margin:4px 0 0">Inclusive of all taxes · Free delivery</p>
      <p class="hinglish-help">${ic('truck',13)} Delivery bilkul FREE hai — daam me shamil hai, alag se koi charge nahi. COD bhi hai.</p>
      <p style="margin:14px 0 0;max-width:52ch">${esc(p.desc)}</p>
      ${(()=>{const specs=[['Pot ka size',p.potSize],['Plant ki unchai',p.plantHeight],['Box me kya milega',p.inBox]].filter(x=>String(x[1]||'').trim());
        return specs.length?`<dl class="pdp-specs">${specs.map(x=>`<div><dt>${esc(x[0])}</dt><dd>${esc(String(x[1]).trim())}</dd></div>`).join('')}</dl>`:'';})()}
      <div class="chips">
        <span class="chip">${ic('sun',14)} ${esc(careChipHi(p.care.light))}</span>
        <span class="chip">${ic('drop',14)} ${esc(careChipHi(p.care.water))}</span>
        <span class="chip">${ic('heart',14)} ${esc(careChipHi(p.care.pet))}</span></div>
      <p style="font-size:13px;color:${p.stock>0?'#1F7A4D':'var(--red)'};font-weight:600">${p.stock>0?`In stock · ${p.stock} left`:'Out of stock'}</p>
      <div class="pin-check">
        <label for="pinInput">${ic('pin',14)} Check delivery to your pincode</label>
        <div class="pin-check-row">
          <input class="inp" id="pinInput" inputmode="numeric" maxlength="6" placeholder="e.g. 828116" value="${esc(savedPin())}" aria-label="Delivery pincode">
          <button type="button" class="btn btn-line btn-sq" data-act="pinCheck">Check</button>
        </div>
        <div id="pinMsg" class="pin-msg" role="status">${savedPin()?pinEstimateHTML(savedPin()):''}</div>
      </div>
      <div class="pdp-qty-row"><span id="pdpQtyLabel">Quantity</span>
        <span class="qty pdp-qty" role="group" aria-labelledby="pdpQtyLabel">
          <button type="button" data-act="pdpQty" data-d="-1" aria-label="Ek kam karo" ${p.stock<1?'disabled':''}>−</button>
          <span id="pdpQty" data-id="${p.id}" data-max="${Math.max(1,p.stock)}" aria-live="polite">1</span>
          <button type="button" data-act="pdpQty" data-d="1" aria-label="Ek aur badhao" ${p.stock<1?'disabled':''}>+</button>
        </span></div>
      <div class="pdp-actions" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">
        <button class="btn btn-primary btn-lg" data-add="${p.id}" ${p.stock<1?'disabled':''}>${ic('cart',16)} Add to Basket</button>
        <button class="btn btn-ghost btn-lg" data-buy="${p.id}" ${p.stock<1?'disabled':''}>Buy now</button>
        <button class="btn btn-line btn-lg ${w?'pdp-save-on':''}" data-wish="${p.id}" aria-pressed="${w}">${ic('heart',16)} ${w?'Saved ✓':'Save'}</button></div>
      <div class="pdp-trust-grid" aria-label="Why shop with Green Ocean">
        <div class="pdp-trust-item"><span class="ti">${ic('shield',16)}</span><span><b>7-Day Healthy Plant Guarantee</b><small>Covered if your plant arrives unhealthy or damaged</small></span></div>
        <div class="pdp-trust-item"><span class="ti">${ic('truck',16)}</span><span><b>Plant-safe Pan-India Delivery</b><small>Typical delivery in 2–7 working days</small></span></div>
        <div class="pdp-trust-item"><span class="ti">${ic('home',16)}</span><span><b>Direct from our Nursery</b><small>Nursery-fresh plants from Balihari, Dhanbad</small></span></div>
        <div class="pdp-trust-item"><span class="ti">${ic('card',16)}</span><span><b>Secure checkout</b><small>UPI, cards and cash on delivery where enabled</small></span></div>
      </div>
    </div></div>

   <div class="sec"><div class="sec-head"><h2>Customer reviews</h2>
     <button class="btn btn-line btn-sq btn-sm" data-act="writeReview" data-p="${esc(p.name)}">Write a review</button></div>
     ${revs.length?`<div class="review-grid">${revs.map(r=>`<article class="review-card">
       <div class="review-card-head"><div class="review-buyer"><span class="review-avatar">${esc(String(r.name||'G').split(/\s+/).map(x=>x[0]||'').join('').slice(0,2).toUpperCase())}</span><span><b>${esc(r.name)}</b><small>Customer review · ${esc(r.date)}</small></span></div><div class="stars">${stars(r.rating)}</div></div>
       ${r.photo?`<img class="review-photo" src="${esc(r.photo)}" alt="Customer photo for ${esc(p.name)}" loading="lazy" decoding="async">`:''}
       <p class="review-copy">${esc(r.text)}</p></article>`).join('')}</div>`:
       `<div class="panel empty review-empty">${ic('star',18)}<h3>No reviews yet</h3><p>Be the first to tell others how it arrived.</p></div>`}</div>

   ${related.length?`<div class="sec" style="padding-top:0"><div class="sec-head"><h2>Goes well with</h2></div>
     <div class="grid grid-4">${related.map(card).join('')}</div></div>`:''}
  </div>`+footer();
}


/* ---------- Cart drawer ---------- */
function cartLines(){
  if(!DB.cart.length)return `<div class="empty">${ic('cart',30)}<h3>Your basket is empty</h3>
    <p>Pick a plant and it will show up here.</p><a class="btn btn-primary btn-sq" href="#/shop" data-close="1">Browse plants</a></div>`;
  return DB.cart.map(l=>{const p=prod(l.id); if(!p)return'';
    return `<div class="crow">${pic(p,'thumb')}
      <div style="flex:1;min-width:0"><a href="#/product/${p.id}" data-close="1"><b style="font-size:13.5px">${esc(p.name)}</b></a>
        <div style="font-size:12px;color:var(--muted)">${money(p.price)} each</div>
        <div style="display:flex;align-items:center;gap:10px;margin-top:6px">
          <span class="qty"><button data-qty="${p.id}" data-d="-1" aria-label="Less">−</button><span>${l.qty}</span>
          <button data-qty="${p.id}" data-d="1" aria-label="More">+</button></span>
          <button class="btn btn-sm" style="color:var(--red);padding:4px 6px" data-rm="${p.id}">Remove</button></div></div>
      <b style="font-size:14px">${money(p.price*l.qty)}</b></div>`;}).join('');
}
function freeShipNoteHTML(sub){
  const goal=Number(DB.settings.freeShipAbove||0);
  if(!(goal>0)||sub<=0)return '';
  if(sub>=goal)return `<p class="freeship-note done">${ic('truck',14)} Is order par delivery bilkul FREE hai.</p>`;
  const pct=Math.max(4,Math.min(100,Math.round(sub/goal*100)));
  return `<div class="freeship-note"><p>${ic('truck',14)} Sirf <b>${money(goal-sub)}</b> aur jodo, delivery FREE ho jayegi</p><span class="freeship-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${sub}" aria-label="Progress to free delivery"><i style="width:${pct}%"></i></span></div>`;
}
function freeshipHintHTML(){
  const k=typeof freeShipPromoCoupon==='function'?freeShipPromoCoupon():null;
  if(!k||CO_COUPON)return ''; /* ek order par ek hi coupon — laga ho to hint uljhan hai */
  /* Delivery pehle se FREE hai (bada cart) to FREESHIP hint ulta padta
     tha — "free ho jayegi" jabki pehle se free hai. */
  if(cartSubtotal()>=Number(DB.settings.freeShipAbove||0)||!(+DB.settings.shipFee>0))return '';
  return `<p class="hinglish-help">${ic('tag',13)} Pehla order hai? Checkout par code <b>FREESHIP</b> lagao — delivery bilkul free ho jayegi.</p>`;
}
/* Cart/drawer/checkout — har jagah ek hi total. Coupon laga hai to
   discount yahan bhi dikhe, total checkout se alag na lage. */
function cartAmounts(){
  const sub=cartSubtotal();
  if(DB.cart.length&&typeof CO_COUPON!=='undefined'&&CO_COUPON&&typeof checkoutAmounts==='function')
    return checkoutAmounts();
  const ship=0; /* delivery daam me shamil */
  return {sub,c:null,off:0,ship,total:sub+ship};
}
/* Round 11 — coupon ka laal message sirf checkout summary ke coupon
   box ke paas rahega. Basket drawer/cart me coupon box hai hi nahi,
   wahan ye message leak hokar uljhan karta tha — isliye drawer/cart
   me ye ab dikhta hi nahi (toast + checkout box me wajah saaf hai). */
function couponMsgHTML(){
  return '';
}
function couponLineHTML(a){
  if(!a.c||!(a.off||a.c.type==='ship'))return '';
  return `<div class="sumrow"><span>Coupon discount (${esc(a.c.code)})</span><b class="checkout-saving">${a.off?'− '+money(a.off):'Delivery FREE'}</b></div>`;
}
function openCart(){
  const a=cartAmounts(), sub=a.sub, ship=a.ship;
  openDrawer('Your Basket',cartLines(),DB.cart.length?`
    ${cartPinHTML('drawer',a)}
    ${a.c&&a.c.type==='ship'?'':freeShipNoteHTML(sub)}${freeshipHintHTML()}
    <div class="sumrow"><span>Subtotal</span><b>${money(sub)}</b></div>
    ${couponLineHTML(a)}
    <div class="sumrow"><span>Delivery</span><b>${ship?money(ship):'Free'}</b></div>
    <div class="sumrow total"><span>Total</span><span>${money(a.total)}</span></div>
    <a class="btn btn-primary btn-sq btn-block" href="#/checkout" data-close="1" style="margin-top:10px">Checkout ${ic('arrow',15)}</a>
    <a class="btn btn-line btn-sq btn-block" href="#/cart" data-close="1" style="margin-top:8px">View full basket</a>`:'');
}
function viewCart(){
  const a=cartAmounts(), sub=a.sub, ship=a.ship;
  document.body.classList.toggle('has-cart-bar',!!DB.cart.length);
  return header()+`<div class="wrap sec">${backBar('Keep shopping','#/shop')}<div class="sec-head"><h2>Your Basket</h2></div>
    <div class="cart-layout">
      <div class="panel">${cartLines()}
        ${DB.cart.length?`<p class="hinglish-help">Delivery bilkul FREE hai — daam me shamil hai. Checkout par koi chhupa charge nahi aayega.</p>`:''}</div>
      ${DB.cart.length?`<aside class="panel cart-summary"><h3 style="font-family:var(--serif);margin:0 0 10px;font-size:18px">Order summary</h3>
        <div class="sumrow"><span>Subtotal</span><b>${money(sub)}</b></div>
        ${couponLineHTML(a)}
        <div class="sumrow"><span>Delivery</span><b>${ship?money(ship):'Free'}</b></div>
        ${cartPinHTML('page',a)}
        ${a.c&&a.c.type==='ship'?'':freeShipNoteHTML(sub)}${freeshipHintHTML()}
        <div class="sumrow total"><span>Total</span><span>${money(a.total)}</span></div>
        <a class="btn btn-primary btn-sq btn-block" href="#/checkout" style="margin-top:12px">Checkout ${ic('arrow',15)}</a>
        <p class="hinglish-help">COD (Cash on Delivery) bhi available hai — paisa plant milne par do.</p></aside>`:'<div></div>'}
    </div>
    ${DB.cart.length?`<div class="cart-sticky-bar"><span class="cs-total"><small>Total (delivery samet)</small><b>${money(a.total)}</b></span>
      <a class="btn btn-primary btn-sq" href="#/checkout">Checkout ${ic('arrow',15)}</a></div>`:''}
    </div>`+footer();
}
function viewWishlist(){
  const items=DB.wish.map(prod).filter(p=>p&&p.active!==false);
  return header()+`<div class="wrap sec">${backBar('Back to shop','#/shop')}<div class="sec-head"><h2>Wishlist</h2><p>${items.length} saved</p></div>
   ${DB.session?`<p class="hinglish-help" style="margin:0 0 12px">Ye wishlist aapke account me saved hai — dusre phone par sign in karte hi wahi list dikhegi.</p>`
     :`<p class="hinglish-help" style="margin:0 0 12px">Abhi ye wishlist sirf is phone/browser me saved hai. <a href="#/login" style="font-weight:700;color:var(--green-700)">Sign in</a> karne par ye aapke account me chali jayegi aur dusre phone par bhi dikhegi.</p>`}
   ${items.length?`<div class="grid grid-4">${items.map(p=>card(p,{wishRemove:true})).join('')}</div>`:
   `<div class="panel empty">${ic('heart',30)}<h3>Nothing saved yet</h3><p>Tap the heart on any plant to keep it here.</p>
    <a class="btn btn-primary btn-sq" href="#/shop">Find something green</a></div>`}</div>`+footer();
}

/* ---------- Checkout ---------- */
function checkoutFirstPay(s){ return s.razorpayEnabled?'rp':s.cashfreeEnabled?'cf':'cod'; }
function checkoutPayButtonLabel(method,total){
  if(method==='cod'&&DB.settings.orderMode==='whatsapp')return `${ic('phone',16)} WhatsApp par order bhejo · ${money(total)}`;
  if(method==='rp')return `${ic('phone',16)} Pay ${money(total)} with Razorpay`;
  if(method==='cf')return `${ic('phone',16)} Pay ${money(total)} with Cashfree`;
  return `Place order · ${money(total)}`;
}
function checkoutPayMicrocopy(method){
  /* Round 13 — Hindi graahak ko saaf: button dabane se kya hoga */
  if(method==='cod'&&DB.settings.orderMode==='whatsapp')return 'Button dabate hi WhatsApp khulega, order wahan taiyaar milega — wahan Send dabate hi order hum tak pahunchega. Paisa plant milne par dena hai (COD).';
  if(method==='cod')return 'Order website par hi ho jayega — paisa plant milne par dena hai (COD).';
  if(method==='rp'||method==='cf')return 'A secure payment window will open. Your order is placed only after payment is confirmed.';
  return 'You can review the order once more in your confirmation page.';
}
function viewCheckout(){
  if(!DB.cart.length)return header()+`<div class="wrap sec panel empty">${ic('cart',30)}<h3>Your basket is empty</h3>
    <a class="btn btn-primary btn-sq" href="#/shop">Browse plants</a></div>`+footer();
  /* Guest checkout: no account needed. Signed-in customers keep the same flow
     with their saved details; guests just fill name, mobile, email, address. */
  const draft=(typeof loadCheckoutDraft==='function')?loadCheckoutDraft():null;
  /* Round 12 — payment chunav + gift note draft se wapas: refresh/
     Back/Forward par COD chuna hua COD hi rahe, Razorpay default
     chup-chaap wapas na aaye. Band payment method draft me ho to
     default par jao (wo method ab hai hi nahi). */
  const draftPay=draft&&['Razorpay','Cashfree','COD'].includes(draft.pay)?draft.pay:'';
  const payEnabled={Razorpay:!!DB.settings.razorpayEnabled,Cashfree:!!DB.settings.cashfreeEnabled,COD:!!DB.settings.codEnabled};
  const selPay=draftPay&&payEnabled[draftPay]?draftPay:'';
  const selMethod=selPay?{Razorpay:'rp',Cashfree:'cf',COD:'cod'}[selPay]:checkoutFirstPay(DB.settings);
  const u=Object.assign({},DB.guest||{},draft||{},DB.session||{}), a=checkoutAmounts(), s=DB.settings;
  if(draft&&!DB.session)Object.assign(u,draft);
  /* Cart/product page par chuna delivery pincode checkout me pehle
     se bhara mile — draft me pin na ho ya khali ho tab bhi. */
  if(!/^[1-9][0-9]{5}$/.test(String(u.pin||'').trim())&&savedPin())u.pin=savedPin();
  /* 17 Dec — pincode pehle se bhara ho to City/State bhi bhare milein.
     Sirf khali khane: draft/session me customer ka likha sheher ya
     state ho to wahi rahega, upar nahi likha jayega. */
  const coPinCS=(typeof pinCityState==='function')?pinCityState(u.pin):null;
  if(coPinCS){
    if(!String(u.city||'').trim())u.city=coPinCS.city;
    if(!String(u.state||'').trim()&&coPinCS.state)u.state=coPinCS.state;
  }
  const itemRows=DB.cart.map(l=>{const p=prod(l.id);return p?`<div class="checkout-item"><span class="checkout-item-img">${pic(p,'thumb')}</span><span class="checkout-item-copy"><b>${esc(p.name)}</b><small>${esc(p.sub||'Nursery fresh')}</small><span>Qty ${l.qty}</span></span><b>${money(p.price*l.qty)}</b></div>`:''}).join('');
  return header()+`<main class="checkout-page"><div class="wrap checkout-flow">
    <div class="checkout-topline"><a href="#/cart" class="checkout-back-link">${ic('back',15)} Back to basket</a><span>${ic('lock',13)} Secure checkout</span></div>
    ${DB.session?'':`<div class="checkout-guest-note">${ic('user',15)}<span>Guest ki tarah order kar rahe ho — account ki zaroorat nahi. Order ke baad hum email par ek free account bhej denge, taaki tumhare order kabhi khoyein na. Account pehle se hai? <a href="#/login">Sign in</a> karo — checkout jaldi hoga aur purane order bhi dikhenge.</span></div>`}
    <div class="checkout-progress" aria-label="Checkout progress">
      ${[['1','Basket','cart'],['2','Address','pin'],['3','Summary','doc'],['4','Payment','wallet']].map((x,i)=>`<div class="checkout-step ${CO_STEP===i+1?'active':''} ${CO_STEP>i+1?'done':''}" data-co-step="${i+1}"><span class="checkout-step-dot">${CO_STEP>i+1?ic('check',13):x[0]}</span><span><b>${x[1]}</b><small>${i===0?'Review items':i===1?'Delivery details':i===2?'Coupon & total':'Choose payment'}</small></span></div>`).join('')}
    </div>

    <form id="coForm" class="checkout-shell" novalidate data-pin-autofill="${coPinCS?esc(String(u.pin).trim()):''}">
      <div id="coErr" class="checkout-form-error"></div>
      <input type="text" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">

      <section class="checkout-panel ${CO_STEP===1?'active':''}" data-co-panel="1">
        <div class="checkout-panel-head"><span class="checkout-panel-icon">${ic('cart',20)}</span><div><p>Step 1 of 4</p><h1>Review your basket</h1><small>Make sure the plants and quantities are right before continuing.</small></div></div>
        <div class="checkout-grid">
          <div class="checkout-card checkout-basket-card">${cartLines()}</div>
          <aside class="checkout-card checkout-side-card">
            <h3>Basket total</h3>
            <div class="checkout-total-line"><span>Subtotal</span><b data-co-subtotal>${money(a.sub)}</b></div>
            <div class="checkout-total-line" data-co-discount style="display:${a.c&&(a.off||a.c.type==='ship')?'flex':'none'}"><span data-co-discount-label>Coupon discount${a.c?' ('+esc(a.c.code)+')':''}</span><b class="checkout-saving">${a.off?'− '+money(a.off):'Delivery FREE'}</b></div>
            <div class="checkout-total-line"><span>Delivery</span><b data-co-delivery>${a.ship?money(a.ship):'Free'}</b></div>
            <div class="checkout-total-line grand"><span>Estimated total</span><b data-co-total>${money(a.total)}</b></div>
            <button type="button" class="btn btn-primary btn-sq btn-block checkout-next" data-act="checkoutNext" data-step="2">Continue to address ${ic('arrow',15)}</button>
            <p class="checkout-microcopy">Coupon codes are entered later in Order Summary and are never auto-applied.</p>
            ${freeshipHintHTML()}
            <p class="hinglish-help">Delivery bilkul FREE hai — daam me shamil hai. COD bhi hai — paisa plant milne par.</p>
          </aside>
        </div>
      </section>

      <section class="checkout-panel ${CO_STEP===2?'active':''}" data-co-panel="2">
        <div class="checkout-panel-head"><span class="checkout-panel-icon">${ic('pin',20)}</span><div><p>Step 2 of 4</p><h1>Delivery address</h1><small>Tell us where your plants should arrive.</small></div></div>
        <div class="checkout-card checkout-address-card">
          <div class="row2">${authField('Full name','name','text','name',u.name)}${authField('Mobile number','phone','tel','phone',u.phone,'')}</div>
          ${authField('Email','email','email','email',u.email,'')}
          <div class="field"><label>Full address <span class="req" aria-hidden="true">*</span></label><textarea class="inp" name="address" data-v="address" data-label="Address" maxlength="300" placeholder="House number, street, area, landmark">${esc(u.address||'')}</textarea><small class="hint">Pata 300 akshar ke andar rakho — <span data-char-count="300" data-count-trim="1"${String(u.address||'').trim().length>300?' class="over"':''}>${String(u.address||'').trim().length}</span>/300</small></div>
          <div class="row2">${authField('City','city','text','city',u.city)}${stateField(u.state)}</div>
          <div class="row2">${authField('Pincode','pin','tel','pin',u.pin,'')}<div></div></div>
          <div id="pinMsg" class="pin-msg" role="status">${u.pin?pinEstimateHTML(u.pin):''}</div>
          <div class="checkout-actions"><button type="button" class="btn btn-line btn-sq" data-act="checkoutBack" data-step="1">${ic('back',14)} Basket</button><button type="button" class="btn btn-primary btn-sq" data-act="checkoutNext" data-step="3">Continue to summary ${ic('arrow',14)}</button></div>
        </div>
      </section>

      <section class="checkout-panel ${CO_STEP===3?'active':''}" data-co-panel="3">
        <div class="checkout-panel-head"><span class="checkout-panel-icon">${ic('doc',20)}</span><div><p>Step 3 of 4</p><h1>Order summary</h1><small>Review your items — delivery is free — and optionally apply one coupon.</small></div></div>
        <div class="checkout-grid checkout-summary-grid">
          <div class="checkout-card">
            <div class="checkout-card-title"><div><h3>Your order</h3><p>${cartCount()} item${cartCount()===1?'':'s'} in this basket</p></div><button type="button" class="checkout-text-btn" data-act="checkoutBack" data-step="1">Edit basket</button></div>
            <div class="checkout-items">${itemRows}</div>
            <div class="checkout-coupon-box">
              <div class="checkout-coupon-heading"><span>${ic('tag',17)}</span><div><b>Have a coupon?</b><small>Enter it manually for this checkout.</small></div></div>
              <div class="checkout-coupon-entry"><input class="inp" id="cpn" autocomplete="off" placeholder="Coupon code" maxlength="40" style="text-transform:uppercase" aria-describedby="cpnMsg" value="${esc(CO_COUPON||'')}"><button type="button" class="btn btn-soft btn-sq" data-act="applyCoupon">Apply</button></div>
              <div id="cpnMsg" class="cpn-msg ${CPN_MSG?(CPN_MSG.tone||(CPN_MSG.ok?'good':'bad')):''}" role="status">${CPN_MSG?esc(CPN_MSG.text):''}</div><div id="couponAppliedRow" class="checkout-coupon-applied">${a.c?`<span class="checkout-coupon-ok">${ic('check',13)} ${esc(a.c.code)} applied</span><button type="button" class="checkout-text-btn" data-act="removeCoupon">Remove</button>`:''}</div>
              <p class="checkout-coupon-note">Ek order par ek hi coupon lagega. Galat code lagane par pehle se laga coupon nahi hatega. Delivery daam me shamil hai — alag se koi charge nahi.</p>
            </div>
            <div id="loyaltyGiftBox"></div>
          </div>
          <aside class="checkout-card checkout-side-card">
            <h3>Price details</h3>
            <div class="checkout-total-line"><span>Subtotal</span><b data-co-subtotal>${money(a.sub)}</b></div>
            <div class="checkout-total-line" id="coDiscountRow" data-co-discount style="display:${a.c&&(a.off||a.c.type==='ship')?'flex':'none'}"><span data-co-discount-label>Coupon discount${a.c?' ('+esc(a.c.code)+')':''}</span><b class="checkout-saving">${a.off?'− '+money(a.off):'Delivery FREE'}</b></div>
            <div class="checkout-total-line" data-co-gift style="display:none"><span>Surprise gift (loyalty reward)</span><b class="checkout-saving">Free</b></div>
            <div class="checkout-total-line"><span>Delivery</span><b data-co-delivery>${a.ship?money(a.ship):'Free'}</b></div>
            <div class="checkout-total-line grand"><span>Order total</span><b data-co-total>${money(a.total)}</b></div>
            <button type="button" class="btn btn-primary btn-sq btn-block checkout-next" data-act="checkoutNext" data-step="4">Continue to payment ${ic('arrow',15)}</button>
          </aside>
        </div>
        <div class="checkout-actions"><button type="button" class="btn btn-line btn-sq" data-act="checkoutBack" data-step="2">${ic('back',14)} Address</button></div>
      </section>

      <section class="checkout-panel ${CO_STEP===4?'active':''}" data-co-panel="4">
        <div class="checkout-panel-head"><span class="checkout-panel-icon">${ic('wallet',20)}</span><div><p>Step 4 of 4</p><h1>Payment</h1><small>Choose your preferred payment method and place the order.</small></div></div>
        <div class="checkout-grid checkout-payment-grid">
          <div class="checkout-card checkout-payment-card">
            <h3>Choose payment method</h3>
            <div class="checkout-payments">
              ${(()=>{const first=selMethod;return `
              ${s.razorpayEnabled?`<label class="checkout-payment-option"><input type="radio" name="pay" value="Razorpay" ${first==='rp'?'checked':''}><span class="pay-icon">${ic('phone',19)}</span><span><b>${s.cashfreeEnabled?'Pay with Razorpay':'Pay Online'}</b><small>UPI, Card or Netbanking</small></span><span class="pay-radio"></span></label>`:''}
              ${s.cashfreeEnabled?`<label class="checkout-payment-option"><input type="radio" name="pay" value="Cashfree" ${first==='cf'?'checked':''}><span class="pay-icon">${ic('phone',19)}</span><span><b>${s.razorpayEnabled?'Pay with Cashfree':'Pay Online'}</b><small>UPI, Card or Netbanking</small></span><span class="pay-radio"></span></label>`:''}
              ${s.codEnabled?`<label class="checkout-payment-option"><input type="radio" name="pay" value="COD" ${first==='cod'?'checked':''}><span class="pay-icon">${ic('wallet',19)}</span><span><b>Cash on delivery</b><small>Pay when your order arrives</small></span><span class="pay-radio"></span></label>`:''}`;})()}
            </div>
            <div class="field checkout-gift"><label>Gift note <span>(optional)</span></label><input class="inp" name="note" data-v="note" data-label="Gift note" maxlength="200" placeholder="We will write it on the card" value="${esc((draft&&draft.note)||'')}"><small class="hint">Gift note 200 akshar ke andar rakho — <span data-char-count="200">${String((draft&&draft.note)||'').length}</span>/200</small></div>
            <div class="cf-turnstile" id="ts-checkout"></div>
            <div class="checkout-security">${ic('shield',17)} <span>Your order details are protected. Green Ocean never stores card PINs, CVV or UPI PINs.</span></div>
          </div>
          <aside class="checkout-card checkout-side-card checkout-final-card">
            <div class="checkout-card-title"><div><h3>Final total</h3><p id="coFinalCouponNote">${a.c?`Coupon <b>${esc(a.c.code)}</b> laga hua hai — bachat total me jud gayi hai.`:'Coupon lagana hai to pichhle step (Order summary) me lagao.'}</p></div></div>
            <div class="checkout-total-line"><span>Subtotal</span><b data-co-subtotal>${money(a.sub)}</b></div>
            <div class="checkout-total-line" data-co-discount style="display:${a.c&&(a.off||a.c.type==='ship')?'flex':'none'}"><span data-co-discount-label>Coupon discount${a.c?' ('+esc(a.c.code)+')':''}</span><b class="checkout-saving">${a.off?'− '+money(a.off):'Delivery FREE'}</b></div>
            <div class="checkout-total-line" data-co-gift style="display:none"><span>Surprise gift (loyalty reward)</span><b class="checkout-saving">Free</b></div>
            <div class="checkout-total-line"><span>Delivery</span><b data-co-delivery>${a.ship?money(a.ship):'Free'}</b></div>
            <div class="checkout-total-line grand"><span>To pay</span><b data-co-total>${money(a.total)}</b></div>
            <p class="checkout-terms">By placing this order you agree to our <a href="#/page/terms">Terms & Conditions</a> and <a href="#/page/privacy">Privacy Policy</a>.</p>
            <button class="btn btn-primary btn-lg btn-block" id="coPlaceOrder" type="submit">${checkoutPayButtonLabel(selMethod,a.total)}</button>
            <p class="checkout-microcopy" id="coPayMicrocopy">${checkoutPayMicrocopy(selMethod)}</p>
          </aside>
        </div>
        <div class="checkout-actions"><button type="button" class="btn btn-line btn-sq" data-act="checkoutBack" data-step="3">${ic('back',14)} Order summary</button></div>
      </section>
    </form>
  </div></main>`+footer();
}
/* Round 11 — dukaan ka phone settings me kisi bhi roop me ho
   (+91 / 91 / 0 / 0091 / sirf 10-digit) WhatsApp link sahi bane.
   Pehle 0/0091 wale roop par link gayab ho jata tha. */
function waNumber(){ if(isDummyPhone(DB.settings.phone))return ''; const ten=typeof normalizePhone==='function'?normalizePhone(DB.settings.phone):''; return ten?'91'+ten:''; }
/* Floating WhatsApp button on every customer page. */
function waFloatHTML(){
  if(typeof chatCfg==='function'&&chatCfg().enabled)return '';
  const n=waNumber(); if(!n)return '';
  const text=encodeURIComponent('Hi Green Ocean, I have a question about your plants.');
  return `<a class="wa-float" href="https://wa.me/${n}?text=${text}" target="_blank" rel="noopener" aria-label="Chat with Green Ocean on WhatsApp">${ic('whatsapp',26)}</a>`;
}
function orderWhatsAppLink(o){
  const lines=[`New order from ${location.host||'greenocean.co.in'}`,`Order #${o.id}`,'',
    `Name: ${o.name}`,`Mobile: ${o.phone}`,`Email: ${o.email}`,`Address: ${typeof dedupeAddressDisplay==='function'?dedupeAddressDisplay(o.address,o.city,o.state):o.address}`,'','Items:']
    .concat(o.items.map(i=>`• ${i.name} × ${i.qty} = ₹${(i.price*i.qty).toLocaleString('en-IN')}`))
    .concat(['',`Total to pay: ₹${Number(o.total).toLocaleString('en-IN')}`,`Payment preference: ${o.pay}`]);
  if(o.coupon)lines.push(`Coupon used: ${o.coupon}`);
  if(o.note)lines.push(`Gift note: ${o.note}`);
  return 'https://wa.me/'+waNumber()+'?text='+encodeURIComponent(lines.join('\n'));
}
/* One-tap WhatsApp confirmation from the thank-you page. */
function orderConfirmWhatsAppLink(o){
  const lines=[`Hi Green Ocean, I just placed order #${o.id} on your website.`,'',
    `Name: ${o.name}`,`Mobile: ${o.phone}`,'','Items:']
    .concat(o.items.map(i=>`• ${i.name} × ${i.qty} = ₹${(i.price*i.qty).toLocaleString('en-IN')}`))
    .concat(['',`Total: ₹${Number(o.total).toLocaleString('en-IN')} (${o.pay})`,'Please confirm my order. Thank you!']);
  return 'https://wa.me/'+waNumber()+'?text='+encodeURIComponent(lines.join('\n'));
}
function placeOrder(f,server){
  const d=Object.fromEntries(new FormData(f).entries());
  const sub=cartSubtotal(), s=DB.settings;
  const c=CO_COUPON&&(CO_COUPON_OBJ||DB.coupons.find(k=>String(k.code||'').toUpperCase()===CO_COUPON&&k.active));
  let off=0, ship=0;
  if(c){ if(c.type==='percent')off=Math.round(sub*c.value/100); if(c.type==='ship')ship=0; }
  /* Thanks screen aur WhatsApp sandesh server wali asal keemat se banein —
     phone ki local keemat badli hui ho to item line jhoothi padti thi
     (₹1) jabki total sahi tha. Server items bheje to wahi sach hai;
     photo/art sirf local se jodte hain dikhane ke liye. */
  let items;
  if(server&&Array.isArray(server.items)&&server.items.length){
    items=server.items.map(si=>{
      const p=prod(si.id);
      return {id:si.id,name:si.name,price:Number(si.price)||0,qty:Number(si.qty)||1,
        art:p?p.art:'',img:p?p.img:'',loyaltyReward:!!si.loyaltyReward};
    });
  }else{
    items=DB.cart.map(l=>{const p=prod(l.id);return{id:p.id,name:p.name,price:p.price,qty:l.qty,art:p.art,img:p.img};});
    /* server confirmed the reward was spent — show only "Surprise gift" */
    if(server&&server.loyaltyRewardApplied)items.push({id:'loyalty-surprise',name:'Surprise gift',price:0,qty:1,art:'',img:'',loyaltyReward:true});
  }
  items.forEach(i=>{const p=prod(i.id); if(p)p.stock=Math.max(0,p.stock-i.qty);});
  const id=server&&server.id?server.id:String(DB.counter++);
  if(server&&server.total!=null){ off=server.discount||0; ship=server.delivery||0; }
  DB.orders.unshift({id,name:d.name,phone:d.phone,email:d.email,city:d.city||'',state:d.state||'',address:typeof composeAddress==='function'?composeAddress(d.address,d.city,d.state,d.pin):d.address+', '+d.city+(d.state?', '+d.state:'')+' '+d.pin,
    mailed:!!(server&&server.customerMailed),
    accountCreated:!!(server&&server.accountCreated),accountLinked:!!(server&&server.accountLinked),
    items,total:server&&server.total!=null?server.total:sub-off+ship,pay:d.pay||'COD',status:'Processing',date:today(),note:d.note||'',coupon:c?c.code:'',
    /* Round 13 — thanks screen asal haal bole: WhatsApp sirf COD+whatsapp-mode par, online payment/website COD par nahi */
    via:(d.pay==='COD'&&DB.settings.orderMode==='whatsapp')?'WhatsApp':'Website'});
  let cust=DB.customers.find(x=>x.email===d.email);
  if(cust){cust.orders++;cust.spent+=sub-off+ship;}
  else DB.customers.unshift({id:uid('u'),name:d.name,email:d.email,phone:d.phone,city:d.city,orders:1,spent:sub-off+ship,joined:today()});
  if(DB.session&&DB.session.id){
    Object.assign(DB.session,{phone:d.phone,address:d.address,city:d.city,state:d.state||'',pin:d.pin});
    SB.updateProfile({phone:d.phone,address:d.address,city:d.city,pin:d.pin});
  } else {
    /* Guest order: remember details on this device for tracking/prefill,
       but never fake a signed-in session. */
    DB.guest={name:d.name,email:d.email,phone:normalizePhone(d.phone)||d.phone,address:d.address,city:d.city,state:d.state||'',pin:d.pin};
  }
  /* Order ho gaya: checkout draft (address + coupon) saaf, taaki agle
     order me purana coupon chup-chaap na lage */
  if(typeof clearCheckoutDraft==='function')clearCheckoutDraft();
  gaEvent('purchase',{transaction_id:id,currency:'INR',value:server&&server.total!=null?server.total:sub-off+ship,shipping:ship,
    items:items.map(i=>({item_id:i.id,item_name:i.name,price:i.price,quantity:i.qty}))});
  metaEvent('Purchase',{content_ids:items.map(i=>i.id),content_type:'product',currency:'INR',value:server&&server.total!=null?server.total:sub-off+ship});
  DB.cart=[]; DB.coupon=''; CO_COUPON=''; CO_COUPON_OBJ=null; CPN_MSG=null; CO_STEP=1; CO_LOYALTY=false;
  try{sessionStorage.removeItem('go_co_step');}catch(e){}
  if(typeof LOYALTY!=='undefined')LOYALTY.load(true); /* stamp/reward counts changed */
  save(); go('#/thanks/'+id); return id;
}
const THANKS_TRIED={};
/* Round 11 — thanks screen phone ke local data par bharosa nahi karti:
   local total/naam badal kar jhoothi thanks ban jati thi (total ₹1).
   Order ID + email/mobile (ya sign-in) se server se milan hota hai aur
   server wala asal order hi dikhta hai. Server na mile ya milan na ho
   to imaandaar sandesh — jhootha total kabhi nahi. Dusre ka order
   email/mobile mile bina nahi khulta (server jaanch). */
const THANKS_STATE={}; /* id -> 'checking' | 'ok' | 'fail' */
function thanksVerify(id,local){
  if(THANKS_STATE[id])return;
  THANKS_STATE[id]='checking';
  const email=String((DB.session&&DB.session.email)||(local&&local.email)||(DB.guest&&DB.guest.email)||'').trim().toLowerCase();
  const phone=String((local&&local.phone)||(DB.guest&&DB.guest.phone)||'').replace(/[^0-9]/g,'');
  const done=(ok,serverOrder)=>{
    THANKS_STATE[id]=ok?'ok':'fail'; THANKS_TRIED[id]=Date.now();
    if(ok&&serverOrder){
      const i=DB.orders.findIndex(x=>x.id===id);
      const keep=i>=0?{via:DB.orders[i].via,mailed:DB.orders[i].mailed,
        accountCreated:DB.orders[i].accountCreated,accountLinked:DB.orders[i].accountLinked}:{};
      const merged={...serverOrder,...keep};
      if(i>=0)DB.orders[i]=merged; else DB.orders.unshift(merged);
      save();
    }
    if(location.pathname==='/thanks/'+id||location.hash==='#/thanks/'+id)paint();
  };
  if(!email){done(false);return;}
  const call=(tok)=>API.call('/api/orders/status',{method:'POST',authToken:tok||'',
    body:{email,ids:[id],phones:{[id]:phone}}});
  const p=(DB.session&&typeof SB!=='undefined'&&SB.accessToken)
    ?SB.accessToken().then(call).catch(()=>call(''))
    :call('');
  p.then(r=>done(!!(r&&r.ok&&r.orders&&r.orders[0]),r&&r.orders&&r.orders[0]))
   .catch(()=>done(false));
}
function thanksNotFound(id,loading){
  return header()+`<div class="wrap sec"><div class="panel" style="max-width:640px;margin:0 auto;text-align:center;padding:30px">
    <span style="width:60px;height:60px;border-radius:50%;background:var(--green-100);color:var(--green-700);display:grid;place-items:center;margin:0 auto 14px">${ic(loading?'clock':'doc',28)}</span>
    <h2 style="font-family:var(--serif);margin:0 0 6px">${loading?'Finding your order…':'We could not verify this order'}</h2>
    <p style="color:var(--muted);margin:0 0 8px;line-height:1.6">${loading?'One moment please — order ka milan ho raha hai.':`Is order ka milan nahi ho paya, isliye hum yahan koi total nahi dikha rahe. Order ID <b>${esc(id||'')}</b> aur apne mobile number se order track karo, ya confirmation email dekho. Sign in karke apne saare order bhi dekh sakte ho.`}</p>
    ${loading?'':`<p class="hinglish-help" style="margin:0 0 18px">Ghabrao mat — order ho gaya hai to wo surakshit hai. Track page par sahi mobile number dalte hi asal haal dikh jayega.</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><a class="btn btn-primary btn-sq" href="#/track?id=${encodeURIComponent(id||'')}">Track this order</a><a class="btn btn-line btn-sq" href="#/orders">My orders</a><a class="btn btn-line btn-sq" href="#/page/contact">Contact us</a></div>`}
  </div></div>`+footer();
}
function viewThanks(id){
  const local=DB.orders.find(x=>x.id===id);
  /* Server taiyaar hone tak loading — local jhooth pehle paint me bhi nahi */
  if(typeof API!=='undefined'&&!API.initDone)return thanksNotFound(id,true);
  if(typeof API==='undefined'||!API.on)return thanksNotFound(id,false);
  if(THANKS_STATE[id]!=='ok'){
    /* Milan fail ho to sandesh pakka, par 20 second baad dobara koshish
       ho sake (net wapas aaya / sign-in ho gaya ho to) */
    if(THANKS_STATE[id]==='fail'&&Date.now()-(THANKS_TRIED[id]||0)<20000)
      return thanksNotFound(id,false);
    if(THANKS_STATE[id]==='fail')delete THANKS_STATE[id];
    thanksVerify(id,local);
    return thanksNotFound(id,true);
  }
  const o=DB.orders.find(x=>x.id===id);
  if(!o)return thanksNotFound(id,false);
  return header()+`<div class="wrap sec"><div class="panel" style="max-width:640px;margin:0 auto;text-align:center;padding:30px">
    <span style="width:60px;height:60px;border-radius:50%;background:var(--green-100);color:var(--green-700);display:grid;place-items:center;margin:0 auto 14px">${ic('check',28)}</span>
    ${o.via==='WhatsApp'?`<h2 style="font-family:var(--serif);margin:0 0 6px">Order ${esc(o.id)} sent on WhatsApp</h2>
    <p style="color:var(--muted);margin:0 0 6px">Please make sure you pressed <b>Send</b> in WhatsApp. We will reply there to confirm stock, payment and delivery date.${o.mailed?` A confirmation email is also on its way to ${esc(o.email)}.`:''}</p>
    <p class="hinglish-help" style="margin:0 0 14px">WhatsApp me Send dabana zaroori hai — tabhi order hum tak pahunchega. Paisa plant milne par dena hai (COD).</p>
    <a class="btn btn-primary btn-sq" href="${orderWhatsAppLink(o)}" target="_blank" rel="noopener" style="margin-bottom:18px">${ic('phone',15)} Open WhatsApp again</a>`:
    `<h2 style="font-family:var(--serif);margin:0 0 6px">Order ${esc(o.id)} is placed</h2>
    <p style="color:var(--muted);margin:0 0 6px">We will pack it fresh and dispatch within 24 hours.${o.mailed?` A confirmation email is on its way to ${esc(o.email)}.`:''}</p>
    <p class="hinglish-help" style="margin:0 0 18px">${o.pay==='COD'?'Order mil gaya hai — paisa plant milne par dena hai (COD). Neeche "Confirm on WhatsApp" dabakar order pakka kar lo, hum wahi jawab denge.':'Payment ho gaya hai aur order mil gaya hai. Neeche "Confirm on WhatsApp" dabakar order pakka kar lo.'}</p>`}
    ${o.items.some(i=>i.loyaltyReward)?`<div style="background:#EFF6F1;border:1px solid #CFE3D6;border-radius:10px;padding:14px 16px;margin:0 0 14px;text-align:left"><p style="font-size:14.5px;line-height:1.65;margin:0"><b>🎁 Surprise gift! Your order comes with a free surprise — it could be a plant or plant food.</b> Your loyalty reward has been added to this order, completely free.</p></div>`:''}
    <div style="text-align:left">${o.items.map(i=>`<div class="sumrow"><span>${esc(i.name)} × ${i.qty}</span><b>${i.loyaltyReward?'Free':money(i.price*i.qty)}</b></div>`).join('')}
      <div class="sumrow total"><span>Total (${esc(o.pay)})</span><span>${money(o.total)}</span></div>
      <p style="font-size:13px;color:var(--muted);margin-top:10px">${ic('pin',14)} ${esc(typeof dedupeAddressDisplay==='function'?dedupeAddressDisplay(o.address,o.city,o.state):o.address)}</p></div>
    ${o.accountCreated?`<div style="background:#EFF6F1;border:1px solid #CFE3D6;border-radius:10px;padding:14px 16px;margin-top:14px;text-align:left">
      <p style="font-size:14px;line-height:1.65;margin:0"><b>Your account is ready 🌿</b> We have created a Green Ocean account for <b>${esc(o.email)}</b> and sent your password to that email. Sign in any time to see your orders — even if you forget the order ID. Please change the password after your first sign-in.</p>
      <p style="margin:10px 0 0"><a class="btn btn-primary btn-sq" href="#/login">Sign in</a></p></div>`
    :o.accountLinked?`<p style="font-size:13.5px;color:var(--muted);margin-top:14px;line-height:1.65">This order is saved to your Green Ocean account — <a href="#/login" style="color:#14532d;font-weight:700">sign in</a> any time to see all your orders.</p>`:''}
    <p style="font-size:13px;color:var(--muted);margin-top:14px">Save your order ID <b>${esc(o.id)}</b> — with it and your mobile number you can track this order any time, no login needed.</p>
    <div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap">
      <a class="btn btn-primary btn-sq" href="${orderConfirmWhatsAppLink(o)}" target="_blank" rel="noopener">${ic('whatsapp',15)} Confirm on WhatsApp</a>
      <a class="btn btn-line btn-sq" href="#/track?id=${encodeURIComponent(o.id)}">Track this order</a>
      <a class="btn btn-line btn-sq" href="#/shop">Keep shopping</a></div></div></div>`+footer();
}
const ORDER_STAGES=['Processing','Packed','Shipped','Out for delivery','Delivered'];
const STEPS=ORDER_STAGES;
function orderStatusClass(status){return String(status||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');}
function orderTimeline(o){
  if(o.status==='Cancelled')return `<div class="order-timeline"><span class="order-step done">Order received</span><span class="order-step cancelled">Cancelled</span></div>`;
  const at=Math.max(0,ORDER_STAGES.indexOf(o.status));
  return `<div class="order-timeline">${ORDER_STAGES.map((st,i)=>`<span class="order-step ${i<=at?'done':''}">${st}</span>`).join('')}</div>`;
}
async function syncMyOrders(force){
  if(!API.on||!DB.session||!DB.session.id||API.syncingOrders)return;
  if(!force&&Date.now()-API.ordersAt<10000)return;
  API.syncingOrders=true;API.ordersAt=Date.now();
  try{
    /* Full history from the server (verified sign-in token), so orders placed
       on another phone show here too. Local guest orders are kept as-is. */
    const r=await API.call('/api/orders/mine',{method:'POST',authToken:await SB.accessToken(),body:{}});
    if(r.ok&&Array.isArray(r.orders)){
      let changed=false;
      r.orders.forEach(ro=>{
        const i=DB.orders.findIndex(o=>o.id===ro.id);
        if(i>=0){DB.orders[i]={...DB.orders[i],...ro};changed=true;}
        else{DB.orders.push(ro);changed=true;}
      });
      DB.orders.sort((a,b)=>String(b.createdAt||b.date||'').localeCompare(String(a.createdAt||a.date||'')));
      if(changed){save();if(location.pathname.startsWith('/orders')||location.pathname.startsWith('/account'))softRepaint();}
      return;
    }
    /* Fallback for an older server: refresh status of orders known locally. */
    const ids=DB.orders.filter(o=>String(o.email||'').toLowerCase()===String(DB.session.email||'').toLowerCase()).map(o=>o.id).filter(Boolean);
    if(!ids.length)return;
    const phones={}; DB.orders.forEach(o=>{ if(o.phone)phones[o.id]=String(o.phone).replace(/[^0-9]/g,''); /* Round 9: poora number, aakhri 4 nahi */ });
    const r2=await API.call('/api/orders/status',{method:'POST',authToken:await SB.accessToken(),body:{email:DB.session.email,ids,phones}});
    if(r2.ok&&Array.isArray(r2.orders)){
      let changed=false;
      r2.orders.forEach(ro=>{const i=DB.orders.findIndex(o=>o.id===ro.id);if(i>=0){DB.orders[i]={...DB.orders[i],...ro};changed=true;}});
      if(changed){save();if(location.pathname.startsWith('/orders')||location.pathname.startsWith('/account'))softRepaint();}
    }
  }finally{API.syncingOrders=false;}
}
/* Round 14 — return status hamesha shabd me dikhe, number (200) kabhi
   nahi. Purane saved order me galti se HTTP number chipka ho to bhi
   asal haal (Requested) dikhega. */
const RETURN_STATUSES=['Requested','Under review','Approved','Refund approved','Replacement approved','Rejected','Closed'];
function returnStatusLabel(v){const t=String(v==null?'':v).trim();return RETURN_STATUSES.includes(t)?t:(t?'Requested':'');}
function requestReturn(id){
  const o=DB.orders.find(x=>x.id===id);if(!o)return;
  const items=(o.items||[]).filter(i=>!i.loyaltyReward).map(i=>`<label class="return-item"><input type="checkbox" name="retItem" value="${esc(i.id)}" checked style="width:16px;height:16px"><span><b>${esc(i.name)}</b><small>Ordered qty ${i.qty} · ${money(i.price)} each</small></span><select class="inp" name="qty_${esc(i.id)}" style="width:74px;padding:6px">${Array.from({length:Math.max(1,+i.qty||1)},(_,n)=>`<option value="${n+1}">${n+1}</option>`).join('')}</select></label>`).join('');
  openModal('Return / refund — '+o.id,`<form id="retForm" novalidate><p class="fulfill-note">Green Ocean's 7-day healthy plant guarantee applies to eligible delivered orders. Select the affected item(s) and tell us what happened.</p><div class="return-items">${items}</div>
    <div class="row2"><div class="field"><label>Preferred solution</label><select class="inp" name="preferred"><option>Refund</option><option>Replacement</option></select></div><div class="field"><label>Reason</label><select class="inp" name="reason"><option>Plant arrived damaged or unhealthy</option><option>Wrong item received</option><option>Planter / product damaged</option><option>Missing item</option><option>Other issue</option></select></div></div>
    <div class="field"><label>What happened?</label><textarea class="inp" name="details" data-v="msg" data-label="Details" placeholder="Describe the issue, condition on arrival and anything our team should know."></textarea></div></form>`,
    `<button class="btn btn-line btn-sq" data-close="1">Cancel</button><button class="btn btn-primary btn-sq" id="retSubmit">Submit request</button>`);
  $('#retSubmit').onclick=async()=>{const f=$('#retForm');if(!validateForm(f))return;const fd=new FormData(f),selected=[];f.querySelectorAll('input[name="retItem"]:checked').forEach(ch=>selected.push({id:ch.value,qty:+(f.querySelector('[name="qty_'+CSS.escape(ch.value)+'"]')||{value:1}).value||1}));if(!selected.length){toast('Select at least one item',true);return;}
    const btn=$('#retSubmit'),label=btn.textContent;btn.disabled=true;btn.textContent='Submitting…';
    if(API.on){const r=await API.call('/api/returns',{method:'POST',authToken:await SB.accessToken(),body:{orderId:o.id,email:DB.session.email,phone:String(o.phone||'').replace(/[^0-9]/g,''),preferred:fd.get('preferred'),reason:fd.get('reason'),details:fd.get('details'),items:selected}});btn.disabled=false;btn.textContent=label;if(!r.ok){toast(r.error,true);return;}o.returnStatus=returnStatusLabel(r.returnStatus||r.serverStatus)||'Requested';o.returnRequestId=r.id;save();closeLayer('saved');paint();toast('Return request submitted');}
    else{o.returnStatus='Requested';o.returnRequestId='PREVIEW-'+Date.now();save();closeLayer('saved');paint();toast('Preview return request saved locally');}
  };
}
function viewTrack(query){
  const q=new URLSearchParams(query||'');
  const preId=q.get('id')||'';
  const guestPhone=(DB.guest&&DB.guest.phone)||'';
  return header()+`<div class="wrap sec">${backBar('Back','#/')}
   <div class="panel" style="max-width:560px;margin:0 auto;padding:26px">
    <div style="text-align:center;margin-bottom:16px">
      <span style="width:52px;height:52px;border-radius:50%;background:var(--green-100);color:var(--green-700);display:grid;place-items:center;margin:0 auto 10px">${ic('truck',24)}</span>
      <h2 style="font-family:var(--serif);margin:0 0 6px">Track your order</h2>
      <p style="color:var(--muted);font-size:13.5px;margin:0">${DB.session?'Enter your order ID (from the confirmation screen or email) and the mobile number you ordered with.':'No login needed. Enter your order ID (from the confirmation screen or email) and the mobile number you ordered with.'}</p>
      <p class="hinglish-help" style="margin:10px 0 0;text-align:left">${ic('truck',13)} Order ID confirmation email me mila hoga (GO se shuru hota hai). Wahi mobile number dalo jo order karte samay diya tha${DB.session?'':' — login ki zaroorat nahi'}, poora 10-digit number chahiye.</p>
    </div>
    <form data-act="trackForm" novalidate>
      <div class="field"><label>Order ID <span class="req" aria-hidden="true">*</span></label><input class="inp" name="id" required placeholder="e.g. GO2026482917" value="${esc(preId)}" autocomplete="off" autocapitalize="characters" spellcheck="false"></div>
      <div class="field"><label>Mobile number <span class="req" aria-hidden="true">*</span></label><input class="inp" name="phone" required inputmode="tel" placeholder="10-digit mobile number (+91 chalega)" value="${esc(guestPhone)}" autocomplete="tel"></div>
      <div id="trackErr" class="cpn-msg bad" role="alert"></div>
      <button class="btn btn-primary btn-sq btn-block btn-lg" type="submit" style="margin-top:10px">Track order</button>
    </form>
    <div id="trackResult" style="margin-top:18px"></div>
    <p class="track-links" style="font-size:12.5px;color:var(--muted);text-align:center;margin:16px 0 0">${DB.session?`Apne saare order <span class="nowrap"><a class="track-link" href="#/orders">account me dekho</a>.</span>`:`Account hai? <a class="track-link" href="#/login">Sign in</a> karke saare order dekho.`} <span class="nowrap">Madad chahiye? <a class="track-link" href="https://wa.me/${waNumber()}" target="_blank" rel="noopener">WhatsApp karo</a>.</span></p>
   </div></div>`+footer();
}

/* Plain refund status for the customer (amount + on its way / sent).
   The server sends only this summary — no gateway ids or internal errors. */
function refundNoteHTML(o){
  let rf=o&&o.refund;
  if(!rf&&o&&Array.isArray(o.refunds)){
    const act=o.refunds.filter(e=>['initiated','processing','done'].includes(e.status));
    if(act.length){const amount=act.reduce((n,e)=>n+Number(e.amount||0),0);
      rf={status:act.every(e=>e.status==='done')?'done':'processing',amount};}
  }
  if(!rf&&o&&o.refundStatus==='Approved'&&Number(o.refundAmount)>0)
    rf={status:'processing',amount:Number(o.refundAmount)};
  if(!rf)return '';
  const done=rf.status==='done';
  return `<div class="return-request-note" style="margin-top:10px"><b>${done?'Refund sent':'Refund on its way'}: ${money(rf.amount)}</b><br><span>${esc(rf.message||(done
    ?'Sent to your original payment method. Your bank may take a few working days to show it.'
    :'Going back to your original payment method. It usually reaches within 5–7 working days, depending on your bank. If it has not reached you after 7 working days, please contact us.'))}</span></div>`;
}
function trackResultHTML(o){
  return `<article class="customer-order-card" style="margin:0">
    <div class="customer-order-head"><div><h3>Order #${esc(o.id)}</h3>
    <div class="customer-order-meta">${esc(o.date||'')} · ${esc(o.pay||'')} · ${(o.items||[]).reduce((n,i)=>n+(+i.qty||0),0)} item(s)</div></div>
    <span class="order-status ${orderStatusClass(o.status)}">${esc(o.status)}</span></div>
    ${orderTimeline(o)}
    ${(o.courier||o.awb)?`<div class="customer-track"><span><b>${esc(o.courier||'Courier shipment')}</b><small>${o.awb?'Tracking / AWB: '+esc(o.awb):'Tracking details will update here.'}</small></span>${o.trackingUrl?`<a class="btn btn-line btn-sq btn-sm" href="${esc(safeLink(o.trackingUrl))}" target="_blank" rel="noopener">Track shipment ${ic('arrow',12)}</a>`:''}</div>`:''}
    ${(o.items||[]).map(i=>`<div class="sumrow"><span>${esc(i.name)} × ${i.qty}</span><b>${money(i.price*i.qty)}</b></div>`).join('')}
    <div class="sumrow total"><span>Total</span><span>${money(o.total)}</span></div>
    ${refundNoteHTML(o)}
    <p style="font-size:12.5px;color:var(--muted);margin:10px 0 0">Plants are dispatched Monday to Thursday so they never sit in a warehouse over a weekend. Questions about this order? <a class="track-link" href="https://wa.me/${waNumber()}?text=${encodeURIComponent('Hi Green Ocean, I have a question about order #'+o.id)}" target="_blank" rel="noopener">Message us on WhatsApp</a>.</p>
  </article>`;
}
function viewOrders(){
  if(!DB.session){
    const guestEmail=String((DB.guest&&DB.guest.email)||'').toLowerCase();
    const local=guestEmail?DB.orders.filter(o=>String(o.email||'').toLowerCase()===guestEmail):[];
    if(!local.length)return header()+`<div class="wrap sec">${backBar('Back','#/')}<div class="panel authbox" style="text-align:center"><h2>Your orders</h2><p style="color:var(--muted);font-size:13.5px">Sign in to see orders linked to your account, or track a guest order with your order ID and mobile number.</p><a class="btn btn-primary btn-sq btn-block" href="#/track" style="margin-top:12px">Track a guest order</a><a class="btn btn-line btn-sq btn-block" href="#/login" style="margin-top:8px">Sign in</a><a class="btn btn-line btn-sq btn-block" href="#/signup" style="margin-top:8px">Create an account</a></div></div>`+footer();
    return header()+`<div class="wrap sec">${backBar('Back','#/')}<div class="sec-head"><div><h2>Your Orders</h2><p>Orders placed as a guest on this device. <a href="#/track">Track any order</a> with its ID and mobile number.</p></div><a class="link-more" href="#/shop">Shop again</a></div>
     ${local.map(o=>trackResultHTML(o)).join('')}</div>`+footer();
  }
  const mine=DB.orders.filter(o=>String(o.email||'').toLowerCase()===String(DB.session.email||'').toLowerCase());
  return header()+`<div class="wrap sec">${backBar('Back','#/account')}<div class="sec-head"><div><h2>Your Orders</h2><p>Track fulfilment, delivery and return requests.</p></div><a class="link-more" href="#/shop">Shop again</a></div>
   ${mine.length?mine.map(o=>`<article class="customer-order-card"><div class="customer-order-head"><div><h3>Order #${esc(o.id)}</h3><div class="customer-order-meta">${esc(o.date)} · ${esc(o.pay)} · ${o.items.reduce((n,i)=>n+(+i.qty||0),0)} item(s)</div></div><span class="order-status ${orderStatusClass(o.status)}">${esc(o.status)}</span></div>
      ${orderTimeline(o)}
      ${(o.courier||o.awb)?`<div class="customer-track"><span><b>${esc(o.courier||'Courier shipment')}</b><small>${o.awb?'Tracking / AWB: '+esc(o.awb):'Tracking details will update here.'}</small></span>${o.trackingUrl?`<a class="btn btn-line btn-sq btn-sm" href="${esc(safeLink(o.trackingUrl))}" target="_blank" rel="noopener">Track shipment ${ic('arrow',12)}</a>`:''}</div>`:''}
      ${o.items.map(i=>`<div class="crow" style="padding:7px 0">${pic(i,'thumb')}<div style="flex:1"><b style="font-size:12.5px">${esc(i.name)}${i.loyaltyReward?' 🎁':''}</b><div style="font-size:11px;color:var(--muted)">Qty ${i.qty}${i.loyaltyReward?' · loyalty reward':''}</div></div><b>${i.loyaltyReward?'Free':money(i.price*i.qty)}</b></div>`).join('')}
      ${o.returnStatus?`<div class="return-request-note"><b>Return status:</b> ${esc(returnStatusLabel(o.returnStatus))}${o.returnRequestId?' · '+esc(o.returnRequestId):''}</div>`:''}
      ${refundNoteHTML(o)}
      <div style="display:flex;gap:8px;align-items:center;margin-top:12px;flex-wrap:wrap"><b style="margin-right:auto">${money(o.total)}</b>
        ${['Processing','Packed'].includes(o.status)?`<button class="btn btn-danger btn-sq btn-sm" data-cancel="${o.id}">Cancel order</button>`:''}
        ${o.status==='Delivered'&&!o.returnStatus?`<button class="btn btn-line btn-sq btn-sm" data-request-return="${o.id}">${ic('back',13)} Request return / refund</button>`:''}
        <a class="btn btn-line btn-sq btn-sm" target="_blank" rel="noopener" href="/invoice/${encodeURIComponent(o.id)}?email=${encodeURIComponent(o.email)}&phone=${encodeURIComponent(String(o.phone||'').replace(/[^0-9]/g,''))}">${ic('doc',13)} Invoice</a>
        <button class="btn btn-line btn-sq btn-sm" data-reorder="${o.id}">Buy again</button></div></article>`).join(''):`<div class="panel empty">${ic('bag',30)}<h3>No orders yet</h3><p>Your orders will appear here after checkout.</p><a class="btn btn-primary btn-sq" href="#/shop">Start shopping</a></div>`}</div>`+footer();
}
function accountHeader(u){
  const initials=(u.name||u.email||'GO').trim().split(/\s+/).map(x=>x[0]||'').join('').slice(0,2).toUpperCase()||'GO';
  return `<header class="account-topbar">
    <button class="account-headicon account-burger" type="button" data-act="menu" aria-label="Menu kholo">${ic('menu',24)}</button>
    <a class="account-logo" href="#/" aria-label="Green Ocean home"><img src="${src('img:logo')}" alt="Green Ocean"></a>
    <form class="account-search search-wrap" data-act="search"><span class="sico">${ic('search',20)}</span><input name="q" placeholder="Search plants, pots, seeds, accessories..." aria-label="Search products" autocomplete="off"><button aria-label="Search">${ic('search',22)}</button></form>
    <div class="account-actions">
      <button class="account-headicon account-msearch" type="button" data-act="searchOpen" aria-label="Search kholo">${ic('search',24)}</button>
      <a class="account-headicon" href="#/wishlist" aria-label="Wishlist">${ic('heart',27)}</a>
      <button class="account-headicon" type="button" data-act="cart" aria-label="Cart">${ic('cart',28)}${cartCount()?`<span class="dot">${cartCount()}</span>`:''}</button>
      <button class="account-user" type="button" data-act="accountMenu" aria-label="Account menu"><span class="account-avatar">${esc(initials)}</span><span>${esc(u.name||u.email.split('@')[0])}</span><span class="account-user-chev">${ic('arrow',14)}</span></button>
    </div>
  </header>`;
}
function viewAccount(){
  const u=currentUser();
  if(!u)return header()+`<div class="wrap sec"><div class="panel authbox" style="text-align:center">
    <h2>You are signed out</h2><p style="color:var(--muted);font-size:13.5px">Sign in to see your orders and saved address.</p>
    <a class="btn btn-primary btn-sq btn-block" href="#/login" style="margin-top:12px">Sign in</a>
    <a class="btn btn-line btn-sq btn-block" href="#/signup" style="margin-top:8px">Create an account</a></div></div>`+footer();
  const mine=DB.orders.filter(o=>String(o.email||'').toLowerCase()===String(u.email||'').toLowerCase());
  const latest=mine[0]||null;
  const first=(u.name||u.email.split('@')[0]).trim();
  const shortName=first.split(/\s+/)[0]||first;
  const initials=first.split(/\s+/).map(x=>x[0]||'').join('').slice(0,2).toUpperCase()||'GO';
  const ph=String(u.phone||'').replace(/[^0-9]/g,'').replace(/^91(?=[6-9][0-9]{9}$)/,'');
  const complete=[u.name,u.phone,u.address,u.city,u.pin].filter(x=>String(x||'').trim()).length;
  const score=Math.round((complete/5)*100);
  const latestItems=latest&&Array.isArray(latest.items)?latest.items:[];
  /* 17 Dec — account me saved pincode asal ho aur city khali ho to
     jila bhara dikhe (save customer khud karega, session nahi badla) */
  const acPinCS=(typeof pinCityState==='function')?pinCityState(u.pin):null;
  const acCity=String(u.city||'').trim()?u.city:((acPinCS&&acPinCS.city)||'');
  return accountHeader(u)+`<main class="account-page"><div class="account-shell">
    <div class="account-nav-wrap"><aside class="account-nav" aria-label="Account navigation">
      <div class="account-nav-user"><span class="account-nav-avatar">${esc(initials)}</span><span><b>${esc(first)}</b><small>${esc(u.email)}</small></span></div>
      <div class="account-nav-label">My account</div>
      <a class="account-nav-link on" href="#/account"><span class="ni">${ic('home',16)}</span><span>Overview</span></a>
      <a class="account-nav-link" href="#/orders"><span class="ni">${ic('bag',16)}</span><span>Orders</span><span class="count">${mine.length}</span></a>
      <a class="account-nav-link" href="#/wishlist"><span class="ni">${ic('heart',16)}</span><span>Wishlist</span><span class="count">${DB.wish.length}</span></a>
      <a class="account-nav-link" href="#/blog"><span class="ni">${ic('leaf',16)}</span><span>Plant care</span></a>
      <a class="account-nav-link" href="#/page/contact"><span class="ni">${ic('mail',16)}</span><span>Help & support</span></a>
      <button class="account-nav-signout" type="button" data-act="logout"><span class="ni">${ic('back',16)}</span><span>Sign out</span></button>
    </aside><button type="button" class="account-nav-more" data-act="accountNavMore" aria-label="Account menu me aage ke option dekho">›</button></div>

    <section class="account-main">
      <section class="account-welcome">
        <div class="account-welcome-inner">
          <span class="account-eyebrow">${ic('leaf',13)} Green Ocean account</span>
          <h1>Good to see you, ${esc(shortName)}.</h1>
          <p>Track orders, update delivery details, manage your wishlist and keep your account secure from one simple dashboard.</p>
          <div class="account-welcome-actions"><a class="btn btn-light" href="#/shop">Continue shopping ${ic('arrow',13)}</a><a class="btn btn-glass" href="#/orders">View my orders</a></div>
        </div>
      </section>

      <section class="account-stats" aria-label="Account summary">
        <a class="account-stat" href="#/orders"><span class="account-stat-icon">${ic('bag',18)}</span><span><small>Total orders</small><b>${mine.length}</b><span class="mini">View order history</span></span></a>
        <a class="account-stat" href="#/wishlist"><span class="account-stat-icon">${ic('heart',18)}</span><span><small>Saved items</small><b>${DB.wish.length}</b><span class="mini">Your plant wishlist</span></span></a>
        <div class="account-stat"><span class="account-progress" style="--score:${score}"><span>${score}%</span></span><span><small>Profile setup</small><b>${score===100?'Complete':'Almost there'}</b><span class="mini">${score===100?'Delivery-ready profile':'Add missing details below'}</span></span></div>
        <a class="account-stat" href="#/page/contact"><span class="account-stat-icon">${ic('shield',18)}</span><span><small>Customer support</small><b>Need help?</b><span class="mini">Contact Green Ocean</span></span></a>
      </section>

      <div id="loyaltyCard">${(typeof LOYALTY!=='undefined'&&LOYALTY.data)?loyaltyCardHTML(LOYALTY.data)
        :(typeof LOYALTY!=='undefined'&&LOYALTY.failed)?loyaltyFailCardHTML()
        :`<section class="account-card loyalty-card">
        <div class="account-card-head"><span class="acct-ico">${ic('gift',19)}</span>
        <div><h2>Loyalty card</h2><p>Har complete order par 1 stamp, 5 stamp par FREE surprise gift (plant ya plant food). Aapke stamp yahin dikhte hain.</p></div></div>
        <p class="loyalty-line">Stamp ginati load ho rahi hai… pehla order complete hote hi pehla stamp jud jayega.</p></section>`}</div>

      <div class="account-content-grid">
        <section class="account-card account-profile">
          <div class="account-card-head"><span class="acct-ico">${ic('user',19)}</span><div><h2>Profile & delivery details</h2><p>These details help us make checkout and delivery faster.</p></div><span class="head-meta">${score}% complete</span></div>
          <form id="acForm" novalidate data-pin-autofill="${acPinCS?esc(String(u.pin).trim()):''}">
            <div class="row2">
              <div class="field"><label>Full name</label><div class="ifield"><span class="ico">${ic('user',17)}</span><input class="inp" id="accountName" name="name" type="text" data-v="name" data-label="Full name" maxlength="60" value="${esc(u.name||'')}" placeholder="Enter your full name"></div></div>
              <div class="field"><label><span class="account-label-ico">${ic('mail',14)}</span>Email address</label><div class="account-email-wrap"><span class="mailico">${ic('mail',16)}</span><input class="inp" type="email" value="${esc(u.email)}" disabled aria-label="Account email address"><span class="account-verified">${ic('check',12)} Verified</span></div></div>
            </div>
            <div class="field"><label><span class="account-label-ico">${ic('phone',14)}</span>Mobile number</label><div class="account-phone-wrap"><span class="account-phone-prefix"><b>+91</b></span><input class="inp" name="phone" type="tel" data-v="phone" data-label="Mobile number" inputmode="numeric" value="${esc(ph)}" placeholder="Enter 10-digit mobile number"></div></div>
            <div class="field"><label><span class="account-label-ico">${ic('pin',14)}</span>Delivery address</label><textarea class="inp" name="address" data-v="address" data-label="Address" maxlength="300" placeholder="House number, street, area, landmark">${esc(u.address||'')}</textarea><small class="hint">Pata 300 akshar ke andar rakho — <span data-char-count="300" data-count-trim="1"${String(u.address||'').trim().length>300?' class="over"':''}>${String(u.address||'').trim().length}</span>/300</small></div>
            <div class="row2">
              <div class="field"><label><span class="account-label-ico">${ic('home',14)}</span>City</label><div class="ifield"><span class="ico">${ic('home',16)}</span><input class="inp" name="city" type="text" data-v="city" data-label="City" maxlength="60" value="${esc(acCity)}" placeholder="Enter your city"></div></div>
              <div class="field"><label><span class="account-label-ico">${ic('pin',14)}</span>Pincode</label><div class="ifield"><span class="ico">${ic('pin',16)}</span><input class="inp" name="pin" type="tel" data-v="pin" data-label="Pincode" inputmode="numeric" value="${esc(u.pin||'')}" placeholder="Enter 6-digit pincode"></div></div>
            </div>
            <div class="account-form-actions"><button class="btn btn-primary account-save" type="submit">${ic('check',15)} Save profile</button><div class="account-safe">${ic('shield',15)}<span>Your account data is used for your Green Ocean orders and support.</span></div></div>
          </form>
        </section>

        <aside class="account-side-stack">
          <section class="account-card account-security">
            <div class="account-card-head"><span class="acct-ico">${ic('lock',18)}</span><div><h3>${IS_RECOVERY?'Set a new password':'Password & security'}</h3><p>${IS_RECOVERY?'Finish account recovery with a new password.':'Use a strong password you do not reuse elsewhere.'}</p></div></div>
            <form id="pwForm" novalidate>
              ${IS_RECOVERY?'':authField('Current password','oldpass','password','any','')}
              ${authField('New password','pass','password','pass','')}
              ${authField('Confirm new password','pass2','password','any','')}
              <button class="btn btn-soft btn-sq" type="submit">${ic('lock',14)} ${IS_RECOVERY?'Set new password':'Update password'}</button>
            </form>
            <div class="account-security-note">${ic('shield',15)}<span>${IS_RECOVERY?'Choose a strong new password to finish recovering your account.':'For password reset or sign-in issues, use “Forgot password?” on the sign-in page.'}</span></div>
          </section>
          <section class="account-card account-help"><span class="helpico">${ic('phone',19)}</span><div><b>Need help with an order?</b><p>Questions about delivery, plants, returns or your account? Our support page has the quickest options.</p><div class="account-help-actions"><a class="btn btn-primary btn-sq" href="#/page/contact">Contact support</a><a class="btn btn-line btn-sq" href="#/page/faq">View FAQs</a></div></div></section>
        </aside>
      </div>

      <div class="account-lower-grid">
        <section class="account-card account-recent">
          <div class="account-card-head"><span class="acct-ico">${ic('box',18)}</span><div><h3>Recent order</h3><p>Your latest Green Ocean purchase at a glance.</p></div>${mine.length?`<a class="head-meta" href="#/orders">View all</a>`:''}</div>
          <div class="account-recent-body">
            ${latest?`<div class="account-order"><div class="account-order-top"><span class="account-order-id"><b>Order #${esc(latest.id)}</b><small>${esc(latest.date||'')}</small></span><span class="account-order-status">${esc(latest.status||'Processing')}</span></div><div class="account-order-items">${latestItems.slice(0,3).map(i=>`<span>${esc(i.name)} × ${i.qty}</span>`).join('')}${latestItems.length>3?`<span>+${latestItems.length-3} more</span>`:''}</div><div class="account-order-bottom"><b>${money(latest.total)}</b><a class="btn btn-line btn-sq btn-sm" href="#/orders">Order details</a><button class="btn btn-soft btn-sq btn-sm" data-reorder="${esc(latest.id)}">Buy again</button></div></div>`:`<div class="account-empty-order"><span class="emptyico">${ic('bag',20)}</span><b>No orders yet</b><p>When you place your first order, its status and details will appear here.</p><a class="btn btn-primary btn-sq btn-sm" href="#/shop">Explore plants</a></div>`}
          </div>
        </section>

        <section class="account-card account-shortcuts">
          <div class="account-card-head"><span class="acct-ico">${ic('grid',18)}</span><div><h3>Quick actions</h3><p>Go straight to common account tasks.</p></div></div>
          <div class="account-shortcut-grid">
            <a class="account-shortcut" href="#/orders"><span class="si">${ic('bag',16)}</span><b>My orders</b><small>Track status or buy again</small><span class="arr">Open →</span></a>
            <a class="account-shortcut" href="#/wishlist"><span class="si">${ic('heart',16)}</span><b>Wishlist</b><small>Saved plants & products</small><span class="arr">Open →</span></a>
            <a class="account-shortcut" href="#/blog"><span class="si">${ic('leaf',16)}</span><b>Plant care</b><small>Guides from Green Ocean</small><span class="arr">Read →</span></a>
            <a class="account-shortcut" href="#/page/returns"><span class="si">${ic('back',16)}</span><b>Returns</b><small>Guarantee & refund help</small><span class="arr">View →</span></a>
          </div>
        </section>
      </div>

      <section class="account-promo"><b>Keep your plants thriving.</b><p>Explore simple care guides for watering, light, repotting and everyday plant health.</p><a class="btn btn-primary btn-sq" href="#/blog">Explore Plant Care Blog</a></section>
    </section>
  </div></main>`;
}


/* ---------- Loyalty card & checkout gift ----------
   The server sends stamp counts only — the gift item is never named here.
   Both spots are filled in place after the page paints, so a checkout in
   progress is never repainted or reset. */
function loyaltyStampsHTML(l){
  const per=Math.max(1,l.stampsPerReward||5), got=Math.min(per,l.stamps||0);
  return `<div class="loyalty-stamps" aria-label="${got} of ${per} stamps">${Array.from({length:per},(_,i)=>
    `<span class="loyalty-stamp ${i<got?'on':''}">${ic(i<got?'check':'leaf',15)}</span>`).join('')}</div>`;
}
function loyaltyCardHTML(l){
  if(!l)return '';
  const ready=l.rewardsReady||0;
  return `<section class="account-card loyalty-card">
    <div class="account-card-head"><span class="acct-ico">${ic('gift',19)}</span>
      <div><h2>Loyalty card</h2><p>One stamp for every completed order. Collect ${l.stampsPerReward} stamps to unlock a free surprise gift.</p></div>
      ${ready?`<span class="head-meta">🎁 ${ready} reward${ready===1?'':'s'} ready</span>`:''}</div>
    ${loyaltyStampsHTML(l)}
    <p class="loyalty-line">${ready
      ? `<b>Your free surprise gift is ready!</b> Add anything to your basket and tick <b>“Add my free surprise gift”</b> at checkout — it will be added to that order completely free.`
      : l.stamps
        ? `You have <b>${l.stamps} of ${l.stampsPerReward} stamps</b> — ${l.remaining===1?'just <b>1 more order</b>':`<b>${l.remaining} more orders</b>`} to unlock your free surprise gift.`
        : `Your first completed order earns your first stamp.`}</p>
    <p class="loyalty-surprise">🎁 <b>${esc(l.message||(ready?'Surprise gift! Your order comes with a free surprise — it could be a plant or plant food.':l.stampsPerReward+' stamp poore hone par surprise gift milega — plant ya plant food, kuch bhi ho sakta hai.'))}</b></p>
    ${ready?`<a class="btn btn-primary btn-sq" href="#/shop">Shop & claim my gift ${ic('arrow',13)}</a>`:''}
  </section>`;
}
function loyaltyGiftBoxHTML(l){
  if(!l)return '';
  if(l.rewardsReady>0)return `<div class="checkout-loyalty-box">
    <label class="checkout-loyalty-toggle"><input type="checkbox" id="coLoyalty" ${CO_LOYALTY?'checked':''}>
      <span><b>🎁 Add my free surprise gift</b><small>${esc(l.message||'Surprise gift! Your order comes with a free surprise — it could be a plant or plant food.')} Added to this order completely free${l.rewardsReady>1?` (${l.rewardsReady} rewards ready — one will be used)`:''}.</small></span></label></div>`;
  if(l.stamps>0)return `<div class="checkout-loyalty-note">${ic('gift',15)}<span>Loyalty card: <b>${l.stamps} of ${l.stampsPerReward} stamps</b> — ${l.remaining===1?'1 more completed order':l.remaining+' more completed orders'} to unlock a free surprise gift.</span></div>`;
  return '';
}
function loyaltyFailCardHTML(){
  return `<section class="account-card loyalty-card">
    <div class="account-card-head"><span class="acct-ico">${ic('gift',19)}</span>
    <div><h2>Loyalty card</h2><p>Har complete order par 1 stamp, 5 stamp par FREE surprise gift.</p></div></div>
    <p class="loyalty-line">Stamp ki ginati abhi load nahi ho payi — net ki dikkat lagti hai. Tumhare stamp surakshit hain, kuch gaya nahi.</p>
    <button type="button" class="btn btn-line btn-sq" data-act="loyaltyRetry">Dobara try karo</button></section>`;
}
async function fillLoyaltyUI(){
  if(typeof LOYALTY==='undefined'||!DB.session)return;
  const card=document.getElementById('loyaltyCard'), box=document.getElementById('loyaltyGiftBox');
  if(!card&&!box)return;
  const l=await LOYALTY.load(false);
  const cardNow=document.getElementById('loyaltyCard'), boxNow=document.getElementById('loyaltyGiftBox');
  if(!l){
    /* Data fail ho to "load ho rahi hai…" atka na rahe — saaf sandesh aur
       dobara try ka button. Stamp ghate nahi hain, bas abhi dikh nahi rahe. */
    if(cardNow)cardNow.innerHTML=loyaltyFailCardHTML();
    if(boxNow)boxNow.innerHTML=`<div class="loyalty-gift"><span>${ic('tag',16)}</span><div>
      <b>Loyalty stamp abhi load nahi hue</b>
      <p>Free gift wala hissa abhi nahi dikh raha — stamp surakshit hain. Dobara try karo, ya order kar do, gift agle order me bhi mil jayega.</p>
      <button type="button" class="btn btn-line btn-sq" data-act="loyaltyRetry" style="margin-top:8px">Dobara try karo</button></div></div>`;
    return;
  }
  if(cardNow)cardNow.innerHTML=loyaltyCardHTML(l);
  if(boxNow){ boxNow.innerHTML=loyaltyGiftBoxHTML(l); if(typeof updateCheckoutSummary==='function')updateCheckoutSummary(); }
}

function viewFaq(p){
  const blocks=String(p.body||'').split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean);
  const qa=blocks.map(block=>{
    const m=block.match(/^(.+?)\s+[—–-]\s+([\s\S]+)$/);
    return m?{q:m[1].trim(),a:m[2].trim()}:{q:block,a:''};
  });
  const s=DB.settings;
  return header('faq')+`<main class="faq-page"><div class="wrap sec">
    ${backBar('Back to home','#/')}
    <section class="faq-hero">
      <div class="faq-hero-inner">
        <span class="faq-kicker">${ic('leaf',14)} Green Ocean Help Centre</span>
        <h1>How can we help?</h1>
        <p>Quick answers about plants, delivery, pots, gifting and your Green Ocean order — all in one place.</p>
        <div class="faq-hero-actions">
          <a class="faq-light-btn" href="#/page/contact">${ic('mail',16)} Contact Support</a>
          <a class="faq-ghost-btn" href="#/orders">${ic('box',16)} Track an Order</a>
        </div>
      </div>
    </section>

    <div class="faq-layout">
      <aside class="faq-side">
        <div class="faq-side-card">
          <span class="faq-side-icon">${ic('doc',21)}</span>
          <h3>Popular help</h3>
          <p>Useful pages for the questions customers ask most often.</p>
          <a class="faq-side-link" href="#/page/shipping"><span>Shipping Policy</span><span>›</span></a>
          <a class="faq-side-link" href="#/page/returns"><span>Returns &amp; Refunds</span><span>›</span></a>
          <a class="faq-side-link" href="#/blog"><span>Plant Care Guides</span><span>›</span></a>
        </div>
        <div class="faq-side-card">
          <span class="faq-side-icon">${ic('phone',21)}</span>
          <h3>Still need help?</h3>
          <p>Our team can help with orders, delivery and product questions.</p>
          <a class="btn btn-primary btn-sq btn-block" href="#/page/contact">Contact us</a>
          <a class="btn btn-line btn-sq btn-block" style="margin-top:8px" href="mailto:${esc(s.email)}">${ic('mail',15)} Email support</a>
        </div>
      </aside>

      <section class="faq-main">
        <div class="faq-title-row"><div><h2>Frequently Asked Questions</h2><p>${qa.length} quick answer${qa.length===1?'':'s'} from Green Ocean.</p></div></div>
        <div class="faq-list">
          ${qa.map((x,i)=>`<details class="faq-item" ${i===0?'open':''}>
            <summary><span class="faq-qicon">${ic(i%2?'leaf':'doc',18)}</span><span>${esc(x.q)}</span><span class="faq-plus" aria-hidden="true"></span></summary>
            <div class="faq-answer"><p>${esc(x.a||'Please contact our support team for more information.')}</p></div>
          </details>`).join('')}
        </div>
        <div class="faq-bottom"><div><h3>Didn't find your answer?</h3><p>Send us a message and we'll help you with your question.</p></div><a class="btn btn-primary btn-sq" href="#/page/contact">${ic('mail',16)} Contact Support</a></div>
      </section>
    </div>
  </div></main>`+footer();
}

function policySections(body){
  const lines=String(body||'').split('\n').map(x=>x.trim()).filter(Boolean);
  const intro=[]; const sections=[]; let cur=null;
  lines.forEach(line=>{
    if(line.startsWith('## ')){ cur={title:line.slice(3).trim(),paras:[]}; sections.push(cur); }
    else if(cur)cur.paras.push(line); else intro.push(line);
  });
  return {intro,sections};
}
function shippingDefaultSections(){
  return [
    {title:'Where we deliver',paras:['Green Ocean ships nursery-fresh plants, planters and plant gifts to serviceable pincodes across India. Delivery availability can vary by pincode, plant type, parcel size and courier coverage.']},
    {title:'Order processing & nursery dispatch',paras:['Live plants need careful preparation before travel. We inspect, hydrate and secure eligible plants before packing. Orders are normally dispatched Monday to Thursday so living plants are less likely to remain inside a courier facility over a weekend.']},
    {title:'Estimated delivery time',paras:['Most orders are expected to arrive within 2–7 working days after dispatch. Remote areas, public holidays, severe weather, courier disruptions or temporary service restrictions can take longer. Delivery estimates are not a guaranteed arrival date.']},
    {title:'Shipping charges',paras:[`Delivery is free on every order — the delivery cost is already included in the product price, so no separate delivery charge is added at checkout.`]},
    {title:'Plant-safe packaging',paras:['Plants are living products, so we use protective nursery packaging designed to reduce soil movement, leaf damage and moisture loss during transit. Natural variation in leaf position or minor cosmetic marks can occur after shipping and do not necessarily mean a plant is unhealthy.']},
    {title:'Tracking your order',paras:['When tracking information is available, use Your Orders to review the latest order status. Courier tracking may take some time to update after a parcel is handed over for delivery.']},
    {title:'Address & delivery attempts',paras:['Please enter a complete delivery address, correct pincode and reachable mobile number. A wrong or incomplete address can delay delivery or cause a parcel to be returned. Courier partners may contact you when they need directions or another delivery attempt.']},
    {title:'Damaged or unhealthy delivery',paras:['If your plant or product reaches you damaged or unhealthy, contact Green Ocean as soon as possible and follow our Returns & Refunds policy. Photos of the plant, product and outer packaging may help us review transit damage quickly.']},
    {title:'Need shipping help?',paras:[`For delivery questions, contact ${DB.settings.email} or use the Contact page with your order details. We can help with order status, delivery issues and plant-shipping questions.`]}
  ];
}
function viewPolicyPage(slug,p){
  const cfg={
    shipping:{icon:'truck',kicker:'Delivery & Nursery Dispatch',title:'Shipping Policy',
      sub:'How Green Ocean packs and delivers live plants, planters and gifts from our nursery to customers across India.',
      chips:[['truck','Pan-India delivery'],['leaf','Plant-safe packing'],['box','Order tracking']],
      note:'Shopping for live plants online is different from shipping ordinary products. Our process is designed around careful nursery handling, protective packing and practical delivery windows.'},
    privacy:{icon:'shield',kicker:'Your Data & Privacy',title:'Privacy Policy',
      sub:'How Green Ocean handles account, order, delivery and support information when you shop from our online plant nursery.',
      chips:[['shield','Data protection'],['lock','Secure accounts'],['mail','Support privacy']],
      note:'This page explains the information used to run your Green Ocean account, process plant and planter orders, provide delivery support and operate the website.'},
    terms:{icon:'doc',kicker:'Shopping Terms',title:'Terms & Conditions',
      sub:'The rules that apply when you use Green Ocean, create an account or buy live plants, planters and gifts online.',
      chips:[['check','Clear shopping terms'],['bag','Order rules'],['leaf','Living products']],
      note:'Plants are living products and naturally vary in size, shape and appearance. These terms explain how orders, delivery, cancellations, returns and website use are handled.'}
  }[slug];
  let parsed=policySections(p.body);
  let intro=[...parsed.intro], sections=[...parsed.sections];
  if(slug==='shipping' && !sections.length){ sections=shippingDefaultSections(); }
  const updated=intro.length&&/^Last updated:/i.test(intro[0])?intro.shift():'';
  const icons=['leaf','truck','shield','box','check','mail','home','doc'];
  const related=[
    ['shipping','Shipping Policy','truck'],['returns','Returns & Refunds','back'],['privacy','Privacy Policy','shield'],['terms','Terms & Conditions','doc']
  ].filter(x=>x[0]!==slug);
  return header(slug)+`<main class="policy-page"><div class="policy-wrap">
    ${backBar('Back to home','#/')}
    <section class="policy-hero">
      <span class="policy-kicker">${ic(cfg.icon,14)} ${cfg.kicker}</span>
      <h1>${cfg.title}</h1>
      <p>${cfg.sub}</p>
      <div class="policy-meta">${cfg.chips.map(x=>`<span>${ic(x[0],14)} ${x[1]}</span>`).join('')}${updated?`<span>${ic('doc',14)} ${esc(updated)}</span>`:''}</div>
    </section>
    <div class="policy-grid">
      <section class="policy-content">
        <div class="policy-highlight"><span class="policy-section-icon">${ic(cfg.icon,19)}</span><div><b>Green Ocean policy overview</b><p>${cfg.note}</p></div></div>
        ${intro.length?`<div class="policy-intro">${intro.map(t=>`<p>${esc(t)}</p>`).join('')}</div>`:''}
        ${sections.map((sec,i)=>`<article class="policy-section"><div class="policy-section-head"><span class="policy-section-icon">${ic(icons[i%icons.length],18)}</span><h2>${esc(sec.title)}</h2></div>${sec.paras.map(t=>`<p>${esc(t)}</p>`).join('')}</article>`).join('')}
        <div class="policy-highlight"><span class="policy-section-icon">${ic('mail',18)}</span><div><b>Questions about this policy?</b><p>Contact Green Ocean at ${esc(DB.settings.email)} or use our Help Centre. For order-related questions, include your order details so we can assist faster.</p><div class="policy-related">${related.map(x=>`<a href="#/page/${x[0]}">${ic(x[2],14)} ${x[1]}</a>`).join('')}</div></div></div>
      </section>
      <aside class="policy-side">
        <div class="policy-side-card"><h3>Customer information</h3><p>Quick access to the pages customers commonly need before and after buying.</p>
          ${related.map(x=>`<a class="policy-side-link" href="#/page/${x[0]}"><span class="pi">${ic(x[2],15)}</span><span>${x[1]}</span><span class="arr">›</span></a>`).join('')}
          <a class="policy-side-link" href="#/page/faq"><span class="pi">${ic('doc',15)}</span><span>FAQ & Help</span><span class="arr">›</span></a>
        </div>
        <div class="policy-side-card policy-search-copy"><h3>Green Ocean online nursery</h3><p>Nursery-fresh indoor plants, flowering plants, planters, gardening essentials and plant gifts for online shopping across India.</p><div class="policy-keywords"><span>online plant nursery</span><span>buy plants online</span><span>indoor plants</span><span>planters</span><span>plant gifts</span><span>nursery delivery</span></div></div>
        <div class="policy-side-card"><div class="policy-contact"><span class="pi">${ic('mail',18)}</span><div><b>Need help?</b><p>Questions about an order, delivery or policy?</p><a class="btn btn-primary btn-sq btn-block btn-sm" href="#/page/contact">Contact Green Ocean</a></div></div></div>
      </aside>
    </div>
  </div></main>`+footer();
}


/* ================= STORY / RETURNS / CONTACT PAGES ================= */
function setGreenOceanPageSEO(slug){
  const map={
    story:{title:'About Green Ocean | Online Plant Nursery in Dhanbad, India',desc:'Meet Green Ocean, a plant nursery in Balihari, Dhanbad offering indoor plants, flowering plants, planters, gardening essentials and plant gifts for online shoppers across India.'},
    returns:{title:'Returns & Refunds | Green Ocean Plant Nursery',desc:'Read Green Ocean returns, refunds and 7-day healthy plant guarantee guidance for plants, planters and nursery orders delivered across India.'},
    contact:{title:'Contact Green Ocean | Online Plant Nursery Support',desc:'Contact Green Ocean for plant orders, delivery help, nursery questions, indoor plants, planters, plant gifts and online plant shopping support in India.'}
  };
  const x=map[slug]; if(!x)return;
  document.title=x.title;
  const md=document.querySelector('meta[name="description"]'); if(md)md.setAttribute('content',x.desc);
  const ot=document.querySelector('meta[property="og:title"]'); if(ot)ot.setAttribute('content',x.title);
  const od=document.querySelector('meta[property="og:description"]'); if(od)od.setAttribute('content',x.desc);
  let robots=document.querySelector('meta[name="robots"]');
  if(!robots){robots=document.createElement('meta');robots.name='robots';document.head.appendChild(robots);}
  robots.content='index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1';
}
function ensureGreenOceanSchema(){
  let el=document.getElementById('go-org-schema'); if(el)return;
  el=document.createElement('script'); el.id='go-org-schema'; el.type='application/ld+json';
  const s=DB.settings||{};
  const same=[s.instagram,s.facebook,s.youtube].filter(Boolean);
  el.textContent=JSON.stringify({
    '@context':'https://schema.org','@type':'OnlineStore',name:s.store||'Green Ocean',url:'https://greenocean.co.in/',
    logo:absoluteAsset('img:logo'),description:'Green Ocean is an online plant nursery in Balihari, Dhanbad, Jharkhand offering indoor plants, flowering plants, planters, gardening essentials and plant gifts.',
    email:s.email||'support@greenocean.co.in',telephone:s.phone||'+91 97189 85034',areaServed:{'@type':'Country',name:'India'},
    address:{'@type':'PostalAddress',streetAddress:'Balihari',addressLocality:'Dhanbad',addressRegion:'Jharkhand',postalCode:'828116',addressCountry:'IN'},sameAs:same
  });
  document.head.appendChild(el);
}
function brandSideNav(active){
  const links=[['story','Our Story','leaf'],['shop','Shop Plants','bag'],['shipping','Shipping Policy','truck'],['returns','Returns & Refunds','back'],['faq','FAQ & Help','doc'],['contact','Contact','mail']];
  return `<div class="brand-side-card"><h3>Explore Green Ocean</h3><p>Helpful pages for shopping, delivery and plant care.</p>
    ${links.map(x=>x[0]==='shop'?`<a class="brand-side-link" href="#/shop"><span class="bi">${ic(x[2],15)}</span><span>${x[1]}</span><span class="arr">›</span></a>`:
      `<a class="brand-side-link" href="#/page/${x[0]}"${x[0]===active?' aria-current="page"':''}><span class="bi">${ic(x[2],15)}</span><span>${x[1]}</span><span class="arr">›</span></a>`).join('')}</div>`;
}
function seoDiscoveryCard(){return `<div class="brand-side-card brand-seo-card"><h3>Green Ocean online nursery</h3><p>Shop nursery-fresh plants and useful gardening products with clear support before and after your order.</p><div class="brand-tags"><span>online plant nursery India</span><span>buy indoor plants online</span><span>plant nursery Dhanbad</span><span>planters online</span><span>plant gifts India</span><span>nursery delivery</span></div></div>`;}
function viewStoryPage(p){
  setGreenOceanPageSEO('story'); ensureGreenOceanSchema();
  const paras=(p.body||'').split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean);
  const cats=DB.categories.filter(c=>c && c.name).slice(0,3);
  const catImgs=['cat_indoor','cat_flowering','cat_planters'];
  return header('story')+`<main class="story-premium"><div class="story-shell">${backBar('Back to home','#/')}
    <section class="story-hero-v2">
      <div class="story-hero-copy">
        <span class="story-kicker">${ic('leaf',13)} Our Story · Green Ocean</span>
        <h1>Growing plants. Building greener everyday spaces.</h1>
        <p>Green Ocean is a nursery-led plant store from Balihari, Dhanbad, Jharkhand — bringing healthy plants, useful planters and practical plant-care guidance into one simple online experience.</p>
        <div class="story-hero-actions"><a class="btn btn-primary" href="#/shop">Explore plants ${ic('arrow',13)}</a><a class="btn btn-line" href="#/blog">Read plant-care guides</a></div>
        <div class="story-hero-facts"><span>${ic('home',13)} Balihari, Dhanbad</span><span>${ic('leaf',13)} Nursery-led plant store</span><span>${ic('truck',13)} Pan-India shopping support</span></div>
      </div>
      <div class="story-hero-media"><img src="${src('img:hero')}" alt="Green Ocean nursery plants in Dhanbad"><div class="story-hero-note"><span class="ico">${ic('leaf',19)}</span><span><b>Plants make better days.</b><small>From selecting a plant to caring for it after delivery, we want the journey to feel simple and useful.</small></span></div></div>
    </section>

    <section class="story-trust-v2" aria-label="Green Ocean highlights">
      <div class="story-trust-item"><span class="ti">${ic('leaf',17)}</span><span><b>Nursery roots</b><small>Built around living plants and everyday gardening.</small></span></div>
      <div class="story-trust-item"><span class="ti">${ic('shield',17)}</span><span><b>7-day plant guarantee</b><small>Clear support for eligible unhealthy arrivals.</small></span></div>
      <div class="story-trust-item"><span class="ti">${ic('doc',17)}</span><span><b>Care guidance</b><small>Useful watering, light and repotting articles.</small></span></div>
      <div class="story-trust-item"><span class="ti">${ic('mail',17)}</span><span><b>Human support</b><small>Order, delivery and plant-help contact options.</small></span></div>
    </section>

    <section class="story-intro-v2">
      <article class="story-content-card">
        <div class="story-section-label">Where Green Ocean began</div>
        <h2>A nursery story that moved online without losing the plant-first thinking.</h2>
        <p>${esc(paras[0]||'Green Ocean began with a simple idea: make healthy plants easier to discover and buy with confidence.')}</p>
        ${paras[1]?`<p>${esc(paras[1])}</p>`:''}
        <p>Today, the same idea shapes the Green Ocean website: clear plant categories, useful care information, straightforward delivery and return policies, and support that continues after checkout.</p>
      </article>
      <div class="story-image-stack" aria-label="Green Ocean plant collection">
        <div class="story-image-tile big"><img src="${src('img:hero')}" alt="Healthy indoor plants from Green Ocean"><span>Healthy greens for homes, workspaces and gifting.</span></div>
        <div class="story-image-tile"><img src="${src('img:content1')}" alt="Green Ocean plants and gardening"><span>Plant shopping with useful care context.</span></div>
        <div class="story-image-tile"><img src="${src('img:content4')}" alt="Plant care and nursery experience"><span>Support that continues after delivery.</span></div>
      </div>
    </section>

    <div class="story-section-head"><div><div class="story-section-label">From nursery to your home</div><h2>How the Green Ocean journey works</h2><p>Four simple stages keep plant shopping understandable before, during and after an order.</p></div></div>
    <section class="story-steps-v2">
      <article class="story-step-v2" data-step="01"><span class="si">${ic('search',17)}</span><b>Discover the right plant</b><p>Browse indoor plants, flowering plants, planters and gardening products with clearer product information.</p></article>
      <article class="story-step-v2" data-step="02"><span class="si">${ic('leaf',17)}</span><b>Prepare living products carefully</b><p>Plants need more thoughtful handling than ordinary parcels, so packing and dispatch are approached with that in mind.</p></article>
      <article class="story-step-v2" data-step="03"><span class="si">${ic('truck',17)}</span><b>Keep delivery transparent</b><p>Shipping information, order status and support pages help customers understand what happens after checkout.</p></article>
      <article class="story-step-v2" data-step="04"><span class="si">${ic('sun',17)}</span><b>Help the plant keep growing</b><p>Care articles cover practical topics such as watering, light, repotting and everyday plant health.</p></article>
    </section>

    <div class="story-section-head"><div><div class="story-section-label">What matters to us</div><h2>Simple principles behind the store</h2></div></div>
    <section class="story-values-v2">
      <article class="story-value-v2"><span class="vi">${ic('shield',18)}</span><b>Clear before checkout</b><p>Useful product details, visible policies and support links help customers make informed choices.</p></article>
      <article class="story-value-v2"><span class="vi">${ic('heart',18)}</span><b>Care after delivery</b><p>The relationship should not end when a box arrives, especially when the product is a living plant.</p></article>
      <article class="story-value-v2"><span class="vi">${ic('leaf',18)}</span><b>Practical plant knowledge</b><p>Plant care becomes easier when guidance is simple enough to use in everyday homes and workspaces.</p></article>
    </section>

    <div class="story-section-head"><div><div class="story-section-label">Explore Green Ocean</div><h2>Find a green match for your space.</h2><p>Start with the collections customers use most, then explore the full nursery catalogue.</p></div><a href="#/shop">View all products →</a></div>
    <section class="story-categories-v2">${cats.map((c,i)=>`<a class="story-category-v2" href="#/shop?cat=${encodeURIComponent(c.id)}"><img src="${src('img:'+catImgs[i])}" alt="${esc(c.name)} from Green Ocean" data-fb="${esc(artURI(c.art||'bush').replace(/'/g,'%27'))}" loading="lazy" decoding="async" width="400" height="300"><span><b>${esc(c.name)}</b><small>${esc(c.desc||'Explore this Green Ocean collection')}</small></span></a>`).join('')}</section>

    <section class="story-founder-note"><blockquote>“A greener home can begin with one plant you understand, enjoy and keep growing.”<small>Green Ocean · Balihari, Dhanbad, Jharkhand</small></blockquote><span class="story-founder-mark">${ic('leaf',30)}</span></section>

    <section class="story-bottom-v2"><div><h3>Ready to bring a little more green home?</h3><p>Browse the nursery collection or read practical plant-care guidance before choosing.</p></div><div class="story-bottom-actions"><a class="btn btn-primary" href="#/shop">Shop plants</a><a class="btn btn-line" href="#/page/contact">Contact Green Ocean</a></div></section>
  </div></main>`+footer();
}
function viewReturnsPage(p){
  setGreenOceanPageSEO('returns'); ensureGreenOceanSchema();
  return header('returns')+`<main class="brand-page"><div class="brand-wrap">${backBar('Back to home','#/')}
    <section class="brand-hero returns"><div class="brand-hero-inner"><span class="brand-kicker">${ic('shield',14)} Returns & Refunds</span><h1>Plant support that is clear and practical.</h1><p>Plants are living products, so our returns process focuses first on transit damage, unhealthy arrival and genuine order issues. Read the steps below before submitting a request.</p><div class="brand-badges"><span>${ic('shield',14)} 7-Day Healthy Plant Guarantee</span><span>${ic('mail',14)} Support by email</span><span>${ic('wallet',14)} Refund or replacement after approval</span></div></div></section>
    <div class="brand-grid"><div class="brand-main">
      <section class="brand-card"><div class="brand-icon-title"><span class="bi">${ic('shield',19)}</span><div><h2>7-Day Healthy Plant Guarantee</h2></div></div><p>If a plant or eligible product reaches you damaged or unhealthy, contact <b>${esc(DB.settings.email)}</b> within 7 days of delivery. Please include your order details and clear photos of the plant or product and outer packaging so we can review the issue quickly.</p></section>
      <section class="brand-card"><h2>How a return or refund request works</h2><div class="return-rule"><span class="ri">${ic('doc',18)}</span><div><b>1. Contact us within 7 days</b><p>Share the order number, registered contact details and a short description of what went wrong.</p></div></div><div class="return-rule"><span class="ri">${ic('image',18)}</span><div><b>2. Send useful photos</b><p>For transit damage or an unhealthy plant, photos of the plant, product and package help us review the condition.</p></div></div><div class="return-rule"><span class="ri">${ic('check',18)}</span><div><b>3. We review the request</b><p>If the request is approved, we will arrange the appropriate resolution based on the order and product condition.</p></div></div><div class="return-rule"><span class="ri">${ic('wallet',18)}</span><div><b>4. Replacement or refund</b><p>Approved refunds are normally processed to the original payment method within 5–7 working days. Cash-on-delivery refunds are made to a bank account or UPI.</p></div></div></section>
      <div class="brand-features"><article class="brand-feature"><span class="bi">${ic('check',18)}</span><b>Issues we can review</b><p>Plants arriving damaged or unhealthy, wrong items, missing items, or eligible products damaged in transit.</p></article><article class="brand-feature"><span class="bi">${ic('x',18)}</span><b>What is generally not covered</b><p>Change of mind for living plants, or damage after delivery caused by over-watering, under-watering, pests, unsuitable placement or accidents.</p></article><article class="brand-feature"><span class="bi">${ic('back',18)}</span><b>Order cancellation</b><p>You can cancel an order before dispatch from Your Orders when that option is available. Once dispatched, cancellation may no longer be possible.</p></article><article class="brand-feature"><span class="bi">${ic('box',18)}</span><b>Planters and accessories</b><p>For a planter or non-living item damaged during delivery, contact us promptly with order details and photos of the item and package.</p></article></div>
      <section class="brand-card"><div class="brand-icon-title"><span class="bi">${ic('mail',19)}</span><div><h2>Before you send a request</h2></div></div><p>Keep the damaged item and original packaging until your request has been reviewed. Do not discard a plant, planter or shipping box if we may need additional photos or information to resolve the issue.</p><p>This page should be read together with our Terms & Conditions and Shipping Policy.</p></section>
      <div class="brand-cta"><div><h3>Need help with a delivered order?</h3><p>Send your order details and we’ll guide you through the next step.</p></div><a class="btn btn-primary btn-sq" href="#/page/contact">${ic('mail',15)} Contact Support</a></div>
    </div><aside class="brand-side">${brandSideNav('returns')}<div class="brand-side-card"><h3>Related policies</h3><a class="brand-side-link" href="#/page/shipping"><span class="bi">${ic('truck',15)}</span><span>Shipping Policy</span><span class="arr">›</span></a><a class="brand-side-link" href="#/page/terms"><span class="bi">${ic('doc',15)}</span><span>Terms & Conditions</span><span class="arr">›</span></a><a class="brand-side-link" href="#/page/faq"><span class="bi">${ic('doc',15)}</span><span>FAQ</span><span class="arr">›</span></a></div>${seoDiscoveryCard()}</aside></div>
  </div></main>`+footer();
}
function viewContactPage(p){
  setGreenOceanPageSEO('contact'); ensureGreenOceanSchema();
  const phone=DB.settings.phone||'+91 97189 85034', email=DB.settings.email||'support@greenocean.co.in';
  return header('contact')+`<main class="brand-page"><div class="brand-wrap">${backBar('Back to home','#/')}
    <section class="brand-hero contact"><div class="brand-hero-inner"><span class="brand-kicker">${ic('mail',14)} Contact Green Ocean</span><h1>Questions about plants or an order? Talk to us.</h1><p>Contact our nursery team for plant shopping questions, delivery support, order issues, planters, plant gifts and general Green Ocean help.</p><div class="brand-badges"><span>${ic('home',14)} Balihari, Dhanbad</span><span>${ic('phone',14)} Mon–Sat · 9 AM–7 PM</span><span>${ic('mail',14)} ${esc(email)}</span></div></div></section>
    <div class="brand-grid"><div class="brand-main">
      <div class="contact-cards"><article class="contact-card"><span class="ci">${ic('phone',19)}</span><div><b>Call us</b><a href="tel:${esc(phone.replace(/[^0-9+]/g,''))}">${esc(phone)}</a><p>Monday to Saturday, 9 AM to 7 PM</p></div></article><article class="contact-card"><span class="ci">${ic('mail',19)}</span><div><b>Email support</b><a href="mailto:${esc(email)}">${esc(email)}</a><p>Useful for order, return and policy questions.</p></div></article><article class="contact-card"><span class="ci">${ic('phone',19)}</span><div><b>WhatsApp</b><a href="https://wa.me/${esc(waNumber())}" target="_blank" rel="noopener">Chat with Green Ocean</a><p>Share your order number when asking about an existing order.</p></div></article><article class="contact-card"><span class="ci">${ic('home',19)}</span><div><b>Nursery</b><p>${esc(DB.settings.address||'Balihari, Dhanbad, Jharkhand 828116')}</p><p>Green Ocean plant nursery, Jharkhand.</p></div></article></div>
      <section class="brand-card contact-form-card"><div class="contact-form-head"><span class="ci">${ic('mail',19)}</span><div><h2>Send us a message</h2><p>Tell us what you need help with. For an order issue, include your order number.</p></div></div><form data-act="contactForm" novalidate><div class="row2">${authField('Your name','name','text','name','')}${authField('Email','email','email','email','','')}</div>${authField('Mobile number','phone','tel','phone','','')}<div class="field"><label>Message</label><textarea class="inp" name="msg" data-v="msg" data-label="Message" placeholder="Order number (if any) + how we can help"></textarea></div><input type="text" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true"><div style="display:flex;gap:8px;flex-wrap:wrap">${API.on?`<button class="btn btn-primary btn-sq btn-lg" data-via="api">${ic('mail',15)} Send message</button>`:`<button class="btn btn-primary btn-sq" data-via="wa">${ic('phone',15)} Send on WhatsApp</button><button class="btn btn-line btn-sq" data-via="mail">${ic('mail',15)} Send by email</button>`}</div></form><p class="brand-note">Please do not send passwords, card PINs, CVV numbers or other sensitive payment credentials in a message.</p></section>
      <section class="brand-card"><div class="brand-icon-title"><span class="bi">${ic('leaf',19)}</span><div><h2>What we can help with</h2></div></div><div class="brand-features"><article class="brand-feature"><span class="bi">${ic('search',18)}</span><b>Choosing plants</b><p>Questions about indoor plants, flowering plants, planters, gifting and product details.</p></article><article class="brand-feature"><span class="bi">${ic('truck',18)}</span><b>Orders & delivery</b><p>Order status, shipping questions, address issues and delivery support.</p></article><article class="brand-feature"><span class="bi">${ic('shield',18)}</span><b>Returns & plant guarantee</b><p>Help with damaged or unhealthy arrivals and eligible refund or replacement requests.</p></article><article class="brand-feature"><span class="bi">${ic('leaf',18)}</span><b>Plant care guidance</b><p>Start with our Plant Care Blog for practical watering, light and repotting guidance.</p></article></div></section>
      <div class="brand-cta"><div><h3>Shopping for plants online?</h3><p>Browse Green Ocean’s indoor plants, flowering plants, planters, gardening essentials and plant gifts.</p></div><a class="btn btn-primary btn-sq" href="#/shop">${ic('bag',15)} Browse Plants</a></div>
    </div><aside class="brand-side">${brandSideNav('contact')}<div class="brand-side-card"><h3>Before contacting us</h3><p>For faster order support, keep your order number, registered mobile number and delivery details ready.</p><a class="brand-side-link" href="#/orders"><span class="bi">${ic('bag',15)}</span><span>View Your Orders</span><span class="arr">›</span></a><a class="brand-side-link" href="#/page/faq"><span class="bi">${ic('doc',15)}</span><span>Read FAQ</span><span class="arr">›</span></a></div>${seoDiscoveryCard()}</aside></div>
  </div></main>`+footer();
}

function viewPage(slug){
  const p=DB.pages.find(x=>x.slug===slug&&x.active!==false);
  if(!p)return header()+`<div class="wrap sec panel empty"><h3>Page not found</h3><a class="btn btn-primary btn-sq" href="#/">Go home</a></div>`+footer();
  if(slug==='faq')return viewFaq(p);
  if(slug==='shipping'||slug==='privacy'||slug==='terms')return viewPolicyPage(slug,p);
  if(slug==='story')return viewStoryPage(p);
  if(slug==='returns')return viewReturnsPage(p);
  if(slug==='contact')return viewContactPage(p);
  return header(slug)+`<div class="wrap sec">${backBar('Back','#/')}<div class="panel" style="max-width:720px;margin:0 auto">
    <h1 style="font-family:var(--serif);font-size:28px;margin:0 0 14px;font-weight:600">${esc(p.title)}</h1>
    ${p.body.split('\n').filter(Boolean).map(t=>t.startsWith('## ')?
      `<h3 style="font-family:var(--serif);font-size:19px;font-weight:600;margin:22px 0 6px">${esc(t.slice(3))}</h3>`:
      `<p style="max-width:70ch;margin:0 0 10px">${esc(t)}</p>`).join('')}
    ${slug==='contact'?`<form data-act="contactForm" style="margin-top:14px" novalidate>
      <div class="row2">${authField('Your name','name','text','name','')}${authField('Email','email','email','email','','')}</div>
      ${authField('Mobile number','phone','tel','phone','','')}
      <div class="field"><label>Message</label><textarea class="inp" name="msg" data-v="msg" data-label="Message" placeholder="Write your message"></textarea></div>
      <input type="text" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
      <div style="display:flex;gap:8px;flex-wrap:wrap">
      ${API.on?`<button class="btn btn-primary btn-sq btn-lg" data-via="api">${ic('mail',15)} Send message</button>`:
        `<button class="btn btn-primary btn-sq" data-via="wa">${ic('phone',15)} Send on WhatsApp</button>
        <button class="btn btn-line btn-sq" data-via="mail">${ic('mail',15)} Send by email</button>`}</div></form>`:''}
    </div></div>`+footer();
}
function setBlogSEO(b){
  const isArticle=!!b;
  const title=isArticle?(b.seoTitle||`${b.title} | Green Ocean Plant Care Blog`):'Plant Care Blog | Green Ocean Online Nursery';
  const desc=isArticle?(b.seoDesc||b.excerpt||'Practical plant care guidance from Green Ocean.'):'Practical indoor plant care guides on watering, low light, repotting and everyday plant care from Green Ocean, a plant nursery in Dhanbad, Jharkhand.';
  document.title=title;
  const md=document.querySelector('meta[name="description"]'); if(md)md.setAttribute('content',desc);
  const ot=document.querySelector('meta[property="og:title"]'); if(ot)ot.setAttribute('content',title);
  const od=document.querySelector('meta[property="og:description"]'); if(od)od.setAttribute('content',desc);
}
function ensureBlogSchema(b){
  let el=document.getElementById('go-blog-schema');
  if(!el){el=document.createElement('script');el.id='go-blog-schema';el.type='application/ld+json';document.head.appendChild(el);}
  if(!b){el.textContent=JSON.stringify({'@context':'https://schema.org','@type':'Blog',name:'Green Ocean Plant Care Blog',url:'https://greenocean.co.in/#/blog',description:'Practical plant care articles from Green Ocean.'});return;}
  el.textContent=JSON.stringify({'@context':'https://schema.org','@type':'BlogPosting',headline:b.title,description:b.excerpt||'',datePublished:b.date||'',author:{'@type':'Organization',name:'Green Ocean'},publisher:{'@type':'Organization',name:'Green Ocean',logo:{'@type':'ImageObject',url:absoluteAsset('img:logo')}},mainEntityOfPage:'https://greenocean.co.in/#/blog/'+b.id});
}
function blogReadTime(b){const words=String((b&&b.body)||'').trim().split(/\s+/).filter(Boolean).length;return Math.max(1,Math.ceil(words/180));}
function viewBlog(id){
  const active=DB.blogs.filter(b=>b.active!==false);
  if(id){
    const b=active.find(x=>x.id===id);
    /* Band/hataya blog seedha link se list par chup-chaap nahi —
       saaf sandesh, band blog ka naam/body kahin nahi */
    if(!b)return header('blog')+`<div class="wrap sec empty panel"><h3>That article has moved</h3><p>Ye article ab uplabdh nahi hai. Dusre plant-care guide yahan dekho:</p><a class="btn btn-primary btn-sq" href="#/blog">All plant care articles</a></div>`+footer();
    setBlogSEO(b); ensureBlogSchema(b);
    const rel=active.filter(x=>x.id!==b.id).slice(0,3);
    const paras=String(b.body||'').split(/\n\s*\n|\n/).map(x=>x.trim()).filter(Boolean);
    return header('blog')+`<main class="blog-article"><div class="article-wrap">
      ${backBar('All plant care articles','#/blog')}
      <article class="article-hero"><div class="article-cover">${pic(b)}</div><div class="article-head"><span class="blog-label">${ic('leaf',13)} Plant Care Guide</span><h1>${esc(b.title)}</h1><div class="blog-meta"><span>${ic('doc',13)} ${esc(b.date||'')}</span><span>${ic('clock',13)} ${blogReadTime(b)} min read</span><span>${ic('leaf',13)} Green Ocean</span></div><p class="lead">${esc(b.excerpt||'Practical plant care guidance from our nursery.')}</p></div></article>
      <div class="article-layout"><section class="article-body">${paras.map(t=>`<p>${esc(t)}</p>`).join('')}<div class="article-callout"><b>${ic('leaf',14)} Quick takeaway</b><p>${esc(b.excerpt||'Observe the plant, light and soil before following a fixed routine.')}</p></div></section>
      <aside class="article-side"><div class="article-side-card"><h3>More plant-care guides</h3>${rel.length?rel.map(r=>`<a class="article-related" href="#/blog/${r.id}"><span>${pic(r)}</span><span><b>${esc(r.title)}</b><small>${esc(r.date||'')}</small></span></a>`).join(''):'<p style="font-size:12px;color:var(--muted);margin:0">More guides are coming soon.</p>'}</div><div class="article-side-card"><h3>Need a plant too?</h3><p style="font-size:12.5px;color:var(--muted);line-height:1.55;margin:0 0 10px">Browse indoor plants, flowering plants, planters and gardening essentials.</p><a class="btn btn-primary btn-sq" href="#/shop">Browse Plants</a></div></aside></div>
      <div class="blog-cta"><div><h3>Keep learning, keep growing.</h3><p>Explore more practical guides or find a plant that suits your space.</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-line btn-sq" style="background:#fff" href="#/blog">All Articles</a><a class="btn btn-primary btn-sq" href="#/shop">Shop Plants</a></div></div>
    </div></main>`+footer();
  }
  setBlogSEO(null); ensureBlogSchema(null);
  const list=active, pc=siteContent().plantCare, featured=list.find(x=>x.featured)||list[0], rest=list.filter(x=>!featured||x.id!==featured.id);
  return header('blog')+`<main class="care-home-v3"><div class="care-v3-wrap">
    ${backBar('Back to home','#/')}
    <section class="care-v3-hero">
      <div class="care-v3-copy"><span class="care-v3-kicker">${ic('leaf',14)} ${esc(pc.kicker)}</span><h1>${esc(pc.title)}</h1><p>${esc(pc.sub)}</p><div class="care-v3-topics">${(pc.topics||[]).map(t=>`<span class="care-v3-topic">${ic(t[0]||'leaf',13)} ${esc(t[1])}</span>`).join('')}</div></div>
      ${featured?`<article class="care-v3-feature"><a class="care-v3-feature-img" href="#/blog/${featured.id}" aria-label="Read ${esc(featured.title)}">${pic(featured)}</a><div class="care-v3-feature-card"><span class="care-v3-badge">${ic('star',12)} Featured guide</span><h2><a href="#/blog/${featured.id}">${esc(featured.title)}</a></h2><div class="care-v3-meta"><span>${ic('doc',12)} ${esc(featured.date||'')}</span><span>${ic('clock',12)} ${blogReadTime(featured)} min read</span></div><p>${esc(featured.excerpt||'Practical plant care guidance from Green Ocean.')}</p><a class="care-v3-read" href="#/blog/${featured.id}">Read the guide ${ic('arrow',13)}</a></div></article>`:`<div class="care-v3-feature"><a class="care-v3-feature-img" href="#/shop"><img src="${src('img:hero')}" alt="Healthy indoor plants from Green Ocean" loading="eager" fetchpriority="high" decoding="async"></a><div class="care-v3-feature-card"><span class="care-v3-badge">Plant care</span><h2>Practical guidance for healthier plants.</h2><a class="care-v3-read" href="#/shop">Explore plants ${ic('arrow',13)}</a></div></div>`}
    </section>
    <div class="care-v3-section-head"><div><h2>${esc(pc.latestTitle)}</h2><p>${esc(pc.latestSub)}</p></div><a class="care-v3-shop" href="${esc(safeLink(pc.latestLink))}">${esc(pc.latestCta)} ${ic('arrow',12)}</a></div>
    <section class="care-v3-guides">${(rest.length?rest:list).map(b=>`<a class="care-v3-guide" href="#/blog/${b.id}"><div class="care-v3-guide-img">${pic(b)}</div><div class="care-v3-guide-copy"><span class="blog-label">Plant care</span><h3>${esc(b.title)}</h3><div class="care-v3-meta"><span>${esc(b.date||'')}</span><span>${blogReadTime(b)} min read</span></div><p>${esc(b.excerpt||'')}</p><span class="care-v3-more">Read article ${ic('arrow',13)}</span></div></a>`).join('')}</section>
    <div class="blog-title-row"><div><h2>${esc(pc.basicsTitle)}</h2><p>${esc(pc.basicsSub)}</p></div></div>
    <section class="blog-basics">${(pc.basics||[]).map(t=>`<article class="blog-basic"><span class="bi">${ic(t[0]||'leaf',18)}</span><b>${esc(t[1])}</b><p>${esc(t[2]||'')}</p></article>`).join('')}</section>
    <div class="blog-cta"><div><h3>${esc(pc.ctaTitle)}</h3><p>${esc(pc.ctaSub)}</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-line btn-sq" style="background:#fff" href="${esc(safeLink(pc.contactLink))}">${esc(pc.contactText)}</a><a class="btn btn-primary btn-sq" href="${esc(safeLink(pc.shopLink))}">${esc(pc.shopText)}</a></div></div>
  </div></main>`+footer();
}

/* Round 9 — account patti ka › asal button hai: tap par patti aage
   scroll hoti hai (pehle tap neeche wale Plant care link par ja kar
   galat page khol deta tha), aur end par pahunchte hi arrow + fade
   gayab ho jate hain. Scroll haath se karo tab bhi yahi haal. */
function syncAccountNavMore(){
  const nav=document.querySelector('.account-nav'),wrap=document.querySelector('.account-nav-wrap');
  if(!nav||!wrap)return;
  const atEnd=nav.scrollLeft+nav.clientWidth>=nav.scrollWidth-4;
  wrap.classList.toggle('nav-end',atEnd);
}
function initAccountNavMore(){
  const nav=document.querySelector('.account-nav');
  if(!nav||nav.dataset.moreWired)return;
  nav.dataset.moreWired='1';
  nav.addEventListener('scroll',syncAccountNavMore,{passive:true});
  syncAccountNavMore();
  requestAnimationFrame(syncAccountNavMore);
}
