/* ================= GREEN OCEAN CHAT =================
   Original help chat for Green Ocean: greeting + quick questions with
   instant answers from the store's own settings, and a WhatsApp hand-off
   when a person is needed. Nothing typed here is sent to or saved on a
   server — the conversation lives only in this browser tab. */
const GO_CHAT={open:false,started:false,msgs:[]};
function chatCfg(){
  const s=(typeof DB!=='undefined'&&DB.settings)||{};
  const c=s.chat&&typeof s.chat==='object'?s.chat:{};
  return {
    enabled:c.enabled!==false,
    greeting:String(c.greeting||'Namaste! Welcome to Green Ocean. Ask us about plants, delivery or your order — or tap a question below.'),
    hoursText:String(c.hoursText||'Mon–Sat, 9 am – 7 pm'),
    openHour:Number.isFinite(+c.openHour)?+c.openHour:9,
    closeHour:Number.isFinite(+c.closeHour)?+c.closeHour:19,
    faqs:Array.isArray(c.faqs)&&c.faqs.length?c.faqs:chatDefaultFaqs()
  };
}
function chatDefaultFaqs(){
  const s=(typeof DB!=='undefined'&&DB.settings)||{};
  const free=s.freeShipAbove??499, fee=s.shipFee??59;
  return [
    {q:'Track my order',keywords:'track order status where parcel delivery status',
     a:'You can track your order any time on our Track Order page — you only need your order ID and mobile number, no login needed. Tap here: #/track'},
    {q:'Delivery time & charges',keywords:'delivery time days shipping charge fee pincode dispatch',
     a:'We deliver across India, usually within 2 to 6 working days. Plants are dispatched Monday to Thursday so they never sit in a warehouse over a weekend. Delivery is free on orders of ₹'+free+' or more; below that a ₹'+fee+' delivery fee applies.'},
    {q:'Is COD available?',keywords:'cod cash on delivery payment upi card pay',
     a:s.codEnabled!==false
       ?'Yes, Cash on Delivery is available. You can also pay online with UPI or card at checkout — whichever is easier for you.'
       :'Cash on Delivery is not available right now. Please pay online with UPI or card at checkout.'},
    {q:'Damaged plant / replacement',keywords:'damaged broken return replacement refund guarantee unhealthy dead',
     a:'Every plant carries our 7-Day Healthy Plant Guarantee. If your plant arrives damaged or unhealthy, tell us within 7 days of delivery with photos of the plant and box, and we will send a replacement or refund you within 5 to 7 working days of approval.'},
    {q:'Plant care help',keywords:'care water watering sunlight light yellow leaves dying soil',
     a:'Most indoor plants like bright indirect light and water only when the top soil feels dry — over-watering hurts more than under-watering. Every product page on our site lists light and watering needs for that plant. Still unsure? Message us a photo on WhatsApp and we will guide you.'},
    {q:'Offers & first order',keywords:'offer discount coupon freeship first order sale',
     a:'New customers can use code FREESHIP on their first order for free shipping. One coupon can be used per order.'},
    {q:'Bulk / gifting orders',keywords:'bulk wholesale gift gifting corporate wedding return gift quantity',
     a:'We happily take bulk and gifting orders — wedding return gifts, office plants and events. Message us on WhatsApp with the quantity and city, and we will share the best price.'},
    {q:'Cancel my order',keywords:'cancel cancellation change address',
     a:'You can cancel free of charge from the Your Orders page any time before dispatch. Once dispatched, an order cannot be cancelled. Need an address change? Message us on WhatsApp quickly with your order ID.'}
  ];
}
function chatIsOpenNow(cfg){
  try{
    const ist=new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Kolkata'}));
    const day=ist.getDay(), hour=ist.getHours();
    return day!==0&&hour>=cfg.openHour&&hour<cfg.closeHour;
  }catch(e){return true;}
}
function chatEsc(t){return String(t==null?'':t).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
function chatLinkify(t){
  return chatEsc(t).replace(/#\/[a-z]+(?:\/[A-Za-z0-9_-]+)?/g,m=>'<a href="'+m+'" data-chat-link="1">'+(m==='#/track'?'Track Order page':m.indexOf('#/product/')===0?'View this plant':m)+'</a>');
}
function chatWhatsAppLink(question){
  const n=typeof waNumber==='function'?waNumber():'';
  if(!n)return '';
  const oid=(String(question||'').match(/GO\d{10}/i)||[])[0];
  const lines=['Hi Green Ocean, I need help.'];
  if(oid)lines.push('Order ID: '+oid.toUpperCase());
  if(question)lines.push('My question: '+String(question).slice(0,300));
  return 'https://wa.me/'+n+'?text='+encodeURIComponent(lines.join('\n'));
}
function chatAnswer(text){
  const cfg=chatCfg();
  const words=String(text||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w.length>2);
  let best=null,bestScore=0;
  cfg.faqs.forEach(f=>{
    const hay=(String(f.q||'')+' '+String(f.keywords||'')).toLowerCase();
    let score=0;
    words.forEach(w=>{ if(hay.includes(w))score++; });
    if(score>bestScore){bestScore=score;best=f;}
  });
  return bestScore>0?best:null;
}
/* ---- Plant knowledge: answers come from the live store data (DB.products),
   the same data the shop pages read. When the owner adds a plant or edits
   price/care/stock in admin, the chat knows it automatically — nothing
   about plants is hardcoded here. ---- */
function chatProducts(){
  return (typeof DB!=='undefined'&&Array.isArray(DB.products)?DB.products:[]).filter(p=>p&&p.active!==false&&p.name);
}
function chatCatName(p){
  const c=(typeof DB!=='undefined'&&Array.isArray(DB.categories)?DB.categories:[]).find(x=>x&&x.id===p.cat);
  return c?c.name:'';
}
function chatTokens(t){return String(t||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean);}
function chatEditDist(a,b){
  if(Math.abs(a.length-b.length)>2)return 99;
  const dp=[];for(let i=0;i<=a.length;i++){dp[i]=[i];}
  for(let j=0;j<=b.length;j++)dp[0][j]=j;
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)
    dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
  return dp[a.length][b.length];
}
const CHAT_GENERIC=['plant','plants','pot','pots','set','combo','the','for','care','price','rate','kitna','kitne','hai','hain','mein','mujhe','chahiye','wala','wali','ka','ki','ke','ko','se','aur','batao','bataiye','please','kya','kab','kaise','dena','dijiye','water','paani','pani','light','roshni','dhoop','sunlight'];
function chatMatchProduct(text){
  const qt=chatTokens(text);
  let best=null,bestScore=0,tie=false;
  chatProducts().forEach(p=>{
    const nameT=chatTokens(p.name).filter(w=>!CHAT_GENERIC.includes(w));
    if(!nameT.length)return;
    let score=0,matched=0;
    nameT.forEach(nt=>{
      let s=0;
      qt.forEach(q=>{
        if(q===nt)s=Math.max(s,3);
        else if(nt.length>=4&&q.length>=4&&q[0]===nt[0]&&chatEditDist(q,nt)<=1)s=Math.max(s,2);
        else if(nt.length>=5&&q.length>=5&&q.slice(0,2)===nt.slice(0,2)&&chatEditDist(q,nt)<=2)s=Math.max(s,2);
        else if(nt.length>=4&&q.length>=4&&(nt.includes(q)||q.includes(nt)))s=Math.max(s,1);
      });
      if(s>0)matched++;
      score+=s;
    });
    /* a lone distinctive word (jade, money, palm) is enough; otherwise the
       full name should mostly match so "plant" alone never picks one */
    const ok=nameT.length===1?matched===1:(matched===nameT.length||score>=5);
    if(!ok)return;
    if(score>bestScore){bestScore=score;best=p;tie=false;}
    else if(score===bestScore&&best&&best.id!==p.id)tie=true;
  });
  return bestScore>=2?{p:best,tie}:null;
}
function chatMoney(n){return '₹'+Number(n||0).toLocaleString('en-IN');}
function chatCareLines(p){
  const c=p.care||{},lines=[];
  if(c.light&&c.light!=='—')lines.push('Light: '+c.light);
  if(c.water&&c.water!=='—')lines.push('Water: '+c.water);
  if(c.pet&&c.pet!=='—')lines.push('Pets: '+c.pet);
  return lines;
}
function chatUsefulLine(p){
  const hay=(p.name+' '+(p.sub||'')+' '+(p.desc||'')).toLowerCase(),bits=[];
  if(/air|filter/.test(hay))bits.push('helps freshen indoor air');
  if(/healer|gel|skin|burn/.test(hay))bits.push('fresh gel is used for minor burns and skin care');
  if(/good luck|prosperity|fortune/.test(hay))bits.push('kept as a good-luck charm');
  if(/bloom|flower/.test(hay))bits.push('bright flowers lift the whole room');
  if(/gift/.test(hay))bits.push('a ready-to-gift set');
  if(/reservoir|self-watering/.test(hay))bits.push('keeps soil moist for days, handy if you travel');
  if(/soil mix|cocopeat|compost/.test(hay))bits.push('ready-to-use potting mix, no smell or pests');
  if(!bits.length)bits.push('adds calm greenery to the space');
  return bits.join('; ');
}
function chatPlacementLine(p){
  const light=((p.care||{}).light||'').toLowerCase(),cat=chatCatName(p).toLowerCase();
  if(/planter|pot|soil|essential/.test(cat))return 'Use it with any indoor or balcony plant.';
  if(/full sun|direct sun/.test(light))return 'Best outdoors — balcony or terrace with good sun.';
  if(/low|shade/.test(light))return 'Happy indoors — living room, bedroom or office corner, even away from a window.';
  if(/bright/.test(light))return 'Indoors near a bright window, away from harsh afternoon sun.';
  return 'Indoors in indirect light, or a shaded balcony.';
}
function chatMistakesLine(p){
  const light=((p.care||{}).light||'').toLowerCase();
  const bits=['over-watering (check soil before watering)','a pot without a drainage hole'];
  if(/indirect|low|shade/.test(light))bits.push('keeping it in harsh direct sun');
  if(/full sun|direct/.test(light))bits.push('keeping it in a dark corner');
  return 'Common mistakes: '+bits.join(', ')+'.';
}
function chatStructuredStore(p){
  const price=chatMoney(p.price)+(p.mrp>p.price?' (MRP '+chatMoney(p.mrp)+')':'');
  const stock=Number(p.stock)>0?'In stock — ready to order.':'Out of stock right now.';
  const care=chatCareLines(p);
  const isPlant=!/planter|pot|soil|essential/i.test(chatCatName(p));
  const lines=[p.name+(p.sub?' — '+p.sub:'')+' · '+price+'. '+stock];
  if(p.desc)lines.push(p.desc);
  if(care.length)lines.push('Care: '+care.join(' · ')+(isPlant?'\nFood: a diluted liquid fertiliser once a month in the growing season (spring to monsoon); skip feeding in winter. Comfortable at normal room temperature, away from cold draughts and direct AC air.':''));
  lines.push('Useful: '+chatUsefulLine(p)+'.');
  lines.push('Where to keep: '+chatPlacementLine(p));
  if(isPlant)lines.push(chatMistakesLine(p));
  lines.push('#/product/'+p.id);
  return lines.join('\n');
}
function chatProductAnswer(p,text){
  const q=' '+chatTokens(text).join(' ')+' ';
  const price=chatMoney(p.price)+(p.mrp>p.price?' (MRP '+chatMoney(p.mrp)+')':'');
  const stock=Number(p.stock)>0?'In stock — ready to order.':'Out of stock right now.';
  const link='#/product/'+p.id;
  const care=chatCareLines(p);
  const asksWater=/ paani | pani | water | watering /.test(q);
  const asksLight=/ light | roshni | dhoop | sunlight | sun | andhera | dark /.test(q);
  const asksPet=/ pet | cat | dog | billi | kutta /.test(q);
  const asksPrice=/ price | rate | kitna | kitne | cost | daam | dam /.test(q);
  const asksStock=/ stock | available | milega | hai kya | available hai /.test(q);
  if(asksWater&&p.care&&p.care.water&&p.care.water!=='—')
    return 'Watering '+p.name+': '+p.care.water+'. A simple rule — water only when the top soil feels dry; over-watering hurts more than under-watering.\n'+p.name+' — '+price+'. '+stock+' '+link;
  if(asksLight&&p.care&&p.care.light&&p.care.light!=='—')
    return 'Light for '+p.name+': '+p.care.light+'.\n'+p.name+' — '+price+'. '+stock+' '+link;
  if(asksPet&&p.care&&p.care.pet&&p.care.pet!=='—')
    return p.name+' and pets: '+p.care.pet+'.\n'+p.name+' — '+price+'. '+stock+' '+link;
  if(asksPrice||asksStock)
    return p.name+' — '+price+'. '+stock+(care.length?'\n'+care.join('\n'):'')+'\n'+link;
  return chatStructuredStore(p);
}
function chatListAnswer(title,list){
  if(!list.length)return null;
  return title+'\n'+list.slice(0,4).map(p=>'• '+p.name+' — '+chatMoney(p.price)+'  #/product/'+p.id).join('\n');
}
function chatRecommend(text){
  const q=' '+chatTokens(text).join(' ')+' ';
  const inStock=chatProducts().filter(p=>Number(p.stock)>0);
  const hay=p=>(p.name+' '+(p.sub||'')+' '+(p.desc||'')+' '+chatCatName(p)+' '+((p.care||{}).light||'')+' '+((p.care||{}).water||'')+' '+((p.care||{}).pet||'')).toLowerCase();
  const budget=q.match(/(?:under|below|andar|tak|budget|max)\s*(?:rs|₹)?\s*(\d{3,5})/)||q.match(/(?:rs|₹)\s*(\d{3,5})\s*(?:under|andar|tak|ke andar|se kam)/);
  if(budget){
    const amt=+budget[1];
    return chatListAnswer('₹'+amt+' and under, these plants are available:',inStock.filter(p=>p.price<=amt).sort((a,b)=>a.price-b.price))
      ||'Nothing in stock under ₹'+amt+' right now. Please try a slightly higher budget, or ask us on WhatsApp and we will suggest the best option.';
  }
  if(/ pet | cat | dog | billi | kutta /.test(q)&&/ safe | friendly | surakshit | liye | wala | kaunsa | konsa | suggest | recommend /.test(q))
    return chatListAnswer('These plants are pet-safe:',inStock.filter(p=>/friendly|safe/i.test((p.care||{}).pet||'')&&!/keep away|toxic/i.test((p.care||{}).pet||'')));
  if(/ kam roshni | low light | andhera | dark | shade | bina dhoop | indoor /.test(q)&&/ plant | kaunsa | konsa | suggest | recommend | lu | chahiye | liye | wala /.test(q))
    return chatListAnswer('Plants that do well in low light:',inStock.filter(p=>/low|shade|indirect/i.test((p.care||{}).light||'')&&!/full sun|direct sun/i.test((p.care||{}).light||'')));
  if(/ beginner | pehla plant | first plant | asaan | easy | maintenance kam | kam dekhbhal | bhool jata | bhool jati /.test(q))
    return chatListAnswer('Easy, low-maintenance plants for beginners:',inStock.filter(p=>/low maintenance|neglect|forgives|survive/i.test(hay(p))||/succulent/i.test(chatCatName(p))));
  if(/ gift | gifting | uphaar | tohfa /.test(q))
    return chatListAnswer('These make lovely gifts:',inStock.filter(p=>/combo|gift/i.test(hay(p))));
  if(/ air purif | hawa saaf | oxygen /.test(q))
    return chatListAnswer('Air-purifying plants:',inStock.filter(p=>/air/i.test(hay(p))));
  if(/ flowering | phool | flowers /.test(q))
    return chatListAnswer('Flowering plants in store:',inStock.filter(p=>/flower/i.test(chatCatName(p))));
  if(/ succulent /.test(q))
    return chatListAnswer('Succulents in store:',inStock.filter(p=>/succulent/i.test(chatCatName(p))));
  if(/ kaunsa plant | konsa plant | suggest | recommend | plant lu | plant lun | plant chahiye | plants dikhao | plant dikhao | kya lu | kya lun /.test(q))
    return chatListAnswer('Our most loved plants — tell me if you need low-light, pet-safe or a gift, and I will narrow it down:',inStock.slice().sort((a,b)=>(b.badge?1:0)-(a.badge?1:0)));
  return null;
}
/* common plants people ask about that may not be in the store — used only to
   answer honestly ("not in store yet") instead of inventing care advice */
const CHAT_KNOWN_PLANTS=['rose','gulab','tulsi','marigold','genda','bamboo','lucky bamboo','cactus','orchid','fern','mogra','jasmine','champa','neem','curry patta','pudina','mint','dhaniya','coriander','mirchi','tomato','tamatar','lemon','nimbu','mango','aam','banana','kela','coconut','nariyal','lavender','sunflower','surajmukhi','dahlia','petunia','bougainvillea','croton','dracaena','ficus','bonsai','kalanchoe','echeveria','haworthia','spider plant','pothos','philodendron','monstera','anthurium','aglaonema','syngonium','calathea','palm','cycas','ficus lyrata','fiddle','bird of paradise','strelitzia','adenium','plumeria','ixora','lantana','portulaca','moss rose','snake grass','mother in law','sansevieria','epipremnum','spathiphyllum','zamioculcas'];
const CHAT_NOT_PLANT=['indoor','outdoor','low','best','good','new','small','big','kaunsa','konsa','koi','ek','mera','mere','apna','healthy','green','flowering','damaged','broken','dead','unhealthy','sick','yellow','dying','track','cancel','order','gift','bulk','first','free','surprise','loyalty','reward','fresh','live','real','artificial','plastic','hanging','table','desk','office','home','balcony','terrace','garden','my','your','this','that','the','a','an','any','some','all','many','much','more','most','other','same','own','very','just','only','also','plants','plant'];
function chatUnknownPlant(text){
  const q=' '+chatTokens(text).join(' ')+' ';
  const hit=CHAT_KNOWN_PLANTS.find(n=>q.includes(' '+n+' ')||q.includes(' '+n+' plant '));
  if(hit)return hit;
  /* "<name> plant ki care / price / milega" — name can be up to 3 words */
  const m=q.match(/ ([a-z]+(?: [a-z]+){0,2}) plant (?:ki|ka|ke|care|price|milega|hai|chahiye|lagana|ugana)/);
  if(m){
    const words=m[1].split(' ').filter(w=>!CHAT_GENERIC.includes(w)&&!CHAT_NOT_PLANT.includes(w));
    if(words.length)return words.join(' ');
  }
  /* "<name> ki care", "<name> ke baare me", "what is <name>" */
  const m2=q.match(/ ([a-z]+(?: [a-z]+){0,2}) (?:ki care|ka care|ke baare|ki jaankari|ki jankari|kaise ugaye|kaise lagaye) /)
    ||q.match(/ what is ([a-z]+(?: [a-z]+){0,2}) (?:plant )?\?? ?$/);
  if(m2){
    const words=m2[1].split(' ').filter(w=>!CHAT_GENERIC.includes(w)&&!CHAT_NOT_PLANT.includes(w));
    if(words.length)return words.join(' ');
  }
  return null;
}
/* Plants not in the store: free knowledge from Wikipedia (no key, no cost).
   Only a short summary in our own framing is shown, never the whole page,
   and general care guidance is labelled as general — no false certainty. */
async function chatWikiSummary(name){
  const title=encodeURIComponent(name.replace(/\b\w/g,c=>c.toUpperCase()));
  const get=async url=>{
    const r=await fetch(url,{headers:{'Accept':'application/json'}});
    if(!r.ok)throw new Error('wiki '+r.status);
    return r.json();
  };
  try{
    const d=await get('https://en.wikipedia.org/api/rest_v1/page/summary/'+title);
    if(d&&d.extract&&d.type!=='disambiguation')return {title:d.title||name,extract:d.extract};
  }catch(e){}
  try{
    const s=await get('https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=3&srsearch='+encodeURIComponent(name+' plant'));
    const hits=(s&&s.query&&s.query.search)||[];
    for(const h of hits){
      try{
        const d=await get('https://en.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(h.title));
        if(d&&d.extract&&d.type!=='disambiguation'&&/plant|tree|shrub|herb|flower|species|genus|leaf|leaves/i.test(d.extract))
          return {title:d.title||h.title,extract:d.extract};
      }catch(e){}
    }
  }catch(e){}
  return null;
}
function chatShorten(t,max){
  const clean=String(t||'').replace(/\s+/g,' ').trim();
  const sentences=clean.match(/[^.!?]+[.!?]+/g)||[clean];
  let out='';
  for(const s of sentences){ if((out+s).length>max)break; out+=s; }
  return (out||clean.slice(0,max)).trim();
}
async function chatWikiAnswer(name,text){
  let info=null;
  try{info=await chatWikiSummary(name);}catch(e){}
  const wa=chatWhatsAppLink(text);
  if(!info)return {text:'I could not find reliable information about "'+name+'", and this plant is not in our store yet. Rather than guess, please ask us on WhatsApp — our team will guide you and can try to arrange it.',wa};
  const ex=info.extract.toLowerCase(),useful=[];
  if(/ornamental|decorative|houseplant|indoor/.test(ex))useful.push('grown as an ornamental / house plant');
  if(/medicinal|ayurved|herbal|traditional medicine/.test(ex))useful.push('known in traditional herbal use');
  if(/edible|fruit|culinary|spice|vegetable/.test(ex))useful.push('grown for its edible produce');
  if(/shade tree|timber/.test(ex))useful.push('planted for shade');
  if(/flower/.test(ex))useful.push('valued for its flowers');
  const place=/houseplant|indoor/.test(ex)?'Usually kept indoors near a bright window.'
    :/tree|shrub/.test(ex)?'Generally an outdoor plant — garden or large pot in open light.':'';
  return {text:info.title+' — '+chatShorten(info.extract,300)
    +'\nCare (general guidance, every plant differs): bright light away from harsh direct sun; water when the top soil dries; feed lightly once a month in the growing season; keep at comfortable room/outdoor temperature away from cold draughts.'
    +(useful.length?'\nUseful: '+useful.join('; ')+'.':'')
    +(place?'\nWhere to keep: '+place:'')
    +'\nCommon mistakes: over-watering, a pot without drainage, and sudden shifts between dark corners and harsh sun.'
    +'\nThis plant is not in our store yet. Ask us on WhatsApp and we will try to arrange it for you. (Information: Wikipedia)',wa};
}
function chatPlantReply(text){
  const hit=chatMatchProduct(text);
  if(hit&&hit.p)return {text:chatProductAnswer(hit.p,text)};
  const rec=chatRecommend(text);
  if(rec)return {text:rec};
  const unknown=chatUnknownPlant(text);
  if(unknown)return {wiki:unknown};
  return null;
}
function chatRender(){
  const box=document.getElementById('goChat');
  if(!box)return;
  const cfg=chatCfg();
  const open=GO_CHAT.open;
  const online=chatIsOpenNow(cfg);
  const msgs=GO_CHAT.msgs.map(m=>m.from==='me'
    ?'<div class="gochat-row me"><div class="gochat-bubble me">'+chatEsc(m.text)+'</div></div>'
    :'<div class="gochat-row"><div class="gochat-bubble">'+chatLinkify(m.text)+(m.wa?'<a class="gochat-wa" target="_blank" rel="noopener" href="'+chatEsc(m.wa)+'">Continue on WhatsApp</a>':'')+'</div></div>'
  ).join('');
  const chips=cfg.faqs.slice(0,8).map((f,i)=>'<button type="button" class="gochat-chip" data-chat-faq="'+i+'">'+chatEsc(f.q)+'</button>').join('');
  box.innerHTML=
    (open?'<section class="gochat-panel" role="dialog" aria-label="Green Ocean help chat">'
      +'<header class="gochat-head"><div><b>Green Ocean Support</b><small><span class="gochat-dot'+(online?' on':'')+'"></span>'+(online?'We are online':'We reply during support hours')+' · '+chatEsc(cfg.hoursText)+'</small></div>'
      +'<button type="button" class="gochat-x" data-chat-toggle="1" aria-label="Close chat">×</button></header>'
      +'<div class="gochat-body" id="goChatBody">'+msgs
      +'<div class="gochat-chips">'+chips+'</div></div>'
      +'<form class="gochat-form" id="goChatForm"><input id="goChatInput" type="text" maxlength="300" placeholder="Type your question…" autocomplete="off" aria-label="Type your question">'
      +'<button type="submit" aria-label="Send">➤</button></form>'
      +'<p class="gochat-note">Instant answers here. For anything else, we continue on WhatsApp.</p>'
      +'</section>':'')
    +'<button type="button" class="gochat-btn" data-chat-toggle="1" aria-label="'+(open?'Close':'Open')+' Green Ocean help chat">'
    +(open?'×':'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>')
    +'</button>';
  const body=document.getElementById('goChatBody');
  if(body)body.scrollTop=body.scrollHeight;
}
function chatPush(from,text,wa){GO_CHAT.msgs.push({from,text,wa:wa||''});chatRender();}
function chatAsk(text){
  const q=String(text||'').trim();
  if(!q)return;
  chatPush('me',q);
  const plant=chatPlantReply(q);
  const hit=plant?null:chatAnswer(q);
  if(plant&&plant.wiki){
    const waitIdx=GO_CHAT.msgs.length;
    chatPush('bot','One moment, let me look up "'+plant.wiki+'" for you…');
    chatWikiAnswer(plant.wiki,q).then(ans=>{
      GO_CHAT.msgs.splice(waitIdx,1);
      chatPush('bot',ans.text,ans.wa);
    }).catch(()=>{
      GO_CHAT.msgs.splice(waitIdx,1);
      chatPush('bot','I could not fetch that information right now. Please ask us on WhatsApp — our team will help.',chatWhatsAppLink(q));
    });
    return;
  }
  setTimeout(()=>{
    if(plant)chatPush('bot',plant.text,plant.wa);
    else if(hit)chatPush('bot',hit.a);
    else chatPush('bot','I do not have a ready answer for that yet. Our team can help you personally on WhatsApp — your question is already written there, just press Send.',chatWhatsAppLink(q));
  },350);
}
function chatSync(route){
  const cfg=chatCfg();
  let box=document.getElementById('goChat');
  if(!cfg.enabled||route==='csboss'){ if(box)box.remove(); GO_CHAT.open=false; return; }
  if(!box){
    box=document.createElement('div');
    box.id='goChat';
    document.body.appendChild(box);
    box.addEventListener('click',e=>{
      const t=e.target;
      if(t.closest('[data-chat-toggle]')){
        GO_CHAT.open=!GO_CHAT.open;
        if(GO_CHAT.open&&!GO_CHAT.started){GO_CHAT.started=true;GO_CHAT.msgs.push({from:'bot',text:cfg.greeting});}
        chatRender();
        if(GO_CHAT.open){const i=document.getElementById('goChatInput');if(i)i.focus();}
        return;
      }
      const chip=t.closest('[data-chat-faq]');
      if(chip){const f=chatCfg().faqs[+chip.dataset.chatFaq];if(f){chatPush('me',f.q);setTimeout(()=>chatPush('bot',f.a),350);}return;}
      if(t.closest('[data-chat-link]')){GO_CHAT.open=false;chatRender();}
    });
    box.addEventListener('submit',e=>{
      if(e.target.id==='goChatForm'){e.preventDefault();const i=document.getElementById('goChatInput');const v=i.value;i.value='';chatAsk(v);}
    });
  }
  chatRender();
}
