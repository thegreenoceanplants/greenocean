/* ================= GREEN OCEAN CHAT =================
   Original help chat for Green Ocean: greeting + quick questions with
   instant answers from the store's own settings, and a WhatsApp hand-off
   when a person is needed. Nothing typed here is sent to or saved on a
   server — the conversation lives only in this browser tab. */
const GO_CHAT={open:false,started:false,msgs:[]};
try{const saved=JSON.parse(sessionStorage.getItem('go_chat_msgs')||'[]');
  if(Array.isArray(saved)&&saved.length){GO_CHAT.msgs=saved.slice(-40);GO_CHAT.started=true;}}catch(e){}
function chatPersist(){ try{sessionStorage.setItem('go_chat_msgs',JSON.stringify(GO_CHAT.msgs.slice(-40)));}catch(e){} }
const CHAT_GREETING_HINGLISH='Namaste! Green Ocean me swagat hai. Plant, delivery ya apne order ke baare me kuch bhi puchho — ya neeche wala koi sawaal dabao.';
/* Purana English default greeting settings me saved ho sakta hai — wo
   owner ne kabhi customize nahi kiya tha, use Hinglish default se badlo.
   Owner ka apna likha greeting jaisa hai waisa rahe. */
const CHAT_GREETING_OLD_DEFAULT='Namaste! Welcome to Green Ocean. Ask us about plants, delivery or your order — or tap a question below.';
const CHAT_GREETING_EN='Namaste! Welcome to Green Ocean. Ask us about plants, delivery or your order — or tap a question below.';
function chatCfg(){
  const s=(typeof DB!=='undefined'&&DB.settings)||{};
  const c=s.chat&&typeof s.chat==='object'?s.chat:{};
  const greeting=String(c.greeting||'').trim();
  return {
    enabled:c.enabled!==false,
    greeting:(!greeting||greeting===CHAT_GREETING_OLD_DEFAULT)?CHAT_GREETING_HINGLISH:greeting,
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
    {q:'Mera order kahan hai?',qEn:'Where is my order?',keywords:'track order status where parcel kahan pahuncha mera order kab aayega order id',
     a:'Apna order kabhi bhi Track Order page par dekh sakte ho — sirf order ID aur mobile number chahiye, login ki zaroorat nahi. Yahan dabao: #/track',
     aEn:'You can check your order any time on the Track Order page — you only need your order ID and mobile number, no login needed. Tap here: #/track'},
    {q:'Delivery kitne din me?',qEn:'Delivery time & charge?',keywords:'delivery time days shipping charge fee pincode dispatch kitne din me aayega delivery charge kitna bhejne ka kharcha',
     a:'Poore India me delivery aam taur par 2–6 working days me ho jati hai. Plants Monday se Thursday bheje jate hain taaki weekend par warehouse me na rukein. ₹'+free+' ya usse bade order par delivery FREE hai; usse kam par ₹'+fee+' delivery charge lagta hai.',
     aEn:'Delivery usually takes 2–6 working days across India. Plants are dispatched Monday to Thursday so they never sit in a warehouse over a weekend. Delivery is FREE on orders of ₹'+free+' or more; below that a ₹'+fee+' delivery charge applies.'},
    {q:'COD hai kya?',qEn:'Is COD available?',keywords:'cod cash on delivery payment upi card pay paisa kab dena cash chalega',
     a:s.codEnabled!==false
       ?'Haan, COD (Cash on Delivery) hai — paisa plant milne par dena hai. Chaaho to checkout par UPI ya card se online bhi de sakte ho, jo aasan lage.'
       :'COD abhi available nahi hai. Checkout par UPI ya card se online payment kar sakte ho.',
     aEn:s.codEnabled!==false
       ?'Yes, COD (Cash on Delivery) is available — you pay when your plant arrives. You can also pay online by UPI or card at checkout, whichever is easier.'
       :'COD is not available right now. You can pay online by UPI or card at checkout.'},
    {q:'Plant kharab aaya to?',qEn:'Plant arrived damaged?',keywords:'damaged broken return replacement refund guarantee unhealthy dead toota kharab murjha gaya paisa wapas',
     a:'Har plant par hamari 7-Day Healthy Plant Guarantee hai. Plant toota ya kharab pahunche to delivery ke 7 din ke andar plant aur box ki photo ke saath batao — replacement bhejenge ya approval ke 5–7 working days me paisa wapas karenge.',
     aEn:'Every plant carries our 7-Day Healthy Plant Guarantee. If a plant arrives broken or unhealthy, tell us within 7 days with a photo of the plant and box — we will send a replacement or refund you within 5–7 working days of approval.'},
    {q:'Plant ki dekhbhal',qEn:'Plant care help',keywords:'care water watering sunlight light yellow leaves dying soil paani pani dhoop roshni peele patte dekhbhal',
     a:'Zyadaatar indoor plants ko tez lekin seedhi-nahi roshni pasand hai, aur paani tabhi do jab upar ki mitti sookhi lage — zyada paani kam paani se zyada nuksan karta hai. Har plant ke page par uski roshni aur paani ki jaankari likhi hai. Phir bhi samajh na aaye to WhatsApp par photo bhejo, hum bata denge.',
     aEn:'Most indoor plants like bright but indirect light, and water only when the top soil feels dry — over-watering hurts more than under-watering. Every plant page lists its light and water needs. Still unsure? Send us a photo on WhatsApp and we will guide you.'},
    {q:'Offer / pehla order',qEn:'Offers / first order',keywords:'offer discount coupon freeship first order sale chhoot code',
     a:'Naye customer pehle order par code FREESHIP lagayein — delivery bilkul free ho jayegi. Ek order par ek hi coupon lagta hai.',
     aEn:'New customers can apply code FREESHIP on their first order — delivery becomes completely free. Only one coupon applies per order.'},
    {q:'Bulk / gift order',qEn:'Bulk / gift orders',keywords:'bulk wholesale gift gifting corporate wedding return gift quantity',
     a:'Bulk aur gift order khushi se lete hain — shaadi ke return gift, office plants, events. WhatsApp par quantity aur sheher batao, sabse achhi keemat bata denge.',
     aEn:'We happily take bulk and gift orders — wedding return gifts, office plants, events. Tell us the quantity and city on WhatsApp and we will give you our best price.'},
    {q:'Loyalty stamp & free gift',qEn:'Loyalty stamps & free gift',keywords:'loyalty stamp stamps reward gift free surprise points kitne hue',
     a:'Har complete order par aapko 1 loyalty stamp milta hai. 5 stamp pure hote hi agle order me ek FREE surprise gift (plant ya plant food) jud jata hai — checkout par bas “Add my free surprise gift” tick karna hai. Aapke stamp Account page par dikhte hain (sign in karke dekho).',
     aEn:'You earn 1 loyalty stamp on every completed order. At 5 stamps, a FREE surprise gift (a plant or plant food) is added to your next order — just tick “Add my free surprise gift” at checkout. Your stamps show on your Account page (sign in to see them).'},
    {q:'Wishlist dusre phone me?',qEn:'Wishlist on another phone?',keywords:'wishlist dusre phone saved pasand list sign in account',
     a:'Sign in karke wishlist me jo plant save karoge, wo aapke account me rehta hai — dusre phone par sign in karte hi wahi list dikhegi. Bina sign in ke wishlist sirf isi phone/browser me rehti hai.',
     aEn:'Plants you save to your wishlist while signed in stay in your account — sign in on another phone and the same list appears. Without signing in, the wishlist stays only on this phone/browser.'},
    {q:'Password bhool gaya',qEn:'Forgot my password',keywords:'password bhool gaya forgot reset login nahi ho raha sign in problem',
     a:'Koi baat nahi. Sign in page par “Forgot password?” dabao, apna email likho — reset link email par aa jayega, usse naya password bana lo. Sirf mobile number se account banaya tha to WhatsApp par message karo, hum madad karenge.',
     aEn:'No problem. Tap “Forgot password?” on the sign-in page and enter your email — a reset link will come to your email and you can set a new password. If you signed up with only a mobile number, message us on WhatsApp and we will help.'},
    {q:'Order cancel karna hai',qEn:'Cancel my order',keywords:'cancel cancellation change address band karna address badalna',
     a:'Dispatch se pehle Your Orders page se bina koi charge diye cancel kar sakte ho. Dispatch ke baad cancel nahi hota. Address badalna hai to order ID ke saath WhatsApp par jaldi message karo.',
     aEn:'You can cancel free of charge from Your Orders before dispatch. After dispatch, cancellation is not possible. To change the address, message us quickly on WhatsApp with your order ID.'}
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
function chatLinkify(t,lang){
  return chatEsc(t).replace(/#\/[a-z]+(?:\/[A-Za-z0-9_-]+)?/g,m=>'<a href="'+m+'" data-chat-link="1">'+(m==='#/track'?'Track Order page':m.indexOf('#/product/')===0?(lang==='en'?'View this plant':'Ye plant dekho'):m)+'</a>');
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
  /* Aam shabd (hai/kya/mera...) akele kisi taiyaar jawab se na milein —
     anjaan sawaal imaandaar no-answer + WhatsApp par jaye. */
  const STOP=['hai','hain','kya','mera','meri','mujhe','ka','ki','ke','ko','se','mein','par','aur','bhi','nahi','hoga','hogi','kitna','kitne','kitni','kab','kahan','kaise','chahiye','batao','the','and','for','you','your','please','what','when','how','is','are','can','will'];
  const words=chatTokens(text).filter(w=>w.length>2&&!STOP.includes(w));
  let best=null,bestScore=0;
  cfg.faqs.forEach(f=>{
    const hay=(String(f.q||'')+' '+String(f.keywords||'')).toLowerCase();
    const hayWords=new Set(hay.split(/[^a-z0-9]+/).filter(Boolean));
    let score=0;
    /* Shabd-se-shabd milan: "cod" pincode ke andar chhupa match na bane */
    words.forEach(w=>{ if(hayWords.has(w))score++; });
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
/* Round 17 — Devanagari sawaal bhi samjhe: "डिलीवरी कितने दिन में
   होगी?", "मनी प्लांट की कीमत?" — jaane-pehchane shabd Roman roop me
   badal kar wahi purana intent/plant engine chalega, jawab Hinglish
   me aayega. Anjaan Devanagari andaze se nahi badla jata. */
const CHAT_DEVANAGARI_ALIASES=[
  ['कैश ऑन डिलीवरी','cod'],['पैसा वापस','paisa wapas'],['भूल गया','bhool gaya'],['भूल गई','bhool gayi'],
  ['मनी प्लांट','money plant'],['मनीप्लांट','money plant'],['स्नेक प्लांट','snake plant'],
  ['सर्प पौधा','snake plant'],['नाग पौधा','snake plant'],['नागफनी','snake plant cactus'],
  ['पीस लिली','peace lily'],['एलोवेरा','aloe vera'],['एलो वेरा','aloe vera'],
  ['घृतकुमारी','aloe vera'],['घीक्वार','aloe vera'],['एरेका पाम','areca palm'],['एरिका पाम','areca palm'],
  ['हिबिस्कस','hibiscus'],['गुड़हल','hibiscus'],['गुडहल','hibiscus'],['गुलाब','rose gulab'],
  ['तुलसी','tulsi'],['मोगरा','mogra'],['चमेली','jasmine chameli'],['गेंदा','marigold genda'],
  ['मेरीगोल्ड','marigold'],['मैरिगोल्ड','marigold'],['कैक्टस','cactus'],['ऑर्किड','orchid'],
  ['डिलीवरी','delivery'],['शिपिंग','shipping'],['ट्रैक','track'],['ऑर्डर','order'],['आर्डर','order'],
  ['कूपन','coupon'],['ऑफर','offer'],['रिफंड','refund'],['वापसी','return'],['गारंटी','guarantee'],
  ['छूट','chhoot'],['कीमत','price'],['दाम','daam price'],['मूल्य','price'],['चार्ज','charge'],
  ['पेमेंट','payment'],['यूपीआई','upi'],['कार्ड','card'],['कैश','cash'],['ऑनलाइन','online'],
  ['पानी','paani'],['देखभाल','dekhbhal care'],['धूप','dhoop'],['रोशनी','roshni'],['मिट्टी','mitti'],
  ['खाद','khaad'],['फूल','phool'],['पत्ते','patte'],['पीले','peele'],['खराब','kharab'],
  ['टूटा','toota'],['मुरझा','murjha'],['पैसा','paisa'],['पिनकोड','pincode'],['स्टॉक','stock'],
  ['उपलब्ध','available'],['पासवर्ड','password'],['विशलिस्ट','wishlist'],['लॉयल्टी','loyalty'],
  ['स्टैंप','stamp'],['कैंसिल','cancel'],['रद्द','cancel'],['पता','address'],['बदलना','badalna'],
  ['तोहफा','tohfa'],['उपहार','tohfa'],['बल्क','bulk'],['जानकारी','jaankari'],['बारे','baare'],
  ['कितने','kitne'],['कितनी','kitni'],['कितना','kitna'],['कहाँ','kahan'],['कहां','kahan'],
  ['कब','kab'],['कैसे','kaise'],['क्या','kya'],['होगी','hogi'],['होगा','hoga'],
  ['मिलेगा','milega'],['मिलेगी','milegi'],['चाहिए','chahiye'],['मेरा','mera'],['मेरी','meri'],
  ['मुझे','mujhe'],['बताओ','batao'],['बताइए','bataiye'],['पहला','pehla'],['पहले','pehle'],
  ['दिन','din'],['पौधे','plant'],['पौधा','plant'],['प्लांट','plant'],['गमला','pot'],
  ['जेड','jade'],['एरेका','areca'],['एरिका','areca'],['पाम','palm'],['मनी','money'],['स्नेक','snake'],
  ['हैं','hai'],['है','hai'],['में','mein'],['की','ki'],['का','ka'],['के','ke'],['को','ko'],
  ['से','se'],['पर','par'],['और','aur'],['भी','bhi'],['नहीं','nahi'],
  ['ghritkumari','aloe vera'],['gudhal','hibiscus'],['areka','areca']];
function chatNormalize(text){
  let t=' '+String(text||'').toLowerCase()+' ';
  for(const [from,to] of CHAT_DEVANAGARI_ALIASES)t=t.split(from).join(' '+to+' ');
  return t.replace(/\s+/g,' ').trim();
}
function chatTokens(t){return chatNormalize(t).replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean);}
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
/* Sawaal ki bhasha me jawab: Hinglish sawaal ("paani kitna du") par
   plant-care hissa English me aa jata tha jabki delivery hissa
   Hinglish tha. English sawaal par English hi rahega. */
function chatIsHinglish(text){
  if(/[\u0900-\u097F]/.test(String(text||'')))return true;
  const strong=['kitna','kitne','kitni','paani','pani','hogi','hoga','hai','hain','kya','kaise','kab','kahan','mera','meri','mujhe','chahiye','batao','bataiye','aur','du','doon','dena','dijiye','milega','milegi','dhoop','roshni','dekhbhal','wala','wali','kaunsa','konsa','bhi','nahi','karo','karna','liye','mein','se','ko','ki','ka','ke','par','andar','tak','gaya','gayi','bhool','kharab','toota'];
  const toks=chatTokens(text);
  return toks.some(t=>strong.includes(t));
}
/* Store ke care shabd (admin ke likhe) aam taur par chhote English
   phrase hote hain — jane-pehchane phrase Hinglish me badlo, anjaan
   likha jaisa hai waisa rahe (andaza nahi). */
function chatCareHi(v){
  let t=String(v||'').trim();
  const map=[
    [/^twice a week$/i,'Hafte me do baar'],[/^once a week$/i,'Hafte me ek baar'],
    [/^weekly$/i,'Hafte me ek baar'],[/^daily in summer$/i,'Garmi me roz'],
    [/^daily$/i,'Roz'],[/^refill reservoir weekly$/i,'Reservoir hafte me ek baar bharo'],
    [/^every ([0-9]+[–-][0-9]+) days$/i,'Har $1 din me'],
    [/^every ([0-9]+) days$/i,'Har $1 din me'],
    [/^bright indirect$/i,'Tez lekin seedhi-nahi roshni'],
    [/^indirect sunlight$/i,'Seedhi-nahi dhoop wali roshni'],
    [/^indirect$/i,'Seedhi-nahi roshni'],
    [/^low to bright indirect$/i,'Kam se tez seedhi-nahi roshni'],
    [/^low light fine$/i,'Kam roshni me bhi chalega'],
    [/^bright light$/i,'Tez roshni'],[/^bright direct sun$/i,'Tez seedhi dhoop'],
    [/^full sun$/i,'Poori dhoop'],[/^shade to indirect$/i,'Chhaon se seedhi-nahi roshni tak'],
    [/^keep away from pets$/i,'Pets se door rakho'],
    [/^pet friendly$/i,'Pets ke liye surakshit'],
    [/^pet safe in small doses$/i,'Thodi matra me pets ke liye surakshit'],
    [/^mildly toxic if chewed$/i,'Chabaya jaye to halka zehreela ho sakta hai']
  ];
  for(const [re,to] of map)if(re.test(t))return t.replace(re,to);
  return t;
}
function chatCareLines(p,hi){
  const c=p.care||{},lines=[];
  if(hi){
    if(c.light&&c.light!=='—')lines.push('Roshni: '+chatCareHi(c.light));
    if(c.water&&c.water!=='—')lines.push('Paani: '+chatCareHi(c.water));
    if(c.pet&&c.pet!=='—')lines.push('Pets: '+chatCareHi(c.pet));
    return lines;
  }
  if(c.light&&c.light!=='—')lines.push('Light: '+c.light);
  if(c.water&&c.water!=='—')lines.push('Water: '+c.water);
  if(c.pet&&c.pet!=='—')lines.push('Pets: '+c.pet);
  return lines;
}
function chatUsefulLine(p,hi){
  const hay=(p.name+' '+(p.sub||'')+' '+(p.desc||'')).toLowerCase(),bits=[];
  if(hi){
    if(/air|filter/.test(hay))bits.push('ghar ki hawa taaza rakhne me madad karta hai');
    if(/healer|gel|skin|burn/.test(hay))bits.push('taaza gel halki jalan aur skin care me kaam aata hai');
    if(/good luck|prosperity|fortune/.test(hay))bits.push('shubh aur samriddhi ka prateek mana jata hai');
    if(/bloom|flower/.test(hay))bits.push('sundar phool poore kamre ki shaan badha dete hain');
    if(/gift/.test(hay))bits.push('tohfe ke liye taiyaar set hai');
    if(/reservoir|self-watering/.test(hay))bits.push('mitti kai din nam rakhta hai, yatra par jane walo ke liye aasan');
    if(/soil mix|cocopeat|compost/.test(hay))bits.push('taiyaar potting mix hai, badbu ya keede nahi');
    if(!bits.length)bits.push('jagah me shaant hariyali jodta hai');
    return bits.join('; ');
  }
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
function chatPlacementLine(p,hi){
  if(hi){
    const light=((p.care||{}).light||'').toLowerCase(),cat=chatCatName(p).toLowerCase();
    if(/planter|pot|soil|essential/.test(cat))return 'Kisi bhi indoor ya balcony plant ke saath use karo.';
    if(/full sun/.test(light)||(/(^| )direct sun/.test(light)&&!/indirect/.test(light)))return 'Bahar sabse achha — balcony ya chhat jahan achhi dhoop aaye.';
    if(/low|shade/.test(light))return 'Ghar ke andar khush rahega — living room, bedroom ya office ka kona, khidki se door bhi chalega.';
    if(/bright/.test(light))return 'Ghar ke andar tez roshni wali khidki ke paas, kadak dopahar ki dhoop se door.';
    return 'Ghar ke andar seedhi-nahi roshni me, ya chhaon wali balcony me.';
  }
  const light=((p.care||{}).light||'').toLowerCase(),cat=chatCatName(p).toLowerCase();
  if(/planter|pot|soil|essential/.test(cat))return 'Use it with any indoor or balcony plant.';
  if(/full sun/.test(light)||(/(^| )direct sun/.test(light)&&!/indirect/.test(light)))return 'Best outdoors — balcony or terrace with good sun.';
  if(/low|shade/.test(light))return 'Happy indoors — living room, bedroom or office corner, even away from a window.';
  if(/bright/.test(light))return 'Indoors near a bright window, away from harsh afternoon sun.';
  return 'Indoors in indirect light, or a shaded balcony.';
}
function chatMistakesLine(p,hi){
  if(hi){
    const light=((p.care||{}).light||'').toLowerCase();
    const bits=['zyada paani dena (paani se pehle mitti check karo)','bina chhed wala gamla'];
    if(/indirect|low|shade/.test(light))bits.push('kadak seedhi dhoop me rakhna');
    if(/full sun/.test(light)||(/(^| )direct/.test(light)&&!/indirect/.test(light)))bits.push('andhere kone me rakhna');
    return 'Aam galtiyan: '+bits.join(', ')+'.';
  }
  const light=((p.care||{}).light||'').toLowerCase();
  const bits=['over-watering (check soil before watering)','a pot without a drainage hole'];
  if(/indirect|low|shade/.test(light))bits.push('keeping it in harsh direct sun');
  if(/full sun/.test(light)||(/(^| )direct/.test(light)&&!/indirect/.test(light)))bits.push('keeping it in a dark corner');
  return 'Common mistakes: '+bits.join(', ')+'.';
}
function chatStructuredStore(p,hi){
  const price=chatMoney(p.price)+(p.mrp>p.price?' (MRP '+chatMoney(p.mrp)+')':'');
  const stock=Number(p.stock)>0?(hi?'Stock me hai — order kar sakte ho.':'In stock — ready to order.'):(hi?'Abhi stock me nahi hai.':'Out of stock right now.');
  const care=chatCareLines(p,hi);
  const isPlant=!/planter|pot|soil|essential/i.test(chatCatName(p));
  if(hi){
    const lines=[p.name+' · '+price+'. '+stock];
    if(care.length)lines.push('Dekhbhal: '+care.join(' · ')+(isPlant?'\nKhaad: badhne ke mausam (basant se barsaat) me mahine me ek baar halki liquid khaad; sardi me khaad band rakho. Aam kamre ke taapmaan me rakho, thandi hawa aur seedhi AC hawa se door.':''));
    lines.push('Khaas baat: '+chatUsefulLine(p,true)+'.');
    lines.push('Kahan rakhein: '+chatPlacementLine(p,true));
    if(isPlant)lines.push(chatMistakesLine(p,true));
    lines.push('#/product/'+p.id);
    return lines.join('\n');
  }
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
  const hi=chatIsHinglish(text);
  const price=chatMoney(p.price)+(p.mrp>p.price?' (MRP '+chatMoney(p.mrp)+')':'');
  const stock=Number(p.stock)>0?(hi?'Stock me hai — order kar sakte ho.':'In stock — ready to order.'):(hi?'Abhi stock me nahi hai.':'Out of stock right now.');
  const link='#/product/'+p.id;
  const care=chatCareLines(p,hi);
  const asksWater=/ paani | pani | water | watering /.test(q);
  const asksLight=/ light | roshni | dhoop | sunlight | sun | andhera | dark /.test(q);
  const asksPet=/ pet | cat | dog | billi | kutta /.test(q);
  const asksPrice=/ price | rate | kitna | kitne | cost | daam | dam /.test(q);
  const asksStock=/ stock | available | milega | hai kya | available hai /.test(q);
  if(asksWater&&p.care&&p.care.water&&p.care.water!=='—')
    return hi
      ? p.name+' ko paani: '+chatCareHi(p.care.water)+'. Asaan niyam — upar ki mitti sookhi lage tabhi paani do; zyada paani kam paani se zyada nuksan karta hai.\n'+p.name+' — '+price+'. '+stock+' '+link
      : 'Watering '+p.name+': '+p.care.water+'. A simple rule — water only when the top soil feels dry; over-watering hurts more than under-watering.\n'+p.name+' — '+price+'. '+stock+' '+link;
  if(asksLight&&p.care&&p.care.light&&p.care.light!=='—')
    return hi
      ? p.name+' ke liye roshni: '+chatCareHi(p.care.light)+'.\n'+p.name+' — '+price+'. '+stock+' '+link
      : 'Light for '+p.name+': '+p.care.light+'.\n'+p.name+' — '+price+'. '+stock+' '+link;
  if(asksPet&&p.care&&p.care.pet&&p.care.pet!=='—')
    return hi
      ? p.name+' aur pets: '+chatCareHi(p.care.pet)+'.\n'+p.name+' — '+price+'. '+stock+' '+link
      : p.name+' and pets: '+p.care.pet+'.\n'+p.name+' — '+price+'. '+stock+' '+link;
  if(asksPrice||asksStock)
    return p.name+' — '+price+'. '+stock+(care.length?'\n'+care.join('\n'):'')+'\n'+link;
  return chatStructuredStore(p,hi);
}
function chatListAnswer(title,list){
  if(!list.length)return null;
  return title+'\n'+list.slice(0,4).map(p=>'• '+p.name+' — '+chatMoney(p.price)+'  #/product/'+p.id).join('\n');
}
function chatRecommend(text){
  const hi=chatIsHinglish(text);
  const q=' '+chatTokens(text).join(' ')+' ';
  const inStock=chatProducts().filter(p=>Number(p.stock)>0);
  const hay=p=>(p.name+' '+(p.sub||'')+' '+(p.desc||'')+' '+chatCatName(p)+' '+((p.care||{}).light||'')+' '+((p.care||{}).water||'')+' '+((p.care||{}).pet||'')).toLowerCase();
  const budget=q.match(/(?:under|below|andar|tak|budget|max)\s*(?:rs|₹)?\s*(\d{3,5})/)||q.match(/(?:rs|₹)\s*(\d{3,5})\s*(?:under|andar|tak|ke andar|se kam)/);
  if(budget){
    const amt=+budget[1];
    return chatListAnswer(hi?'₹'+amt+' ke andar ye plants milenge:':'₹'+amt+' and under, these plants are available:',inStock.filter(p=>p.price<=amt).sort((a,b)=>a.price-b.price))
      ||(hi?'₹'+amt+' ke andar abhi stock me kuch nahi hai. Thoda budget badha kar dekho, ya WhatsApp par puchho — sabse achha option bata denge.':'Nothing in stock under ₹'+amt+' right now. Please try a slightly higher budget, or ask us on WhatsApp and we will suggest the best option.');
  }
  if(/ pet | cat | dog | billi | kutta /.test(q)&&/ safe | friendly | surakshit | liye | wala | kaunsa | konsa | suggest | recommend /.test(q))
    return chatListAnswer(hi?'Ye plants pets ke liye surakshit hain:':'These plants are pet-safe:',inStock.filter(p=>/friendly|safe/i.test((p.care||{}).pet||'')&&!/keep away|toxic/i.test((p.care||{}).pet||'')));
  if(/ kam roshni | low light | andhera | dark | shade | bina dhoop | indoor /.test(q)&&/ plant | kaunsa | konsa | suggest | recommend | lu | chahiye | liye | wala /.test(q))
    return chatListAnswer(hi?'Kam roshni me achhe chalne wale plants:':'Plants that do well in low light:',inStock.filter(p=>/low|shade|indirect/i.test((p.care||{}).light||'')));
  if(/ beginner | pehla plant | first plant | asaan | easy | maintenance kam | kam dekhbhal | bhool jata | bhool jati /.test(q))
    return chatListAnswer(hi?'Shuruaat ke liye asaan, kam dekhbhal wale plants:':'Easy, low-maintenance plants for beginners:',inStock.filter(p=>/low maintenance|neglect|forgives|survive/i.test(hay(p))||/succulent/i.test(chatCatName(p))));
  if(/ gift | gifting | uphaar | tohfa /.test(q))
    return chatListAnswer(hi?'Ye tohfe ke liye bahut achhe rahenge:':'These make lovely gifts:',inStock.filter(p=>/combo|gift/i.test(hay(p))));
  if(/ air purif | hawa saaf | oxygen /.test(q))
    return chatListAnswer(hi?'Hawa saaf karne wale plants:':'Air-purifying plants:',inStock.filter(p=>/air/i.test(hay(p))));
  if(/ flowering | phool | flowers /.test(q))
    return chatListAnswer(hi?'Dukaan me phool wale plants:':'Flowering plants in store:',inStock.filter(p=>/flower/i.test(chatCatName(p))));
  if(/ succulent /.test(q))
    return chatListAnswer(hi?'Dukaan me succulents:':'Succulents in store:',inStock.filter(p=>/succulent/i.test(chatCatName(p))));
  if(/ kaunsa plant | konsa plant | suggest | recommend | plant lu | plant lun | plant chahiye | plants dikhao | plant dikhao | kya lu | kya lun /.test(q))
    return chatListAnswer(hi?'Hamare sabse pasandeeda plants — batao kam roshni, pet-safe ya tohfa chahiye, to aur sahi chun kar dunga:':'Our most loved plants — tell me if you need low-light, pet-safe or a gift, and I will narrow it down:',inStock.slice().sort((a,b)=>(b.badge?1:0)-(a.badge?1:0)));
  return null;
}
/* common plants people ask about that may not be in the store — used only to
   answer honestly ("not in store yet") instead of inventing care advice */
const CHAT_KNOWN_PLANTS=['rose','gulab','tulsi','marigold','genda','bamboo','lucky bamboo','cactus','orchid','fern','mogra','jasmine','champa','neem','curry patta','pudina','mint','dhaniya','coriander','mirchi','tomato','tamatar','lemon','nimbu','mango','aam','banana','kela','coconut','nariyal','lavender','sunflower','surajmukhi','dahlia','petunia','bougainvillea','croton','dracaena','ficus','bonsai','kalanchoe','echeveria','haworthia','spider plant','pothos','philodendron','monstera','anthurium','aglaonema','syngonium','calathea','palm','cycas','ficus lyrata','fiddle','bird of paradise','strelitzia','adenium','plumeria','ixora','lantana','portulaca','moss rose','snake grass','mother in law','sansevieria','epipremnum','spathiphyllum','zamioculcas'];
const CHAT_NOT_PLANT=['indoor','outdoor','low','best','good','new','small','big','kaunsa','konsa','koi','ek','mera','mere','apna','healthy','green','flowering','damaged','broken','dead','unhealthy','sick','yellow','dying','track','cancel','order','gift','bulk','first','free','surprise','loyalty','reward','fresh','live','real','artificial','plastic','hanging','table','desk','office','home','balcony','terrace','garden','my','your','this','that','the','a','an','any','some','all','many','much','more','most','other','same','own','very','just','only','also','plants','plant',
/* Round 9 — dukaan ke aam shabd plant ke naam nahi hain: "What is the
   delivery charge?" ko plant samajh kar dusra Hinglish jawab aa jata tha */
'delivery','shipping','charge','charges','cost','fee','fees','price','cod','payment','pay','refund','return','returns','coupon','offer','discount','warranty','guarantee','pincode','dispatch','parcel','status','invoice','bill','total','amount','kitna','kitne','hai','hain','kya','kab','kaise','kahan'];
function chatUnknownPlant(text){
  const q=' '+chatTokens(text).join(' ')+' ';
  const hit=CHAT_KNOWN_PLANTS.find(n=>q.includes(' '+n+' ')||q.includes(' '+n+' plant '));
  if(hit)return hit;
  /* "<name> plant ki care / price / milega" — name can be up to 3 words */
  const m=q.match(/ ([a-z]+(?: [a-z]+){0,2}) plant (?:ki|ka|ke|care|price|milega|hai|chahiye|lagana|ugana)/);
  if(m){
    const all=m[1].split(' ');
    if(all.some(w=>CHAT_NOT_PLANT.includes(w)))return null;
    const words=all.filter(w=>!CHAT_GENERIC.includes(w));
    if(words.length)return words.join(' ');
  }
  /* "<name> ki care", "<name> ke baare me", "what is <name>" */
  const m2=q.match(/ ([a-z]+(?: [a-z]+){0,2}) (?:ki care|ka care|ke baare|ki jaankari|ki jankari|kaise ugaye|kaise lagaye) /)
    ||q.match(/ what is ([a-z]+(?: [a-z]+){0,2}) (?:plant )?\?? ?$/);
  if(m2){
    const all=m2[1].split(' ');
    if(all.some(w=>CHAT_NOT_PLANT.includes(w)))return null;
    const words=all.filter(w=>!CHAT_GENERIC.includes(w));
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
  const en=!chatIsHinglish(text);
  if(!info)return {text:en
    ?'I could not find reliable information about "'+name+'", and this plant is not in our store yet. Rather than guess, please ask us on WhatsApp — our team will tell you and try to bring it for you.'
    :'"'+name+'" ke baare me pakki jaankari nahi mili, aur ye plant abhi hamari dukaan me nahi hai. Andaza lagane se achha hai WhatsApp par puchho — hamari team bata degi aur laane ki koshish bhi karegi.',wa};
  const ex=info.extract.toLowerCase(),useful=[];
  if(en){
    if(/ornamental|decorative|houseplant|indoor/.test(ex))useful.push('grown as a decorative / house plant');
    if(/medicinal|ayurved|herbal|traditional medicine/.test(ex))useful.push('known in traditional herbal use');
    if(/edible|fruit|culinary|spice|vegetable/.test(ex))useful.push('grown for its edible produce');
    if(/shade tree|timber/.test(ex))useful.push('planted for shade');
    if(/flower/.test(ex))useful.push('loved for its flowers');
    const placeEn=/houseplant|indoor/.test(ex)?'Usually kept indoors, near a bright window.'
      :/tree|shrub/.test(ex)?'Usually an outdoor plant — garden or a large pot in open light.':'';
    return {text:info.title+' — '+chatShorten(info.extract,300)
      +'\nCare (general guidance, every plant differs): bright light away from harsh direct sun; water when the top soil dries; a light feed once a month in the growing season; keep it comfortable, away from cold draughts.'
      +(useful.length?'\nUseful: '+useful.join('; ')+'.':'')
      +(placeEn?'\nWhere to keep: '+placeEn:'')
      +'\nCommon mistakes: over-watering, a pot without a drainage hole, and moving it suddenly from a dark corner into harsh sun.'
      +'\nThis plant is not in our store yet. Ask us on WhatsApp and we will try to bring it. (Information: Wikipedia)',wa};
  }
  if(/ornamental|decorative|houseplant|indoor/.test(ex))useful.push('sajawat / ghar ke plant ke roop me lagaya jata hai');
  if(/medicinal|ayurved|herbal|traditional medicine/.test(ex))useful.push('paramparik jadi-booti use me jana jata hai');
  if(/edible|fruit|culinary|spice|vegetable/.test(ex))useful.push('khane wali upaj ke liye ugaya jata hai');
  if(/shade tree|timber/.test(ex))useful.push('chhaon ke liye lagaya jata hai');
  if(/flower/.test(ex))useful.push('apne phoolon ke liye pasand kiya jata hai');
  const place=/houseplant|indoor/.test(ex)?'Aam taur par ghar ke andar, roshni wali khidki ke paas rakha jata hai.'
    :/tree|shrub/.test(ex)?'Aam taur par bahar ka plant hai — bagicha ya bada gamla khuli roshni me.':'';
  return {text:info.title+' — '+chatShorten(info.extract,300)
    +'\nDekhbhal (aam salah, har plant alag hota hai): tez roshni lekin kadak seedhi dhoop se door; upar ki mitti sookhe tab paani; badhne ke mausam me mahine me ek baar halki khaad; thandi hawa se door aaramdayak jagah rakho.'
    +(useful.length?'\nKhaas baat: '+useful.join('; ')+'.':'')
    +(place?'\nKahan rakhein: '+place:'')
    +'\nAam galtiyan: zyada paani, bina chhed wala gamla, aur andhere kone se seedha kadak dhoop me achanak rakhna.'
    +'\nYe plant abhi hamari dukaan me nahi hai. WhatsApp par puchho, laane ki koshish karenge. (Jaankari: Wikipedia)',wa};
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
  const en0=GO_CHAT.lang==='en';
  const msgs=GO_CHAT.msgs.map((m,i)=>{
    /* Pehla greeting bhasha ke saath badle — English sawaal ke baad
       Hinglish greeting chipka na rahe. Owner ka apna likha greeting
       (default se alag) jaisa hai waisa rehta hai. */
    if(i===0&&m.from==='bot'&&(m.text===CHAT_GREETING_HINGLISH||m.text===CHAT_GREETING_OLD_DEFAULT||m.text===CHAT_GREETING_EN))
      m={...m,text:en0?CHAT_GREETING_EN:CHAT_GREETING_HINGLISH};
    return m.from==='me'
    ?'<div class="gochat-row me"><div class="gochat-bubble me">'+chatEsc(m.text)+'</div></div>'
    :'<div class="gochat-row"><div class="gochat-bubble">'+chatLinkify(m.text,m.lang)+(m.wa?'<a class="gochat-wa" target="_blank" rel="noopener" href="'+chatEsc(m.wa)+'">'+(m.lang==='en'?'Continue on WhatsApp':'WhatsApp par baat aage badhao')+'</a>':'')+'</div></div>';
  }).join('');
  /* Round 9 — frame bhi sawaal ki bhasha me: pehle header/footer English
     aur placeholder/chips Hinglish mile-jule the. Shuruaat Hinglish
     (greeting bhi wahi), English sawaal ke baad poora frame English. */
  const en=GO_CHAT.lang==='en';
  const chips=cfg.faqs.slice(0,8).map((f,i)=>'<button type="button" class="gochat-chip" data-chat-faq="'+i+'">'+chatEsc(en&&f.qEn?f.qEn:f.q)+'</button>').join('');
  box.innerHTML=
    (open?'<section class="gochat-panel" role="dialog" aria-label="'+(en?'Green Ocean help chat':'Green Ocean madad chat')+'">'
      +'<header class="gochat-head"><div><b>'+(en?'Green Ocean Support':'Green Ocean Madad')+'</b><small><span class="gochat-dot'+(online?' on':'')+'"></span>'+(online?(en?'We are online':'Hum online hain'):(en?'We reply during support hours':'Support samay me jawab dete hain'))+' · '+chatEsc(cfg.hoursText)+'</small></div>'
      +'<button type="button" class="gochat-x" data-chat-toggle="1" aria-label="'+(en?'Close chat':'Chat band karo')+'">×</button></header>'
      +'<div class="gochat-body" id="goChatBody">'+msgs
      +'<div class="gochat-chips">'+chips+'</div></div>'
      +'<form class="gochat-form" id="goChatForm"><input id="goChatInput" type="text" maxlength="300" placeholder="'+(en?'Type your question…':'Apna sawaal likho…')+'" autocomplete="off" aria-label="'+(en?'Type your question':'Apna sawaal likho')+'">'
      +'<button type="submit" aria-label="'+(en?'Send':'Bhejo')+'">➤</button></form>'
      +'<p class="gochat-note">'+(en?'Instant answers here. For anything else, we continue on WhatsApp.':'Yahan turant jawab milta hai. Baaki baat WhatsApp par aage badhegi.')+'</p>'
      +'</section>':'')
    +'<button type="button" class="gochat-btn" data-chat-toggle="1" aria-label="'+(open?'Close':'Open')+' Green Ocean help chat">'
    +(open?'×':'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>')
    +'</button>';
  const body=document.getElementById('goChatBody');
  if(body){const rows=body.querySelectorAll('.gochat-row');const last=rows[rows.length-1];body.scrollTop=(GO_CHAT.msgs.length<=1||!last)?0:Math.max(0,last.offsetTop-10);}
}
function chatPush(from,text,wa){GO_CHAT.msgs.push({from,text,wa:wa||'',lang:GO_CHAT.lang||'hi'});chatPersist();chatRender();}
/* Ek sandesh me do sawaal ho sakte hain ("Delivery kitne din me hoga
   aur COD hai kya?") — pehla match milte hi rukne se dusra sawaal
   bina jawab reh jata tha. Ab saare intent jod kar, sawaal ke kram me,
   dono jawab ek hi sandesh me aate hain. Ek sawaal par jawab pehle
   jaisa hi hai. */
function chatIntentParts(text){
  const q=' '+chatTokens(text).join(' ')+' ';
  /* Round 8 — taiyaar jawab sawaal ki bhasha me: English sawaal par
     English, Hinglish par Hinglish (delivery/COD/returns/offers sab). */
  const hi=chatIsHinglish(text);
  const s=(typeof DB!=='undefined'&&DB.settings)||{};
  const free=s.freeShipAbove??499, fee=s.shipFee??59;
  const faqBy=(re)=>chatCfg().faqs.find(f=>re.test(f.q));
  const faqText=(f)=>f?(!hi&&f.aEn?f.aEn:f.a):'';
  const parts=[];
  const add=(key,re,make)=>{
    const m=q.match(re); if(!m)return;
    const t=typeof make==='function'?make():make;
    if(t&&!parts.some(x=>x.text===t))parts.push({key,at:m.index,text:t});
  };
  add('cod',/\b(cod|cash on delivery|cash chalega|paisa kab|payment kaise|upi|card se)\b|cod hai/,()=>
    s.codEnabled!==false
      ?(hi?'Haan, COD (Cash on Delivery) hai — paisa plant milne par dena hai, pehle nahi. Chaaho to checkout par UPI ya card se online bhi de sakte ho.'
          :'Yes, COD (Cash on Delivery) is available — you pay when your plant arrives, not before. You can also pay online by UPI or card at checkout if you prefer.')
      :(hi?'COD abhi available nahi hai. Checkout par UPI ya card se online payment kar sakte ho.'
          :'COD is not available right now. You can pay online by UPI or card at checkout.'));
  add('loyalty',/loyalty|stamp|reward|surprise gift|points/,()=>{
    if(typeof LOYALTY!=='undefined'&&LOYALTY.data&&DB.session){
      const l=LOYALTY.data;
      if(!hi)return 'Your loyalty stamps: '+l.stamps+' of '+l.stampsPerReward+(l.rewardsReady>0
        ?'. Your FREE surprise gift is ready — tick “Add my free surprise gift” at checkout and it will be added free to that order.'
        :'. '+(l.remaining===1?'Just 1 more completed order':l.remaining+' more completed orders')+' and your FREE surprise gift is yours.');
      return 'Aapke loyalty stamp: '+l.stamps+' of '+l.stampsPerReward+(l.rewardsReady>0
        ?'. FREE surprise gift ready hai — checkout par “Add my free surprise gift” tick karo, gift usi order me muft jud jayega.'
        :'. '+(l.remaining===1?'Bas 1 aur complete order':l.remaining+' aur complete order')+' par FREE surprise gift milega.');
    }
    if(!DB.session)return hi
      ?'Har complete order par 1 loyalty stamp milta hai, 5 stamp par FREE surprise gift. Apne stamp dekhne ke liye sign in karo — stamp Account page par dikhte hain.'
      :'You earn 1 loyalty stamp on every completed order, and 5 stamps get you a FREE surprise gift. Sign in to see your stamps — they show on your Account page.';
    const f=faqBy(/Loyalty/i); if(f)return faqText(f);
    return hi?'Har complete order par 1 loyalty stamp milta hai, 5 stamp par agle order me FREE surprise gift. Stamp Account page par dikhte hain.'
             :'You earn 1 loyalty stamp on every completed order, and 5 stamps get you a FREE surprise gift on your next order. Your stamps show on your Account page.';
  });
  add('wishlist',/wishlist/,()=>{
    const f=faqBy(/Wishlist/i); if(f)return faqText(f);
    return hi?'Sign in karke save ki wishlist dusre phone par bhi dikhti hai; bina sign in ke sirf isi phone me rehti hai.'
             :'A wishlist saved while signed in shows on your other phones too; without signing in it stays only on this phone.';
  });
  add('password',/password|bhool gaya|bhool gayi|login nahi|sign in nahi/,()=>{
    const f=faqBy(/Password/i); if(f)return faqText(f);
    return hi?'Sign in page par “Forgot password?” dabao — reset link email par aa jayega.'
             :'Tap “Forgot password?” on the sign-in page — a reset link will come to your email.';
  });
  if(!/money|snake|peace|jade|aloe|zz|palm|hibiscus|plant ka naam/.test(q)&&!chatMatchProduct(text))
    add('water',/paani|pani|water/,hi
      ?'Paani ka asaan niyam: ungli mitti me 1–2 inch daalo — sookhi lage tabhi paani do, geeli ho to ruk jao. Zyada paani se jad sadti hai, ye sabse aam galti hai. Har plant ke page par uski paani/light ki jaankari likhi hai — plant ka naam batao to exact bata deta hu.'
      :'A simple watering rule: push a finger 1–2 inches into the soil — water only if it feels dry, and wait if it is damp. Over-watering rots the roots and is the most common mistake. Every plant page lists its water and light needs — tell me the plant name and I will give you the exact care.');
  /* "Mera order kab aayega" akela track hai; par saath me alag se
     "delivery kitne din" puchha ho to dono jawab aayein. English me
     "how many days / delivery charge" bhi delivery sawaal hai. */
  if(!/track|order id|mera order/.test(q)||/delivery (kitne|charge|kab|me)|kitne din me|how many days|(delivery|shipping) (time|charge|charges|cost)/.test(q)){
    const qd=q.replace(/cash on delivery/g,' cod ');
    const md=qd.match(/delivery|shipping|kitne din|kab aayega|charge kitna|bhejne|how many days|how long/);
    if(md)parts.push({key:'delivery',at:md.index,text:hi
      ?'Delivery poore India me 2–6 working days me hoti hai. ₹'+free+' ya usse zyada ke order par delivery FREE hai, usse kam par ₹'+fee+' lagta hai. Pehla order hai to checkout par FREESHIP code se delivery bilkul free ho jayegi. Plants Monday–Thursday bheje jate hain taaki weekend par warehouse me na rukein.'
      :'Delivery takes 2–6 working days across India. Delivery is FREE on orders of ₹'+free+' or more; below that it is ₹'+fee+'. If this is your first order, use code FREESHIP at checkout and delivery is completely free. Plants are dispatched Monday to Thursday so they never sit in a warehouse over a weekend.'});}
  add('track',/track|mera order|order kahan|parcel/,hi
    ?'Order track karne ke liye login zaroori nahi — Track Order page par order ID aur mobile number daalo, haal dikh jayega: #/track'
    :'You do not need to log in to track your order — enter your order ID and mobile number on the Track Order page and you will see its status: #/track');
  add('coupon',/freeship|coupon|offer|discount|chhoot/,hi
    ?'Pehle order par code FREESHIP lagao — delivery free ho jayegi. Ek order par ek hi coupon lagta hai. ₹'+free+'+ ke order par delivery waise bhi free hai.'
    :'On your first order, apply code FREESHIP — delivery becomes free. Only one coupon applies per order. Delivery is free anyway on orders of ₹'+free+' or more.');
  add('return',/return|refund|toota|kharab|damaged|murjha|paisa wapas|guarantee|warranty/,hi
    ?'Har plant par 7-Day Healthy Plant Guarantee hai. Plant toota/kharab pahunche to 7 din ke andar plant aur box ki photo ke saath batao — replacement bhejenge ya paisa wapas karenge (approval ke 5–7 working days me).'
    :'Every plant carries our 7-Day Healthy Plant Guarantee. If a plant arrives broken or unhealthy, tell us within 7 days with a photo of the plant and box — we will send a replacement or refund you (within 5–7 working days of approval).');
  /* Sirf keemat puchhi ho (plant ka naam na ho) to dukaan ki asal
     shuruaati keemat batao — plant ke saath ho to plant wala jawab
     keemat pehle hi deta hai, dohra nahi. */
  if(!chatMatchProduct(text)){
    add('price',/\b(price|daam|keemat|rate|cost)\b/,()=>{
      const inStock=chatProducts().filter(p=>Number(p.stock)>0);
      const min=inStock.length?Math.min(...inStock.map(p=>Number(p.price)||0)):0;
      return hi
        ?'Hamare plants ki keemat '+(min?chatMoney(min)+' se shuru hoti hai':'har plant ke page par likhi hai')+' — har plant ke page par uski asal keemat aur stock dikhta hai. ₹'+free+' ya usse bade order par delivery FREE hai, aur pehle order par FREESHIP code se delivery bilkul free ho jayegi. Kaun sa plant chahiye, naam batao to uski keemat turant bata deta hu.'
        :'Our plants start at '+(min?chatMoney(min):'the price shown on each plant page')+' — every plant page shows its exact price and stock. Delivery is FREE on orders of ₹'+free+' or more, and code FREESHIP makes delivery free on your first order. Tell me which plant you want and I will give you its exact price.';
    });
    add('care',/\b(dekhbhal|care)\b/,hi
      ?'Plant ki dekhbhal ka asaan niyam: tez lekin seedhi-nahi roshni, aur paani tabhi jab upar ki mitti sookhi lage — zyada paani sabse aam galti hai. Har plant ke page par uski roshni/paani ki jaankari likhi hai. Plant ka naam batao to uski exact dekhbhal bata deta hu.'
      :'A simple care rule: bright but indirect light, and water only when the top soil feels dry — over-watering is the most common mistake. Every plant page lists its light and water needs. Tell me the plant name and I will give you its exact care.');
  }
  return parts.sort((a,b)=>a.at-b.at);
}
function chatIntent(text){
  const parts=chatIntentParts(text);
  return parts.length?parts.map(x=>x.text).join('\n\n'):null;
}
/* Stamp ginati: signed-in customer kahin se bhi puchhe (home/shop),
   chat khud data load karke asal ginati de — pehle data sirf
   account/checkout par load hota tha, isliye ginati nahi milti thi. */
async function chatStampAnswer(hi=true){
  if(!DB.session)return hi
    ?'Har complete order par 1 loyalty stamp milta hai, 5 stamp par FREE surprise gift. Apne stamp dekhne ke liye sign in karo — stamp Account page par dikhte hain.'
    :'You earn 1 loyalty stamp on every completed order, and 5 stamps get you a FREE surprise gift. Sign in to see your stamps — they show on your Account page.';
  let l=(typeof LOYALTY!=='undefined')?LOYALTY.data:null;
  if(!l&&typeof LOYALTY!=='undefined'){ try{l=await LOYALTY.load(false);}catch(e){l=null;} }
  if(!l)return hi
    ?'Stamp ki ginati abhi load nahi ho payi — net ki dikkat lagti hai, tumhare stamp surakshit hain. Thodi der me dobara puchho, ya Account page par dekho.'
    :'Your stamp count could not load just now — it looks like a network hiccup, and your stamps are safe. Please ask again in a little while, or check your Account page.';
  if(!hi)return 'Your loyalty stamps: '+l.stamps+' of '+l.stampsPerReward+(l.rewardsReady>0
    ?'. Your FREE surprise gift is ready — tick “Add my free surprise gift” at checkout and it will be added free to that order.'
    :'. '+(l.remaining===1?'Just 1 more completed order':l.remaining+' more completed orders')+' and your FREE surprise gift is yours.');
  return 'Aapke loyalty stamp: '+l.stamps+' of '+l.stampsPerReward+(l.rewardsReady>0
    ?'. FREE surprise gift ready hai — checkout par “Add my free surprise gift” tick karo, gift usi order me muft jud jayega.'
    :'. '+(l.remaining===1?'Bas 1 aur complete order':l.remaining+' aur complete order')+' par FREE surprise gift milega.');
}
function chatAsk(text){
  const q=String(text||'').trim();
  if(!q)return;
  GO_CHAT.lang=chatIsHinglish(q)?'hi':'en';
  chatPush('me',q);
  if(/loyalty|stamp|reward|surprise gift|points/.test(' '+chatTokens(q).join(' ')+' ')){
    /* Stamp ke saath dusra sawaal bhi ho to uska jawab bhi jodo */
    const rest=chatIntentParts(q).filter(x=>x.key!=='loyalty').map(x=>x.text);
    chatStampAnswer(chatIsHinglish(q)).then(ans=>chatPush('bot',rest.length?ans+'\n\n'+rest.join('\n\n'):ans));
    return;
  }
  const intent=chatIntent(q);
  const plant=chatPlantReply(q);
  if(intent&&plant&&plant.text){
    /* "Money plant ka price aur delivery kitne din?" — dono jawab */
    setTimeout(()=>chatPush('bot',plant.text+'\n\n'+intent,plant.wa),350); return;
  }
  if(intent&&!(plant&&plant.wiki)){ setTimeout(()=>chatPush('bot',intent),350); return; }
  const hit=plant?null:chatAnswer(q);
  if(plant&&plant.wiki){
    if(intent)chatPush('bot',intent); /* dusre sawaal ka jawab pehle, plant jaankari baad me */
    const waitIdx=GO_CHAT.msgs.length;
    chatPush('bot',GO_CHAT.lang==='en'?'One moment, let me check about "'+plant.wiki+'"…':'Ek minute, "'+plant.wiki+'" ke baare me dekh kar batata hu…');
    chatWikiAnswer(plant.wiki,q).then(ans=>{
      GO_CHAT.msgs.splice(waitIdx,1);
      chatPush('bot',ans.text,ans.wa);
    }).catch(()=>{
      GO_CHAT.msgs.splice(waitIdx,1);
      chatPush('bot',GO_CHAT.lang==='en'?'I could not get that information just now. Please ask us on WhatsApp — our team will help.':'Abhi ye jaankari nahi mil payi. WhatsApp par puchho — hamari team madad karegi.',chatWhatsAppLink(q));
    });
    return;
  }
  setTimeout(()=>{
    if(plant)chatPush('bot',plant.text,plant.wa);
    else if(hit)chatPush('bot',GO_CHAT.lang==='en'&&hit.aEn?hit.aEn:hit.a);
    else chatPush('bot',GO_CHAT.lang==='en'
      ?'I do not have a ready answer for that yet. Our team will help you personally on WhatsApp — your question is already written there, just press Send.'
      :'Iska taiyaar jawab abhi mere paas nahi hai. Hamari team WhatsApp par khud madad karegi — tumhara sawaal wahan pehle se likha hai, bas Send dabana hai.',chatWhatsAppLink(q));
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
      /* Round 15 — chat ke peeche wali kaali patti par tap = chat band
         (patti #goChat ka ::before hai, tap yahin aata hai). Peeche ke
         button aadhe dikh kar galti se dabte nahi. */
      if(t===box&&GO_CHAT.open){GO_CHAT.open=false;chatRender();return;}
      if(t.closest('[data-chat-toggle]')){
        GO_CHAT.open=!GO_CHAT.open;
        if(GO_CHAT.open&&!GO_CHAT.started){GO_CHAT.started=true;GO_CHAT.msgs.push({from:'bot',text:cfg.greeting});}
        chatRender();
        if(GO_CHAT.open){const i=document.getElementById('goChatInput');if(i)i.focus();}
        return;
      }
      const chip=t.closest('[data-chat-faq]');
      if(chip){const f=chatCfg().faqs[+chip.dataset.chatFaq];if(f){
        const en=GO_CHAT.lang==='en';
        /* Loyalty chip par taiyaar jawab nahi, asal ginati — chatAsk wala raasta */
        if(/loyalty|stamp/i.test(f.q)){chatAsk(en&&f.qEn?f.qEn:f.q);}
        else{chatPush('me',en&&f.qEn?f.qEn:f.q);setTimeout(()=>chatPush('bot',en&&f.aEn?f.aEn:f.a),350);}
      }return;}
      if(t.closest('[data-chat-link]')){GO_CHAT.open=false;chatRender();}
    });
    box.addEventListener('submit',e=>{
      if(e.target.id==='goChatForm'){e.preventDefault();const i=document.getElementById('goChatInput');const v=i.value;i.value='';chatAsk(v);}
    });
  }
  chatRender();
}
