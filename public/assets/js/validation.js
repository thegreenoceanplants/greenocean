/* ================= VALIDATION ================= */
/* All Indian states + union territories, for the checkout State field.
   The Worker keeps the same list and re-checks the value server-side. */
const INDIAN_STATES=['Andaman and Nicobar Islands','Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chandigarh','Chhattisgarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Goa','Gujarat','Haryana','Himachal Pradesh','Jammu and Kashmir','Jharkhand','Karnataka','Kerala','Ladakh','Lakshadweep','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Puducherry','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal'];
function stateField(val){
  const cur=String(val||'').trim();
  return `<div class="field"><label>State <span class="req" aria-hidden="true">*</span></label>
    <select class="inp" name="state" data-v="state" data-label="State" autocomplete="address-level1">
      <option value="">Select your state</option>
      ${INDIAN_STATES.map(st=>`<option value="${esc(st)}" ${st===cur?'selected':''}>${esc(st)}</option>`).join('')}
    </select></div>`;
}
/* Indian mobile normaliser (standing rule: every phone field is a 10-digit
   Indian mobile). Accepts +91 / 91 / 0 / 0091 prefixes and spaces/dashes,
   returns the bare 10 digits, or '' when it cannot be a valid mobile —
   a wrong number is never silently saved. */
function normalizePhone(v){
  let d=String(v||'').replace(/[^0-9]/g,'');
  if(d.length===14&&d.startsWith('0091'))d=d.slice(4);
  else if(d.length===13&&d.startsWith('091'))d=d.slice(3);
  else if(d.length===12&&d.startsWith('91'))d=d.slice(2);
  else if(d.length===11&&d.startsWith('0'))d=d.slice(1);
  return /^[6-9][0-9]{9}$/.test(d)?d:'';
}
/* Kisi customer ke number ka WhatsApp link — 91 ek hi baar lage.
   Purana saved 12-digit number (9198...) par wa.me/91+number se
   9191... ban jata tha. Galat number par link hi nahi banta. */
/* Round 16 — social/website link save par turant sahi roop me:
   HTTPS://WWW.INSTAGRAM.COM/naam -> https://www.instagram.com/naam
   (scheme + website-naam chhote akshar, raasta jaisa likha waisa).
   Galat link jaisa hai waisa lautega — jaanch upar wali hai. */
function normalizeWebUrl(v){
  const t=String(v||'').trim(); if(!t)return '';
  try{const u=new URL(t);
    if(!/^https?:$/.test(u.protocol)||!u.hostname.includes('.'))return t;
    return u.protocol+'//'+u.host+u.pathname+u.search+u.hash;
  }catch(e){return t;}
}
/* Round 16 — dukaan ka phone save par turant "+91 98123 45678" roop
   me dikhe (reload ka intezaar nahi); server bhi yahi roop rakhta hai. */
function formatShopPhone(v){
  const ten=normalizePhone(v);
  return ten?'+91 '+ten.slice(0,5)+' '+ten.slice(5):String(v||'');
}
function waMeLink(phone){
  const ten=normalizePhone(phone);
  return ten?'https://wa.me/91'+ten:'';
}
/* Round 15 — pate me sheher do baar na aaye. Graahak pate ki line ke
   aakhir me sheher likh de ("12, MG Road, Dhanbad") aur sheher wale
   khane me bhi Dhanbad ho, to joda hua pata "…, Dhanbad, Dhanbad, …"
   ban jata tha. Niyam: pate ke aakhri hisse me wahi sheher ho (case,
   extra space, aakhir ka bindu, ya Devanagari roop — धनबाद = Dhanbad)
   to dobara na jodo. Alag sheher ho to dono sach dikhenge; sheher
   pate ke beech me ho to kuch nahi katega. */
const CITY_ALIASES={'धनबाद':'dhanbad','बोकारो':'bokaro','रांची':'ranchi','राँची':'ranchi',
 'जमशेदपुर':'jamshedpur','हजारीबाग':'hazaribagh','गिरिडीह':'giridih','देवघर':'deoghar',
 'दुमका':'dumka','पटना':'patna','दिल्ली':'delhi','नई दिल्ली':'new delhi','मुंबई':'mumbai',
 'कोलकाता':'kolkata','बेंगलुरु':'bengaluru','बैंगलोर':'bengaluru','bangalore':'bengaluru',
 'हैदराबाद':'hyderabad','चेन्नई':'chennai','पुणे':'pune','अहमदाबाद':'ahmedabad',
 'जयपुर':'jaipur','लखनऊ':'lucknow','कानपुर':'kanpur','वाराणसी':'varanasi','बनारस':'varanasi',
 'प्रयागराज':'prayagraj','इलाहाबाद':'prayagraj','allahabad':'prayagraj','आसनसोल':'asansol',
 'दुर्गापुर':'durgapur','सिलीगुड़ी':'siliguri','गुवाहाटी':'guwahati','भुवनेश्वर':'bhubaneswar',
 'इंदौर':'indore','भोपाल':'bhopal','नागपुर':'nagpur','सूरत':'surat','वडोदरा':'vadodara',
 'लुधियाना':'ludhiana','चंडीगढ़':'chandigarh','देहरादून':'dehradun','रायपुर':'raipur',
 'गया':'gaya','मुजफ्फरपुर':'muzaffarpur','भागलपुर':'bhagalpur','कोटा':'kota','आगरा':'agra',
 'मेरठ':'meerut','गाजियाबाद':'ghaziabad','नोएडा':'noida','गुरुग्राम':'gurugram','gurgaon':'gurugram',
 'फरीदाबाद':'faridabad','कोयंबटूर':'coimbatore','कोच्चि':'kochi','तिरुवनंतपुरम':'thiruvananthapuram',
 'विशाखापत्तनम':'visakhapatnam','विजयवाड़ा':'vijayawada','मैसूर':'mysuru','mysore':'mysuru'};
