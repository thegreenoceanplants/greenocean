/* ================= DATA ================= */
function gaEvent(name,params){ try{ if(typeof gtag==='function')gtag('event',name,params||{}); }catch(e){} }
function metaEvent(name,params){ try{ if(typeof fbq==='function')fbq('track',name,params||{}); }catch(e){} }
const KEY='greenocean_v1';
const SEED=()=>({
 settings:{store:'Green Ocean',tag:'Plants, Planters & Gifts',email:'support@greenocean.co.in',phone:'+91 97189 85034',
   address:'Balihari, Dhanbad, Jharkhand 828116',gst:'',currency:'INR',freeShipAbove:0,shipFee:0,priceDelivery59Applied:true,pinDaysMin:4,pinDaysMax:7,
   orderMode:'whatsapp',
   instagram:'https://www.instagram.com/the__green_ocean',
   facebook:'https://www.facebook.com/share/1DXzzjny6W/',
   youtube:'https://youtube.com/@thegreenocean94',
   chat:{enabled:true,greeting:'Namaste! Green Ocean me swagat hai. Plant, delivery ya apne order ke baare me kuch bhi puchho — ya neeche wala koi sawaal dabao.',hoursText:'Mon–Sat, 9 am – 7 pm',openHour:9,closeHour:19,faqs:[]},
   codEnabled:true,razorpayEnabled:true,cashfreeEnabled:true,metaTitle:'Green Ocean — Buy Indoor Plants Online',
   metaDesc:'Healthy nursery-fresh plants, planters and gifts delivered across India.',
   heroTitle:'Happier Spaces Greener Lives',heroSub:'Healthy plants for a better tomorrow. Handpicked from our nursery, delivered to your doorstep.',
   heroKicker:'BRING NATURE HOME',heroNote:'Good Plants\nGood Days',theme:'#0F4632',adminPass:'',adminEmail:'',media:{},homeSlides:[{id:'hs1',img:'img:home_slide_1',link:'#/shop?cat=c1',alt:'Happier Spaces Greener Lives — Green Ocean indoor plant banner'},{id:'hs2',img:'img:home_slide_2',link:'#/shop?cat=c1',alt:'Soft leaves. Softer days. — indoor plant banner'},{id:'hs3',img:'img:home_slide_3',link:'#/shop',alt:'Give your balcony a greener mood — balcony plant banner'},{id:'hs4',img:'img:home_slide_4',link:'#/shop?cat=c6',alt:'A plant gift that keeps growing — Green Ocean gifting banner'}]},
 categories:[
  {id:'c1',name:'Indoor Plants',slug:'indoor',art:'snake',desc:'Low-light friendly greens for every room.',img:'img:cat_indoor'},
  {id:'c2',name:'Flowering Plants',slug:'flowering',art:'flower',desc:'Blooms that lift the whole room.',img:'img:cat_flowering'},
  {id:'c3',name:'Succulents',slug:'succulents',art:'succulent',desc:'Tiny, tough and almost unkillable.',img:'img:cat_succulents'},
  {id:'c4',name:'Planters & Pots',slug:'planters',art:'planter',desc:'Ceramic, terracotta and self-watering.',img:'img:cat_planters'},
  {id:'c5',name:'Gardening Essentials',slug:'gardening',art:'aloe',desc:'Soil, tools and plant food.',img:'img:cat_gardening'},
  {id:'c6',name:'Combos & Gifts',slug:'combos',art:'combo',desc:'Ready-to-gift plant sets.',img:'img:cat_combos'}],
 products:[
  {id:'p1',name:'Snake Plant',sub:'Low Maintenance',cat:'c1',art:'snake',img:'img:prod_snake',price:458,mrp:558,stock:50,rating:0,reviews:0,badge:'Bestseller',active:true,
   desc:'Sansevieria, the plant that forgives everything. Filters indoor air at night and needs water only once a fortnight.',care:{light:'Low to bright indirect',water:'Every 12–15 days',pet:'Keep away from pets'}},
  {id:'p2',name:'Money Plant',sub:'Air Purifying',cat:'c1',art:'money',img:'img:prod_money',price:358,mrp:658,stock:30,rating:0,reviews:0,badge:'50% OFF',active:true,
   desc:'Pothos with glossy heart-shaped leaves. Grows in soil or a bottle of water on your desk.',care:{light:'Indirect sunlight',water:'Twice a week',pet:'Mildly toxic if chewed'}},
  {id:'p3',name:'Peace Lily',sub:'Beautiful Blooms',cat:'c2',art:'lily',img:'img:prod_peace',price:508,mrp:658,stock:25,rating:0,reviews:0,badge:'',active:true,
   desc:'White spathe flowers over deep green leaves. Droops when thirsty, so it tells you exactly what it wants.',care:{light:'Shade to indirect',water:'Twice a week',pet:'Keep away from pets'}},
  {id:'p4',name:'Aloe Vera',sub:'Natural Healer',cat:'c1',art:'aloe',img:'img:prod_aloe',price:308,mrp:458,stock:60,rating:0,reviews:0,badge:'',active:true,
   desc:'Fresh gel for burns and skin, straight from your balcony. Loves sun, hates overwatering.',care:{light:'Bright direct sun',water:'Every 15 days',pet:'Pet safe in small doses'}},
  {id:'p5',name:'ZZ Plant',sub:'Modern & Stylish',cat:'c1',art:'zz',img:'img:prod_zz',price:558,mrp:758,stock:20,rating:0,reviews:0,badge:'',active:true,
   desc:'Waxy, architectural leaves that survive dark corners and forgotten watering cans.',care:{light:'Low light fine',water:'Every 15–20 days',pet:'Keep away from pets'}},
  {id:'p6',name:'Jade Plant',sub:'Good Luck Charm',cat:'c3',art:'succulent',img:'img:cat_succulents',price:338,mrp:408,stock:35,rating:0,reviews:0,badge:'',active:true,
   desc:'Thick coin-shaped leaves, said to bring prosperity. Thrives on neglect and sunlight.',care:{light:'Bright light',water:'Every 10 days',pet:'Keep away from pets'}},
  {id:'p7',name:'Hibiscus',sub:'Bright Blooms',cat:'c2',art:'flower',img:'img:cat_flowering',price:408,mrp:508,stock:18,rating:0,reviews:0,badge:'',active:true,
   desc:'Big tropical flowers all summer. Give it sun and a weekly feed and it will keep going.',care:{light:'Full sun',water:'Daily in summer',pet:'Pet friendly'}},
  {id:'p8',name:'Self-Watering Planter',sub:'8 inch · Ceramic White',cat:'c4',art:'planter',img:'img:selfwater_plant',price:658,mrp:858,stock:40,rating:0,reviews:0,badge:'New',active:true,
   desc:'Built-in reservoir keeps soil evenly moist for up to 10 days. Ideal if you travel.',care:{light:'—',water:'Refill reservoir weekly',pet:'—'}},
  {id:'p9',name:'Terracotta Pot Set',sub:'Set of 3 · Handmade',cat:'c4',art:'planter',img:'img:content4',price:508,mrp:708,stock:28,rating:0,reviews:0,badge:'',active:true,
   desc:'Breathable clay pots with drainage holes and matching trays, thrown by local potters.',care:{light:'—',water:'—',pet:'—'}},
  {id:'p10',name:'Desk Buddy Combo',sub:'3 Plants + Pots',cat:'c6',art:'combo',img:'img:cat_combos',price:958,mrp:1358,stock:15,rating:0,reviews:0,badge:'Combo',active:true,
   desc:'Snake plant, jade and money plant in matching pots. Our most gifted set.',care:{light:'Indirect',water:'Weekly',pet:'Keep away from pets'}},
  {id:'p11',name:'Potting Soil Mix',sub:'5 kg · Ready to use',cat:'c5',art:'bush',img:'img:content3',price:258,mrp:358,stock:100,rating:0,reviews:0,badge:'',active:true,
   desc:'Cocopeat, vermicompost and perlite blended for indoor pots. No smell, no pests.',care:{light:'—',water:'—',pet:'—'}},
  {id:'p12',name:'Areca Palm',sub:'Air Purifying',cat:'c1',art:'bush',img:'img:content2',price:708,mrp:958,stock:12,rating:0,reviews:0,badge:'',active:true,
   desc:'Feathery fronds that fill a corner and pull dry air back to comfortable.',care:{light:'Bright indirect',water:'Twice a week',pet:'Pet friendly'}}],
 orders:[],
 customers:[],
 banners:[
  {id:'b1',title:'Happier Spaces Greener Lives',sub:'BRING NATURE HOME',cta:'Shop Plants',link:'#/shop',art:'bush',img:'img:prod_snake',active:true},
  {id:'b2',title:'Monsoon Green Sale',sub:'UP TO 40% OFF',cta:'Grab the deal',link:'#/shop',art:'money',img:'img:prod_money',active:true},
  {id:'b3',title:'Gift a Plant, Gift a Habit',sub:'COMBOS FROM ₹958',cta:'Shop Combos',link:'#/shop?cat=c6',art:'combo',img:'img:prod_aloe',active:false}],
 coupons:[
  {id:'k1',code:'GREEN10',type:'percent',value:10,min:499,active:true,firstOrderOnly:false,homePromo:true},
  {id:'k3',code:'FREESHIP',type:'ship',value:0,min:0,active:false,firstOrderOnly:true,homePromo:false}],
 blogs:[
  {id:'g1',title:'5 plants that survive a dark flat',excerpt:'North-facing window? These five still grow.',date:'2026-09-02',active:true,art:'zz',img:'img:prod_zz',
   body:'Low light does not mean no light. Snake plant, ZZ, pothos, lucky bamboo and peace lily all manage on the light that bounces off a wall. Water less in low light — the soil dries slower and roots rot faster than leaves dry.'},
  {id:'g2',title:'How often should you really water?',excerpt:'Stop following a schedule. Follow the soil.',date:'2026-08-21',active:true,art:'drop',img:'img:cat_succulents',
   body:'Push a finger two inches into the soil. Dry means water, damp means wait. Pots without drainage holes will kill a plant faster than a missed week ever will.'},
  {id:'g3',title:'Repotting without the panic',excerpt:'Roots circling the pot? It is time.',date:'2026-07-30',active:true,art:'planter',img:'img:selfwater_plant',
   body:'Go one size up, never three. Loosen the root ball, keep the same soil line, water once and then leave it alone for a week.'}],
 reviews:[],
 pages:[
  {id:'pg1',title:'Our Story',slug:'story',active:true,body:'Green Ocean started in 2019 as a half-acre nursery in Balihari, Dhanbad. We grew tired of watching plants arrive at people\'s homes half dead, so we started packing and shipping them ourselves.\n\nEvery plant is grown on our own farm, hardened for two weeks before it ships, and travels in a box designed so the soil never spills onto the leaves. If a plant reaches you unhappy, we replace it within seven days, no photographs of receipts required.'},
  {id:'pg2',title:'Shipping Policy',slug:'shipping',active:true,body:'We ship across India within 2–7 working days. Delivery is free on every order — the delivery cost is already included in the product price.\n\nPlants are dispatched Monday to Thursday so they never sit in a warehouse over a weekend.'},
  {id:'pg3',title:'Returns & Refunds',slug:'returns',active:true,body:'Seven-day healthy plant guarantee. If a plant arrives damaged, write to support@greenocean.co.in within seven days and we will send a replacement or refund the amount to the original payment method within five working days.'},
  {id:'pg4',title:'FAQ',slug:'faq',active:true,body:'Do you deliver to my pincode? — We ship to every serviceable pincode in India.\n\nHow can I pay? Is Cash on Delivery available? — Yes, Cash on Delivery (COD) is available — pay when your order arrives. You can also pay online with UPI, debit/credit card or netbanking at checkout.\n\nHow long does delivery take, and what does it cost? — Delivery usually takes 2–7 working days. Delivery is free on every order — the delivery cost is already included in the product price. Plants are dispatched Monday to Thursday so they never sit in a warehouse over a weekend.\n\nLoyalty card kya hai? Stamp kaise milte hain? — Har complete order par aapko 1 loyalty stamp milta hai. 5 stamp pure hote hi agle order me ek FREE surprise gift (plant ya plant food) jud jata hai — checkout par “Add my free surprise gift” tick karna hai. Aapke stamp Account page par dikhte hain.\n\nWishlist dusre phone me dikhegi? — Sign in karke save ki wishlist aapke account me rehti hai, dusre phone par sign in karte hi wahi list dikhegi. Bina sign in ke wishlist sirf isi phone/browser me rehti hai.\n\nPassword bhool gaya to? — Sign in page par “Forgot password?” dabao, reset link email par aa jayega.\n\nWill the pot be included? — Yes, every plant ships in the pot shown on the product page.\n\nCan I gift-wrap an order? — Add a note at checkout and we will wrap it free.'},
  {id:'pg6',title:'Privacy Policy',slug:'privacy',active:true,body:PRIVACY_TEXT},
  {id:'pg7',title:'Terms & Conditions',slug:'terms',active:true,body:TERMS_TEXT},
  {id:'pg5',title:'Contact',slug:'contact',active:true,body:'Nursery: Balihari, Dhanbad, Jharkhand 828116\nPhone: +91 97189 85034\nEmail: support@greenocean.co.in\n\nWe answer calls between 9am and 7pm, all days except Sunday.'}],
 subscribers:[],
 users:[],
 cart:[],wish:[],wishOwner:'',wishDirty:false,wishMergePending:false,session:null,admin:false,counter:1001
});

