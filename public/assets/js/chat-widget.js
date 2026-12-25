/* ================= GREEN OCEAN CHAT =================
   Original help chat for Green Ocean: greeting + quick questions with
   instant answers from the store's own settings, and a WhatsApp hand-off
   when a person is needed. Nothing typed here is sent to or saved on a
   server — the conversation lives only in this browser tab. */
const GO_CHAT={open:false,started:false,msgs:[],lastPlantId:'',prompt:false,promptCount:0,promptTimer:null,promptHideTimer:null,voiceOn:false,lang:'hi',langChosen:false,langPickerOpen:false,track:null};
try{const saved=JSON.parse(sessionStorage.getItem('go_chat_msgs')||'[]');
  if(Array.isArray(saved)&&saved.length){GO_CHAT.msgs=saved.slice(-40);GO_CHAT.started=true;}
  GO_CHAT.lastPlantId=sessionStorage.getItem('go_chat_last_plant')||'';
  GO_CHAT.promptCount=+(sessionStorage.getItem('go_chat_prompt_count')||0)||0;
  GO_CHAT.voiceOn=sessionStorage.getItem('go_chat_voice')==='1';}catch(e){}
/* Bhasha ka chunav yaad rahe — agli baar site khule to wahi bhasha.
   localStorage na mile (private mode) to sessionStorage se kaam chale. */
function chatLangStoreGet(){try{return localStorage.getItem('go_chat_lang');}catch(e){try{return sessionStorage.getItem('go_chat_lang');}catch(e2){return null;}}}
function chatLangStoreSet(v){try{localStorage.setItem('go_chat_lang',v);}catch(e){try{sessionStorage.setItem('go_chat_lang',v);}catch(e2){}}}
try{const savedLang=chatLangStoreGet();
  if(savedLang==='dev'||savedLang==='hi'||savedLang==='en'){GO_CHAT.lang=savedLang;GO_CHAT.langChosen=true;}}catch(e){}
function chatSetLang(lang){
  if(lang!=='dev'&&lang!=='hi'&&lang!=='en')return;
  GO_CHAT.lang=lang;GO_CHAT.langChosen=true;GO_CHAT.langPickerOpen=false;
  chatLangStoreSet(lang);
}
function chatRememberPlant(p){ if(!p||!p.id)return; GO_CHAT.lastPlantId=p.id;
  try{sessionStorage.setItem('go_chat_last_plant',p.id);}catch(e){} }
function chatPersist(){ try{sessionStorage.setItem('go_chat_msgs',JSON.stringify(GO_CHAT.msgs.slice(-40)));}catch(e){} }
const CHAT_GREETING_HINGLISH='Namaste! Green Ocean me swagat hai. Plant, delivery ya apne order ke baare me kuch bhi puchho — ya neeche wala koi sawaal dabao.';
/* Purana English default greeting settings me saved ho sakta hai — wo
   owner ne kabhi customize nahi kiya tha, use Hinglish default se badlo.
   Owner ka apna likha greeting jaisa hai waisa rahe. */
const CHAT_GREETING_OLD_DEFAULT='Namaste! Welcome to Green Ocean. Ask us about plants, delivery or your order — or tap a question below.';
const CHAT_GREETING_EN='Namaste! Welcome to Green Ocean. Ask us about plants, delivery or your order — or tap a question below.';
const CHAT_GREETING_DEV='नमस्ते! Green Ocean में स्वागत है। पौधे, डिलीवरी या अपने ऑर्डर के बारे में कुछ भी पूछिए — या नीचे वाला कोई सवाल दबाइए।';
/* Teen bhasha: graahak jis bhasha me puchhe, usi me jawab —
   Devanagari → Devanagari, English → English, Hinglish → Hinglish. */
function chatLang(text){
  if(/[\u0900-\u097F]/.test(String(text||'')))return 'dev';
  return chatIsHinglish(text)?'hi':'en';
}
function chatPick(lang,dev,hi,en){return lang==='dev'?dev:lang==='en'?en:hi;}
/* Graahak ne shuruaat me bhasha chun li ho to poori baatchit usi
   bhasha me — beech me dusri bhasha me likh de tab bhi. Chunav na
   hua ho to sawaal ki bhasha se andaza (purana vyavhaar). */