function cityKey(v){
  const t=String(v||'').trim().toLowerCase().replace(/\s+/g,' ').replace(/[.\u0964]+$/,'').trim();
  return CITY_ALIASES[t]||t;
}
function sameCity(a,b){ const x=cityKey(a),y=cityKey(b); return !!x&&x===y; }
/* Naya order: pata + sheher + state + pin ek saaf line me. */
function composeAddress(address,city,state,pin){
  let line=String(address||'').trim().replace(/,\s*$/,'');
  const c=String(city||'').trim(), st=String(state||'').trim(), pn=String(pin||'').trim();
  const tail=line.split(',').map(x=>x.trim()).filter(Boolean);
  /* Pate ke aakhir me state pehle se ho ("…, Jharkhand") to use hata
     kar sheher ke baad sahi jagah par wapas lagao — kram na bigde. */
  if(st&&tail.length&&sameCity(tail[tail.length-1].replace(/\b[1-9][0-9]{5}\b/g,'').trim(),st)){
    tail.pop();line=tail.join(', ');}
  /* Round 16 — pate me khud dohra sheher likha ho ("…, Dhanbad,
     Dhanbad" + sheher khana bhi Dhanbad) to save par hi ek baar ho
     jaye, sirf display par nahi. Sirf aakhir ke lagataar hisse jo
     sheher-khane se mel khayein; beech wala ya alag sheher kabhi
     nahi katega. */
  if(c){let cut=false;
    while(tail.length>=2&&sameCity(tail[tail.length-1].replace(/\b[1-9][0-9]{5}\b/g,'').trim(),c)
      &&sameCity(tail[tail.length-2].replace(/\b[1-9][0-9]{5}\b/g,'').trim(),c)){tail.pop();cut=true;}
    if(cut)line=tail.join(', ');}
  const last=tail.length?tail[tail.length-1]:'';
  /* Aakhri hissa "Dhanbad 828116" jaisa ho to pin alag karke sheher parakho */
  const lastCity=last.replace(/\b[1-9][0-9]{5}\b/g,'').trim();
  let out=line;
  if(c&&!sameCity(lastCity,c))out+=(out?', ':'')+c;
  if(st)out+=(out?', ':'')+st;
  if(pn&&!new RegExp('\\b'+pn+'\\b').test(out))out+=(out?' ':'')+pn;
  return out;
}
/* Purana saved pata dikhate samay: lagataar do hisse ek hi sheher/state
   hon ("Dhanbad, Dhanbad" ya "धनबाद, Dhanbad") to ek hata do. Beech
   wala hissa kabhi nahi katega — sirf aakhir ki dohraai saaf hogi. */