let DB;
/* One-time honesty scrub for data saved by older versions (this browser or the
   published store): fixes the "Panters" spelling, removes the invented
   "10,000+ Plant Lovers" claim and demo rows, and makes the free-shipping
   wording match the real rule (₹499 or more). Only known demo ids/strings are
   touched — real orders, reviews and customers are never removed. */
const DEMO_ORDER_IDS=['1001','1000','0999','0998','0997'];
const DEMO_CUSTOMER_IDS=['u1','u2','u3','u4','u5'];
const DEMO_REVIEW_IDS=['r1','r2','r3','r4'];
function scrubText(s){
  return typeof s==='string'?s.replace(/Panters/g,'Planters').replace(/panters/g,'planters')
    .replace(/Free Pan-India Delivery on Orders (?:Above|of) (?:\{freeShipAbove\}|₹[\d,]+)(?: or More)?/g,'Free Pan-India Delivery on Every Order')
    .replace(/Use FREESHIP[^\n]*/g,'Free Delivery on Every Order')
    .replace(/Orders of ₹[\d,]+ or more (?:are delivered free|ship free); below that a flat ₹[\d,]+ (?:delivery charge )?applies\./g,'Delivery is free on every order — the delivery cost is already included in the product price.'):s;
}
/* The old seed shipped a secret 20%-off coupon in this public file, so anyone
   could read and use it. Drop that exact seed row (and the inactive seed
   WELCOME row) from old saved/published data. A coupon the owner created or
   edited themselves (different id/value/min/display) never matches and stays. */
function isSeedSecretCoupon(k){
  if(!k)return false;
  const code=String(k.code||'').toUpperCase();
  if(code==='PLANT'+'20')return String(k.id)==='k2'&&k.type==='percent'&&Number(k.value)===20&&Number(k.min)===999&&!k.homePromo;
  if(code==='WELCOME')return String(k.id)==='k4'&&k.type==='percent'&&Number(k.value)===15&&Number(k.min)===399&&!k.active&&!k.homePromo;
  return false;
}
/* Dummy contact details from very old seed data must NEVER reach a customer,
   not even for the first paint before the published store loads. Anything
   that looks like the old placeholder is replaced with the real details
   before rendering (load() and applyStore() both run this scrub first). */
const REAL_CONTACT={phone:'+91 97189 85034',email:'support@greenocean.co.in',address:'Balihari, Dhanbad, Jharkhand 828116'};
function isDummyPhone(v){ const d=String(v||'').replace(/[^0-9]/g,''); return d.endsWith('9876543210')||d.endsWith('1234567890'); }
function isDummyEmail(v){ return /^(care@greenocean\.in|.*@example\.(com|in|org))$/i.test(String(v||'').trim()); }
function isDummyAddress(v){ const t=String(v||'').trim(); return !t||/^green ocean,?\s*india$/i.test(t)||/826004/.test(t); }
/* Every written form of the dummy numbers: bare, 0-prefixed, 91/+91/0091/
   (+91)/(0)-prefixed, grouped 5+5 with space/hyphen/dot — the whole form is
   replaced, never leaving a stray 0 or 91 behind. A longer digit run that
   merely contains the dummy digits is a different number and stays untouched
   (the (^|[^\d+]) guard plus (?!\d)). Link forms (wa.me/, tel:, ?phone=)
   get the digits-only real number so the link keeps working — including
   ?phone=91-98765-43210, where a separator follows the country code.
   A dummy email at a sentence's end ("Write to care@greenocean.in.") is
   still scrubbed: a trailing dot only blocks when a letter/digit follows
   it (a longer real domain like care@greenocean.in.evil.com stays whole).
   A dummy PIN right after the dummy address is swallowed with it, so the
   real address never shows its PIN twice. */