function chatEffLang(text){return GO_CHAT.langChosen?GO_CHAT.lang:chatLang(text);}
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
  const faqs=[
    {q:'Mera order kahan hai?',qEn:'Where is my order?',keywords:'track order status where parcel kahan pahuncha mera order kab aayega order id',
     a:'Apna order yahin chat me dekh sakte ho — page par jaane ki zaroorat nahi. Bas apna order ID likho (jaise GO2026...), fir mobile number, mai yahin order ka haal bata dunga.',
     aEn:'You can check your order right here in this chat — no need to go to another page. Just type your order ID (like GO2026...), then your mobile number, and I will tell you its status here.'},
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
     a:'Har plant par hamari 7-Day Healthy Plant Guarantee hai. Plant toota ya kharab pahunche to delivery ke 7 din ke andar plant aur box ki photo WhatsApp '+chatWaDisplay()+' par bhejo — replacement bhejenge ya approval ke 5–7 working days me paisa wapas karenge. Poori jaankari: #/page/returns',
     aEn:'Every plant carries our 7-Day Healthy Plant Guarantee. If a plant arrives broken or unhealthy, send a photo of the plant and box on WhatsApp '+chatWaDisplay()+' within 7 days of delivery — we will send a replacement or refund you within 5–7 working days of approval. Full details: #/page/returns'},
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
  /* Devanagari roop — graahak Hindi me puchhe to chip aur jawab dono Hindi me */
  const dev=[
    ['मेरा ऑर्डर कहाँ है?','अपना ऑर्डर यहीं chat में देख सकते हैं — किसी page पर जाने की ज़रूरत नहीं। बस अपना order ID लिखिए (जैसे GO2026...), फिर mobile number, मैं यहीं ऑर्डर का हाल बता दूँगा।'],
    ['डिलीवरी कितने दिन में?','पूरे भारत में डिलीवरी आम तौर पर 2–6 working days में हो जाती है। पौधे Monday से Thursday भेजे जाते हैं ताकि weekend पर warehouse में न रुकें। ₹'+free+' या उससे बड़े order पर डिलीवरी FREE है; उससे कम पर ₹'+fee+' डिलीवरी charge लगता है।'],
    ['COD है क्या?',s.codEnabled!==false?'हाँ, COD (Cash on Delivery) है — पैसा पौधा मिलने पर देना है। चाहें तो checkout पर UPI या card से online भी दे सकते हैं।':'COD अभी उपलब्ध नहीं है। Checkout पर UPI या card से online payment कर सकते हैं।'],
    ['पौधा खराब आया तो?','हर पौधे पर हमारी 7-Day Healthy Plant Guarantee है। पौधा टूटा या खराब पहुँचे तो डिलीवरी के 7 दिन के अंदर पौधे और box की photo WhatsApp '+chatWaDisplay()+' पर भेजिए — replacement भेजेंगे या approval के 5–7 working days में पैसा वापस करेंगे। पूरी जानकारी: #/page/returns'],
    ['पौधे की देखभाल','ज़्यादातर घर के पौधों को तेज़ लेकिन सीधी-नहीं रोशनी पसंद है, और पानी तभी दीजिए जब ऊपर की मिट्टी सूखी लगे — ज़्यादा पानी कम पानी से ज़्यादा नुकसान करता है। हर पौधे के page पर उसकी रोशनी और पानी की जानकारी लिखी है। फिर भी समझ न आए तो WhatsApp पर photo भेजिए, हम बता देंगे।'],
    ['ऑफ़र / पहला ऑर्डर','नए ग्राहक पहले order पर code FREESHIP लगाएँ — डिलीवरी बिल्कुल free हो जाएगी। एक order पर एक ही coupon लगता है।'],
    ['Bulk / gift ऑर्डर','Bulk और gift order खुशी से लेते हैं — शादी के return gift, office के पौधे, events। WhatsApp पर quantity और शहर बताइए, सबसे अच्छी कीमत बता देंगे।'],
    ['Loyalty stamp और free gift','हर complete order पर आपको 1 loyalty stamp मिलता है। 5 stamp पूरे होते ही अगले order में एक FREE surprise gift (पौधा या plant food) जुड़ जाता है — checkout पर बस “Add my free surprise gift” tick करना है। आपके stamp Account page पर दिखते हैं (sign in करके देखिए)।'],
    ['Wishlist दूसरे phone में?','Sign in करके wishlist में जो पौधा save करेंगे, वह आपके account में रहता है — दूसरे phone पर sign in करते ही वही list दिखेगी। बिना sign in के wishlist सिर्फ़ इसी phone/browser में रहती है।'],
    ['Password भूल गया','कोई बात नहीं। Sign in page पर “Forgot password?” दबाइए, अपना email लिखिए — reset link email पर आ जाएगा, उससे नया password बना लीजिए। सिर्फ़ mobile number से account बनाया था तो WhatsApp पर message कीजिए, हम मदद करेंगे।'],
    ['Order cancel करना है','Dispatch से पहले Your Orders page से बिना कोई charge दिए cancel कर सकते हैं। Dispatch के बाद cancel नहीं होता। Address बदलना है तो order ID के साथ WhatsApp पर जल्दी message कीजिए।']
  ];
  faqs.forEach((f,i)=>{if(dev[i]){f.qDev=dev[i][0];f.aDev=dev[i][1];}});
  return faqs;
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
  return chatEsc(t).replace(/#\/[a-z]+(?:\/[A-Za-z0-9_-]+)?/g,m=>'<a href="'+m+'" data-chat-link="1">'+(m==='#/track'?'Track Order page':m==='#/page/returns'?chatPick(lang||'hi','Returns page देखिए','Returns page dekho','Returns page'):m.indexOf('#/product/')===0?chatPick(lang||'hi','यह पौधा देखिए','Ye plant dekho','View this plant'):m)+'</a>');
}
/* WhatsApp number graahak ko 10-digit me dikhao (9718985034) */
function chatWaDisplay(){
  const n=typeof waNumber==='function'?waNumber():'';
  return n.length===12?n.slice(2):n;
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
  ['सस्ता','sasta'],['सस्ती','sasti'],['अंदर','andar'],['दूँ','du'],['दूं','du'],['देना','dena'],
  ['सुरक्षित','surakshit'],['पालतू','pet'],['बिल्ली','billi'],['कुत्ता','kutta'],['फोटो','photo'],
  ['लक्ष्मी कमल','lakshmi kamal'],['कमल','kamal'],['ऑर्किड','orchid'],['कितनी कीमत','keemat kitni'],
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
function chatCareDev(v){
  let t=String(v||'').trim();
  const map=[
    [/^twice a week$/i,'हफ्ते में दो बार'],[/^once a week$/i,'हफ्ते में एक बार'],
    [/^weekly$/i,'हफ्ते में एक बार'],[/^daily in summer$/i,'गर्मी में रोज़'],
    [/^daily$/i,'रोज़'],[/^refill reservoir weekly$/i,'रिज़र्वॉयर हफ्ते में एक बार भरिए'],
    [/^every ([0-9]+[–-][0-9]+) days$/i,'हर $1 दिन में'],
    [/^every ([0-9]+) days$/i,'हर $1 दिन में'],
    [/^bright indirect$/i,'तेज़ लेकिन सीधी-नहीं रोशनी'],
    [/^indirect sunlight$/i,'सीधी-नहीं धूप वाली रोशनी'],
    [/^indirect$/i,'सीधी-नहीं रोशनी'],
    [/^low to bright indirect$/i,'कम से तेज़ सीधी-नहीं रोशनी'],
    [/^low light fine$/i,'कम रोशनी में भी चलेगा'],
    [/^bright light$/i,'तेज़ रोशनी'],[/^bright direct sun$/i,'तेज़ सीधी धूप'],
    [/^full sun$/i,'पूरी धूप'],[/^shade to indirect$/i,'छाँव से सीधी-नहीं रोशनी तक'],
    [/^keep away from pets$/i,'पालतू जानवरों से दूर रखिए'],
    [/^pet friendly$/i,'पालतू जानवरों के लिए सुरक्षित'],
    [/^pet safe in small doses$/i,'थोड़ी मात्रा में पालतू जानवरों के लिए सुरक्षित'],
    [/^mildly toxic if chewed$/i,'चबाया जाए तो हल्का ज़हरीला हो सकता है']
  ];
  for(const [re,to] of map)if(re.test(t))return t.replace(re,to);
  return t;
}
function chatCareLines(p,hi,lang){
  const c=p.care||{},lines=[];
  if(lang==='dev'){
    if(c.light&&c.light!=='—')lines.push('रोशनी: '+chatCareDev(c.light));
    if(c.water&&c.water!=='—')lines.push('पानी: '+chatCareDev(c.water));
    if(c.pet&&c.pet!=='—')lines.push('पालतू जानवर: '+chatCareDev(c.pet));
    return lines;
  }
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
function chatUsefulLine(p,hi,lang){
  const hay=(p.name+' '+(p.sub||'')+' '+(p.desc||'')).toLowerCase(),bits=[];
  if(lang==='dev'){
    if(/air|filter/.test(hay))bits.push('घर की हवा ताज़ा रखने में मदद करता है');
    if(/healer|gel|skin|burn/.test(hay))bits.push('ताज़ा जेल हल्की जलन और त्वचा की देखभाल में काम आता है');
    if(/good luck|prosperity|fortune/.test(hay))bits.push('शुभ और समृद्धि का प्रतीक माना जाता है');
    if(/bloom|flower/.test(hay))bits.push('सुंदर फूल पूरे कमरे की शान बढ़ा देते हैं');
    if(/gift/.test(hay))bits.push('तोहफ़े के लिए तैयार सेट है');
    if(/reservoir|self-watering/.test(hay))bits.push('मिट्टी कई दिन नम रखता है, यात्रा पर जाने वालों के लिए आसान');
    if(/soil mix|cocopeat|compost/.test(hay))bits.push('तैयार पॉटिंग मिक्स है, बदबू या कीड़े नहीं');
    if(!bits.length)bits.push('जगह में शांत हरियाली जोड़ता है');
    return bits.join('; ');
  }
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
function chatPlacementLine(p,hi,lang){
  if(lang==='dev'){
    const light=((p.care||{}).light||'').toLowerCase(),cat=chatCatName(p).toLowerCase();
    if(/planter|pot|soil|essential/.test(cat))return 'किसी भी घर या बालकनी के पौधे के साथ इस्तेमाल कीजिए।';
    if(/full sun/.test(light)||(/(^| )direct sun/.test(light)&&!/indirect/.test(light)))return 'बाहर सबसे अच्छा — बालकनी या छत जहाँ अच्छी धूप आए।';
    if(/low|shade/.test(light))return 'घर के अंदर खुश रहेगा — लिविंग रूम, बेडरूम या ऑफ़िस का कोना, खिड़की से दूर भी चलेगा।';
    if(/bright/.test(light))return 'घर के अंदर तेज़ रोशनी वाली खिड़की के पास, कड़क दोपहर की धूप से दूर।';
    return 'घर के अंदर सीधी-नहीं रोशनी में, या छाँव वाली बालकनी में।';
  }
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
function chatMistakesLine(p,hi,lang){
  if(lang==='dev'){
    const light=((p.care||{}).light||'').toLowerCase();
    const bits=['ज़्यादा पानी देना (पानी से पहले मिट्टी जाँचिए)','बिना छेद वाला गमला'];
    if(/indirect|low|shade/.test(light))bits.push('कड़क सीधी धूप में रखना');
    if(/full sun/.test(light)||(/(^| )direct/.test(light)&&!/indirect/.test(light)))bits.push('अँधेरे कोने में रखना');
    return 'आम गलतियाँ: '+bits.join(', ')+'।';
  }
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
function chatStructuredStore(p,hi,lang){
  if(lang==='dev'){
    const price=chatMoney(p.price)+(p.mrp>p.price?' (MRP '+chatMoney(p.mrp)+')':'');
    const stock=Number(p.stock)>0?'स्टॉक में है — ऑर्डर कर सकते हैं।':'अभी स्टॉक में नहीं है।';
    const care=chatCareLines(p,true,'dev');
    const isPlant=chatIsPlant(p);
    const lines=[p.name+' · '+price+'। '+stock];
    if(care.length)lines.push('देखभाल: '+care.join(' · ')+(isPlant?'\nखाद: बढ़ने के मौसम (बसंत से बरसात) में महीने में एक बार हल्की तरल खाद; सर्दी में खाद बंद रखिए। सामान्य कमरे के तापमान में रखिए, ठंडी हवा और सीधी AC हवा से दूर।':''));
    lines.push('खास बात: '+chatUsefulLine(p,true,'dev')+'।');
    lines.push('कहाँ रखें: '+chatPlacementLine(p,true,'dev'));
    if(isPlant)lines.push(chatMistakesLine(p,true,'dev'));
    lines.push('#/product/'+p.id);
    return lines.join('\n');
  }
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
  const lang=chatEffLang(text), hi=lang!=='en', dev=lang==='dev';
  const price=chatMoney(p.price)+(p.mrp>p.price?' (MRP '+chatMoney(p.mrp)+')':'');
  const stock=Number(p.stock)>0?chatPick(lang,'स्टॉक में है — ऑर्डर कर सकते हैं।','Stock me hai — order kar sakte ho.','In stock — ready to order.'):chatPick(lang,'अभी स्टॉक में नहीं है।','Abhi stock me nahi hai.','Out of stock right now.');
  const link='#/product/'+p.id;
  const care=chatCareLines(p,hi,lang);
  const asksWater=/ paani | pani | water | watering /.test(q);
  const asksLight=/ light | roshni | dhoop | sunlight | sun | andhera | dark /.test(q);
  const asksPet=/ pet | cat | dog | billi | kutta /.test(q);
  const asksPrice=/ price | rate | kitna | kitne | cost | daam | dam /.test(q);
  const asksStock=/ stock | available | milega | hai kya | available hai /.test(q);
  if(asksWater&&p.care&&p.care.water&&p.care.water!=='—'){
    if(dev)return p.name+' को पानी: '+chatCareDev(p.care.water)+'। आसान नियम — ऊपर की मिट्टी सूखी लगे तभी पानी दीजिए; ज़्यादा पानी कम पानी से ज़्यादा नुकसान करता है।\n'+p.name+' — '+price+'। '+stock+' '+link;
    return hi
      ? p.name+' ko paani: '+chatCareHi(p.care.water)+'. Asaan niyam — upar ki mitti sookhi lage tabhi paani do; zyada paani kam paani se zyada nuksan karta hai.\n'+p.name+' — '+price+'. '+stock+' '+link
      : 'Watering '+p.name+': '+p.care.water+'. A simple rule — water only when the top soil feels dry; over-watering hurts more than under-watering.\n'+p.name+' — '+price+'. '+stock+' '+link;
  }
  if(asksLight&&p.care&&p.care.light&&p.care.light!=='—'){
    if(dev)return p.name+' के लिए रोशनी: '+chatCareDev(p.care.light)+'।\n'+p.name+' — '+price+'। '+stock+' '+link;
    return hi
      ? p.name+' ke liye roshni: '+chatCareHi(p.care.light)+'.\n'+p.name+' — '+price+'. '+stock+' '+link
      : 'Light for '+p.name+': '+p.care.light+'.\n'+p.name+' — '+price+'. '+stock+' '+link;
  }
  if(asksPet&&p.care&&p.care.pet&&p.care.pet!=='—'){
    if(dev)return p.name+' और पालतू जानवर: '+chatCareDev(p.care.pet)+'।\n'+p.name+' — '+price+'। '+stock+' '+link;
    return hi
      ? p.name+' aur pets: '+chatCareHi(p.care.pet)+'.\n'+p.name+' — '+price+'. '+stock+' '+link
      : p.name+' and pets: '+p.care.pet+'.\n'+p.name+' — '+price+'. '+stock+' '+link;
  }
  if(asksPrice||asksStock)
    return p.name+' — '+price+(dev?'। ':'. ')+stock+(care.length?'\n'+care.join('\n'):'')+'\n'+link;
  return chatStructuredStore(p,hi,lang);
}
function chatListAnswer(title,list,note){
  if(!list.length)return null;
  return title+'\n'+list.slice(0,4).map(p=>'• '+p.name+' — '+chatMoney(p.price)+(note&&note(p)?' ('+note(p)+')':'')+'  #/product/'+p.id).join('\n');
}
/* Plant aur mitti/gamla alag: keemat/budget me sirf asal plant gino,
   warna "₹199 se plant" jaisi galat baat nikalti hai (₹199 mitti hai). */
function chatIsPlant(p){
  return !/planter|pot|soil|essential/i.test(chatCatName(p))&&!/soil mix|planter|pot set/i.test(p.name||'');
}
function chatCheapestPlant(){
  const list=chatProducts().filter(p=>Number(p.stock)>0&&chatIsPlant(p)).sort((a,b)=>a.price-b.price);
  return list[0]||null;
}
function chatRecommend(text){
  const lang=chatEffLang(text), hi=lang!=='en', dev=lang==='dev';
  const q=' '+chatTokens(text).join(' ')+' ';
  const inStock=chatProducts().filter(p=>Number(p.stock)>0);
  const hay=p=>(p.name+' '+(p.sub||'')+' '+(p.desc||'')+' '+chatCatName(p)+' '+((p.care||{}).light||'')+' '+((p.care||{}).water||'')+' '+((p.care||{}).pet||'')).toLowerCase();
  /* Budget kai roop me aata hai: "200 ke andar", "under 300",
     "₹500 tak", "sasta plant 200 me" — sab pakdo. */
  const budget=q.match(/(?:under|below|andar|tak|budget|max|within)\s*(?:rs|₹|rupaye|rupees)?\s*(\d{2,5})/)
    ||q.match(/(\d{2,5})\s*(?:ke andar|se kam|tak|under|below|rupaye|rupees)/)
    ||q.match(/(?:sasta|sasti|cheapest|kam daam|kam price)[^0-9]{0,16}(\d{2,5})/);
  if(budget){
    const amt=+budget[1];
    const plants=inStock.filter(p=>chatIsPlant(p)&&p.price<=amt).sort((a,b)=>a.price-b.price);
    if(plants.length)return chatListAnswer(chatPick(lang,'₹'+amt+' के अंदर ये पौधे मिलेंगे:','₹'+amt+' ke andar ye plants milenge:','₹'+amt+' and under, these plants are available:'),plants);
    const cheap=chatCheapestPlant();
    const nonPlant=inStock.filter(p=>!chatIsPlant(p)&&p.price<=amt).sort((a,b)=>a.price-b.price)[0];
    if(dev)return '₹'+amt+' के अंदर अभी कोई पौधा नहीं है।'+(cheap?' सबसे सस्ता पौधा '+cheap.name+' है — '+chatMoney(cheap.price)+'  #/product/'+cheap.id:'')
        +(nonPlant?' ('+chatMoney(nonPlant.price)+' में सिर्फ़ '+nonPlant.name+' है, वह पौधा नहीं है।)':'')
        +' चाहें तो WhatsApp पर पूछिए, सबसे अच्छा विकल्प बता देंगे।';
    return hi
      ?'₹'+amt+' ke andar abhi koi plant nahi hai.'+(cheap?' Sabse sasta plant '+cheap.name+' hai — '+chatMoney(cheap.price)+'  #/product/'+cheap.id:'')
        +(nonPlant?' ('+chatMoney(nonPlant.price)+' me sirf '+nonPlant.name+' hai, wo plant nahi hai.)':'')
        +' Chaaho to WhatsApp par puchho, sabse achha option bata denge.'
      :'There is no plant under ₹'+amt+' right now.'+(cheap?' Our cheapest plant is '+cheap.name+' at '+chatMoney(cheap.price)+'  #/product/'+cheap.id:'')
        +(nonPlant?' ('+nonPlant.name+' at '+chatMoney(nonPlant.price)+' is not a plant.)':'')
        +' Please ask us on WhatsApp and we will suggest the best option.';
  }
  if(/ sasta | sasti | cheapest | sabse kam daam | kam daam wala /.test(q)){
    const cheap=chatCheapestPlant();
    if(cheap)return chatListAnswer(chatPick(lang,'सबसे सस्ते पौधे ये हैं:','Sabse saste plants ye hain:','Our cheapest plants are:'),
      inStock.filter(p=>chatIsPlant(p)).sort((a,b)=>a.price-b.price));
  }
  if(/ pet | cat | dog | billi | kutta /.test(q)&&/ safe | friendly | surakshit | liye | wala | kaunsa | konsa | suggest | recommend /.test(q))
    return chatListAnswer(chatPick(lang,'ये पौधे पालतू जानवरों के लिए सुरक्षित हैं:','Ye plants pets ke liye surakshit hain:','These plants are pet-safe:'),
      inStock.filter(p=>/friendly|safe/i.test((p.care||{}).pet||'')&&!/keep away|toxic/i.test((p.care||{}).pet||'')),
      p=>/small doses/i.test((p.care||{}).pet||'')
        ?chatPick(lang,'थोड़ी मात्रा में सुरक्षित — ज़्यादा चबाए तो पालतू जानवर को तकलीफ़ हो सकती है, नज़र रखिए','thodi matra me surakshit — zyada chabaye to pet ko takleef ho sakti hai, nazar rakho','safe in small doses — chewing a lot can upset your pet, keep an eye on it')
        :chatPick(lang,'पालतू जानवरों के लिए सुरक्षित','pets ke liye surakshit','pet friendly'));
  if(/ kam roshni | low light | andhera | dark | shade | bina dhoop | indoor /.test(q)&&/ plant | kaunsa | konsa | suggest | recommend | lu | chahiye | liye | wala /.test(q))
    return chatListAnswer(chatPick(lang,'कम रोशनी में अच्छे चलने वाले पौधे:','Kam roshni me achhe chalne wale plants:','Plants that do well in low light:'),inStock.filter(p=>/low|shade|indirect/i.test((p.care||{}).light||'')));
  if(/ beginner | pehla plant | first plant | asaan | easy | maintenance kam | kam dekhbhal | bhool jata | bhool jati /.test(q))
    return chatListAnswer(chatPick(lang,'शुरुआत के लिए आसान, कम देखभाल वाले पौधे:','Shuruaat ke liye asaan, kam dekhbhal wale plants:','Easy, low-maintenance plants for beginners:'),inStock.filter(p=>/low maintenance|neglect|forgives|survive/i.test(hay(p))||/succulent/i.test(chatCatName(p))));
  if(/ gift | gifting | uphaar | tohfa /.test(q))
    return chatListAnswer(chatPick(lang,'ये तोहफ़े के लिए बहुत अच्छे रहेंगे:','Ye tohfe ke liye bahut achhe rahenge:','These make lovely gifts:'),inStock.filter(p=>/combo|gift/i.test(hay(p))));
  if(/ air purif | hawa saaf | oxygen /.test(q))
    return chatListAnswer(chatPick(lang,'हवा साफ़ करने वाले पौधे:','Hawa saaf karne wale plants:','Air-purifying plants:'),inStock.filter(p=>/air/i.test(hay(p))));
  if(/ flowering | phool | flowers /.test(q))
    return chatListAnswer(chatPick(lang,'दुकान में फूल वाले पौधे:','Dukaan me phool wale plants:','Flowering plants in store:'),inStock.filter(p=>/flower/i.test(chatCatName(p))));
  if(/ succulent /.test(q))
    return chatListAnswer(chatPick(lang,'दुकान में सक्युलेंट:','Dukaan me succulents:','Succulents in store:'),inStock.filter(p=>/succulent/i.test(chatCatName(p))));
  if(/ kaunsa plant | konsa plant | suggest | recommend | plant lu | plant lun | plant chahiye | plants dikhao | plant dikhao | kya lu | kya lun /.test(q))
    return chatListAnswer(chatPick(lang,'हमारे सबसे पसंदीदा पौधे — बताइए कम रोशनी, पालतू-सुरक्षित या तोहफ़ा चाहिए, तो और सही चुनकर दूँगा:','Hamare sabse pasandeeda plants — batao kam roshni, pet-safe ya tohfa chahiye, to aur sahi chun kar dunga:','Our most loved plants — tell me if you need low-light, pet-safe or a gift, and I will narrow it down:'),inStock.slice().sort((a,b)=>(b.badge?1:0)-(a.badge?1:0)));
  return null;
}
/* common plants people ask about that may not be in the store — used only to
   answer honestly ("not in store yet") instead of inventing care advice */
const CHAT_KNOWN_PLANTS=['lakshmi kamal','coin plant','pennywort','kamal','lotus','water lily','rose','gulab','tulsi','marigold','genda','bamboo','lucky bamboo','cactus','orchid','fern','mogra','jasmine','champa','neem','curry patta','pudina','mint','dhaniya','coriander','mirchi','tomato','tamatar','lemon','nimbu','mango','aam','banana','kela','coconut','nariyal','lavender','sunflower','surajmukhi','dahlia','petunia','bougainvillea','croton','dracaena','ficus','bonsai','kalanchoe','echeveria','haworthia','spider plant','pothos','philodendron','monstera','anthurium','aglaonema','syngonium','calathea','palm','cycas','ficus lyrata','fiddle','bird of paradise','strelitzia','adenium','plumeria','ixora','lantana','portulaca','moss rose','snake grass','mother in law','sansevieria','epipremnum','spathiphyllum','zamioculcas','rubber plant','money tree','christmas cactus','string of pearls','burro tail','sedum','crassula','aloe','agave','yucca','dieffenbachia','dumb cane','christmas tree','pine','amla','guava','amrud','papaya','papita','chilli','brinjal','baingan','methi','palak','spinach','aloo','potato','pyaz','onion','lahsun','garlic','adrak','ginger','haldi','turmeric'];
const CHAT_NOT_PLANT=['indoor','outdoor','low','best','good','new','small','big','kaunsa','konsa','koi','ek','mera','mere','apna','healthy','green','flowering','damaged','broken','dead','unhealthy','sick','yellow','dying','track','cancel','order','gift','bulk','first','free','surprise','loyalty','reward','fresh','live','real','artificial','plastic','hanging','table','desk','office','home','balcony','terrace','garden','my','your','this','that','the','a','an','any','some','all','many','much','more','most','other','same','own','very','just','only','also','plants','plant',
/* Round 9 — dukaan ke aam shabd plant ke naam nahi hain: "What is the
   delivery charge?" ko plant samajh kar dusra Hinglish jawab aa jata tha */
'delivery','shipping','charge','charges','cost','fee','fees','price','keemat','daam','sasta','sasti','cheapest','cod','payment','pay','refund','return','returns','coupon','offer','discount','warranty','guarantee','pincode','dispatch','parcel','status','invoice','bill','total','amount','kitna','kitne','hai','hain','kya','kab','kaise','kahan','andar','budget','pet','safe','paani','pani','water','light','roshni','dhoop','care','dekhbhal'];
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
  /* "<name> ki care / ki keemat / milega kya", "<name> ke baare me",
     "what is <name>" — keemat puchhne par bhi naam pakdo, warna
     aam keemat wala jawab aa jata tha aur plant ka naam ghayab. */
  const m2=q.match(/ ([a-z]+(?: [a-z]+){0,2}) (?:ki care|ka care|ke baare|ki jaankari|ki jankari|kaise ugaye|kaise lagaye|ki keemat|ka daam|ki price|ka price|milega|mil jayega|hai kya|chahiye) /)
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
async function chatWikiSummary(name,hi){
  const title=encodeURIComponent(name.replace(/\b\w/g,c=>c.toUpperCase()));
  const get=async url=>{
    const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),6000);
    try{
      const r=await fetch(url,{headers:{'Accept':'application/json'},signal:ctl.signal});
      if(!r.ok)throw new Error('wiki '+r.status);
      return await r.json();
    }finally{clearTimeout(t);}
  };
  /* Hinglish sawaal par pehle Hindi Wikipedia — jawab apni bhasha me
     mile to English paragraph chipkana nahi padta. */
  if(hi){
    try{
      const s=await get('https://hi.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=3&srsearch='+encodeURIComponent(name+' पौधा'));
      const hits=(s&&s.query&&s.query.search)||[];
      for(const h of hits){
        try{
          const d=await get('https://hi.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(h.title));
          if(d&&d.extract&&d.type!=='disambiguation'&&/[\u0900-\u097F]/.test(d.extract))
            return {title:d.title||h.title,extract:d.extract,hindi:true};
        }catch(e){}
      }
    }catch(e){}
  }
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
/* Dukaan me na ho to milta-julta plant sujhao — graahak khaali haath
   na jaye. Succulent jaisa naam → succulent, phool wala → flowering,
   warna sabse saste plant. */
function chatSimilarPlants(name){
  const n=String(name||'').toLowerCase();
  const inStock=chatProducts().filter(p=>Number(p.stock)>0&&chatIsPlant(p));
  let list=[];
  if(/kamal|lotus|echeveria|haworthia|kalanchoe|sedum|crassula|cactus|succulent|agave|aloe|coin|pennywort|string of pearls|burro/.test(n))
    list=inStock.filter(p=>/succulent/i.test(chatCatName(p))||/aloe/i.test(p.name));
  else if(/rose|gulab|orchid|mogra|jasmine|champa|hibiscus|gudhal|marigold|genda|lavender|dahlia|petunia|bougainvillea|ixora|lantana|portulaca|sunflower|surajmukhi|anthurium|flower|phool/.test(n))
    list=inStock.filter(p=>/flower/i.test(chatCatName(p)));
  else if(/tulsi|neem|pudina|mint|curry|dhaniya|methi|palak|mirchi|tamatar|tomato|lemon|nimbu/.test(n))
    list=inStock.filter(p=>/full sun/i.test((p.care||{}).light||''));
  if(!list.length)list=inStock.slice().sort((a,b)=>a.price-b.price);
  return list.slice(0,2);
}
function chatSimilarLine(name,hi,lang){
  const list=chatSimilarPlants(name);
  if(!list.length)return '';
  return (lang==='dev'?'\nमिलता-जुलता पौधा दुकान में है: ':hi?'\nMilta-julta plant dukaan me hai: ':'\nA similar plant we do have: ')
    +list.map(p=>p.name+' — '+chatMoney(p.price)+'  #/product/'+p.id).join(' · ');
}
async function chatWikiAnswer(name,text){
  const lang=chatEffLang(text), en=lang==='en', dev=lang==='dev';
  let info=null;
  try{info=await chatWikiSummary(name,!en);}catch(e){}
  const wa=chatWhatsAppLink(text);
  const pretty=name.replace(/\b\w/g,c=>c.toUpperCase());
  if(!info)return {text:dev
    ?pretty+' अभी हमारी दुकान में नहीं है, और इसके बारे में पक्की जानकारी नहीं मिली। अंदाज़ा लगाने से अच्छा है WhatsApp '+chatWaDisplay()+' पर पूछिए — हमारी टीम बता देगी और मँगवा भी देगी।'+chatSimilarLine(name,true,'dev')
    :en
    ?pretty+' is not in our store yet, and I could not find reliable information about it. Rather than guess, please ask us on WhatsApp '+chatWaDisplay()+' — our team will tell you and try to bring it for you.'+chatSimilarLine(name,false)
    :pretty+' abhi hamari dukaan me nahi hai, aur iske baare me pakki jaankari nahi mili. Andaza lagane se achha hai WhatsApp '+chatWaDisplay()+' par puchho — hamari team bata degi aur mangwa bhi degi.'+chatSimilarLine(name,true),wa};
  const ex=info.extract.toLowerCase(),useful=[];
  if(en){
    if(/ornamental|decorative|houseplant|indoor/.test(ex))useful.push('grown as a decorative / house plant');
    if(/medicinal|ayurved|herbal|traditional medicine/.test(ex))useful.push('known in traditional herbal use');
    if(/edible|fruit|culinary|spice|vegetable/.test(ex))useful.push('grown for its edible produce');
    if(/shade tree|timber/.test(ex))useful.push('planted for shade');
    if(/flower/.test(ex))useful.push('loved for its flowers');
    const placeEn=/houseplant|indoor/.test(ex)?'Usually kept indoors, near a bright window.'
      :/tree|shrub/.test(ex)?'Usually an outdoor plant — garden or a large pot in open light.':'';
    return {text:pretty+' is not in our store yet — you can ask for it on WhatsApp '+chatWaDisplay()+' and we will try to bring it.'
      +'\n'+info.title+' — '+chatShorten(info.extract,300)
      +'\nCare (general guidance, every plant differs): bright light away from harsh direct sun; water when the top soil dries; a light feed once a month in the growing season; keep it comfortable, away from cold draughts.'
      +(useful.length?'\nUseful: '+useful.join('; ')+'.':'')
      +(placeEn?'\nWhere to keep: '+placeEn:'')
      +'\nCommon mistakes: over-watering, a pot without a drainage hole, and moving it suddenly from a dark corner into harsh sun.'
      +chatSimilarLine(name,false)
      +'\n(Information: Wikipedia)',wa};
  }
  if(dev){
    if(/ornamental|decorative|houseplant|indoor/.test(ex))useful.push('सजावट / घर के पौधे के रूप में लगाया जाता है');
    if(/medicinal|ayurved|herbal|traditional medicine/.test(ex))useful.push('पारंपरिक जड़ी-बूटी उपयोग में जाना जाता है');
    if(/edible|fruit|culinary|spice|vegetable/.test(ex))useful.push('खाने वाली उपज के लिए उगाया जाता है');
    if(/shade tree|timber/.test(ex))useful.push('छाँव के लिए लगाया जाता है');
    if(/flower/.test(ex))useful.push('अपने फूलों के लिए पसंद किया जाता है');
    const placeDev=/houseplant|indoor/.test(ex)?'आम तौर पर घर के अंदर, रोशनी वाली खिड़की के पास रखा जाता है।'
      :/tree|shrub/.test(ex)?'आम तौर पर बाहर का पौधा है — बगीचा या बड़ा गमला खुली रोशनी में।':'';
    return {text:pretty+' अभी हमारी दुकान में नहीं है — WhatsApp '+chatWaDisplay()+' पर मँगवा सकते हैं, लाने की कोशिश करेंगे।'
      +'\n'+info.title+' — '+chatShorten(info.extract,300)
      +(info.hindi?'':'\n(ऊपर वाली जानकारी Wikipedia पर English में है — नीचे की देखभाल हिंदी में समझा रहा हूँ।)')
      +'\nदेखभाल (आम सलाह, हर पौधा अलग होता है): तेज़ रोशनी लेकिन कड़क सीधी धूप से दूर; ऊपर की मिट्टी सूखे तब पानी; बढ़ने के मौसम में महीने में एक बार हल्की खाद; ठंडी हवा से दूर आरामदायक जगह रखिए।'
      +(useful.length?'\nखास बात: '+useful.join('; ')+'।':'')
      +(placeDev?'\nकहाँ रखें: '+placeDev:'')
      +'\nआम गलतियाँ: ज़्यादा पानी, बिना छेद वाला गमला, और अँधेरे कोने से सीधा कड़क धूप में अचानक रखना।'
      +chatSimilarLine(name,true,'dev')
      +'\n(जानकारी: Wikipedia)',wa};
  }
  if(/ornamental|decorative|houseplant|indoor/.test(ex))useful.push('sajawat / ghar ke plant ke roop me lagaya jata hai');
  if(/medicinal|ayurved|herbal|traditional medicine/.test(ex))useful.push('paramparik jadi-booti use me jana jata hai');
  if(/edible|fruit|culinary|spice|vegetable/.test(ex))useful.push('khane wali upaj ke liye ugaya jata hai');
  if(/shade tree|timber/.test(ex))useful.push('chhaon ke liye lagaya jata hai');
  if(/flower/.test(ex))useful.push('apne phoolon ke liye pasand kiya jata hai');
  const place=/houseplant|indoor/.test(ex)?'Aam taur par ghar ke andar, roshni wali khidki ke paas rakha jata hai.'
    :/tree|shrub/.test(ex)?'Aam taur par bahar ka plant hai — bagicha ya bada gamla khuli roshni me.':'';
  return {text:pretty+' abhi hamari dukaan me nahi hai — WhatsApp '+chatWaDisplay()+' par mangwa sakte ho, laane ki koshish karenge.'
    +'\n'+info.title+' — '+chatShorten(info.extract,300)
    +(info.hindi?'':'\n(Upar wali jaankari Wikipedia par English me hai — neeche ki dekhbhal Hinglish me samjha raha hu.)')
    +'\nDekhbhal (aam salah, har plant alag hota hai): tez roshni lekin kadak seedhi dhoop se door; upar ki mitti sookhe tab paani; badhne ke mausam me mahine me ek baar halki khaad; thandi hawa se door aaramdayak jagah rakho.'
    +(useful.length?'\nKhaas baat: '+useful.join('; ')+'.':'')
    +(place?'\nKahan rakhein: '+place:'')
    +'\nAam galtiyan: zyada paani, bina chhed wala gamla, aur andhere kone se seedha kadak dhoop me achanak rakhna.'
    +chatSimilarLine(name,true)
    +'\n(Jaankari: Wikipedia)',wa};
}
function chatPlantReply(text){
  const hit=chatMatchProduct(text);
  if(hit&&hit.p){chatRememberPlant(hit.p);return {text:chatProductAnswer(hit.p,text)};}
  const rec=chatRecommend(text);
  if(rec)return {text:rec};
  const unknown=chatUnknownPlant(text);
  if(unknown)return {wiki:unknown};
  /* Baatchit yaad: "Money Plant ki care" ke baad "paani kitna du?"
     puchhe to wahi plant samjho, aam jawab mat do. */
  const q=' '+chatTokens(text).join(' ')+' ';
  if(GO_CHAT.lastPlantId&&/ paani | pani | water | roshni | dhoop | light | sunlight | keemat | price | daam | rate | stock | milega | pet | billi | kutta | care | dekhbhal | khaad | gamla | pot | kitna | kitne | kahan rakhu | kahan rakhein /.test(q)
     &&!/ delivery | cod | order | track | coupon | offer | return | refund | cancel | password | wishlist | loyalty | stamp /.test(q)){
    const p=chatProducts().find(x=>x.id===GO_CHAT.lastPlantId);
    if(p)return {text:chatProductAnswer(p,text),followup:true};
  }
  return null;
}

/* ---- Daudta robot icon (100% original SVG+CSS, koi image/library nahi):
   pair baari-baari, baanh ulta jhoolti, shareer uchhalta, antenna
   chamakta, peeche hawa ki lakeerein. Halka hai, phone par bhaari nahi. */
function chatRobotSvg(){
  return '<svg class="gochat-robot" viewBox="0 0 52 42" aria-hidden="true" focusable="false">'
  +'<g class="gr-speed" stroke="#F4C24A" stroke-width="2.4" stroke-linecap="round"><path d="M2 14h7"/><path d="M0 21h8"/><path d="M3 28h6"/></g>'
  +'<g class="gr-body">'
  +'<g class="gr-arm gr-arm-back"><path d="M27 24 L19 30" stroke="#BFE3D2" stroke-width="4.4" stroke-linecap="round"/><circle cx="18" cy="31" r="3" fill="#fff"/></g>'
  +'<g class="gr-leg gr-leg-back"><path d="M29 33 L23 39" stroke="#BFE3D2" stroke-width="4.4" stroke-linecap="round"/><path d="M20 40h7" stroke="#F4C24A" stroke-width="3.4" stroke-linecap="round"/></g>'
  +'<rect x="24" y="20" width="15" height="14" rx="5" fill="#fff"/>'
  +'<path d="M31.5 30c-3.4-.4-5-2.6-5-5.6 3.2.3 5.2 2.2 5.6 5.2.6-2.6 2.2-4.3 4.8-4.8-.2 3-1.9 4.9-5.4 5.2z" fill="#1FA855"/>'
  +'<g class="gr-leg gr-leg-front"><path d="M35 33 L40 38" stroke="#fff" stroke-width="4.4" stroke-linecap="round"/><path d="M38 40h7" stroke="#F4C24A" stroke-width="3.4" stroke-linecap="round"/></g>'
  +'<g class="gr-arm gr-arm-front"><path d="M38 24 L45 19" stroke="#fff" stroke-width="4.4" stroke-linecap="round"/><circle cx="46" cy="18" r="3" fill="#fff"/></g>'
  +'<path d="M32 8 L34 3" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle class="gr-antenna" cx="34.5" cy="2.8" r="2.6" fill="#F4C24A"/>'
  +'<rect x="20" y="7" width="24" height="16" rx="7" fill="#fff"/>'
  +'<rect x="17.5" y="12" width="3.4" height="7" rx="1.7" fill="#F4C24A"/><rect x="43.5" y="12" width="3.4" height="7" rx="1.7" fill="#F4C24A"/>'
  +'<circle cx="29" cy="14.5" r="2.5" fill="#0F4632"/><circle cx="37" cy="14.5" r="2.5" fill="#0F4632"/>'
  +'<circle cx="29.8" cy="13.7" r=".85" fill="#fff"/><circle cx="37.8" cy="13.7" r=".85" fill="#fff"/>'
  +'<path d="M29 19.4c1.8 1.5 4.2 1.5 6 0" stroke="#0F4632" stroke-width="2" fill="none" stroke-linecap="round"/>'
  +'<circle cx="25.6" cy="18.4" r="1.7" fill="#F6B8C1" opacity=".85"/><circle cx="40.4" cy="18.4" r="1.7" fill="#F6B8C1" opacity=".85"/>'
  +'</g></svg>';
}
function chatSpeakerSvg(){
  return '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.4 5.6a9 9 0 0 1 0 12.8"/></svg>';
}
/* Bot khud puchhe: "Kya mai aapki madad kar sakta hoon?" */
function chatPromptText(lang){
  return chatPick(lang||GO_CHAT.lang||'hi','क्या मैं आपकी मदद कर सकता हूँ?','Kya mai aapki madad kar sakta hoon?','Can I help you?');
}
/* ---- Awaaz (optional): browser ki apni speechSynthesis.
   Khud-b-khud KABHI nahi bajti — sirf graahak speaker dabaye,
   ya awaaz wala switch khud ON kare, tabhi bolti hai. ---- */
/* Awaaz ke liye sahi uchchaaran: "COD" ko awaaz "cod" padh deti thi.
   Sankshipt shabd poore bolo, English shabd Hindi awaaz me Devanagari
   roop me do taaki hi-IN awaaz sahi bole. English bhasha me English
   hi rahe, sirf sankshipt shabd khulein. */
function chatSpeechText(text,lang){
  let t=String(text||'')
    .replace(/#\/[a-z]+(?:\/[A-Za-z0-9_-]+)?/g,'')
    .replace(/https?:\/\/\S+/g,'')
    .replace(/[·•]/g,', ');
  /* Order ID aur mobile number ank-ank karke bolo, warna awaaz
     bada number ek saath padh deti hai */
  t=t.replace(/\bGO(\d{6,})\b/gi,(m,d)=>lang==='en'?'G O '+d.split('').join(' '):'जी ओ '+d.split('').join(' '));
  t=t.replace(/\b[6-9]\d{9}\b/g,m=>m.split('').join(' '));
  if(lang==='en'){
    t=t.replace(/₹\s?/g,'rupees ')
      .replace(/\bCOD\b/gi,'cash on delivery')
      .replace(/\bFREESHIP\b/gi,'free ship')
      .replace(/\bUPI\b/gi,'U P I')
      .replace(/\bMRP\b/gi,'M R P')
      .replace(/\bOTP\b/gi,'O T P')
      .replace(/\bAWB\b/gi,'A W B')
      .replace(/\bID\b/g,'I D');
  }else{
    t=t.replace(/₹\s?/g,'रुपये ')
      .replace(/\bCOD\b/gi,'कैश ऑन डिलीवरी')
      .replace(/\bFREESHIP\b/gi,'फ्री शिप')
      .replace(/\bUPI\b/gi,'यू पी आई')
      .replace(/\bMRP\b/gi,'एम आर पी')
      .replace(/\bOTP\b/gi,'ओ टी पी')
      .replace(/\bAWB\b/gi,'ए डब्ल्यू बी')
      .replace(/\bID\b/g,'आई डी')
      .replace(/WhatsApp/gi,'व्हाट्सएप')
      .replace(/Green Ocean/gi,'ग्रीन ओशन');
    const words=[['delivery','डिलीवरी'],['dispatch','डिस्पैच'],['checkout','चेकआउट'],
      ['tracking','ट्रैकिंग'],['track','ट्रैक'],['courier','कूरियर'],['parcel','पार्सल'],
      ['order','ऑर्डर'],['plant','प्लांट'],['plants','प्लांट्स'],['stock','स्टॉक'],
      ['online','ऑनलाइन'],['coupon','कूपन'],['refund','रिफंड'],['replacement','रिप्लेसमेंट'],
      ['guarantee','गारंटी'],['payment','पेमेंट'],['card','कार्ड'],['offer','ऑफर'],
      ['gift','गिफ्ट'],['loyalty','लॉयल्टी'],['stamp','स्टैंप'],['wishlist','विशलिस्ट'],
      ['password','पासवर्ड'],['cancel','कैंसिल'],['bulk','बल्क'],['invoice','इनवॉइस'],
      ['email','ईमेल'],['mobile','मोबाइल'],['support','सपोर्ट'],['website','वेबसाइट'],
      ['free','फ्री'],['return','रिटर्न'],['login','लॉगिन'],['sign in','साइन इन'],
      ['account','अकाउंट'],['address','एड्रेस'],['photo','फोटो'],['care','केयर'],
      ['light','लाइट'],['water','वॉटर'],['healthy','हेल्दी'],['surprise','सरप्राइज'],
      ['working days','वर्किंग डेज़'],['Monday','मंडे'],['Thursday','थर्सडे'],
      ['weekend','वीकेंड'],['warehouse','वेयरहाउस'],['nursery','नर्सरी']];
    for(const [en,dev] of words)t=t.replace(new RegExp('\\b'+en+'\\b','gi'),dev);
  }
  return t.replace(/\s+/g,' ').trim();
}

/* Sabse achhi natural awaaz chuno — pehli mili awaaz aksar robot
   jaisi hoti hai (khaas kar English). Google/Microsoft Natural/
   Neural awaazein sabse upar, eSpeak jaisi robot awaaz sabse neeche.
   Graahak khud awaaz badle to uska chunav yaad rahega. */
function chatVoicesFor(lang){
  try{
    const all=(window.speechSynthesis&&window.speechSynthesis.getVoices())||[];
    const want=lang==='en'?'en':'hi';
    return all.filter(v=>String(v.lang||'').toLowerCase().startsWith(want));
  }catch(e){return [];}
}
function chatVoiceScore(v,lang){
  const name=String(v.name||'').toLowerCase(), vl=String(v.lang||'').toLowerCase();
  let score=0;
  if(/natural|neural|premium|enhanced/.test(name))score+=60;
  if(name.includes('google us english'))score+=55;
  else if(name.includes('google uk english'))score+=45;
  else if(name.includes('google'))score+=35;
  if(/microsoft (aria|jenny|guy|swara|kalpana|hemant)/.test(name))score+=40;
  else if(name.includes('microsoft'))score+=20;
  if(/siri|samantha|karen|moira|lekha|veena|rishi/.test(name))score+=30;
  if(/espeak|festival|mbrola|robot/.test(name))score-=80;
  if(lang==='en'){ if(vl==='en-in')score+=12; else if(vl==='en-us')score+=10; else if(vl==='en-gb')score+=6; }
  else if(vl==='hi-in')score+=12;
  if(v.default)score+=2;
  return score;
}
function chatPickVoice(lang){
  const list=chatVoicesFor(lang);
  if(!list.length)return null;
  if(GO_CHAT.voiceName){
    const chosen=list.find(v=>v.name===GO_CHAT.voiceName);
    if(chosen)return chosen;
  }
  return list.slice().sort((a,b)=>chatVoiceScore(b,lang)-chatVoiceScore(a,lang))[0];
}
function chatSetVoice(name){
  GO_CHAT.voiceName=name||'';
  try{localStorage.setItem('go_chat_voice_name',GO_CHAT.voiceName);}catch(e){
    try{sessionStorage.setItem('go_chat_voice_name',GO_CHAT.voiceName);}catch(e2){}}
}
try{GO_CHAT.voiceName=localStorage.getItem('go_chat_voice_name')||'';}catch(e){
  try{GO_CHAT.voiceName=sessionStorage.getItem('go_chat_voice_name')||'';}catch(e2){GO_CHAT.voiceName='';}}
function chatSpeak(text,lang){
  try{
    if(!('speechSynthesis' in window)||typeof SpeechSynthesisUtterance==='undefined')return false;
    const clean=chatSpeechText(text,lang);
    if(!clean)return false;
    window.speechSynthesis.cancel();
    /* Lamba jawab tukdo me — kuch browser lambi awaaz beech me rok dete hain */
    const chunks=[];
    clean.split(/(?<=[.!?।])\s+/).forEach(part=>{
      let rest=part.trim();
      while(rest.length>180){let cut=rest.lastIndexOf(' ',180);if(cut<60)cut=180;chunks.push(rest.slice(0,cut));rest=rest.slice(cut).trim();}
      if(rest)chunks.push(rest);
    });
    const voice=chatPickVoice(lang);
    chunks.forEach(chunk=>{
      const u=new SpeechSynthesisUtterance(chunk);
      u.lang=voice&&voice.lang?voice.lang:(lang==='en'?'en-IN':'hi-IN');
      if(voice)u.voice=voice;
      /* Dheemi, aam pitch — robot jaisa na lage */
      u.rate=lang==='en'?0.96:0.94;u.pitch=1.0;
      window.speechSynthesis.speak(u);
    });
    return true;
  }catch(e){return false;}
}
function chatStopSpeak(){try{if('speechSynthesis' in window)window.speechSynthesis.cancel();}catch(e){}}
/* Puchhne wala bubble: kuch der baad dikhe, khud chhup jaye, ek
   session me zyada se zyada 2 baar — graahak ko tang nahi karega.
   Band (×) dabaye ya chat khole to fir kabhi nahi aayega (session me). */
function chatPromptDone(){
  try{return sessionStorage.getItem('go_chat_prompt_done')==='1';}catch(e){return false;}
}
function chatPromptStop(forever){
  if(GO_CHAT.promptTimer){clearTimeout(GO_CHAT.promptTimer);GO_CHAT.promptTimer=null;}
  if(GO_CHAT.promptHideTimer){clearTimeout(GO_CHAT.promptHideTimer);GO_CHAT.promptHideTimer=null;}
  GO_CHAT.prompt=false;
  if(forever){try{sessionStorage.setItem('go_chat_prompt_done','1');}catch(e){}}
}
function chatPromptSchedule(delay){
  if(GO_CHAT.promptTimer||GO_CHAT.open||chatPromptDone()||GO_CHAT.promptCount>=2)return;
  GO_CHAT.promptTimer=setTimeout(()=>{
    GO_CHAT.promptTimer=null;
    if(GO_CHAT.open||chatPromptDone()||GO_CHAT.promptCount>=2)return;
    GO_CHAT.prompt=true;GO_CHAT.promptCount++;
    try{sessionStorage.setItem('go_chat_prompt_count',String(GO_CHAT.promptCount));}catch(e){}
    chatRender();
    GO_CHAT.promptHideTimer=setTimeout(()=>{
      GO_CHAT.promptHideTimer=null;GO_CHAT.prompt=false;chatRender();
      chatPromptSchedule(75000); /* ek baar aur, bahut der baad */
    },14000);
  },delay);
}
function chatRender(){
  const box=document.getElementById('goChat');
  if(!box)return;
  const cfg=chatCfg();
  const open=GO_CHAT.open;
  const online=chatIsOpenNow(cfg);
  const lang0=GO_CHAT.lang||'hi', en0=lang0==='en';
  const msgs=GO_CHAT.msgs.map((m,i)=>{
    /* Pehla greeting bhasha ke saath badle — English sawaal ke baad
       Hinglish greeting chipka na rahe. Owner ka apna likha greeting
       (default se alag) jaisa hai waisa rehta hai. */
    if(i===0&&m.from==='bot'&&(m.text===CHAT_GREETING_HINGLISH||m.text===CHAT_GREETING_OLD_DEFAULT||m.text===CHAT_GREETING_EN||m.text===CHAT_GREETING_DEV))
      m={...m,text:chatPick(lang0,CHAT_GREETING_DEV,CHAT_GREETING_HINGLISH,CHAT_GREETING_EN)};
    return m.from==='me'
    ?'<div class="gochat-row me"><div class="gochat-bubble me">'+chatEsc(m.text)+'</div></div>'
    :'<div class="gochat-row"><div class="gochat-bubble">'+chatLinkify(m.text,m.lang)
      +'<button type="button" class="gochat-listen" data-chat-listen="'+i+'" aria-label="'+chatPick(m.lang||'hi','यह जवाब सुनिए','Ye jawab suno','Listen to this answer')+'">'+chatSpeakerSvg()+'<span>'+chatPick(m.lang||'hi','सुनिए','Suno','Listen')+'</span></button>'
      +(m.wa?'<a class="gochat-wa" target="_blank" rel="noopener" href="'+chatEsc(m.wa)+'">'+chatPick(m.lang||'hi','WhatsApp पर बात आगे बढ़ाइए','WhatsApp par baat aage badhao','Continue on WhatsApp')+'</a>':'')+'</div></div>';
  }).join('');
  /* Round 9 — frame bhi sawaal ki bhasha me: pehle header/footer English
     aur placeholder/chips Hinglish mile-jule the. Shuruaat Hinglish
     (greeting bhi wahi), English sawaal ke baad poora frame English. */
  const lang=GO_CHAT.lang||'hi', en=lang==='en', dev=lang==='dev';
  const chips=cfg.faqs.slice(0,8).map((f,i)=>'<button type="button" class="gochat-chip" data-chat-faq="'+i+'">'+chatEsc(dev&&f.qDev?f.qDev:en&&f.qEn?f.qEn:f.q)+'</button>').join('');
  /* Bot khulte hi bhasha ke options — graahak chun le, fir poori
     baatchit usi bhasha me. Chunav yaad rehta hai; header ke globe
     button se baad me badal bhi sakta hai. */
  const showLangPicker=!GO_CHAT.langChosen||GO_CHAT.langPickerOpen;
  const langBtn=(code,label)=>'<button type="button" class="gochat-lang-btn'+(GO_CHAT.langChosen&&lang===code?' is-on':'')+'" data-chat-lang="'+code+'" aria-pressed="'+(GO_CHAT.langChosen&&lang===code?'true':'false')+'">'+label+'</button>';
  const langPicker=showLangPicker
    ?'<div class="gochat-lang" role="group" aria-label="Choose your language / Apni bhasha chunein">'
      +'<p class="gochat-lang-title">अपनी भाषा चुनिए · Apni bhasha chunein · Choose your language</p>'
      +'<div class="gochat-lang-row">'+langBtn('dev','हिंदी')+langBtn('hi','Hinglish')+langBtn('en','English')+'</div></div>'
    :'';
  /* Awaaz badalne ka chhota option — is bhasha ki awaazein hi dikhein */
  const voiceList=(typeof window!=='undefined')?chatVoicesFor(lang):[];
  const voiceRow=voiceList.length>1
    ?'<label class="gochat-voicerow"><span>'+chatPick(lang,'आवाज़','Awaaz','Voice')+'</span>'
      +'<select id="goChatVoiceSel" aria-label="'+chatPick(lang,'आवाज़ चुनिए','Awaaz chuno','Choose a voice')+'">'
      +voiceList.slice().sort((a,b)=>chatVoiceScore(b,lang)-chatVoiceScore(a,lang))
        .map(v=>'<option value="'+chatEsc(v.name)+'"'+((GO_CHAT.voiceName?v.name===GO_CHAT.voiceName:v===chatPickVoice(lang))?' selected':'')+'>'+chatEsc(v.name)+'</option>').join('')
      +'</select></label>'
    :'';
  box.innerHTML=
    (open?'<section class="gochat-panel" role="dialog" aria-label="'+chatPick(lang,'Green Ocean मदद chat','Green Ocean madad chat','Green Ocean help chat')+'">'
      +'<header class="gochat-head"><span class="gochat-head-robot">'+chatRobotSvg()+'</span><div class="gochat-head-main"><b>'+chatPick(lang,'Green Ocean मदद','Green Ocean Madad','Green Ocean Support')+'</b><small><span class="gochat-dot'+(online?' on':'')+'"></span>'+(online?chatPick(lang,'हम online हैं','Hum online hain','We are online'):chatPick(lang,'Support समय में जवाब देते हैं','Support samay me jawab dete hain','We reply during support hours'))+' · '+chatEsc(cfg.hoursText)+'</small></div>'
      +'<button type="button" class="gochat-langtoggle" data-chat-lang-toggle="1" aria-label="'+chatPick(lang,'भाषा बदलिए','Bhasha badlo','Change language')+'" title="'+chatPick(lang,'भाषा','Bhasha','Language')+'"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.9 5.7 3.9 9S14.5 18.4 12 21c-2.5-2.6-3.9-5.7-3.9-9S9.5 5.6 12 3z"/></svg></button>'
      +'<button type="button" class="gochat-voice'+(GO_CHAT.voiceOn?' is-on':'')+'" data-chat-voice="1" aria-pressed="'+(GO_CHAT.voiceOn?'true':'false')+'" aria-label="'+chatPick(lang,'आवाज़ चालू या बंद कीजिए — चालू हो तो जवाब बोले जाएँगे','Awaaz chalu ya band karo — chalu ho to jawab bole jayenge','Turn voice on or off — answers are spoken when on')+'" title="'+chatPick(lang,'आवाज़','Awaaz','Voice')+'">'+chatSpeakerSvg()+'</button>'
      +'<button type="button" class="gochat-x" data-chat-toggle="1" aria-label="'+chatPick(lang,'Chat बंद कीजिए','Chat band karo','Close chat')+'">×</button></header>'
      +'<div class="gochat-body" id="goChatBody">'+msgs+langPicker
      +'<div class="gochat-chips">'+chips+'</div></div>'
      +'<form class="gochat-form" id="goChatForm"><input id="goChatInput" type="text" maxlength="300" placeholder="'+chatPick(lang,'अपना सवाल लिखिए…','Apna sawaal likho…','Type your question…')+'" autocomplete="off" aria-label="'+chatPick(lang,'अपना सवाल लिखिए','Apna sawaal likho','Type your question')+'">'
      +'<button type="submit" aria-label="'+chatPick(lang,'भेजिए','Bhejo','Send')+'">➤</button></form>'
      +voiceRow
      +'<p class="gochat-note">'+chatPick(lang,'यहाँ तुरंत जवाब मिलता है। बाकी बात WhatsApp पर आगे बढ़ेगी।','Yahan turant jawab milta hai. Baaki baat WhatsApp par aage badhegi.','Instant answers here. For anything else, we continue on WhatsApp.')+'</p>'
      +'</section>':'')
    +(!open&&GO_CHAT.prompt?'<div class="gochat-prompt" role="status">'
      +'<button type="button" class="gochat-prompt-main" data-chat-toggle="1">'+chatEsc(chatPromptText(lang))+'</button>'
      +'<button type="button" class="gochat-prompt-voice" data-chat-prompt-voice="1" aria-label="'+chatPick(lang,'आवाज़ में सुनिए','Awaaz me suno','Listen')+'">'+chatSpeakerSvg()+'</button>'
      +'<button type="button" class="gochat-prompt-x" data-chat-prompt-x="1" aria-label="'+chatPick(lang,'यह संदेश बंद कीजिए','Ye sandesh band karo','Dismiss')+'">×</button>'
      +'</div>':'')
    +'<button type="button" class="gochat-btn'+(open?' is-open':'')+'" data-chat-toggle="1" aria-label="'+(open?chatPick(lang,'मदद chat बंद कीजिए','Madad chat band karo','Close help chat'):chatPick(lang,'मदद chat खोलिए — कुछ भी पूछिए','Madad chat kholo — kuch bhi puchho','Open help chat — ask us anything'))+'">'
    +(open?'×':chatRobotSvg()
      +'<span class="gochat-btn-label">'+chatPick(lang,'मदद','Madad','Help')+'</span><span class="gochat-badge" aria-hidden="true"></span>')
    +'</button>';
  const body=document.getElementById('goChatBody');
  if(body){const rows=body.querySelectorAll('.gochat-row');const last=rows[rows.length-1];body.scrollTop=(GO_CHAT.msgs.length<=1||!last)?0:Math.max(0,last.offsetTop-10);}
}
function chatPush(from,text,wa){GO_CHAT.msgs.push({from,text,wa:wa||'',lang:GO_CHAT.lang||'hi'});chatPersist();chatRender();
  if(from==='bot'&&GO_CHAT.voiceOn)chatSpeak(text,GO_CHAT.lang||'hi');}
/* Ek sandesh me do sawaal ho sakte hain ("Delivery kitne din me hoga
   aur COD hai kya?") — pehla match milte hi rukne se dusra sawaal
   bina jawab reh jata tha. Ab saare intent jod kar, sawaal ke kram me,
   dono jawab ek hi sandesh me aate hain. Ek sawaal par jawab pehle
   jaisa hi hai. */
function chatIntentParts(text){
  const q=' '+chatTokens(text).join(' ')+' ';
  /* Round 8 — taiyaar jawab sawaal ki bhasha me: English sawaal par
     English, Hinglish par Hinglish (delivery/COD/returns/offers sab). */
  const lang=chatEffLang(text), hi=lang!=='en', dev=lang==='dev';
  const s=(typeof DB!=='undefined'&&DB.settings)||{};
  const free=s.freeShipAbove??499, fee=s.shipFee??59;
  const faqBy=(re)=>chatCfg().faqs.find(f=>re.test(f.q));
  const faqText=(f)=>f?(dev&&f.aDev?f.aDev:!hi&&f.aEn?f.aEn:f.a):'';
  const parts=[];
  const add=(key,re,make)=>{
    const m=q.match(re); if(!m)return;
    const t=typeof make==='function'?make():make;
    if(t&&!parts.some(x=>x.text===t))parts.push({key,at:m.index,text:t});
  };
  add('cod',/\b(cod|cash on delivery|cash chalega|paisa kab|payment kaise|upi|card se)\b|cod hai/,()=>
    s.codEnabled!==false
      ?chatPick(lang,'हाँ, COD (Cash on Delivery) है — पैसा पौधा मिलने पर देना है, पहले नहीं। चाहें तो checkout पर UPI या card से online भी दे सकते हैं।','Haan, COD (Cash on Delivery) hai — paisa plant milne par dena hai, pehle nahi. Chaaho to checkout par UPI ya card se online bhi de sakte ho.','Yes, COD (Cash on Delivery) is available — you pay when your plant arrives, not before. You can also pay online by UPI or card at checkout if you prefer.')
      :chatPick(lang,'COD अभी उपलब्ध नहीं है। Checkout पर UPI या card से online payment कर सकते हैं।','COD abhi available nahi hai. Checkout par UPI ya card se online payment kar sakte ho.','COD is not available right now. You can pay online by UPI or card at checkout.'));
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
    if(!DB.session)return chatPick(lang,'हर complete order पर 1 loyalty stamp मिलता है, 5 stamp पर FREE surprise gift। अपने stamp देखने के लिए sign in कीजिए — stamp Account page पर दिखते हैं।','Har complete order par 1 loyalty stamp milta hai, 5 stamp par FREE surprise gift. Apne stamp dekhne ke liye sign in karo — stamp Account page par dikhte hain.','You earn 1 loyalty stamp on every completed order, and 5 stamps get you a FREE surprise gift. Sign in to see your stamps — they show on your Account page.');
    const f=faqBy(/Loyalty/i); if(f)return faqText(f);
    return chatPick(lang,'हर complete order पर 1 loyalty stamp मिलता है, 5 stamp पर अगले order में FREE surprise gift। Stamp Account page पर दिखते हैं।','Har complete order par 1 loyalty stamp milta hai, 5 stamp par agle order me FREE surprise gift. Stamp Account page par dikhte hain.','You earn 1 loyalty stamp on every completed order, and 5 stamps get you a FREE surprise gift on your next order. Your stamps show on your Account page.');
  });
  add('wishlist',/wishlist/,()=>{
    const f=faqBy(/Wishlist/i); if(f)return faqText(f);
    return chatPick(lang,'Sign in करके save की wishlist दूसरे phone पर भी दिखती है; बिना sign in के सिर्फ़ इसी phone में रहती है।','Sign in karke save ki wishlist dusre phone par bhi dikhti hai; bina sign in ke sirf isi phone me rehti hai.','A wishlist saved while signed in shows on your other phones too; without signing in it stays only on this phone.');
  });
  add('password',/password|bhool gaya|bhool gayi|login nahi|sign in nahi/,()=>{
    const f=faqBy(/Password/i); if(f)return faqText(f);
    return chatPick(lang,'Sign in page पर “Forgot password?” दबाइए — reset link email पर आ जाएगा।','Sign in page par “Forgot password?” dabao — reset link email par aa jayega.','Tap “Forgot password?” on the sign-in page — a reset link will come to your email.');
  });
  if(!/money|snake|peace|jade|aloe|zz|palm|hibiscus|plant ka naam/.test(q)&&!chatMatchProduct(text))
    add('water',/paani|pani|water/,dev
      ?'पानी का आसान नियम: उँगली मिट्टी में 1–2 inch डालिए — सूखी लगे तभी पानी दीजिए, गीली हो तो रुक जाइए। ज़्यादा पानी से जड़ सड़ती है, यह सबसे आम गलती है। हर पौधे के page पर उसकी पानी/रोशनी की जानकारी लिखी है — पौधे का नाम बताइए तो exact बता देता हूँ।'
      :hi
      ?'Paani ka asaan niyam: ungli mitti me 1–2 inch daalo — sookhi lage tabhi paani do, geeli ho to ruk jao. Zyada paani se jad sadti hai, ye sabse aam galti hai. Har plant ke page par uski paani/light ki jaankari likhi hai — plant ka naam batao to exact bata deta hu.'
      :'A simple watering rule: push a finger 1–2 inches into the soil — water only if it feels dry, and wait if it is damp. Over-watering rots the roots and is the most common mistake. Every plant page lists its water and light needs — tell me the plant name and I will give you the exact care.');
  /* "Mera order kab aayega" akela track hai; par saath me alag se
     "delivery kitne din" puchha ho to dono jawab aayein. English me
     "how many days / delivery charge" bhi delivery sawaal hai. */
  if(!/track|order id|mera order/.test(q)||/delivery (kitne|charge|kab|me)|kitne din me|how many days|(delivery|shipping) (time|charge|charges|cost)/.test(q)){
    const qd=q.replace(/cash on delivery/g,' cod ');
    const md=qd.match(/delivery|shipping|kitne din|kab aayega|charge kitna|bhejne|how many days|how long/);
    if(md)parts.push({key:'delivery',at:md.index,text:dev
      ?'डिलीवरी पूरे भारत में 2–6 working days में होती है। ₹'+free+' या उससे ज़्यादा के order पर डिलीवरी FREE है, उससे कम पर ₹'+fee+' लगता है। पहला order है तो checkout पर FREESHIP code से डिलीवरी बिल्कुल free हो जाएगी। पौधे Monday–Thursday भेजे जाते हैं ताकि weekend पर warehouse में न रुकें।'
      :hi
      ?'Delivery poore India me 2–6 working days me hoti hai. ₹'+free+' ya usse zyada ke order par delivery FREE hai, usse kam par ₹'+fee+' lagta hai. Pehla order hai to checkout par FREESHIP code se delivery bilkul free ho jayegi. Plants Monday–Thursday bheje jate hain taaki weekend par warehouse me na rukein.'
      :'Delivery takes 2–6 working days across India. Delivery is FREE on orders of ₹'+free+' or more; below that it is ₹'+fee+'. If this is your first order, use code FREESHIP at checkout and delivery is completely free. Plants are dispatched Monday to Thursday so they never sit in a warehouse over a weekend.'});}
  add('track',/track|mera order|order kahan|parcel/,dev
    ?'अपना order यहीं chat में देख सकते हैं — किसी page पर जाने की ज़रूरत नहीं। बस अपना order ID लिखिए (जैसे GO2026...), फिर mobile number, मैं यहीं हाल बता दूँगा।'
    :hi
    ?'Apna order yahin chat me dekh sakte ho — kisi page par jaane ki zaroorat nahi. Bas apna order ID likho (jaise GO2026...), fir mobile number, mai yahin haal bata dunga.'
    :'You can check your order right here in this chat — no need to go to another page. Just type your order ID (like GO2026...), then your mobile number, and I will tell you its status here.');
  add('coupon',/freeship|coupon|offer|discount|chhoot/,dev
    ?'पहले order पर code FREESHIP लगाइए — डिलीवरी free हो जाएगी। एक order पर एक ही coupon लगता है। ₹'+free+'+ के order पर डिलीवरी वैसे भी free है।'
    :hi
    ?'Pehle order par code FREESHIP lagao — delivery free ho jayegi. Ek order par ek hi coupon lagta hai. ₹'+free+'+ ke order par delivery waise bhi free hai.'
    :'On your first order, apply code FREESHIP — delivery becomes free. Only one coupon applies per order. Delivery is free anyway on orders of ₹'+free+' or more.');
  add('return',/return|refund|toota|kharab|damaged|murjha|paisa wapas|guarantee|warranty/,dev
    ?'हर पौधे पर 7-Day Healthy Plant Guarantee है। पौधा टूटा/खराब पहुँचे तो 7 दिन के अंदर पौधे और box की photo WhatsApp '+chatWaDisplay()+' पर भेजिए — replacement भेजेंगे या पैसा वापस करेंगे (approval के 5–7 working days में)। पूरी जानकारी: #/page/returns'
    :hi
    ?'Har plant par 7-Day Healthy Plant Guarantee hai. Plant toota/kharab pahunche to 7 din ke andar plant aur box ki photo WhatsApp '+chatWaDisplay()+' par bhejo — replacement bhejenge ya paisa wapas karenge (approval ke 5–7 working days me). Poori jaankari: #/page/returns'
    :'Every plant carries our 7-Day Healthy Plant Guarantee. If a plant arrives broken or unhealthy, send a photo of the plant and box on WhatsApp '+chatWaDisplay()+' within 7 days — we will send a replacement or refund you (within 5–7 working days of approval). Full details: #/page/returns');
  add('cancel',/cancel|band karna|address badal|pata badal/,chatPick(lang,
    'Dispatch से पहले Your Orders page से बिना कोई charge दिए cancel कर सकते हैं। Dispatch के बाद cancel नहीं होता। Address बदलना है तो order ID के साथ WhatsApp '+chatWaDisplay()+' पर जल्दी message कीजिए।',
    'Dispatch se pehle Your Orders page se bina koi charge diye cancel kar sakte ho. Dispatch ke baad cancel nahi hota. Address badalna hai to order ID ke saath WhatsApp '+chatWaDisplay()+' par jaldi message karo.',
    'You can cancel free of charge from Your Orders before dispatch. After dispatch, cancellation is not possible. To change the address, message us quickly on WhatsApp '+chatWaDisplay()+' with your order ID.'));
  add('bulk',/bulk|wholesale|gift|tohfa|uphaar|corporate|return gift/,chatPick(lang,
    'Bulk और gift order खुशी से लेते हैं — शादी के return gift, office के पौधे, events। WhatsApp '+chatWaDisplay()+' पर quantity और शहर बताइए, सबसे अच्छी कीमत बता देंगे।',
    'Bulk aur gift order khushi se lete hain — shaadi ke return gift, office plants, events. WhatsApp '+chatWaDisplay()+' par quantity aur sheher batao, sabse achhi keemat bata denge.',
    'We happily take bulk and gift orders — wedding return gifts, office plants, events. Tell us the quantity and city on WhatsApp '+chatWaDisplay()+' and we will give you our best price.'));
  add('contact',/contact|phone number|mobile number|number do|number batao|baat karni|call kar|sampark/,chatPick(lang,
    'हमसे WhatsApp या call पर बात कीजिए: '+chatWaDisplay()+'। Support समय: '+chatCfg().hoursText+'। Order की जानकारी के लिए order ID साथ रखिए।',
    'Humse WhatsApp ya call par baat karo: '+chatWaDisplay()+'. Support samay: '+chatCfg().hoursText+'. Order ki jaankari ke liye order ID saath rakho.',
    'Talk to us on WhatsApp or call: '+chatWaDisplay()+'. Support hours: '+chatCfg().hoursText+'. Please keep your order ID handy for order questions.'));
  add('minimum',/minimum order|kam se kam order|min order|chhota order/,chatPick(lang,
    'कोई minimum order नहीं है — एक पौधा भी मँगवा सकते हैं। ₹'+free+' से कम के order पर डिलीवरी ₹'+fee+' लगती है, ₹'+free+' या ज़्यादा पर FREE। पहले order पर FREESHIP code से डिलीवरी बिल्कुल free हो जाएगी।',
    'Koi minimum order nahi hai — ek plant bhi mangwa sakte ho. ₹'+free+' se kam ke order par delivery ₹'+fee+' lagti hai, ₹'+free+' ya zyada par FREE. Pehle order par FREESHIP code se delivery bilkul free ho jayegi.',
    'There is no minimum order — you can order even one plant. Delivery is ₹'+fee+' below ₹'+free+', and FREE at ₹'+free+' or more. Code FREESHIP makes delivery free on your first order.'));
  add('sameday',/same day|aaj hi|turant delivery|jaldi delivery|express/,chatPick(lang,
    'Same-day डिलीवरी अभी नहीं है। पौधे Monday–Thursday भेजे जाते हैं और डिलीवरी आम तौर पर 2–6 working days में होती है, ताकि पौधा ताज़ा और सुरक्षित पहुँचे।',
    'Same-day delivery abhi nahi hai. Plants Monday–Thursday bheje jate hain aur delivery aam taur par 2–6 working days me hoti hai, taaki plant taaza aur surakshit pahunche.',
    'Same-day delivery is not available yet. Plants are dispatched Monday to Thursday and delivery usually takes 2–6 working days, so your plant arrives fresh and safe.'));
  add('invoice',/invoice|bill chahiye|gst bill/,chatPick(lang,
    'Order के बाद confirmation email में invoice download का link आता है। Email न मिला हो तो order ID के साथ WhatsApp '+chatWaDisplay()+' पर message कीजिए, हम भेज देंगे।',
    'Order ke baad confirmation email me invoice download ka link aata hai. Email na mila ho to order ID ke saath WhatsApp '+chatWaDisplay()+' par message karo, hum bhej denge.',
    'Your order confirmation email carries an invoice download link. If you did not get the email, message us on WhatsApp '+chatWaDisplay()+' with your order ID and we will send it.'));
  add('payfail',/payment fail|paisa kat|paise kat|payment ho gaya order nahi|double payment/,chatPick(lang,
    'Payment fail हो जाए तो order नहीं बनता और हमारी तरफ़ से कोई charge नहीं होता। अगर bank से पैसा कटा दिखे तो वह आम तौर पर bank खुद वापस कर देता है। फिर भी दिक्कत हो तो payment का screenshot और mobile number WhatsApp '+chatWaDisplay()+' पर भेजिए, हम जाँचकर बता देंगे।',
    'Payment fail ho jaye to order nahi banta aur hamari taraf se koi charge nahi hota. Agar bank se paisa kata dikhe to wo aam taur par bank khud wapas kar deta hai. Phir bhi dikkat ho to payment ka screenshot aur mobile number WhatsApp '+chatWaDisplay()+' par bhejo, hum jaanch kar bata denge.',
    'If a payment fails, no order is placed and we do not charge you. If your bank shows a debit, the bank usually reverses it on its own. If it still looks wrong, send the payment screenshot and your mobile number on WhatsApp '+chatWaDisplay()+' and we will check.'));
  add('shopwhere',/dukaan kahan|shop kahan|nursery kahan|address kya|pata kya|kahan hai dukaan/,chatPick(lang,
    'हमारी nursery Balihari, Dhanbad (Jharkhand) में है और हम पूरे भारत में online डिलीवरी करते हैं। पौधा घर बैठे order कीजिए, डिलीवरी 2–6 working days में हो जाएगी।',
    'Hamari nursery Balihari, Dhanbad (Jharkhand) me hai aur hum poore India me online delivery karte hain. Plant ghar baithe order karo, delivery 2–6 working days me ho jayegi.',
    'Our nursery is in Balihari, Dhanbad (Jharkhand), and we deliver online across India. Order from home and delivery takes 2–6 working days.'));
  /* Sirf keemat puchhi ho (plant ka naam na ho) to dukaan ki asal
     shuruaati keemat batao — plant ke saath ho to plant wala jawab
     keemat pehle hi deta hai, dohra nahi. */
  if(!chatMatchProduct(text)){
    add('price',/\b(price|daam|keemat|rate|cost)\b/,()=>{
      /* Sirf plant ki keemat — mitti/gamla plant nahi hai */
      const cheap=chatCheapestPlant();
      const nonPlant=chatProducts().filter(p=>Number(p.stock)>0&&!chatIsPlant(p)).sort((a,b)=>a.price-b.price)[0];
      const note=nonPlant&&cheap&&nonPlant.price<cheap.price
        ?chatPick(lang,' ('+nonPlant.name+' '+chatMoney(nonPlant.price)+' है, वह पौधा नहीं है।)',' ('+nonPlant.name+' '+chatMoney(nonPlant.price)+' hai, wo plant nahi hai.)',' ('+nonPlant.name+' is '+chatMoney(nonPlant.price)+', that is not a plant.)'):'';
      if(dev)return 'हमारे पौधों की कीमत '+(cheap?chatMoney(cheap.price)+' से शुरू होती है — सबसे सस्ता पौधा '+cheap.name+' है':'हर पौधे के page पर लिखी है')+'।'+note+' हर पौधे के page पर उसकी असली कीमत और stock दिखता है। ₹'+free+' या उससे बड़े order पर डिलीवरी FREE है, और पहले order पर FREESHIP code से डिलीवरी बिल्कुल free हो जाएगी। कौन सा पौधा चाहिए, नाम बताइए तो उसकी कीमत तुरंत बता देता हूँ।';
      return hi
        ?'Hamare plants ki keemat '+(cheap?chatMoney(cheap.price)+' se shuru hoti hai — sabse sasta plant '+cheap.name+' hai':'har plant ke page par likhi hai')+'.'+note+' Har plant ke page par uski asal keemat aur stock dikhta hai. ₹'+free+' ya usse bade order par delivery FREE hai, aur pehle order par FREESHIP code se delivery bilkul free ho jayegi. Kaun sa plant chahiye, naam batao to uski keemat turant bata deta hu.'
        :'Our plants start at '+(cheap?chatMoney(cheap.price)+' — the cheapest plant is '+cheap.name:'the price shown on each plant page')+'.'+note+' Every plant page shows its exact price and stock. Delivery is FREE on orders of ₹'+free+' or more, and code FREESHIP makes delivery free on your first order. Tell me which plant you want and I will give you its exact price.';
    });
    add('care',/\b(dekhbhal|care)\b/,dev
      ?'पौधे की देखभाल का आसान नियम: तेज़ लेकिन सीधी-नहीं रोशनी, और पानी तभी जब ऊपर की मिट्टी सूखी लगे — ज़्यादा पानी सबसे आम गलती है। हर पौधे के page पर उसकी रोशनी/पानी की जानकारी लिखी है। पौधे का नाम बताइए तो उसकी exact देखभाल बता देता हूँ।'
      :hi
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
async function chatStampAnswer(langOrHi=true){
  const lang=typeof langOrHi==='string'?langOrHi:(langOrHi?'hi':'en'), hi=lang!=='en', dev=lang==='dev';
  if(!DB.session)return chatPick(lang,'हर complete order पर 1 loyalty stamp मिलता है, 5 stamp पर FREE surprise gift। अपने stamp देखने के लिए sign in कीजिए — stamp Account page पर दिखते हैं।','Har complete order par 1 loyalty stamp milta hai, 5 stamp par FREE surprise gift. Apne stamp dekhne ke liye sign in karo — stamp Account page par dikhte hain.','You earn 1 loyalty stamp on every completed order, and 5 stamps get you a FREE surprise gift. Sign in to see your stamps — they show on your Account page.');
  let l=(typeof LOYALTY!=='undefined')?LOYALTY.data:null;
  if(!l&&typeof LOYALTY!=='undefined'){ try{l=await LOYALTY.load(false);}catch(e){l=null;} }
  if(!l)return chatPick(lang,'Stamp की गिनती अभी load नहीं हो पाई — net की दिक्कत लगती है, आपके stamp सुरक्षित हैं। थोड़ी देर में दोबारा पूछिए, या Account page पर देखिए।','Stamp ki ginati abhi load nahi ho payi — net ki dikkat lagti hai, tumhare stamp surakshit hain. Thodi der me dobara puchho, ya Account page par dekho.','Your stamp count could not load just now — it looks like a network hiccup, and your stamps are safe. Please ask again in a little while, or check your Account page.');
  if(!hi)return 'Your loyalty stamps: '+l.stamps+' of '+l.stampsPerReward+(l.rewardsReady>0
    ?'. Your FREE surprise gift is ready — tick “Add my free surprise gift” at checkout and it will be added free to that order.'
    :'. '+(l.remaining===1?'Just 1 more completed order':l.remaining+' more completed orders')+' and your FREE surprise gift is yours.');
  return 'Aapke loyalty stamp: '+l.stamps+' of '+l.stampsPerReward+(l.rewardsReady>0
    ?'. FREE surprise gift ready hai — checkout par “Add my free surprise gift” tick karo, gift usi order me muft jud jayega.'
    :'. '+(l.remaining===1?'Bas 1 aur complete order':l.remaining+' aur complete order')+' par FREE surprise gift milega.');
}
/* ---- Order tracking chat ke andar hi: graahak ko dusre page par
   nahi bhejna. Bot khud order ID + mobile number maange aur wahi
   site wale track API (/api/orders/track) se haal bata de. ---- */
function chatExtractOrderId(text){
  const t=String(text||'').toUpperCase();
  const m=t.match(/\bGO\s?\d{6,}\b/);
  if(m)return m[0].replace(/\s/g,'');
  const tok=t.trim().match(/^[A-Z0-9-]{6,40}$/);
  if(tok&&/\d/.test(tok[0]))return tok[0];
  return '';
}
function chatExtractPhone(text){
  /* Order ID ke ank mobile se chipak na jayein — pehle alag khada
     10-digit number dhundho ("GO2026334468 8789991983") */
  const m=String(text||'').match(/(?<!\d)(?:\+91[\s-]?|0)?([6-9]\d{4}[\s-]?\d{5})(?!\d)/);
  if(m)return m[1].replace(/[^0-9]/g,'');
  let d=String(text||'').replace(/[^0-9]/g,'');
  if(d.length===12&&d.startsWith('91'))d=d.slice(2);
  if(d.length===11&&d.startsWith('0'))d=d.slice(1);
  return /^[6-9]\d{9}$/.test(d)?d:'';
}
function chatTrackIntent(text){
  const q=' '+chatTokens(text).join(' ')+' ';
  if(/cancel|band karna/.test(q))return false;
  if(chatExtractOrderId(text))return true;
  return / track | mera order | order kahan | order status | order ka haal | parcel | where is my order | order kab aayega | order pahuncha /.test(q);
}
function chatTrackStatusText(status,lang){
  const map={
    'Processing':['तैयार हो रहा है','Taiyaar ho raha hai','Being prepared'],
    'Packed':['Pack हो गया है, भेजने की तैयारी है','Pack ho gaya hai, bhejne ki taiyaari hai','Packed, getting ready to dispatch'],
    'Shipped':['भेज दिया गया है, रास्ते में है','Bhej diya gaya hai, raaste me hai','Shipped, on its way'],
    'Out for delivery':['आज delivery के लिए निकला है','Aaj delivery ke liye nikla hai','Out for delivery today'],
    'Delivered':['मिल गया है','Mil gaya hai','Delivered'],
    'Cancelled':['Cancel हो गया है','Cancel ho gaya hai','Cancelled']
  };
  const row=map[status];
  return row?chatPick(lang,row[0],row[1],row[2])+' ('+status+')':String(status||'');
}
function chatTrackFormat(o,lang){
  const lines=[];
  lines.push(chatPick(lang,'आपके order '+o.id+' का हाल:','Aapke order '+o.id+' ka haal:','Here is your order '+o.id+':'));
  lines.push(chatPick(lang,'हाल: ','Haal: ','Status: ')+chatTrackStatusText(o.status,lang));
  (o.items||[]).forEach(i=>lines.push('• '+i.name+' × '+(i.qty||1)+' — '+chatMoney((i.price||0)*(i.qty||1))));
  lines.push(chatPick(lang,'कुल: ','Kul: ','Total: ')+chatMoney(o.total)
    +(o.pay==='COD'?chatPick(lang,' (पैसा पौधा मिलने पर देना है)',' (paisa plant milne par dena hai)',' (pay when your plant arrives)')
      :o.pay?chatPick(lang,' (online payment हो चुका है)',' (online payment ho chuka hai)',' (paid online)'):''));
  if(o.date)lines.push(chatPick(lang,'Order की तारीख़: ','Order ki tareekh: ','Ordered on: ')+o.date);
  if(o.courier)lines.push(chatPick(lang,'Courier: ','Courier: ','Courier: ')+o.courier+(o.awb?' · AWB '+o.awb:''));
  else if(o.awb)lines.push('AWB: '+o.awb);
  if(o.trackingUrl)lines.push(chatPick(lang,'Courier tracking: ','Courier tracking: ','Courier tracking: ')+o.trackingUrl);
  if(o.status==='Processing'||o.status==='Packed')
    lines.push(chatPick(lang,'पौधे Monday–Thursday भेजे जाते हैं, delivery आम तौर पर 2–6 working days में होती है।','Plants Monday–Thursday bheje jate hain, delivery aam taur par 2–6 working days me hoti hai.','Plants are dispatched Monday to Thursday; delivery usually takes 2–6 working days.'));
  else if(o.status==='Shipped')
    lines.push(chatPick(lang,'Delivery आम तौर पर भेजने के 2–6 working days के अंदर हो जाती है।','Delivery aam taur par bhejne ke 2–6 working days ke andar ho jati hai.','Delivery usually happens within 2–6 working days of dispatch.'));
  if(o.refund)lines.push(chatPick(lang,'Refund का हाल भी इसी order पर दर्ज है — कोई सवाल हो तो WhatsApp पर पूछिए।','Refund ka haal bhi isi order par darj hai — koi sawaal ho to WhatsApp par puchho.','A refund is also recorded on this order — ask us on WhatsApp if you have questions.'));
  return lines.join('\n');
}
async function chatTrackLookup(id,phone,lang){
  let r=null;
  try{
    if(typeof API!=='undefined'&&API&&typeof API.call==='function')
      r=await API.call('/api/orders/track',{method:'POST',body:{id,phone}});
    else{
      const res=await fetch('/api/orders/track',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id,phone})});
      r=await res.json().catch(()=>({}));
      r.ok=res.ok&&r.ok!==false;
    }
  }catch(e){r={ok:false,offline:true};}
  if(r&&r.ok&&r.order)return {text:chatTrackFormat(r.order,lang)};
  if(r&&r.offline){
    const local=(typeof DB!=='undefined'&&Array.isArray(DB.orders)?DB.orders:[])
      .find(o=>String(o.id).toUpperCase()===id&&chatExtractPhone(o.phone)===phone);
    if(local)return {text:chatTrackFormat(local,lang)};
    return {text:chatPick(lang,'अभी server से बात नहीं हो पाई — net की दिक्कत लगती है। थोड़ी देर में दोबारा पूछिए, या WhatsApp '+chatWaDisplay()+' पर order ID भेजिए।','Abhi server se baat nahi ho payi — net ki dikkat lagti hai. Thodi der me dobara puchho, ya WhatsApp '+chatWaDisplay()+' par order ID bhejo.','I could not reach the server just now — it looks like a network hiccup. Please ask again in a little while, or send your order ID on WhatsApp '+chatWaDisplay()+'.'),wa:chatWhatsAppLink('Order ID: '+id)};
  }
  return {text:chatPick(lang,'इस order ID और mobile number से कोई order नहीं मिला। दोनों जाँचकर दोबारा लिखिए — वही 10-digit mobile number चाहिए जो order करते समय दिया था। फिर भी न मिले तो WhatsApp '+chatWaDisplay()+' पर पूछिए।','Is order ID aur mobile number se koi order nahi mila. Dono jaanch kar dobara likho — wahi 10-digit mobile number chahiye jo order karte samay diya tha. Phir bhi na mile to WhatsApp '+chatWaDisplay()+' par puchho.','No order was found with this order ID and mobile number. Please check both and type them again — the same 10-digit mobile number you gave while ordering. If it still does not show, ask us on WhatsApp '+chatWaDisplay()+'.'),wa:chatWhatsAppLink('Order ID: '+id)};
}
function chatTrackRun(id,phone,lang){
  GO_CHAT.track=null;
  const waitIdx=GO_CHAT.msgs.length;
  chatPush('bot',chatPick(lang,'एक मिनट, आपका order देखकर बताता हूँ…','Ek minute, aapka order dekh kar batata hu…','One moment, let me check your order…'));
  chatTrackLookup(id,phone,lang).then(ans=>{
    GO_CHAT.msgs.splice(waitIdx,1);
    chatPush('bot',ans.text,ans.wa);
  }).catch(()=>{
    GO_CHAT.msgs.splice(waitIdx,1);
    chatPush('bot',chatPick(lang,'अभी order का हाल नहीं मिल पाया। WhatsApp पर पूछिए — हमारी टीम मदद करेगी।','Abhi order ka haal nahi mil paya. WhatsApp par puchho — hamari team madad karegi.','I could not get your order status just now. Please ask us on WhatsApp — our team will help.'),chatWhatsAppLink('Order ID: '+id));
  });
}
/* Track flow: pehle order ID, fir mobile — dono yahin chat me.
   Saath me dusra sawaal ho to uska jawab pehle, fir ye flow. */
function chatTrackHandle(q,lang){
  const cancel=/^(cancel|band|chhodo|rehne do|stop|रद्द|बंद)$/i.test(q.trim());
  if(GO_CHAT.track){
    if(cancel){GO_CHAT.track=null;
      chatPush('bot',chatPick(lang,'ठीक है, order देखना बंद कर दिया। और कुछ पूछना हो तो बताइए।','Theek hai, order dekhna band kar diya. Aur kuch puchhna ho to batao.','Okay, I have stopped checking the order. Ask me anything else.'));
      return true;}
    if(GO_CHAT.track.step==='id'){
      const id=chatExtractOrderId(q), phone=chatExtractPhone(q);
      if(id&&phone){chatTrackRun(id,phone,lang);return true;}
      if(id){GO_CHAT.track={step:'phone',id};
        chatPush('bot',chatPick(lang,'धन्यवाद। अब वही 10-digit mobile number लिखिए जो order करते समय दिया था — मैं यहीं हाल बता दूँगा।','Dhanyavaad. Ab wahi 10-digit mobile number likho jo order karte samay diya tha — mai yahin haal bata dunga.','Thank you. Now type the same 10-digit mobile number you gave while ordering — I will tell you the status right here.'));
        return true;}
      chatPush('bot',chatPick(lang,'Order ID समझ नहीं आया। वह GO से शुरू होता है, जैसे GO2026334468 — confirmation email में मिला होगा। वही यहाँ लिखिए। (बंद करना हो तो "cancel" लिखिए।)','Order ID samajh nahi aaya. Wo GO se shuru hota hai, jaise GO2026334468 — confirmation email me mila hoga. Wahi yahan likho. (Band karna ho to "cancel" likho.)','I could not read that order ID. It starts with GO, like GO2026334468 — it is in your confirmation email. Please type it here. (Type "cancel" to stop.)'));
      return true;
    }
    if(GO_CHAT.track.step==='phone'){
      const phone=chatExtractPhone(q);
      if(phone){chatTrackRun(GO_CHAT.track.id,phone,lang);return true;}
      chatPush('bot',chatPick(lang,'Mobile number सही नहीं लगा — पूरा 10-digit number लिखिए, वही जो order करते समय दिया था। (बंद करना हो तो "cancel" लिखिए।)','Mobile number sahi nahi laga — poora 10-digit number likho, wahi jo order karte samay diya tha. (Band karna ho to "cancel" likho.)','That mobile number does not look right — please type the full 10-digit number you gave while ordering. (Type "cancel" to stop.)'));
      return true;
    }
  }
  if(!chatTrackIntent(q))return false;
  const rest=chatIntentParts(q).filter(x=>x.key!=='track').map(x=>x.text);
  if(rest.length)chatPush('bot',rest.join('\n\n'));
  const id=chatExtractOrderId(q), phone=chatExtractPhone(q);
  if(id&&phone){chatTrackRun(id,phone,lang);return true;}
  if(id){GO_CHAT.track={step:'phone',id};
    chatPush('bot',chatPick(lang,'धन्यवाद। अब वही 10-digit mobile number लिखिए जो order करते समय दिया था — मैं यहीं हाल बता दूँगा।','Dhanyavaad. Ab wahi 10-digit mobile number likho jo order karte samay diya tha — mai yahin haal bata dunga.','Thank you. Now type the same 10-digit mobile number you gave while ordering — I will tell you the status right here.'));
    return true;}
  GO_CHAT.track={step:'id',id:''};
  chatPush('bot',chatPick(lang,'ज़रूर — order का हाल मैं यहीं chat में बता दूँगा, किसी page पर जाने की ज़रूरत नहीं। पहले अपना order ID लिखिए (GO से शुरू होता है, जैसे GO2026334468)।','Zaroor — order ka haal mai yahin chat me bata dunga, kisi page par jaane ki zaroorat nahi. Pehle apna order ID likho (GO se shuru hota hai, jaise GO2026334468).','Of course — I will tell you your order status right here in this chat, no need to go to another page. First, type your order ID (it starts with GO, like GO2026334468).'));
  return true;
}
function chatAsk(text){
  const q=String(text||'').trim();
  if(!q)return;
  if(!GO_CHAT.langChosen)GO_CHAT.lang=chatLang(q);
  chatPush('me',q);
  if(chatTrackHandle(q,GO_CHAT.lang))return;
  if(/loyalty|stamp|reward|surprise gift|points/.test(' '+chatTokens(q).join(' ')+' ')){
    /* Stamp ke saath dusra sawaal bhi ho to uska jawab bhi jodo */
    const rest=chatIntentParts(q).filter(x=>x.key!=='loyalty').map(x=>x.text);
    chatStampAnswer(GO_CHAT.lang).then(ans=>chatPush('bot',rest.length?ans+'\n\n'+rest.join('\n\n'):ans));
    return;
  }
  const plant=chatPlantReply(q);
  /* Plant ka apna jawab aa raha ho to aam care/keemat/paani wala
     taiyaar jawab dohra mat do ("Orchid ka care" par pehle aam
     dekhbhal, fir Orchid — graahak ulajh jata tha). Delivery/COD
     jaise dusre sawaal ka jawab phir bhi jodega. */
  const intentParts=chatIntentParts(q).filter(x=>!(plant&&(plant.wiki||plant.followup)&&['care','price','water'].includes(x.key)));
  const intent=intentParts.length?intentParts.map(x=>x.text).join('\n\n'):null;
  if(intent&&plant&&plant.text){
    /* "Money plant ka price aur delivery kitne din?" — dono jawab */
    setTimeout(()=>chatPush('bot',plant.text+'\n\n'+intent,plant.wa),350); return;
  }
  if(intent&&!(plant&&plant.wiki)){ setTimeout(()=>chatPush('bot',intent),350); return; }
  const hit=plant?null:chatAnswer(q);
  if(plant&&plant.wiki){
    if(intent)chatPush('bot',intent); /* dusre sawaal ka jawab pehle, plant jaankari baad me */
    const waitIdx=GO_CHAT.msgs.length;
    chatPush('bot',chatPick(GO_CHAT.lang,'एक मिनट, "'+plant.wiki+'" के बारे में देखकर बताता हूँ…','Ek minute, "'+plant.wiki+'" ke baare me dekh kar batata hu…','One moment, let me check about "'+plant.wiki+'"…'));
    chatWikiAnswer(plant.wiki,q).then(ans=>{
      GO_CHAT.msgs.splice(waitIdx,1);
      chatPush('bot',ans.text,ans.wa);
    }).catch(()=>{
      GO_CHAT.msgs.splice(waitIdx,1);
      chatPush('bot',chatPick(GO_CHAT.lang,'अभी यह जानकारी नहीं मिल पाई। WhatsApp पर पूछिए — हमारी टीम मदद करेगी।','Abhi ye jaankari nahi mil payi. WhatsApp par puchho — hamari team madad karegi.','I could not get that information just now. Please ask us on WhatsApp — our team will help.'),chatWhatsAppLink(q));
    });
    return;
  }
  setTimeout(()=>{
    if(plant)chatPush('bot',plant.text,plant.wa);
    else if(hit)chatPush('bot',GO_CHAT.lang==='dev'&&hit.aDev?hit.aDev:GO_CHAT.lang==='en'&&hit.aEn?hit.aEn:hit.a);
    else chatPush('bot',chatPick(GO_CHAT.lang,
      'इसका तैयार जवाब अभी मेरे पास नहीं है — ग़लत जवाब देने से अच्छा है हमारी टीम WhatsApp '+chatWaDisplay()+' पर खुद मदद करे। आपका सवाल वहाँ पहले से लिखा है, बस Send दबाना है।',
      'Iska taiyaar jawab abhi mere paas nahi hai — galat jawab dene se achha hai hamari team WhatsApp '+chatWaDisplay()+' par khud madad kare. Tumhara sawaal wahan pehle se likha hai, bas Send dabana hai.',
      'I do not have a ready answer for that yet — rather than guess, our team will help you personally on WhatsApp '+chatWaDisplay()+'. Your question is already written there, just press Send.'),chatWhatsAppLink(q));
  },350);
}
function chatSync(route){
  const cfg=chatCfg();
  let box=document.getElementById('goChat');
  if(!cfg.enabled||route==='csboss'){ if(box)box.remove(); GO_CHAT.open=false; chatPromptStop(false); return; }
  if(!box){
    box=document.createElement('div');
    box.id='goChat';
    document.body.appendChild(box);
    box.addEventListener('click',e=>{
      const t=e.target;
      /* Round 15 — chat ke peeche wali kaali patti par tap = chat band
         (patti #goChat ka ::before hai, tap yahin aata hai). Peeche ke
         button aadhe dikh kar galti se dabte nahi. */
      if(t===box&&GO_CHAT.open){GO_CHAT.open=false;chatStopSpeak();chatRender();return;}
      if(t.closest('[data-chat-prompt-x]')){chatPromptStop(true);chatRender();return;}
      if(t.closest('[data-chat-prompt-voice]')){chatSpeak(chatPromptText(),GO_CHAT.lang||'hi');return;}
      const listen=t.closest('[data-chat-listen]');
      if(listen){const m=GO_CHAT.msgs[+listen.dataset.chatListen];if(m)chatSpeak(m.text,m.lang||'hi');return;}
      if(t.closest('[data-chat-voice]')){
        GO_CHAT.voiceOn=!GO_CHAT.voiceOn;
        try{sessionStorage.setItem('go_chat_voice',GO_CHAT.voiceOn?'1':'0');}catch(e){}
        chatRender();
        if(GO_CHAT.voiceOn)chatSpeak(chatPromptText(),GO_CHAT.lang||'hi');else chatStopSpeak();
        return;
      }
      const langBtnEl=t.closest('[data-chat-lang]');
      if(langBtnEl){
        chatSetLang(langBtnEl.dataset.chatLang);
        chatRender();
        chatPush('bot',chatPick(GO_CHAT.lang,'ठीक है — अब पूरी बातचीत हिंदी में होगी। कुछ भी पूछिए।','Theek hai — ab poori baatchit Hinglish me hogi. Kuch bhi puchho.','Okay — we will continue in English now. Ask me anything.'));
        const i=document.getElementById('goChatInput');if(i)i.focus();
        return;
      }
      if(t.closest('[data-chat-lang-toggle]')){GO_CHAT.langPickerOpen=!GO_CHAT.langPickerOpen;chatRender();return;}
      if(t.closest('[data-chat-toggle]')){
        GO_CHAT.open=!GO_CHAT.open;
        if(GO_CHAT.open)chatPromptStop(true);else chatStopSpeak();
        if(GO_CHAT.open&&!GO_CHAT.started){GO_CHAT.started=true;GO_CHAT.msgs.push({from:'bot',text:cfg.greeting});}
        chatRender();
        if(GO_CHAT.open){const i=document.getElementById('goChatInput');if(i)i.focus();}
        return;
      }
      const chip=t.closest('[data-chat-faq]');
      if(chip){const f=chatCfg().faqs[+chip.dataset.chatFaq];if(f){
        const lang=GO_CHAT.lang||'hi';
        const qText=lang==='dev'&&f.qDev?f.qDev:lang==='en'&&f.qEn?f.qEn:f.q;
        /* Loyalty chip par taiyaar jawab nahi, asal ginati — chatAsk wala raasta */
        if(/loyalty|stamp/i.test(f.q)||/order kahan|where is my order/i.test(f.q+' '+(f.qEn||''))){chatAsk(qText);}
        else{chatPush('me',qText);setTimeout(()=>chatPush('bot',lang==='dev'&&f.aDev?f.aDev:lang==='en'&&f.aEn?f.aEn:f.a),350);}
      }return;}
      if(t.closest('[data-chat-link]')){GO_CHAT.open=false;chatRender();}
    });
    box.addEventListener('change',e=>{
      if(e.target.id==='goChatVoiceSel'){
        chatSetVoice(e.target.value);
        chatSpeak(chatPromptText(),GO_CHAT.lang||'hi'); /* nayi awaaz turant suna do */
      }
    });
    box.addEventListener('submit',e=>{
      if(e.target.id==='goChatForm'){e.preventDefault();const i=document.getElementById('goChatInput');const v=i.value;i.value='';chatAsk(v);}
    });
  }
  chatRender();
  chatPromptSchedule(6000); /* 6 second baad robot khud puchhega */
}