function dedupeAddressDisplay(address,city,state){
  let parts=String(address||'').split(',').map(x=>x.trim()).filter(Boolean);
  if(parts.length<2)return String(address||'').trim();
  /* Aakhri hisse se pin alag rakho: "Jharkhand 828116" */
  let pin='';
  const m=parts[parts.length-1].match(/^(.*?)\s*\b([1-9][0-9]{5})\s*$/);
  if(m&&m[1].trim()){pin=m[2];parts[parts.length-1]=m[1].trim();}
  else if(m&&!m[1].trim()){pin=m[2];parts.pop();}
  let changed=true;
  while(changed&&parts.length>=2){
    changed=false;
    const a=parts[parts.length-2],b=parts[parts.length-1];
    if(sameCity(a,b)){parts.splice(parts.length-2,1);changed=true;continue;}
    /* "…, Dhanbad, Jharkhand" par sheher khana bhi Dhanbad ho aur usse
       pehle bhi Dhanbad ho — upar wala niyam use pakad lega. Sirf
       sheher-khana mel par kuch nahi kaatna: wo asal pata ho sakta hai. */
    if(state&&sameCity(b,state)&&parts.length>=3&&sameCity(parts[parts.length-3],parts[parts.length-2])){
      parts.splice(parts.length-3,1);changed=true;}
  }
  return parts.join(', ')+(pin?' '+pin:'');
}
const NAME_RE=/^[\p{L}][\p{L}\p{M} .'-]{1,59}$/u;
/* Round 13 — pata/sheher/gift-note me script-tag jaisi cheez save hi
   na ho (display escape pehle se hai, par kachra save hona bhi galat).
   Asal pate me < > nahi hota; likha ho to saaf mana, chup-chaap
   badlaav nahi. Server (worker) par bhi yahi jaanch hai. */
function hasScriptyText(v){return /[<>]/.test(String(v||''))||/javascript\s*:/i.test(String(v||''));}
/* Kachra pata roko, asal pata kabhi nahi: sirf-ank wala pata, ek hi
   akshar/shabd dohraaya hua (XXXX…), lambi ek-jaisi kataar. Devanagari,
   hyphen/slash/comma, chhota asal pata ("Near Temple, Baliapur") sab
   chalte hain — jaanch sirf saaf kachre par hai. */
function junkPlaceText(t,minLetters){
  const s=String(t||'').trim();
  const letters=s.match(/\p{L}/gu)||[];
  if(letters.length<(minLetters||4))return true; /* sirf ank/nishan, ya naam hi nahi (sheher Goa/Leh jaisa chhota asal naam chale) */
  if(new Set(letters.map(c=>c.toLowerCase())).size<2)return true; /* XXXX…/YYYY */
  if(/(.)\1{5,}/u.test(s.replace(/\s+/g,'')))return true; /* ek hi akshar ki lambi kataar */
  const tokens=s.toLowerCase().split(/[^\p{L}\p{M}0-9]+/u).filter(Boolean);
  if(tokens.length>=4){
    const freq={};tokens.forEach(w=>freq[w]=(freq[w]||0)+1);
    if(Math.max(...Object.values(freq))>=Math.ceil(tokens.length*0.8))return true; /* ek hi shabd dohraaya */
  }
  return false;
}
const RULES={
  name:v=>{const t=v.trim(); if(t.length>60)return 'Naam bahut lamba hai — 60 akshar ke andar rakho';
    return NAME_RE.test(t)||'Naam aksharon me likho (Hindi ya English), kam se kam 2 akshar';},
  title:v=>{const t=v.trim(); if(t.length>80)return 'Name is too long — please keep it within 80 characters';
    return /^[\p{L}0-9][\p{L}\p{M}0-9 &.,'\/-]{1,79}$/u.test(t)||'Enter a name, 2–80 characters';},
  email:v=>/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(v.trim())||'Sahi email likho, jaise name@gmail.com',
  phone:v=>!!normalizePhone(v)||'10-digit mobile number likho (6, 7, 8 ya 9 se shuru). +91 chalega — hum hata denge.',
  pin:v=>{const t=v.trim();
    if(!/^[1-9][0-9]{5}$/.test(t))return 'Enter a valid pincode.';
    /* Sirf real pincode: farzi 6-digit (999999) yahi ruke. List load na
       ho payi ho to yahan format par chhodo — server par pakki jaanch hai. */
    if(typeof isRealPin==='function'&&!isRealPin(t))return 'This pincode does not exist. Enter a valid pincode.';
    return true;},
  /* Seema server jaisi hi (worker: address 10–300, city 2–60) — phone par
     yahin ruk jaye, aakhri kadam par bina wajah order na ruke. */
  address:v=>{const t=v.trim(); if(t.length>300)return 'Pata bahut lamba hai — 300 akshar ke andar rakho (abhi '+t.length+' akshar hai), thoda chhota karo';
    if(hasScriptyText(t))return 'Pata me < > wale nishan nahi chalenge — saada pata likho, jaise 12, MG Road, Dhanbad';
    if(t.length<10)return 'Ghar number, gali aur area likho — kam se kam 10 akshar';
    return !junkPlaceText(t)||'Sahi pata likho — ghar number ke saath gali/area ka naam aksharon me likho. Sirf number wala ya ek hi akshar dohraaya pata nahi chalega.';},
  city:v=>{const t=v.trim(); if(t.length>60)return 'Sheher ka naam bahut lamba hai — 60 akshar ke andar rakho';
    if(hasScriptyText(t))return 'Sheher ke naam me < > wale nishan nahi chalenge — saada naam likho';
    if(!/^[\p{L}][\p{L}\p{M} .-]{1,59}$/u.test(t))return 'Sheher ka naam aksharon me likho (Hindi ya English)';
    return !junkPlaceText(t,2)||'Sahi sheher ka naam likho — ek hi akshar dohraaya naam nahi chalega';},
  note:v=>!hasScriptyText(v)||'Gift note me < > wale nishan nahi chalenge — saada sandesh likho',
  state:v=>INDIAN_STATES.includes(v.trim())||'Apna state chuno — list me se ek select karo',
  pass:v=>/^(?=.*[A-Za-z])(?=.*[0-9]).{8,}$/.test(v)||'Password kam se kam 8 akshar ka ho, ek akshar aur ek number ke saath',
  login:v=>/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(v.trim())||!!normalizePhone(v)||'Apna email ya 10-digit mobile number likho (+91 chalega)',
  text:v=>v.trim().length>=3||'Bahut chhota hai — thoda aur likho',
  msg:v=>v.trim().length>=10||'Kam se kam 10 akshar likho, taaki hum madad kar sakein',
  price:v=>(+v>0&&+v<1000000)||'Enter an amount above 0',
  /* Round 13 — galat wajah band: -5 par "Whole numbers only" jhooth tha.
     Negative aur dashamlav ki alag, sahi wajah do. */
  num:v=>{if(v===''||isNaN(+v))return 'Number likho — 0 ya usse zyada';
    if(+v<0)return '0 ya usse zyada rakho — negative number nahi chalega';
    return Number.isInteger(+v)||'Poora number likho — dashamlav (.) wala number nahi chalega';},
  code:v=>/^[A-Za-z0-9]{4,15}$/.test(v.trim())||'4–15 letters or numbers, no spaces',
  slug:v=>v.trim()===''||/^[A-Za-z0-9 -]{2,40}$/.test(v.trim())||'Letters, numbers and dashes only',
  any:v=>v.trim().length>0||'Ye khana khali nahi chhod sakte',
  agree:()=>true,
  /* Round 16 — HTTPS:// bade akshar wala asal link bhi chalega. */
  url:v=>v.trim()===''||/^https?:\/\/[^\s]+\.[^\s]{2,}$/i.test(v.trim())||'Paste the full link starting with https://'
};
const OPTIONAL={url:1,slug:1,note:1};
function fieldError(inp){
  if(inp.type==='checkbox')return inp.checked?'':'Aage badhne ke liye is dabbe par tick karo';
  const rule=RULES[inp.dataset.v]; if(!rule)return '';
  const v=inp.value==null?'':inp.value;
  if(!v.trim())return OPTIONAL[inp.dataset.v]?'':(inp.dataset.label?(inp.dataset.label+' bharna zaroori hai'):'Ye bharna zaroori hai');
  const r=rule(v); return r===true?'':r;
}
function markField(inp){
  const msg=fieldError(inp);
  /* Round 14 — error hamesha poore .field ke neeche: phone-wrap/ifield
     ke andar error sikud kar kata dikhta tha (profile). */
  const host=inp.closest('.field')||inp.parentElement;
  let slot=host.querySelector('.err');
  if(!slot){slot=document.createElement('span');slot.className='err';host.appendChild(slot);}
  slot.textContent=msg; slot.classList.toggle('on',!!msg);
  inp.classList.toggle('bad',!!msg);
  if(inp.type!=='checkbox')inp.classList.toggle('good',!msg&&!!inp.value.trim());
  return !msg;
}
function validateForm(form){
  /* Nayi jaanch = purana error toast saaf, warna khali submit par purana
     + naya laal toast ek saath chipke dikhte the. */
  if(typeof clearErrorToasts==='function')clearErrorToasts();
  /* Round 11 — har Save par purani galti-patti bhi saaf: admin coupon
     me nayi galti (khali code) par purani percent wali patti chipki
     rehti thi aur galti do jagah dikhti thi. Ab sirf asal galti,
     ek jagah. */
  if(typeof clearFormErr==='function')clearFormErr(form);
  const list=[...form.querySelectorAll('[data-v]')];
  let first=null, allOk=true;
  list.forEach(i=>{ if(!markField(i)){allOk=false; if(!first)first=i;} });
  /* Round 13 — kata hua pata/note theek kiye bina aage nahi: maxlength
     par kata hissa order me chup-chaap jana galat hai. Note khane ke
     neeche pehle se hai, yahan sirf roko aur wahi khana dikhao. */
  const cutNote=form.querySelector('.trunc-note[data-mode="cut"]');
  if(cutNote){
    const cutField=cutNote.closest('.field');
    const cutInp=cutField?cutField.querySelector('input,textarea'):null;
    if(cutInp){cutInp.classList.add('bad');allOk=false;if(!first)first=cutInp;}
  }
  const p1=form.querySelector('[name="pass"]'), p2=form.querySelector('[name="pass2"]');
  if(p1&&p2&&p1.value!==p2.value){
    const p2host=p2.closest('.field')||p2.parentElement;
    let slot=p2host.querySelector('.err');
    if(!slot){slot=document.createElement('span');slot.className='err';p2host.appendChild(slot);}
    slot.textContent='Dono password ek jaise hone chahiye'; slot.classList.add('on'); p2.classList.add('bad');
    allOk=false; if(!first)first=p2;
  }
  if(first){first.focus(); first.scrollIntoView({block:'center',behavior:'smooth'});
    /* Round 9 — inline laal nishan hi kaafi hain; wahi baat toast me
       dohrane se signup par 7 sandesh ho jate the aur toast button/
       label dhakta tha. Checkout address wala ek toast apne raaste
       (validateCheckoutAddress) se aata hai, wo waisa hi hai. */
    if(typeof clearSuccessToasts==='function')clearSuccessToasts();}
  return allOk;
}
/* Akshar ginati (counter) hamesha asal lambai dikhaye. maxlength
   bypass ho jaye (autofill / draft / code se bhara pata) to counter
   "0/300" chipka rehta tha. Seema counter ke apne data-char-count
   me likhi hai, isliye maxlength hatne par bhi laal nishan sahi
   lagta hai. Seema se upar = laal me asal ginati. */
function syncCharCount(cc){
  const field=cc.closest&&cc.closest('.field'); if(!field)return;
  const inp=field.querySelector('input,textarea'); if(!inp)return;
  const limit=+cc.dataset.charCount||inp.maxLength||0;
  /* Round 12 — ek hi ginati har jagah: pata counter bhi trim karke
     ginata hai, jaise error aur server ginata hai (660 vs 659 band) */
  const len=(cc.dataset.countTrim?String(inp.value||'').trim():String(inp.value||'')).length;
  cc.textContent=len;
  cc.classList.toggle('over',(limit>0&&len>limit)||cc.dataset.truncated==='1');
  if(field.querySelector('.trunc-note'))syncTruncNote(inp);
}
function syncCharCounts(root){
  (root||document).querySelectorAll('[data-char-count]').forEach(syncCharCount);
}
/* Bina input event ke bhara gaya khana bhi pakda jaye — counter wali
   screen khuli ho tabhi halki jaanch chalti hai. */
setInterval(()=>{ if(document.querySelector('[data-char-count]'))syncCharCounts(); },500);
/* Tap ka nishana yaad rakho: Continue/submit button dabane par pehle
   khana blur hota tha, laal error judne se form lamba hota, button
   neeche khisk jata aur click purani jagah (DIV) par padta tha —
   pehla tap chup-chaap kha jata tha, na toast na scroll. Button/link
   par pointerdown ho to blur par error mat jodo; button ka click
   khud poori jaanch karke toast + error khane tak scroll karega.
   Keyboard Tab se blur par purana vyavhaar waisa hi hai. */
let LAST_TAP_AT=0,LAST_TAP_ON_BUTTON=false;
['pointerdown','touchstart','mousedown'].forEach(ev=>document.addEventListener(ev,e=>{
  LAST_TAP_AT=Date.now();
  LAST_TAP_ON_BUTTON=!!(e.target&&e.target.closest&&e.target.closest('button,a,[data-act],[data-add],[data-qty],[data-rm],input[type="submit"],input[type="checkbox"],input[type="radio"],select'));
},true));
document.addEventListener('blur',e=>{ const i=e.target;
  /* Settings wala dukaan-phone jaisa likha hai waisa rahe (+91 dikhna
     theek hai) — WhatsApp link har roop se sahi banta hai */
  if(i&&i.dataset&&(i.dataset.v==='phone'||i.dataset.v==='login')&&!String(i.value).includes('@')&&
     !(i.closest&&i.closest('#setForm'))){
    const n=normalizePhone(i.value); if(n)i.value=n; }
  if(i&&i.closest&&i.closest('.field'))syncCharCounts(i.closest('.field'));
  const tapOnButton=LAST_TAP_ON_BUTTON&&Date.now()-LAST_TAP_AT<600;
  if(i&&i.dataset&&i.dataset.v&&!tapOnButton)markField(i); },true);
/* maxlength par chup-chaap katna band: lamba pata/gift note paste ya
   type karne par saaf chetaavni — toast + khane ke neeche laal note +
   counter laal. Pehle sirf grey "300/300" dikhta tha, baki kata hua
   hissa graahak ko pata hi nahi chalta tha. */
const TRUNC_WARNED={};
function truncLabel(inp){
  const raw=(inp.dataset&&inp.dataset.label)||'';
  if(raw==='Address')return 'Pata';
  if(raw)return raw;
  const lab=inp.closest&&inp.closest('.field')?inp.closest('.field').querySelector('label'):null;
  const t=lab?lab.textContent.replace(/\*/g,'').replace(/\(optional\)/i,'').trim():'';
  return t||'Ye khana';
}
function warnTruncated(inp){
  const max=inp.maxLength; if(!(max>0))return;
  const key=inp.name||inp.id||truncLabel(inp), now=Date.now();
  if(TRUNC_WARNED[key]&&now-TRUNC_WARNED[key]<3000)return;
  TRUNC_WARNED[key]=now;
  const msg=truncLabel(inp)+' '+max+' akshar se lamba tha, baki kat gaya — chhota karke likho';
  /* Round 13 — error ek hi jagah: khane ke neeche laal note hi kaafi
     hai. Wahi baat upar toast me dohrane se do error dikhte the aur
     toast agle step par chipka rehta tha. Note theek hone tak bana
     rahega (6 second me gayab nahi) — kata pata order me na jaye,
     Continue/Place order is note ke रहते rukega (validateForm +
     validateCheckoutAddress). */
  const field=inp.closest&&inp.closest('.field');
  if(field){
    let note=field.querySelector('.trunc-note');
    if(!note){note=document.createElement('small');note.className='trunc-note';note.setAttribute('role','status');field.appendChild(note);}
    note.textContent='⚠ '+msg;
    note.dataset.mode='cut';
    inp.classList.add('bad');
    const cc=field.querySelector('[data-char-count]');
    if(cc){cc.classList.add('over');cc.dataset.truncated='1';}
    clearTimeout(note._hide);
  }
}
/* Kata-note asal haal se mel khaye: lambai seema ke andar aate hi note
   saaf; maxlength bypass karke 350 akshar bhare hon to note "kat gaya"
   nahi, asal baat bole — kata kuch nahi hai, pata lamba hai. */
function syncTruncNote(inp){
  const field=inp&&inp.closest&&inp.closest('.field'); if(!field)return;
  const note=field.querySelector('.trunc-note'); if(!note)return;
  /* Haal badla to purana "kat gaya" toast bhi saaf/badle — pehle note
     sahi ho jata tha par laal toast chipka rehta tha. */
  const clearTruncToast=()=>document.querySelectorAll('.toast.trunc-toast').forEach(t=>t.remove());
  const cc=field.querySelector('[data-char-count]');
  const limit=(cc&&+cc.dataset.charCount)||inp.maxLength||0;
  const len=(cc&&cc.dataset.countTrim?String(inp.value||'').trim():String(inp.value||'')).length;
  if(limit>0&&len>limit){
    clearTruncToast();
    note.textContent='⚠ '+truncLabel(inp)+' '+limit+' akshar se lamba hai (abhi '+len+') — chhota karo, warna aage nahi badhega';
    note.dataset.mode='over';
    if(cc){cc.classList.add('over');cc.dataset.truncated='1';}
  }else if(limit>0&&note.dataset.mode==='cut'&&String(inp.value||'').length>=limit){
    /* Kata hua pata seema par hi hai — "kat gaya" note sach hai, rahe.
       Raw lambai par faisla: aakhri akshar space ho to trim 299 dikhega
       par kata hissa phir bhi gaya hai, note nahi hatega. User ek
       akshar bhi ghata de (raw < seema) to note saaf. */
    if(cc){cc.classList.add('over');cc.dataset.truncated='1';}
  }else{
    clearTruncToast();
    clearTimeout(note._hide); note.remove();
    if(cc){delete cc.dataset.truncated; if(limit<=0||len<=limit)cc.classList.remove('over');}
  }
}
function truncField(inp){
  return inp&&inp.maxLength>0&&inp.closest&&inp.closest('.field')?inp:null;
}
document.addEventListener('paste',e=>{
  const inp=truncField(e.target); if(!inp)return;
  const text=(e.clipboardData&&e.clipboardData.getData('text'))||'';
  if(!text)return;
  const sel=(inp.selectionEnd||0)-(inp.selectionStart||0);
  if(String(inp.value||'').length-sel+text.length>inp.maxLength)
    setTimeout(()=>warnTruncated(inp),0);
},true);
document.addEventListener('beforeinput',e=>{
  const inp=truncField(e.target); if(!inp)return;
  if(e.inputType==='insertFromPaste')return; /* paste wala raasta upar hai */
  const add=e.data?e.data.length:0;
  if(!add)return;
  const sel=(inp.selectionEnd||0)-(inp.selectionStart||0);
  if(String(inp.value||'').length-sel+add>inp.maxLength)warnTruncated(inp);
},true);
document.addEventListener('change',e=>{ const i=e.target;
  if(i&&i.closest&&i.closest('.field'))syncCharCounts(i.closest('.field')); },true);
document.addEventListener('input',e=>{
  const i=e.target; if(!i||!i.dataset)return;
  if(i.closest&&i.closest('.field'))syncCharCounts(i.closest('.field'));
  /* Lamba pata/note chhota karte hi kata-chetaavni note + laal
     counter saaf — pehle 18/300 par bhi laal chipka rehta tha. */
  /* Lamba pata/note chhota karte hi kata-note saaf; bypass par note
     asal haal bole (syncTruncNote) */
  if(i.closest&&i.closest('.field'))syncTruncNote(i);
  if(!i.dataset.v)return;
  if((i.dataset.v==='phone'||i.dataset.v==='login')&&!(i.closest&&i.closest('#setForm'))){
    const raw=i.value;
    if(!raw.includes('@')){
      const n=normalizePhone(raw);
      if(n&&(raw.replace(/[^0-9]/g,'').length>10))i.value=n;
      else if(i.dataset.v==='phone')i.value=raw.replace(/[^0-9+ ]/g,'').slice(0,16);
    }
  }
  if(i.dataset.v==='pin')i.value=i.value.replace(/[^0-9]/g,'').slice(0,6);
  if(i.classList.contains('bad'))markField(i);
  /* Round 14 — aakhri galat khana sahi hote hi "Laal nishan" wala laal
     toast turant hate; khane hare aur toast laal ek saath na rahe.
     Sirf wahi toast hat-ta hai, dusre error toast bane rehte hain. */
  const scope=i.closest('form')||document;
  if(!scope.querySelector('.inp.bad'))
    document.querySelectorAll('.toast.field-err-toast').forEach(t=>t.remove());
});
/* ================= ACCOUNTS ================= */
function userByEmail(em){ return (DB.users||[]).find(u=>u.email.toLowerCase()===String(em).trim().toLowerCase()); }
function userByLogin(x){ x=String(x||'').trim(); const digits=normalizePhone(x);
  return userByEmail(x)||((digits&&!x.includes('@'))?(DB.users||[]).find(u=>normalizePhone(u.phone)===digits):null); }
function signIn(u){ DB.session={id:u.id,name:u.name,email:u.email,phone:u.phone,address:u.address||'',city:u.city||'',pin:u.pin||''}; save(); }
function currentUser(){ return DB.session?(DB.users||[]).find(u=>u.id===DB.session.id)||DB.session:null; }
const AUTO_PH={name:'Full name',email:'Email address',phone:'10-digit mobile number',
  pin:'6-digit pincode',city:'Your city',pass:'Password'};
const FIELD_MAX={name:60,city:60,address:300};
function authField(label,name,type,rule,val,ph,hint){
  if(!ph){ ph=AUTO_PH[rule]||'';
    if(name==='pass2')ph='Repeat password';
    if(name==='oldpass')ph='Current password';
    if(name==='pass'&&rule==='any')ph='Your password'; }
  const reqMark=OPTIONAL[rule]?'':' <span class="req" aria-hidden="true">*</span>';
  if(!hint&&rule==='email')hint='Order updates and your invoice come to this email.';
  if(!hint&&rule==='phone')hint='10-digit mobile — +91 chalega, hum hata denge. Delivery updates isi number par aayenge.';
  const inp=`<input class="inp${type==='password'?' has-eye':''}" name="${name}" type="${type}" data-v="${rule}" data-label="${label}" value="${esc(val||'')}" placeholder="${esc(ph||'')}" ${FIELD_MAX[rule]?'maxlength="'+FIELD_MAX[rule]+'"':''} ${rule==='phone'?'inputmode="tel" autocomplete="tel"':''} ${rule==='pin'?'inputmode="numeric"':''} ${rule==='email'?'autocomplete="email"':''} ${type==='password'?'autocomplete="'+(name==='oldpass'?'current-password':'new-password')+'"':''}>`;
  /* Password khane par aankh button har jagah — account page par ye
     gayab tha, login/signup par tha. Naap CSS me 44x44 pakka hai. */
  const body=type==='password'
    ?`<div class="ifield"><span class="ico">${ic('lock',18)}</span>${inp}<button type="button" class="eye" data-act="eye" aria-label="Show password">${ic('eye',18)}</button></div>`
    :inp;
  return `<div class="field"><label>${label}${reqMark}</label>
    ${body}
    ${hint?`<small class="hint">${esc(hint)}</small>`:''}</div>`;
}
function iField(label,name,type,rule,icon,ph,hint,eye,val){
  const reqMark=OPTIONAL[rule]?'':' <span class="req" aria-hidden="true">*</span>';
  if(!hint&&rule==='email')hint='Order updates and your invoice come to this email.';
  if(!hint&&rule==='phone')hint='10-digit mobile — +91 chalega, hum hata denge.';
  return `<div class="field"><label for="f_${name}">${label}${reqMark}</label><div class="ifield">
    <span class="ico">${ic(icon,18)}</span>
    <input class="inp${eye?' has-eye':''}" id="f_${name}" name="${name}" type="${type}" data-v="${rule}" data-label="${label}"
      placeholder="${esc(ph||'')}" value="${esc(val||'')}" ${FIELD_MAX[rule]?'maxlength="'+FIELD_MAX[rule]+'"':''} ${rule==='phone'?'inputmode="numeric"':''} ${type==='password'?'autocomplete="'+(name==='pass'&&rule==='any'?'current-password':'new-password')+'"':''}>
    ${eye?`<button type="button" class="eye" data-act="eye" aria-label="Show password">${ic('eye',18)}</button>`:''}
    </div>${hint?`<small class="hint">${esc(hint)}</small>`:''}</div>`;
}
function authShell(kind,card){
  const login=kind==='login';
  const trust=login?[['truck','Free Pan-India<br>Delivery'],['leaf','7-Day Healthy<br>Plant Guarantee'],['gift','Exclusive<br>Member Offers']]
                   :[['leaf','Premium<br>Plant Collection'],['heart','Loved by<br>Plant Parents'],['star','Sustainable<br>& Eco-Friendly']];
  const ben=login?[['gift','Your cart is safe','Pick up where you left off'],['shield','Secure & easy checkout','Shop with confidence'],['leaf','Exclusive plant deals','Only for our members']]
                 :[['gift','Exclusive member deals','Get special offers and early access'],['heart','Save your favourites','Keep track of plants you love'],['truck','Faster checkout','A smoother shopping experience'],['shield','Secure & private','Your data is always protected']];
  return header()+`<section class="auth ${login?'li':'su'}">
    <img class="auth-deco bl" src="${src(login?'img:auth_leaf_a':'img:auth_leaf_b')}" alt="" aria-hidden="true">
    ${login?`<img class="auth-deco r" src="${src('img:auth_pot')}" alt="" aria-hidden="true">`:`<img class="auth-deco tr" src="${src('img:auth_note')}" alt="" aria-hidden="true">`}
    ${login?'':`<div class="auth-sign" aria-hidden="true">Good<br>Plants<br>Brighter<br>Days ♡</div>`}
    <div class="wrap">${backBar('Back','#/')}
    <div class="auth-grid">
      <div class="auth-top">
        <div>${login?`<span class="auth-script">Plants<br>&nbsp;Make<br>&nbsp;&nbsp;Better Days <span class="h">♡</span></span>`:`<p class="auth-quote">“A Greener Tomorrow Starts with You”</p>`}</div>
        <div class="auth-trust">${trust.map(t=>`<div><span class="cc">${ic(t[0],22)}</span><span>${t[1]}</span></div>`).join('')}</div>
      </div>
      <aside class="auth-side">
        <span class="lf">${ic('leaf',30)}</span>
        <h2>${login?'Welcome Back':'Join Green Ocean'}</h2>
        <p>${login?'Sign in to continue your plant journey.<br>Your basket is saved and waiting for you.':'Create your account and start your green journey.'}</p>
        ${ben.map(b=>`<div class="auth-ben"><span class="cc">${ic(b[0],22)}</span><span><b>${b[1]}</b><small>${b[2]}</small></span></div>`).join('')}
      </aside>
      <div class="auth-card">${card}</div>
    </div></div></section>`+footer();
}
let AUTH_TAB='pw';
/* Login/signup/forgot/OTP/admin fail hone par error screen par saaf dikhe —
   sirf gayab hone wala toast kaafi nahi. */
function formErr(formId,msg){
  const f=document.getElementById(formId); if(!f){toast(msg,true);return;}
  let box=f.querySelector('.form-err-box');
  if(!box){box=document.createElement('div');box.className='form-err-box';box.setAttribute('role','alert');f.prepend(box);}
  box.textContent=msg; box.scrollIntoView({block:'center',behavior:'smooth'});
  /* Error aate hi purana safal toast turant saaf (OTP "Code sent") */
  if(typeof clearSuccessToasts==='function')clearSuccessToasts();
  /* Round 8 — ek hi error do jagah nahi: form box hi kaafi hai,
     wahi shabd toast me dohrane se heading bhi dhakta tha. */
}
/* Naya submit purana error saaf kare — khali form bhejने par purana error
   chipka nahi rehna chahiye. */
function clearFormErr(form){
  const f=typeof form==='string'?document.getElementById(form):form;
  if(!f)return;
  const box=f.querySelector('.form-err-box'); if(box)box.textContent='';
}
function viewLogin(){
  const next=DB.afterLogin||'';
  const card=`<h1>${next==='checkout'?'Sign in to place your order':next==='loyalty'?'Sign in to see your loyalty stamps':'Sign in to your account'}</h1>
    <p class="sub">${next==='loyalty'
      ?'Loyalty stamp dekhne ke liye sign in karo — har complete order par 1 stamp, 5 stamp par FREE surprise gift. Stamp Account page par dikhenge.'
      :'Enter your details to continue'}</p>
    ${next==='loyalty'?'':`<p class="hinglish-help" style="margin:0 0 10px">${ic('gift',13)} Loyalty stamp dekhne ke liye sign in karo — 5 stamp par FREE surprise gift milta hai.</p>`}
    <div class="auth-tabs" role="tablist">
      <button type="button" role="tab" class="${AUTH_TAB==='pw'?'on':''}" data-act="authTab" data-tab="pw">Email / Mobile</button>
      <button type="button" role="tab" class="${AUTH_TAB==='otp'?'on':''}" data-act="authTab" data-tab="otp">Passwordless (OTP)</button></div>
    ${AUTH_TAB==='pw'?`<form id="liForm" novalidate><div class="form-err-box" role="alert"></div>
      ${iField('Email or Mobile number','email','text','login','mail','Email or mobile number')}
      ${iField('Password','pass','password','any','lock','Your password','',true)}
      <div class="auth-row"><label><input type="checkbox" name="remember" checked> Remember me</label>
        <a href="#/login" class="auth-link" data-act="forgot">Forgot password?</a></div>
      <div class="cf-turnstile" id="ts-login"></div>
      <button type="submit" class="btn btn-primary btn-block btn-lg">Sign in ${ic('arrow',16)}</button></form>`:
     `<form id="otpForm" novalidate><div class="form-err-box" role="alert"></div>
      ${!OTP_SENT_EMAIL?iField('Email address','email','email','email','mail','Email address','Isi email par 6-digit code aayega — password ki zaroorat nahi.'):
        `<p style="margin:0 0 10px;font-size:13.5px;color:var(--muted)">Code sent to <b>${esc(OTP_SENT_EMAIL)}</b>. <a href="#" data-act="otpChangeEmail" style="color:var(--green-700);font-weight:600">Change email</a></p>
         ${iField('6-digit code','token','text','code','lock','6-digit code','Email me aaya 6-digit code yahan likho. Code na mile to spam folder bhi dekho.')}`}
      <div class="cf-turnstile" id="ts-otp"></div>
      <button class="btn btn-primary btn-block btn-lg" style="margin-top:2px">${OTP_SENT_EMAIL?'Verify & sign in':'Send code'} ${ic('arrow',16)}</button></form>`}
    <div class="auth-or">OR</div>
    <button type="button" class="auth-alt" data-act="socialLogin" data-p="Google">${ic('google',18)} Continue with Google</button>
    <p class="auth-foot">New to Green Ocean? <a href="#/signup">Create a new account</a></p>`;
  return authShell('login',card);
}
function viewSignup(){
  const card=`<h1>Create your account</h1>
    <p class="sub">One account for orders, wishlist and faster checkout.</p>
    <form id="suForm" novalidate><div class="form-err-box" role="alert"></div>
      ${iField('Full name','name','text','name','user','Full name')}
      ${iField('Email','email','email','email','mail','Email address')}
      ${iField('Mobile number','phone','tel','phone','phone','10-digit mobile number',"We'll send order updates on this number")}
      ${iField('Password','pass','password','pass','lock','Create password','At least 8 characters with a mix of letters and numbers',true)}
      ${iField('Confirm password','pass2','password','any','lock','Repeat password','',true)}
      <div class="field"><label style="display:flex;gap:9px;align-items:flex-start;font-weight:500;color:var(--ink);font-size:13px;cursor:pointer">
        <input type="checkbox" name="agree" data-v="agree" data-label="Agreement" style="margin-top:2px;width:16px;height:16px;flex:none">
        <span>I agree to the <a href="#/page/terms" style="color:var(--green-700);font-weight:600;text-decoration:underline">Terms &amp; Conditions</a> and
        <a href="#/page/privacy" style="color:var(--green-700);font-weight:600;text-decoration:underline">Privacy Policy</a></span></label></div>
      <div class="cf-turnstile" id="ts-signup"></div>
    <button type="submit" class="btn btn-primary btn-block btn-lg">Create account ${ic('arrow',16)}</button>
    </form>
    <p class="auth-foot">Already have an account? <a href="#/login">Sign in</a></p>`;
  return authShell('signup',card);
}