const DUMMY_PHONE_CORE='(?:98765[\\s.-]?43210|12345[\\s.-]?67890)';
const DUMMY_PHONE_PREFIX='(?:\\(\\+91\\)[\\s.-]?|(?:\\+|00)?91[\\s.-]?|\\(0\\)[\\s.-]?|0[\\s.-]?)?';
function scrubDummyText(s){
  if(typeof s!=='string'||/^data:/i.test(s))return s; /* photo data URLs are never text */
  return s
    .replace(new RegExp('(wa\\.me\\/)'+DUMMY_PHONE_PREFIX+DUMMY_PHONE_CORE+'(?!\\d)','gi'),'$1919718985034')
    .replace(new RegExp('([?&]phone=)(?:\\((?:%2B|\\+)91\\)[\\s.-]?|(?:%2B|\\+|00)?91[\\s.-]?|\\(0\\)[\\s.-]?|0[\\s.-]?)?'+DUMMY_PHONE_CORE+'(?!\\d)','gi'),'$1919718985034')
    .replace(new RegExp('(tel:)'+DUMMY_PHONE_PREFIX+DUMMY_PHONE_CORE+'(?!\\d)','gi'),'$1+919718985034')
    .replace(new RegExp('(^|[^\\d+])'+DUMMY_PHONE_PREFIX+DUMMY_PHONE_CORE+'(?!\\d)','g'),'$1'+REAL_CONTACT.phone)
    .replace(/(^|[^A-Za-z0-9._%+-])care@greenocean\.in(?![A-Za-z0-9-]|\.[A-Za-z0-9])/gi,'$1'+REAL_CONTACT.email)
    .replace(/(^|[^A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@example\.(?:com|in|org)(?![A-Za-z0-9-]|\.[A-Za-z0-9])/gi,'$1'+REAL_CONTACT.email)
    .replace(/(^|[^A-Za-z])green\s+ocean\s*,\s*india(?![A-Za-z])(?:\s*[-,·•|–—]?\s*(?:pin\s*[-:]?\s*)?826004(?!\d))?/gi,'$1'+REAL_CONTACT.address)
    .replace(/(^|[^A-Za-z])green\s+ocean\s+india(?![A-Za-z])(?:\s*[-,·•|–—]?\s*(?:pin\s*[-:]?\s*)?826004(?!\d))?/gi,'$1'+REAL_CONTACT.address)
    .replace(/(^|\D)826004(?!\d)/g,'$1828116');
}
/* The dummy scrub runs over every string of the published store — banner,
   blog, product, category, page title/body, settings content (ribbon,
   footer, chat, home slides) — not just settings contact + page body.
   Structural/secret values are never rewritten: ids, slugs, coupon codes,
   credentials, GST, image/media values (a base64 photo can contain the
   dummy digits by chance) and dates. Personal records (orders, customers,
   subscribers, hidden customers, session) are not store content and are
   never touched either — only the store sections below are walked. */
const SCRUB_SKIP_KEYS=new Set(['id','slug','code','sku','cat','key','icon','art','type','status',
  'adminPass','adminEmail','pass','password','token','secret','apiKey','gst',
  'img','photo','av','image','logo','hero','media','date','createdAt','updatedAt','_key','hiddenCustomers']);
function scrubDummyDeep(v,key){
  if(SCRUB_SKIP_KEYS.has(key))return v;
  if(typeof v==='string')return scrubDummyText(v);
  if(Array.isArray(v)){v.forEach((x,i)=>{v[i]=scrubDummyDeep(x,key);});return v;}
  if(v&&typeof v==='object')Object.keys(v).forEach(k=>{v[k]=scrubDummyDeep(v[k],k);});
  return v;
}
const FAQ_PAYMENT_Q='How can I pay? Is Cash on Delivery available? — Yes, Cash on Delivery (COD) is available — pay when your order arrives. You can also pay online with UPI, debit/credit card or netbanking at checkout.';
const FAQ_DELIVERY_Q='How long does delivery take, and what does it cost? — Delivery usually takes 2–7 working days. Delivery is free on every order — the delivery cost is already included in the product price. Plants are dispatched Monday to Thursday so they never sit in a warehouse over a weekend.';
/* FAQ answers follow the live settings: the free-delivery threshold/charge
   and whether COD is on. Only the exact generated sentences are kept in
   step — an answer the owner wrote themselves is never rewritten. */
function faqSettings(db){
  const s=(db&&db.settings)||{};
  return {cod:s.codEnabled!==false,free:0,fee:0};
}
function faqPaymentQ(db){
  return faqSettings(db).cod?FAQ_PAYMENT_Q
    :'How can I pay? Is Cash on Delivery available? — Cash on Delivery (COD) is not available right now. Please pay online with UPI, debit/credit card or netbanking at checkout.';
}
function faqDeliverySentence(db){
  const f=faqSettings(db);
  return 'Delivery is free on every order — the delivery cost is already included in the product price.';
}
function faqDeliveryQ(db){
  return 'How long does delivery take, and what does it cost? — Delivery usually takes 2–7 working days. '
    +faqDeliverySentence(db)
    +' Plants are dispatched Monday to Thursday so they never sit in a warehouse over a weekend.';
}
function faqHasDeliveryAnswer(body){
  return /how long[^?\n]*(delivery|shipping)/i.test(body)
    ||/(delivery|shipping)[^.\n]{0,80}(working days|charge|cost|free|₹)/i.test(body)
    ||/₹[\d,]+[^.\n]{0,60}(delivery|shipping)/i.test(body);
}
function scrubFaqPage(db,p){
  if(!p||p.slug!=='faq'||typeof p.body!=='string')return;
  const f=faqSettings(db);
  if(f.cod)p.body=p.body.replace(/Cash on Delivery \(COD\) is not available right now\./g,
    'Yes, Cash on Delivery (COD) is available — pay when your order arrives.');
  else p.body=p.body.replace(/Yes, Cash on Delivery \(COD\) is available — pay when your order arrives\./g,
    'Cash on Delivery (COD) is not available right now.');
  p.body=p.body
    .replace(/2[–-]6 working days/g,'2–7 working days')
    .replace(/Orders of ₹[\d,]+ or more are delivered free; below that a flat ₹[\d,]+ delivery charge applies\./g,faqDeliverySentence(db))
    .replace(/Delivery is free on every order\./g,faqDeliverySentence(db));
  /* Payment and delivery answers are added on their own missing-ness: an
     old FAQ that mentions COD but never answers delivery time/cost gets
     only the delivery answer, and vice versa. */
  const add=[];
  if(!/cash on delivery|\bCOD\b/i.test(p.body))add.push(faqPaymentQ(db));
  if(!faqHasDeliveryAnswer(p.body))add.push(faqDeliveryQ(db));
  if(add.length)p.body=(p.body.trim()?p.body.trim()+'\n\n':'')+add.join('\n\n');
}
function scrubStoreData(db){
  if(!db||typeof db!=='object')return db;
  ['settings','products','categories','banners','coupons','blogs','pages','reviews']
    .forEach(k=>{ if(db[k])scrubDummyDeep(db[k],k); });
  if(db.settings){
    db.settings.freeShipAbove=0;db.settings.shipFee=0; /* delivery daam me shamil, hamesha FREE */
    if(isDummyPhone(db.settings.phone))db.settings.phone=REAL_CONTACT.phone;
    if(isDummyEmail(db.settings.email))db.settings.email=REAL_CONTACT.email;
    if(isDummyAddress(db.settings.address))db.settings.address=REAL_CONTACT.address;
  }
  /* FAQ: older published data may miss the payment and/or delivery answer —
     add whichever is missing once; it stays editable from Admin → Pages. */
  (db.pages||[]).forEach(p=>scrubFaqPage(db,p));
  /* Seed-row price/minimum corrections (exact old seed values only — a price
     or minimum the owner set to anything else is never touched). */
  (db.products||[]).forEach(p=>{ if(p&&p.id==='p2'&&p.name==='Money Plant'&&Number(p.price)===20&&Number(p.mrp)===658)p.price=358; });
  (db.coupons||[]).forEach(k=>{ if(k&&String(k.code||'').toUpperCase()==='FREESHIP'){k.min=0;k.active=false;} });
  if(Array.isArray(db.coupons))db.coupons=db.coupons.filter(k=>!isSeedSecretCoupon(k));
  ['categories','products','pages','blogs','banners'].forEach(k=>{
    (db[k]||[]).forEach(x=>{ if(!x)return;
      ['name','title','sub','desc','body','excerpt','seoTitle','seoDesc'].forEach(f=>{ if(typeof x[f]==='string')x[f]=scrubText(x[f]); });
    });
  });
  (db.products||[]).forEach(p=>{
    if(!p)return;
    /* a % OFF badge is always recomputed from price/MRP so it can never lie */
    if(p.badge&&/%|OFF/i.test(p.badge))p.badge=(p.mrp>p.price)?Math.round((1-p.price/p.mrp)*100)+'% OFF':'';
    if(p.name==='Areca Palm'&&p.img==='img:cat_gardening')p.img='img:content2';
  });
  if(Array.isArray(db.orders))db.orders=db.orders.filter(o=>o&&!DEMO_ORDER_IDS.includes(String(o.id)));
  if(Array.isArray(db.customers))db.customers=db.customers.filter(c=>c&&!(DEMO_CUSTOMER_IDS.includes(String(c.id))&&/@mail\.com$/i.test(c.email||'')));
  if(Array.isArray(db.reviews))db.reviews=db.reviews.filter(r=>r&&!DEMO_REVIEW_IDS.includes(String(r.id)));
  if(Array.isArray(db.subscribers))db.subscribers=db.subscribers.filter(s=>s&&!['s1','s2'].includes(String(s.id)));
  const c=db.settings&&db.settings.content;
  if(c){
    (c.ribbon||[]).forEach(x=>{ if(x&&typeof x.text==='string')x.text=scrubText(x.text); });
    const why=c.home&&c.home.why;
    if(Array.isArray(why))c.home.why=why.map(t=>Array.isArray(t)&&/10,000\+|Plant Lovers/i.test(t.join(' '))?['gift','Gift-Ready Packing','Safe, soil-sealed boxes']:t);
    const sup=c.footer&&c.footer.support;
    if(Array.isArray(sup))c.footer.support=sup.map(x=>Array.isArray(x)&&x[0]==='Track Order'&&x[1]==='#/orders'?['Track Order','#/track']:x);
  }
  return db;
}
/* Rating shown to customers comes only from real published reviews. */
function realRating(p){
  const revs=(DB.reviews||[]).filter(r=>r&&r.status==='Published'&&r.product===(p&&p.name));
  if(!revs.length)return {n:0,avg:0};
  return {n:revs.length,avg:Math.round(revs.reduce((a,r)=>a+Number(r.rating||0),0)/revs.length*10)/10};
}
function load(){
  try{const raw=localStorage.getItem(KEY); DB=raw?JSON.parse(raw):SEED();}
  catch(e){DB=SEED();}
  if(!DB||!DB.products)DB=SEED();
  if(!DB.users)DB.users=[];
  /* wishlist: DB.wish is this browser's copy. DB.wishOwner says whose it is
     ('' = guest list, otherwise the signed-in account id it belongs to) and
     DB.wishDirty marks account changes not yet saved to the server. */
  if(!Array.isArray(DB.wish))DB.wish=[];
  DB.wish=[...new Set(DB.wish.filter(x=>typeof x==='string'&&x))].slice(0,200);
  if(typeof DB.wishOwner!=='string')DB.wishOwner='';
  DB.wishDirty=!!DB.wishDirty&&!!DB.wishOwner;
  DB.wishMergePending=!!DB.wishMergePending;
  /* scrub old demo credentials that may still sit in this browser */
  if(DB.settings&&DB.settings.adminPass===('admin'+'123'))DB.settings.adminPass='';
  DB.users=DB.users.filter(u=>u&&u.id!=='u_demo'&&!u.pass);
  try{ if(DB.session&&DB.sessionTemp&&!sessionStorage.getItem('go_sess')){ DB.session=null; } }catch(e){}
  const fresh=SEED().settings;
  Object.keys(fresh).forEach(k=>{ if(DB.settings[k]===undefined)DB.settings[k]=fresh[k]; });
  if(isDummyPhone(DB.settings.phone))DB.settings.phone=fresh.phone;
  if(isDummyAddress(DB.settings.address))DB.settings.address=fresh.address;
  if(isDummyEmail(DB.settings.email))DB.settings.email=fresh.email;
  if(DB.settings.adminEmail==='admin@greenocean.in')DB.settings.adminEmail=fresh.adminEmail;
  if(DB.settings.gst===('20ABCDE'+'1234F1Z5'))DB.settings.gst='';
  if(!DB.settings.media||typeof DB.settings.media!=='object')DB.settings.media={};
  if(!Array.isArray(DB.settings.homeSlides)||DB.settings.homeSlides.length!==4)DB.settings.homeSlides=fresh.homeSlides.map(x=>({...x}));
  if(typeof normalizeAdminContent==='function')normalizeAdminContent(DB);
  SEED().pages.forEach(p=>{ if(!DB.pages.some(x=>x.slug===p.slug))DB.pages.push(p); });
  DB.pages.forEach(p=>{ if(p.body)p.body=scrubDummyText(p.body); });
  if(!DB.subscribers)DB.subscribers=[];
  if(!Array.isArray(DB.coupons))DB.coupons=[];
  DB.coupons.forEach(k=>{
    k.code=String(k.code||'').toUpperCase();
    if(k.firstOrderOnly===undefined)k.firstOrderOnly=(k.code==='FREESHIP');
    if(k.code==='FREESHIP')k.firstOrderOnly=true;
    if(k.homePromo===undefined)k.homePromo=false;
  });
  if(DB.coupons.length&&!DB.coupons.some(k=>k.homePromo)){
    const hp=DB.coupons.find(k=>k.active&&k.type==='percent')||DB.coupons.find(k=>k.active);
    if(hp)hp.homePromo=true;
  }
  scrubStoreData(DB);
  /* Round 12 — admin nahi hai to band cheez local data me bhi na rahe */
  if(!DB.admin&&typeof stripInactivePublic==='function')stripInactivePublic();
}
function save(){ try{localStorage.setItem(KEY,JSON.stringify(DB));}catch(e){} if(typeof schedulePublish==='function')schedulePublish(); }
function resetAll(){ try{localStorage.removeItem(KEY);}catch(e){} DB=SEED(); save(); }

/* ================= helpers ================= */
/* Crop ke baad form ki thumbnail me asal nayi photo turant dikhao —
   generic cartoon dekh kar admin ko lage photo gayab ho gayi, aisa na ho. */
function showPhotoPreview(scopeSel,url){
  const scope=document.querySelector(scopeSel); if(!scope||!url)return;
  let img=scope.querySelector('img.thumb')||scope.querySelector('.ph img')||scope.querySelector('img');
  if(!img){img=document.createElement('img');img.className='thumb';img.alt='New photo preview';
    img.style.cssText='width:84px;height:84px;object-fit:cover;border-radius:12px;display:block;margin:0 0 8px';
    scope.prepend(img);}
  img.removeAttribute('data-fb'); img.onerror=null; img.src=url;
  let note=scope.querySelector('.photo-ready-note');
  if(!note){note=document.createElement('p');note.className='photo-ready-note hinglish-help';
    img.insertAdjacentElement('afterend',note);}
  note.textContent='✓ Nayi photo taiyaar hai — Save dabane par yehi photo lagegi.';
}
/* Round 11 — toast ke liye screen ke upar pakki jagah (strip) banti
   hai: page/drawer/modal/crop sab utna neeche khisak jata hai, isliye
   toast koi shabd, button ya khana dhakta hi nahi (drawer ka Delivery,
   checkout ka Basket total/Pincode/Email, shop ka Add — sab saaf).
   Strip ki unchai toast ke asal naap se banti hai; toast gaya to
   jagah band. */
function syncToastStrip(){
  const box=$('#toasts'); if(!box||!document.body)return;
  const t=box.querySelector('.toast');
  if(t){
    document.body.classList.add('has-toast');
    document.documentElement.style.setProperty('--toast-h',(t.offsetHeight+12)+'px');
  }else{
    document.body.classList.remove('has-toast');
    document.documentElement.style.setProperty('--toast-h','0px');
  }
}
let TOAST_OBSERVER=null;
function watchToastStrip(box){
  if(TOAST_OBSERVER||typeof MutationObserver==='undefined'||!box)return;
  TOAST_OBSERVER=new MutationObserver(()=>syncToastStrip());
  TOAST_OBSERVER.observe(box,{childList:true});
}
function toast(msg,err,action,opt){
  /* Round 11 — ek samay par kul EK toast. Naya sandesh purane ki jagah
     leta hai; Undo wala toast ho aur naya sandesh bina action ke aaye
     (error bhi) to sandesh usi toast me badal jata hai aur Undo button
     bacha rehta hai — do toast chipke kabhi nahi, Undo kabhi nahi khota. */
  const box=$('#toasts'); if(!box)return;
  watchToastStrip(box);
  if(err){
    box.querySelectorAll('.toast:not(.err):not(.has-act)').forEach(t=>t.remove());
    box.querySelectorAll('.toast.err:not(.has-act)').forEach(t=>t.remove());
  }
  if(opt&&opt.replace)box.querySelectorAll('.toast:not(.has-act)').forEach(t=>t.remove());
  const hasAction=!!(action&&action.label&&typeof action.fn==='function');
  let t=box.querySelector('.toast.has-act');
  if(t&&!hasAction){
    /* Undo surakshit: sirf sandesh badlo, samay dobara shuru karo */
    clearTimeout(t._toastTimer);
    t.className='toast has-act'+(err?' err':'')+(opt&&opt.cls?' '+opt.cls:'');
    t.style.opacity='1';
    const span=t.querySelector('span'); if(span)span.textContent=msg;
  }else{
    box.querySelectorAll('.toast').forEach(x=>{clearTimeout(x._toastTimer);x.remove();});
    while(box&&box.children.length>=2){box.firstElementChild.remove();}
    t=document.createElement('div'); t.className='toast'+(err?' err':'')+(action&&action.label?' has-act':'')+(opt&&opt.cls?' '+opt.cls:''); t.setAttribute('role','status');
    const span=document.createElement('span'); span.textContent=msg; t.appendChild(span);
    if(hasAction){
      const b=document.createElement('button'); b.type='button'; b.className='toast-act'; b.textContent=action.label;
      b.onclick=()=>{ t.remove(); action.fn(); }; t.appendChild(b);
    }
    box.appendChild(t);
  }
  syncToastStrip();
  /* Lamba sandesh padhne ka samay mile — chhota toast 2.6s, lamba
     usi hisaab se zyada (zyada se zyada 5.6s). Undo wala zyada ruke. */
  const hold=(hasAction||t.classList.contains('has-act'))?5200:Math.min(5600,2600+Math.max(0,String(msg).length-60)*28);
  clearTimeout(t._toastTimer);
  t._toastTimer=setTimeout(()=>{t.style.opacity='0';t.style.transition='opacity .3s';setTimeout(()=>t.remove(),320);},hold);
}
/* Purana laal error toast turant saaf — naya submit ya safal login ke
   baad purani galti screen par chipki na rahe (dashboard heading dhak
   deti thi). Sirf error toast hat-te hain, safalta wala bana rehta hai. */
function clearErrorToasts(){
  const box=$('#toasts'); if(!box)return;
  box.querySelectorAll('.toast.err').forEach(t=>t.remove());
}
/* Purana safal toast turant saaf — error inline (form box / laal nishan)
   aaye tab bhi. Pehle OTP galat code par "Code sent" toast error ke
   saath khada Google button dhakta rehta tha, kyunki error toast nahi
   inline tha. Undo wala action toast bacha rehta hai. */
function clearSuccessToasts(){
  const box=$('#toasts'); if(!box)return;
  box.querySelectorAll('.toast:not(.err):not(.has-act)').forEach(t=>t.remove());
}
/* Saare purane toast saaf — naya modal/drawer khulte samay. Forgot
   password modal ke upar purana toast header par chipka rehta tha.
   Undo (action) wala toast bacha rehta hai: basket drawer me item
   hatane par setQty Undo banata hai, fir drawer dobara khulta hai —
   wahi safai Undo ko turant mita deti thi, item chup-chaap gayab. */
function clearAllToasts(){
  const box=$('#toasts'); if(!box)return;
  box.querySelectorAll('.toast:not(.has-act)').forEach(t=>t.remove());
}
/* Login par Welcome toast ek hi baar: form wala handler aur Supabase
   SIGNED_IN event dono bolte the, do ek jaise toast aate the. */
let WELCOME_TOAST_AT=0;
function welcomeToast(name){
  const now=Date.now();
  if(now-WELCOME_TOAST_AT<6000)return;
  WELCOME_TOAST_AT=now;
  clearErrorToasts(); /* login safal — purana galat-password toast saaf */
  toast('Welcome'+(name?', '+String(name).split(' ')[0]:'')+'!');
}
function cleanRouteTarget(target){
  target=String(target||'/').trim();
  if(target.startsWith('#/'))target=target.slice(1);
  if(target==='#'||target==='')return '/';
  if(/^https?:\/\//i.test(target)||target.startsWith('mailto:')||target.startsWith('tel:'))return target;
  if(!target.startsWith('/'))target='/'+target.replace(/^#?\/?/,'');
  return target;
}
function adminHashPath(){
  const h=String(location.hash||'');
  return h.startsWith('#/csboss')?h.slice(1):'';
}
function appPath(){return adminHashPath()||((location.pathname||'/')+(location.search||''));}
function go(target,opt={}){
  if(/^(javascript|vbscript|data):/i.test(String(target||'').trim()))return;
  let href=cleanRouteTarget(target);
  if(/^https?:\/\//i.test(href)){location.href=href;return;}
  if(href==='/admin'||href.startsWith('/admin/')||href.startsWith('/admin?'))href='/';
  /* Owner area stays on a hash route (#/csboss) so static hosting never receives it as a page request. The old #/admin route is closed. */
  if(href==='/csboss'||href.startsWith('/csboss/')){
    const next='#'+href;
    FORM_DIRTY=false;closeLayer(true);window.scrollTo(0,0);
    if(location.hash!==next){location.hash=next;}
    else paint();
    return;
  }
  if(opt.replace)history.replaceState({},'',href);else history.pushState({},'',href);
  if(typeof NAV_DEPTH!=='undefined')NAV_DEPTH++;
  FORM_DIRTY=false;closeLayer(true);window.scrollTo(0,0);paint();
}
let layerStack=[];

/* ===== Admin form safety: no outside-click close, unsaved warning, draft =====
   Big admin forms (product/category/blog/coupon/banner/media/page…) must not
   vanish on an accidental outside click. A modal that contains a <form> is
   "guarded": outside clicks do nothing, Cancel/X asks first when something
   was typed, and the typed values auto-save as a draft in THIS browser only
   (localStorage, never sent to the server) so reopening the same form brings
   them back. Saving clears the draft. */
const DRAFT_PREFIX='go_admin_draft_';
const DRAFT_FORMS=new Set(['pForm','cForm','gForm','kForm','bForm','pgForm']);
const DRAFT_MAX_AGE=7*24*60*60*1000;
let modalGuard=null; // {formId, draftKey, initial:JSON string}
function formValues(form){
  const out={};
  if(!form||!form.querySelectorAll)return out;
  form.querySelectorAll('input[name],textarea[name],select[name]').forEach(el=>{
    if(el.type==='file'||el.type==='password')return;
    out[el.name]=el.type==='checkbox'?!!el.checked:String(el.value==null?'':el.value);
  });
  return out;
}
function applyFormValues(form,values){
  if(!form||!values)return 0; let n=0;
  form.querySelectorAll('input[name],textarea[name],select[name]').forEach(el=>{
    if(el.type==='file'||el.type==='password'||!(el.name in values))return;
    if(el.type==='checkbox'){ if(el.checked!==!!values[el.name]){el.checked=!!values[el.name];n++;} }
    else if(String(el.value)!==String(values[el.name])){ el.value=values[el.name]; n++; }
  });
  return n;
}
function draftKeyFor(form){
  /* form.id is shadowed by the hidden <input name="id"> inside these forms,
     so always read the attribute — this was why drafts never saved. */
  const fid=(form&&form.getAttribute?form.getAttribute('id'):'')||(form&&typeof form.id==='string'?form.id:'');
  if(!fid||!DRAFT_FORMS.has(fid))return '';
  const idEl=form.querySelector('input[name="id"]');
  return DRAFT_PREFIX+fid+':'+((idEl&&idEl.value)||'new');
}
function saveDraft(form){
  const key=draftKeyFor(form); if(!key)return;
  try{ localStorage.setItem(key,JSON.stringify({at:Date.now(),values:formValues(form)})); }catch(e){}
}
function loadDraft(form){
  const key=draftKeyFor(form); if(!key)return null;
  try{ const d=JSON.parse(localStorage.getItem(key)||'null');
    if(!d||!d.values)return null;
    if(d.at&&Date.now()-d.at>DRAFT_MAX_AGE){ localStorage.removeItem(key); return null; }
    return d; }catch(e){ return null; }
}
function clearDraft(form){
  const key=draftKeyFor(form); if(!key)return;
  try{ localStorage.removeItem(key); localStorage.removeItem(key+':photo'); }catch(e){}
}
/* Draft photo: crop ki hui photo bhi draft me bache, warna refresh par
   photo chup-chaap gayab hokar cartoon placeholder shop par chali jati
   thi. Size seema ke saath — bahut badi photo draft me nahi rakhenge,
   us samay saaf chetaavni milegi ki abhi save kar lo. */
const DRAFT_PHOTO_MAX=1200000; /* chars; crop encoder cap 950k hai */
function rememberDraftPhoto(formSel,dataUrl){
  const form=document.querySelector(formSel); if(!form||!dataUrl)return false;
  const key=draftKeyFor(form); if(!key)return false;
  if(String(dataUrl).length>DRAFT_PHOTO_MAX){
    if(typeof toast==='function')toast('Photo bahut badi hai, draft me nahi bachegi — refresh se pehle Save kar lo, warna photo dobara chunni padegi.',false,null,{cls:'warn'});
    return false;
  }
  try{ localStorage.setItem(key+':photo',String(dataUrl)); return true; }
  catch(e){
    if(typeof toast==='function')toast('Photo draft me save nahi ho payi (browser jagah bhari hai) — refresh se pehle Save kar lo.',false,null,{cls:'warn'});
    return false;
  }
}
function draftPhotoFor(formSel){
  const form=document.querySelector(formSel); if(!form)return '';
  const key=draftKeyFor(form); if(!key)return '';
  try{ return localStorage.getItem(key+':photo')||''; }catch(e){ return ''; }
}
/* Naya item bina photo save ho to pehle pakka confirm — placeholder
   cartoon chup-chaap shop par kabhi na jaye. */
function confirmNoPhoto(isNew,hasPhoto,what){
  if(!isNew||hasPhoto)return true;
  return typeof confirm!=='function'||confirm('Photo nahi lagi hai — shop par cartoon wali placeholder photo dikhegi.\n\n'+(what||'Ye')+' bina photo ke save karun?');
}
function modalForm(){ const l=document.querySelector('#layer .modal form'); return l||null; }
function modalIsDirty(){
  if(!modalGuard)return false;
  const f=modalForm(); if(!f)return false;
  return JSON.stringify(formValues(f))!==modalGuard.initial;
}
function setupModalGuard(){
  modalGuard=null;
  const f=modalForm(); if(!f||!(f.getAttribute('id')||typeof f.id==='string'))return;
  const draft=loadDraft(f);
  let restored=0;
  if(draft)restored=applyFormValues(f,draft.values);
  modalGuard={formId:f.getAttribute('id')||f.id,draftKey:draftKeyFor(f),initial:JSON.stringify(formValues(f))};
  if(restored&&typeof toast==='function'){
    const isNew=/:new$/.test(modalGuard.draftKey||'');
    let hasPhoto=false;
    try{hasPhoto=!!(modalGuard.draftKey&&localStorage.getItem(modalGuard.draftKey+':photo'));}catch(e){}
    if(isNew&&!hasPhoto&&['pForm','cForm','gForm','bForm'].includes(modalGuard.formId))
      toast('Draft wapas aaya, lekin photo nahi lagi hai — photo chuno, warna shop par cartoon placeholder dikhega.',false,null,{cls:'warn'});
    else if(hasPhoto)
      toast('Draft restored — typed details aur photo dono wapas aa gaye. Save to keep them.');
    else
      toast('Draft restored — your typed details are back. Save to keep them.');
  }
  const onEdit=()=>{ saveDraft(f); };
  f.addEventListener('input',onEdit); f.addEventListener('change',onEdit);
}
/* Returns true when the layer may close. Save buttons inside the modal close
   without asking (and clear the draft); Cancel/X asks when unsaved typing
   exists. force=true is for navigation/programmatic closes. */
function requestCloseLayer(force){
  const f=modalForm();
  if(force==='saved'){ if(f)clearDraft(f); return true; } // save handlers say so explicitly
  if(force||!modalGuard||!f)return true; // navigation keeps the draft
  if(modalIsDirty()){
    const msg='Bhara hua save nahi hua hai, band karun?'+(modalGuard.draftKey
      ?'\n(Your typed details are saved as a draft in this browser and will come back when you open this form again.)'
      :'\n(Unsaved details will be lost.)');
    const yes=typeof confirm==='function'&&confirm(msg);
    if(!yes)return false;
  }
  return true;
}
/* confirmBox me mana karne (Nahi button / X / bahar tap / Escape) par
   chalne wala kaam. Haan dabane par ye saaf ho jata hai, isliye sirf
   mana wala raasta hi ise chalata hai. */
let CONFIRM_ON_NO=null;
function closeLayer(force){
  if(!requestCloseLayer(force))return false;
  $('#layer').innerHTML=''; layerStack=[]; modalGuard=null; document.body.style.overflow='';
  document.body.classList.remove('layer-open');
  if(CONFIRM_ON_NO){const onNo=CONFIRM_ON_NO; CONFIRM_ON_NO=null; onNo();}
  return true;
}
function openModal(title,bodyHTML,footHTML){
  CONFIRM_ON_NO=null; /* purana confirm bina jawab ke badal gaya */
  clearAllToasts(); /* naya modal = purana toast header se saaf */
  document.body.style.overflow='hidden';
  document.body.classList.add('layer-open'); /* chat bubble modal ke upar na aaye */
  $('#layer').innerHTML=`<div class="ov" data-close="1"><div class="modal" role="dialog" aria-modal="true">
    <div class="modal-h"><h3>${esc(title)}</h3><button class="icon-btn" data-close="1" aria-label="Close">${ic('x',20)}</button></div>
    <div class="modal-b">${bodyHTML}</div>${footHTML?`<div class="modal-f">${footHTML}</div>`:''}</div></div>`;
  if(typeof upgradeInternalLinks==='function')upgradeInternalLinks($('#layer'));
  setupModalGuard();
}

/* ===== Plant auto-fill planning (pure, testable) =====
   Given a typed plant name, decide what description/care can be filled
   honestly: first a matching store product, else a Wikipedia summary passed
   in by the caller. Never invents price/stock; fields without reliable
   information are reported in `missing` for manual entry. */
function normPlantName(s){ return String(s||'').toLowerCase().replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim(); }
function matchStorePlant(name,products,excludeId){
  const n=normPlantName(name); if(!n)return null;
  const list=(products||[]).filter(p=>p&&p.id!==excludeId&&p.name);
  const exact=list.find(p=>normPlantName(p.name)===n);
  if(exact)return exact;
  const words=n.split(' ').filter(w=>w.length>2&&w!=='plant');
  if(words.length<2)return null; // one generic word ("Rose", "Lily") is not enough to guess
  const typed=n.split(' ');
  const cands=list.filter(p=>{
    const pw=normPlantName(p.name).split(' ');
    const pwMeaningful=pw.filter(w=>w.length>2&&w!=='plant');
    return words.every(w=>pw.includes(w))||
      (pwMeaningful.length>=1&&pw.every(w=>typed.includes(w)));
  });
  return cands.length===1?cands[0]:null; // ambiguous -> no guess
}

/* Built-in plant knowledge for common nursery plants, so auto-fill works
   even when Wikipedia/internet is unreachable. General care guidance only —
   price/stock/pot/height are NEVER filled from here, and every field stays
   editable. Unknown plants still return 'none' (no invented information). */
const PLANT_KB=[
 {keys:['tradescantia','wandering jew','purple heart','turtle vine','nanouk','fluminensis'],
  sub:'Trailing Foliage Plant',
  desc:'Tradescantia is a fast-growing trailing plant with colourful striped leaves. It looks lovely spilling from a hanging pot or shelf edge, roots easily from cuttings, and colours up best in bright light.',
  light:'Bright indirect light (morning sun is fine)',water:'Water when the top soil feels dry — keep lightly moist, never soggy',pet:'Keep away from pets'},
 {keys:['string of pearls','senecio rowleyanus'],
  sub:'Trailing Succulent',
  desc:'String of Pearls is a trailing succulent with bead-like round leaves on long stems. Perfect for hanging pots and high shelves where the strands can cascade down.',
  light:'Bright light with some morning sun',water:'Water sparingly, only when soil is fully dry',pet:'Keep away from pets'},
 {keys:['echeveria','lakshmi kamal'],
  sub:'Rosette Succulent',
  desc:'Echeveria (Lakshmi Kamal) forms a neat rosette of thick, fleshy leaves. A slow-growing, low-maintenance succulent for sunny desks and balconies.',
  light:'Bright direct sun (4–6 hours)',water:'Water only when soil is fully dry; avoid wetting the rosette',pet:'Pet friendly'},
 {keys:["burro's tail",'burros tail','sedum morganianum','donkey tail'],
  sub:'Trailing Succulent',
  desc:"Burro's Tail is a trailing succulent with plump blue-green leaves packed along hanging stems. Handle gently — leaves drop easily but root again in soil.",
  light:'Bright light, some direct sun',water:'Water sparingly when soil is fully dry',pet:'Pet friendly'},
 {keys:['haworthia'],
  sub:'Mini Succulent',
  desc:'Haworthia is a compact rosette succulent with striped, pointed leaves. One of the easiest desk plants — slow growing and very forgiving.',
  light:'Bright indirect light',water:'Water every 2–3 weeks, when soil is dry',pet:'Pet friendly'},
 {keys:['baby sunrose','baby sun rose','aptenia'],
  sub:'Trailing Flowering Plant',
  desc:'Baby Sunrose is a trailing plant with glossy heart-shaped leaves and small pink-red flowers in sun. Great for hanging baskets and balcony edges.',
  light:'Full sun to bright light',water:'Water when top soil is dry',pet:'Pet friendly'},
 {keys:['copper coin','pilea','chinese money'],
  sub:'Coin-Leaf Plant',
  desc:'Copper Coin (Pilea) has round coin-shaped leaves on slender stems and sends out baby plants from the base. A cheerful, easy indoor plant.',
  light:'Bright indirect light',water:'Water when top soil is dry',pet:'Pet friendly'},
 {keys:['snake plant','sansevieria'],
  sub:'Low Maintenance',
  desc:'Snake Plant (Sansevieria) is one of the toughest indoor plants — upright sword-like leaves, happy in low light, and needs water only once in a while.',
  light:'Low to bright indirect light',water:'Every 12–15 days, when soil is dry',pet:'Keep away from pets'},
 {keys:['money plant','pothos','epipremnum'],
  sub:'Air Purifying',
  desc:'Money Plant (Pothos) has glossy heart-shaped leaves and trails beautifully from shelves. Grows in soil or even a bottle of water.',
  light:'Indirect sunlight',water:'Twice a week, when top soil is dry',pet:'Mildly toxic if chewed'},
 {keys:['peace lily','spathiphyllum'],
  sub:'Beautiful Blooms',
  desc:'Peace Lily has deep green leaves with elegant white flowers. It droops when thirsty, so it tells you exactly when it wants water.',
  light:'Shade to indirect light',water:'Twice a week, keep soil lightly moist',pet:'Keep away from pets'},
 {keys:['aloe vera','aloe'],
  sub:'Natural Healer',
  desc:'Aloe Vera stores soothing gel in its thick leaves. Loves sun and hates overwatering — a balcony essential.',
  light:'Bright direct sun',water:'Every 15 days, when soil is dry',pet:'Pet safe in small doses'},
 {keys:['zz plant','zamioculcas'],
  sub:'Modern & Stylish',
  desc:'ZZ Plant has waxy, architectural leaves and survives dark corners and forgotten watering. Very low maintenance.',
  light:'Low light fine',water:'Every 15–20 days',pet:'Keep away from pets'},
 {keys:['jade plant','crassula'],
  sub:'Good Luck Charm',
  desc:'Jade Plant has thick coin-shaped leaves and is said to bring prosperity. Thrives on sunlight and a little neglect.',
  light:'Bright light',water:'Every 10 days, when soil is dry',pet:'Keep away from pets'},
 {keys:['areca palm','areca'],
  sub:'Air Purifying',
  desc:'Areca Palm has feathery fronds that fill a corner and make dry air feel comfortable. A classic indoor palm.',
  light:'Bright indirect light',water:'Twice a week, keep lightly moist',pet:'Pet friendly'},
 {keys:['hibiscus'],
  sub:'Bright Blooms',
  desc:'Hibiscus gives big tropical flowers through the warm months. Give it sun and regular feeding and it keeps blooming.',
  light:'Full sun',water:'Daily in summer, when top soil is dry',pet:'Pet friendly'},
];
function plantKbMatch(name){
  const n=' '+normPlantName(name)+' ';
  if(n.trim().length<3)return null;
  return PLANT_KB.find(k=>k.keys.some(key=>n.includes(' '+normPlantName(key)+' ')||n.trim()===normPlantName(key)))||null;
}
function planPlantAutoFill(name,products,wiki,excludeId){
  const fields={},missing=[];
  const hit=matchStorePlant(name,products,excludeId);
  if(hit){
    if(hit.desc)fields.desc=hit.desc;
    if(hit.sub)fields.sub=hit.sub;
    if(hit.care){ if(hit.care.light)fields.light=hit.care.light;
      if(hit.care.water)fields.water=hit.care.water;
      if(hit.care.pet)fields.pet=hit.care.pet; }
    if(normPlantName(hit.name)===normPlantName(name)){
      if(hit.potSize)fields.potSize=hit.potSize;
      if(hit.plantHeight)fields.plantHeight=hit.plantHeight;
      if(hit.inBox)fields.inBox=hit.inBox;
    }
    ['desc','light','water','pet','potSize','plantHeight'].forEach(k=>{if(!fields[k])missing.push(k);});
    return {source:'store',matched:hit.name,fields,missing};
  }
  if(wiki&&wiki.extract){
    const clean=String(wiki.extract).replace(/\s+/g,' ').trim();
    const sentences=clean.match(/[^.!?]+[.!?]+/g)||[clean];
    let desc=''; for(const s of sentences){ if((desc+s).length>320)break; desc+=s; }
    fields.desc=(desc||clean.slice(0,320)).trim();
    const ex=clean.toLowerCase();
    if(/houseplant|indoor/.test(ex))fields.light='Bright indirect light (general guidance — please verify)';
    else if(/full sun|sunlight/.test(ex))fields.light='Bright sunlight (general guidance — please verify)';
    else if(/shade/.test(ex))fields.light='Partial shade (general guidance — please verify)';
    if(/succulent|cactus|drought/.test(ex))fields.water='Water sparingly, only when soil is fully dry (general guidance — please verify)';
    if(/toxic|poisonous/.test(ex)&&!/not toxic|non[- ]toxic|not poisonous/.test(ex))fields.pet='Keep away from pets (reported toxic — please verify)';
    ['light','water','pet','potSize','plantHeight'].forEach(k=>{if(!fields[k])missing.push(k);});
    return {source:'wikipedia',matched:wiki.title||name,fields,missing};
  }
  const kb=plantKbMatch(name);
  if(kb){
    fields.desc=kb.desc; fields.sub=kb.sub;
    fields.light=kb.light+' (general guidance — please verify)';
    fields.water=kb.water+' (general guidance — please verify)';
    fields.pet=kb.pet;
    return {source:'kb',matched:name,fields,missing:['potSize','plantHeight']};
  }
  return {source:'none',matched:'',fields,missing:['desc','light','water','pet','potSize','plantHeight']};
}
function openDrawer(title,bodyHTML,footHTML,side){
  modalGuard=null;
  CONFIRM_ON_NO=null;
  clearAllToasts(); /* drawer bhi naya layer hai — purana toast saaf */
  document.body.style.overflow='hidden';
  document.body.classList.add('layer-open'); /* chat bubble drawer ke button na dhake */
  $('#layer').innerHTML=`<div class="ov" data-close="1"></div><aside class="drawer${side==='left'?' left':''}">
    <div class="drawer-h"><h3>${esc(title)}</h3><button class="icon-btn" data-close="1" aria-label="Close">${ic('x',20)}</button></div>
    <div class="drawer-b">${bodyHTML}</div>${footHTML?`<div class="drawer-f">${footHTML}</div>`:''}</aside>`;
  if(typeof upgradeInternalLinks==='function')upgradeInternalLinks($('#layer'));
}
function confirmBox(msg,onYes,opt){
  opt=opt||{};
  openModal(opt.title||'Please confirm',`<p style="margin:0;font-size:14.5px;line-height:1.55">${esc(msg)}</p>`,
    `<button class="btn btn-line btn-sq" data-close="1">${esc(opt.noLabel||'Keep it')}</button><button class="btn btn-primary btn-sq" id="cfmYes">${esc(opt.yesLabel||'Yes, continue')}</button>`);
  CONFIRM_ON_NO=typeof opt.onNo==='function'?opt.onNo:null;
  $('#cfmYes').onclick=()=>{CONFIRM_ON_NO=null;closeLayer();onYes();};
}
const prod=id=>DB.products.find(p=>p.id===id);
const cat=id=>DB.categories.find(c=>c.id===id);
const cartCount=()=>DB.cart.reduce((s,i)=>s+i.qty,0);
const cartSubtotal=()=>DB.cart.reduce((s,i)=>{const p=prod(i.id);return s+(p?p.price*i.qty:0);},0);
const ADD_GUARD={};
/* Round 12 — band (inactive) ya hata hua product basket me purana pada
   ho to chup-chaap nahi, saaf chetaavni sandesh ke saath hate. Naam
   nahi bolte (band cheez public ko na dikhe), ginti bolte hain. */
let CART_PRUNE_NOTED='';
function pruneUnavailableCart(notify){
  if(!DB||!Array.isArray(DB.cart)||!DB.cart.length)return 0;
  const removed=DB.cart.filter(l=>{const p=prod(l.id);return !p||p.active===false;});
  if(!removed.length)return 0;
  DB.cart=DB.cart.filter(l=>{const p=prod(l.id);return p&&p.active!==false;});
  try{localStorage.setItem(KEY,JSON.stringify(DB));}catch(e){}
  const sig=removed.map(l=>l.id).sort().join(',');
  if(notify!==false&&CART_PRUNE_NOTED!==sig){CART_PRUNE_NOTED=sig;
    toast('Basket se '+(removed.length===1?'ek plant':removed.length+' plant')+' hat gaya hai kyunki wo ab uplabdh nahi hai — baki basket waisa hi hai.',false,null,{cls:'warn'});}
  return removed.length;
}
/* Public browser me band cheez ka data hi na rahe (admin sign-out /
   purana local data). Admin login par poora store server se aata hai. */
function stripInactivePublic(){
  if(!DB)return;
  ['products','categories','banners','blogs','pages'].forEach(k=>{
    if(Array.isArray(DB[k]))DB[k]=DB[k].filter(x=>x&&x.active!==false);});
  if(Array.isArray(DB.wish))DB.wish=DB.wish.filter(id=>{const p=prod(id);return p&&p.active!==false;});
}
function addToCart(id,qty,guarded){
  /* Double-tap / lagatar tap-tap on Add must not silently raise qty:
     har roka gaya tap guard ko apne samay se aage badhata hai, isliye
     jab tak tap-tap chalta rahe qty wahi rehta hai. Tap rukne ke
     900ms baad wala asal dusra add qty badha sakta hai.
     Reorder passes an explicit qty and is never blocked. */
  if(!qty||guarded){
    const now=Date.now();
    if(ADD_GUARD[id]&&now-ADD_GUARD[id]<900){
      ADD_GUARD[id]=now; /* roka tap guard badhaye — tap-tap qty na badhaye */
      const p0=prod(id),l0=DB.cart.find(i=>i.id===id);
      toast((p0?p0.name:'Item')+' basket me hai (qty '+(l0?l0.qty:1)+') — ruk kar dabao, ek aur judega',false,null,{replace:true});
      return;
    }
    ADD_GUARD[id]=now;
  }
  const p=prod(id); if(!p||p.active===false){toast('Ye plant ab uplabdh nahi hai',false,null,{cls:'warn'});return;}
  if(p.stock<1){toast('Ye plant abhi stock me nahi hai',true);return;}
  const line=DB.cart.find(i=>i.id===id);
  if(line)line.qty=Math.min(line.qty+(qty||1),p.stock); else DB.cart.push({id,qty:Math.min(qty||1,p.stock)});
  const nowLine=DB.cart.find(i=>i.id===id);
  save(); paint();
  if(typeof recheckCouponAfterCartChange==='function')recheckCouponAfterCartChange();
  /* Ek samay par ek hi basket toast — naya purane ko badle, do
     chipke toast header na dhakein. */
  toast(p.name+' added to basket (qty '+(nowLine?nowLine.qty:1)+')',false,null,{replace:true});
  gaEvent('add_to_cart',{currency:'INR',value:p.price*(qty||1),items:[{item_id:p.id,item_name:p.name,price:p.price,quantity:qty||1}]});
  metaEvent('AddToCart',{content_ids:[p.id],content_type:'product',content_name:p.name,currency:'INR',value:p.price*(qty||1)});
}
function setQty(id,q){
  const line=DB.cart.find(i=>i.id===id); if(!line)return;
  const p=prod(id), prevQty=line.qty, idx=DB.cart.indexOf(line);
  line.qty=Math.max(0,Math.min(q,p?p.stock:99));
  if(line.qty===0){
    DB.cart=DB.cart.filter(i=>i.id!==id);
    save(); paint();
    if(typeof recheckCouponAfterCartChange==='function')recheckCouponAfterCartChange();
    toast((p?p.name:'Item')+' removed from basket',false,{label:'Undo',fn:()=>{
      if(!DB.cart.some(i=>i.id===id))DB.cart.splice(Math.min(idx,DB.cart.length),0,{id,qty:prevQty});
      save(); paint(); if(document.querySelector('.drawer')&&typeof openCart==='function')openCart();
      toast((p?p.name:'Item')+' is back in your basket');
    }});
    return;
  }
  save(); paint();
  if(typeof recheckCouponAfterCartChange==='function')recheckCouponAfterCartChange();
}
/* Round 14 — wishlist remove/undo ke baad bache item screen par dikhein.
   Neeche scroll karke remove karne par page chhota ho jata tha aur
   screen footer par gir jati thi. Sirf tab scroll adjust karo jab
   koi bacha card screen par dikh hi na raha ho — 6-item wala sahi
   haal (card dikh raha hai) bilkul na hile. */
function ensureWishCardVisible(){
  if(!(location.pathname.startsWith('/wishlist')||location.hash.startsWith('#/wishlist')))return;
  const cards=[...document.querySelectorAll('.card')];
  if(!cards.length)return;
  const anyVisible=cards.some(e=>{const r=e.getBoundingClientRect();
    return r.bottom>140&&r.top<innerHeight-40;});
  if(anyVisible)return;
  const h=document.querySelector('.sec-head');
  const target=h||cards[0];
  const y=target.getBoundingClientRect().top+window.scrollY-128;
  window.scrollTo({top:Math.max(0,y),behavior:'instant'});
}
function toggleWish(id){
  const p=prod(id);
  if((!p||p.active===false)&&!DB.wish.includes(id)){toast('Ye plant ab uplabdh nahi hai',false,null,{cls:'warn'});return;}
  if(DB.wish.includes(id)){
    const wishIdx=DB.wish.indexOf(id);
    DB.wish=DB.wish.filter(w=>w!==id);
    toast((p?p.name:'Item')+' removed from wishlist',false,{label:'Undo',fn:()=>{
      /* Undo par wahi jagah wapas — pehla item dusre number par nahi */
      if(!DB.wish.includes(id))DB.wish.splice(Math.min(wishIdx,DB.wish.length),0,id);
      if(DB.session&&DB.session.id&&!DB.wishMergePending){DB.wishOwner=DB.session.id;DB.wishDirty=true;}
      save(); paint(); if(typeof WISH!=='undefined')WISH.push();
      requestAnimationFrame(ensureWishCardVisible);
    }});
  }
  else{
    if(DB.wish.length>=200){toast('Your wishlist is full (200 items)',true);return;}
    DB.wish.push(id);
    toast(DB.session?'Saved to wishlist':'Saved on this phone — sign in to see your wishlist on other phones too');
  }
  /* Signed in: the account list on the server is updated right away (see
     WISH in supabase-auth.js). Offline/server down: wishDirty stays set and
     the browser copy keeps working until the next successful sync. */
  if(DB.session&&DB.session.id&&!DB.wishMergePending){DB.wishOwner=DB.session.id;DB.wishDirty=true;}
  save(); paint();
  if(typeof WISH!=='undefined')WISH.push();
  requestAnimationFrame(ensureWishCardVisible);
}
function stars(r){ const full=Math.round(r); let s=''; for(let i=0;i<5;i++)s+=`<i>${i<full?'★':'☆'}</i>`; return s; }
function discount(p){ return p.mrp>p.price?Math.round((1-p.price/p.mrp)*100):0; }


/* ===== Photo OCR name extraction (pure, testable) =====
   The owner's product photos carry the plant name written on the photo
   (usually at the bottom). Given OCR text, pick the most name-like line.
   Returns '' when nothing looks like a name — never guesses. */
function extractPlantNameFromOcr(text){
  const lines=String(text||'').split(/\n+/).map(l=>l.replace(/[^A-Za-z'’\- ]+/g,' ').replace(/\s+/g,' ').trim()).filter(Boolean);
  const BAD=/^(price|mrp|rs|inr|offer|sale|buy|shop|www|http|care|water|light|delivery|cod|free|off|only|new|best|seller|combo|pack|set|inch|pot|thank|you|order|now|welcome|home|green|ocean|happy|birthday|love|gift|gifts|india|online|store|nursery)$/i;
  const BAD_PHRASE=/^(green ocean|thank you|order now|welcome home|plant care|best seller|free delivery)$/i;
  let best='',bestScore=-1;
  lines.forEach((line,idx)=>{
    const words=line.split(' ').filter(w=>w.length>=2);
    if(words.length<2||words.length>4)return;
    if(BAD_PHRASE.test(line)||words.some(w=>BAD.test(w)))return;
    if(!words.every(w=>/^[A-Za-z][a-z'’-]*$/.test(w)||/^[A-Z][A-Z'’-]*$/.test(w)))return;
    let score=0;
    if(words.every(w=>/^[A-Z]/.test(w)))score+=3;          // Title Case like a written name
    if(words.length===2)score+=2;                          // "Tradescantia Fluminensis"
    score+=idx;                                            // name is usually at the bottom
    if(score>bestScore){bestScore=score;best=words.map(w=>w[0].toUpperCase()+w.slice(1).toLowerCase()).join(' ');}
  });
  return bestScore>=3?best:'';
}


/* Top identification suggestion -> admin confirmation text data (pure). */
function topIdentifySuggestion(suggestions){
  const list=(suggestions||[]).filter(x=>x&&x.name);
  if(!list.length)return null;
  const top=list[0];
  const pct=Math.max(0,Math.min(100,Math.round(top.score||0)));
  return {name:top.common?top.common+' ('+top.name+')':top.name,
    fillName:top.common||top.name,pct,lowConfidence:pct<50};
}
