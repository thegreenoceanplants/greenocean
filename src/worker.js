/**
 * Green Ocean — Cloudflare Worker
 * Serves the website from /public and a small API under /api/*.
 *
 * Bindings (see wrangler.jsonc):
 *   DATA   KV namespace   — store data, orders, messages, subscribers, reviews
 *   MAIL   send_email     — emails the shop owner (Cloudflare Email Routing)
 *   ASSETS static assets  — the website files
 * Secrets (Cloudflare → Worker → Settings → Variables and Secrets):
 *   ADMIN_PASSWORD         required to change anything from the admin panel
 *   BREVO_API_KEY          optional — sends thank-you emails/newsletters to customers
 *   SUPABASE_SERVICE_ROLE_KEY optional — enables Admin listing/block/unblock/delete of Supabase Auth
 *                          users, and guest-order auto-account (a guest order creates a Supabase
 *                          account for the customer's email and emails them a random password;
 *                          needs BREVO_API_KEY too, otherwise the step is skipped quietly)
 *   TURNSTILE_SECRET_KEY   optional — when set, COD checkout must pass Turnstile; until then COD
 *                          orders are flagged "pending confirmation" for the owner to verify
 *   RAZORPAY_WEBHOOK_SECRET optional — enables POST /api/webhooks/razorpay (order recovery)
 *   CASHFREE_WEBHOOK_SECRET optional — enables POST /api/webhooks/cashfree (falls back to CASHFREE_SECRET_KEY)
 * Loyalty: 1 stamp per completed order (online = paid, COD = delivered) on the
 *   customer's account; admin-set stamps unlock a free surprise gift (admin-set
 *   product, name never shown to the customer). See the loyalty section below.
 * Auto refund: cancelling/refunding a paid Razorpay/Cashfree order from the
 *   admin panel sends the refund through the gateway API (full by default,
 *   admin may reduce it; never more than was paid; idempotent). Refund
 *   status updates arrive on the same webhooks — subscribe the Razorpay
 *   webhook to refund.created / refund.processed / refund.failed and the
 *   Cashfree webhook to the refund status event. See the auto-refund section.
 * Variables:
 *   OWNER_EMAIL            where order / contact emails go (must be verified in Email Routing)
 *   FROM_EMAIL             sender address on your domain, e.g. website@greenocean.co.in
 *   STORE_NAME, SUPPORT_EMAIL
 */
import { EmailMessage } from "cloudflare:email";

const MAX_STORE_BYTES = 20 * 1024 * 1024;
const MAX_MEDIA_JSON_BYTES = 9 * 1024 * 1024;
const MAX_MEDIA_BYTES = 6 * 1024 * 1024;
// Same public Supabase project details used by the storefront. No service-role key is required.
// The Worker verifies a customer's access token against Supabase before marking an account Registered.
const SUPABASE_URL = "https://kkuxyrwklyszargqfgzw.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtrdXh5cndrbHlzemFyZ3FmZ3p3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAwNjg5MDMsImV4cCI6MjEwNTY0NDkwM30.mgUkIgAU51nTgua8TxDmJ8gOwXOQQ4acDLpv1diQGYY";
/* Indian mobile normaliser: +91 / 91 / 0 / 0091 prefix hata kar sahi
   10-digit number, warna '' — galat number server par kabhi save nahi. */
/* Customer ko dikhne wale order items — server wali asal keemat ke saath,
   taaki Thanks screen/WhatsApp sandesh phone ki badli hui keemat na dikhaye.
   Loyalty gift ka asal naam kabhi bahar nahi jata, sirf "Surprise gift". */
function publicOrderItems(items) {
  return (items || []).map((i) => i.loyaltyReward
    ? { id: "loyalty-surprise", name: "Surprise gift", price: 0, qty: 1, loyaltyReward: true }
    : { id: i.id, name: i.name, price: Number(i.price) || 0, qty: Number(i.qty) || 1 });
}
function normalizePhone(v) {
  let d = String(v || "").replace(/[^0-9]/g, "");
  if (d.length === 14 && d.startsWith("0091")) d = d.slice(4);
  else if (d.length === 13 && d.startsWith("091")) d = d.slice(3);
  else if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9][0-9]{9}$/.test(d) ? d : "";
}
/* Round 13 — pata/sheher/gift-note ki majboot jaanch (client jaisi hi,
   server aakhri faisla): sirf-ank pata, ek hi akshar/shabd dohraaya
   kachra, sirf-number sheher, aur <script> jaisi cheez save hi na ho.
   Asal pata kabhi na ruke: Devanagari, hyphen/slash/comma, chhota asal
   pata ("Near Temple, Baliapur"), chhota sheher (Goa/Leh) sab chale. */
/* Round 15 — pate me sheher ek hi baar (client validation.js jaisa hi niyam). */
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
const hasScriptyText = (v) => /[<>]/.test(String(v || "")) || /javascript\s*:/i.test(String(v || ""));
function junkPlaceText(t, minLetters) {
  const s = String(t || "").trim();
  const letters = s.match(/\p{L}/gu) || [];
  if (letters.length < (minLetters || 4)) return true;
  if (new Set(letters.map((c) => c.toLowerCase())).size < 2) return true;
  if (/(.)\1{5,}/u.test(s.replace(/\s+/g, ""))) return true;
  const tokens = s.toLowerCase().split(/[^\p{L}\p{M}0-9]+/u).filter(Boolean);
  if (tokens.length >= 4) {
    const freq = {}; tokens.forEach((w) => freq[w] = (freq[w] || 0) + 1);
    if (Math.max(...Object.values(freq)) >= Math.ceil(tokens.length * 0.8)) return true;
  }
  return false;
}
const RULES = {
  name: (v) => /^[\p{L}][\p{L}\p{M} .'-]{1,59}$/u.test(String(v || "").trim()),
  email: (v) => /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(String(v || "").trim()),
  phone: (v) => !!normalizePhone(v),
  pin: (v) => /^[1-9][0-9]{5}$/.test(String(v || "").trim()),
  text: (v, min = 3, max = 4000) => { const s = String(v || "").trim(); return s.length >= min && s.length <= max; },
  address: (v) => { const s = String(v || "").trim();
    return s.length >= 10 && s.length <= 300 && !hasScriptyText(s) && !junkPlaceText(s); },
  city: (v) => { const s = String(v || "").trim();
    return /^[\p{L}][\p{L}\p{M} .-]{1,59}$/u.test(s) && !hasScriptyText(s) && !junkPlaceText(s, 2); },
  note: (v) => !hasScriptyText(v),
};
/* Asal Indian pincode list (server jaanch) — 18839 asal pincode,
   India Post khula dataset (MIT) se, halki encode ki hui. Koi bahar ki
   API nahi, isliye API band hone par bhi order jaanch chalegi. */
const PIN_RANGES_ENC = "NU9M11r1hTQa911T2212Zra33w11M1411M91T2410If0j0112241x222030-52x3091U20Pf080a1L2712r130S11A30x30201041U202441Cf02330l0322010291010e3m3103361b0z20zs17680q0Ar127204311w2020S20E34GP30j32290Z12B6112_2141Li0k2b1124070K174440h040b0Hq022-23w36Z21Yl01010Z23222212O24Xo3g0L2220q0Sr14120222032E228421j0AU30z324b3360z20z3042Y21224130P2041Z23w31z30y30z33121014Q291b12F25y609811Wb0D6270961l1610It12111c0K22101218t0P14_24_213a2020K21133a39y25Gc2159h15U15-211a1043I221140V2a3411K2w1z2220d615z22x35c0R50k510D20zs0j3I2fQr6d0L2450V22x30Xl1ee12w29HW24_251020V2cT21y30z39Gf4f51022z205046233030YR734011111311104050a070302080t3MQac41O21x3pG20Xl1idy2hO20_o0j613A2020w311b1113103122Zn452101030111aw22x30z3b1312P20x301010Jfi101h1036M15e013161015Vq0j21829121f4010123h2234309020D2b2460H251d12H22x31y30Lc032c910113720Q101b22N2c51M20z30z30z30_G261415Ux1180936270101060M16d020Ir020g114c7c0D15e1K20921040QT1110f1j42021M15-r1i09120f5I1271k1-Q4b111412Px12727091A21ys0j520D21728092z24_20Xl01040c2J20j4H22x3360V23Qi520X20z31y30DK6g10O21x302010-201415Kl1S3m1130409040J32Km1-301120508040J121210P5a12101211Ml1I35Mo0R3010Z30d411w1011Ul2Q3bJ3c10Fn2Q35P39O11y32Rig18Nx1091205030I24123020P2712U21y34_21i120p1z29151130101010P10j030103090h01a90T30S31101111D28X20D10L2cz2113Jf719Yx1510V273212O2212Z2111w3130Z20i280305030491012LA8aV2015101021Q211012Y2a11S2520Y211011Y22x3031201213W82B3030f01212141511b120404041j3w32Zo4P36Bo0O371210211010101010121012101210203021304220124059e0151120J10Im010P37G27Y25-20123024EiuB23w32x32x30z30yp0A3412zc03416T50Q33305271205030301090Zp080Y20ga40x2b21Q2a40Q21121013zc1C61S302f13U1110w311010-24_22Nf0H681bG261013W50Tia6010I682021Qk1W6cy2721FM70T36F23w34_26Ni0j0k0Q20Y211020G201012Z2032Ni5P3120G22x32x3230Z25-20s910K2015n0V70A32Q3210503141205030J13w3175R2020w31y30a112T50j7I50z3033Y2020Ul0L30701214911013503016101610d1M2450P30h01115103037113010d014522260J60j8167210b3I71R3260B31H33H32x3020B304az37-621414F34e01111b1505070f4xp0T35101220103031412050305030413152102014_211010-241111Ji4_20111030-20f2R3111T111010-21y3040201030101411Sb2B62x3036221260FK90T30305031403050N17Y22x34_2121Kf0T3110I22y302023V2121-21he572550e030U31i7E24_27Y20Y323016402524Ud0h71f1142111312108012UA72S3420D2940R2c50N22y32w332010_54f0214130413050305030422051i3w31U38g01554521231663017Z11t1Wl915B41201124z12301012T2513V2812Hi0P40w10i7Y25-28X212111X23w34_2132A9210_24_26Rl0T381038V17L20c5_24Oi0T3011I2414111020N23w32x3310CJ3013x30g2J25-2213Y2013-2110Mf9yy144530153041412051M16Vo2Q3861w25-25-25c0N20Pf0T39C25g0xJf0ga1040Jbfa0M50w3831-8551173310112010xu820V2883O54701070148090U4aV23w31101050U2014Z201220Y20j4Xe410B93A6410102085K5113x673020V50j413G518610N20j6F20j2J24822060K57Y20j1K23w32x38_5190U20h029b0Fe085Z82Zz30909530G53w31y3321w64z65y60j410J56x63A65551111R80z3360a010113060y5630V20j41761y83w3510Y23w35-20909b14Gb310Gc020Qx60j510I55-22x3aZ512ah080Cb0j01721C5455129030101013501111Zd3E90j4P801210B9293U52B69-u01140_5849Vb1Kc0j296Je19881Se0j63110Sh5y60D60ja90LY20j810J84w3170V2691S50z3270Z51i01891y84103123O2540Z52x321b1111j030-70918f41a0U7311w6392U511110Z20D601110e2N51z3110_22B63A6330w61i1111094909470Hd36293K532030V24_20H_40jaJ8593R5jc0h0xe01013245780D8b10-85y61y31y31i413106351Tt0918113341051Ee1C6510Y20D60j72011SPe6c540404090404090D10E608090t0904040o040a08090901070909090j0404091804040j044a0Wccw309090901070901070D1090909090t0o1304040404040901020Gk18030409060E209090404090S109040102220904040404020102150y1040y6090909090904040D109040409090X104040U80i09090B2040y609090k0W10a01030204040B209090W2080a170404090Ga5H109090a0s0909040404040X10j0909090404040409040e0206090K504040512040P50909090909040Ce0Z50a0804040904130j0S1041804040E1080909040404040-D40d0409090w204040e040404040404040z10101040j0K50404050301020409040404040909040j0W2030404040401020e0404040404040Jz911533111312l2112310SY112050406010a120w20404090904040j0D1020604040904040404040D102060418090404040N109020241110201070103140402010404041w4090909090C2030305040B20o09090N404030j0L2090Q2040404040404040413130409041s01020422040404040404040S10a1703050909010Wg280x30909090a08090N113031913180404060209040e040404040404040409040N10a08040Rh080z30909040G20z309090909090N10a0P2130404090404040404040413040NI11H30404090L20909090w20404040404040404040404040404040u0i0L20909090909090D109090404090X10y90I3090909090909090o040404040404030504040404040y1220404040404040404040404040D10a080909090404090t090909020104090909090j090404090B2020_81H3040409090504111409010204090j090901020e09040I1090909180904040901070yj3111519Px103010204040404040404040103030402010D1090j02150X109090904040X10a080904040X109090N60404091803140t0-5091204040404040B20j04040904040404090t040409090B20Ol170602040409180S10404040404040404041Rt030102040404040909040402060904040j0a0804040411010j0y1040401020422040404040102090404040o040a0809040w204310909090O10i090201041813040909090j0413090L20-5c3050Nu140c09040404041304040D104040404130404040404090418040501010e04040904040B20a030o09090404040h020202020202050202020205040902020202020y10a08090j0909090OG3l1b10415c191f1813Mf7101011R29Cc212Z2322X24_24_2310-27Y22Jcg201021G2322X28X23Qi112-2931R2310y631021W2c1230111111C21y3p1110B2310SA61y3710501012K21y3211-2c11Af81h1i214112Kw191020R2f12M201521U2514Ac5y67Y2f10109011z2n13i510J193110102010I2523U2v1090A11i7e1I2m111073Z11C6211-22113110T2420Y25-22x34_2610X20H935534J2b125010J211413S2c10R2eR2r1054Y1g12401140201210V12111c101014C26x6713T2f14k110S1f13105312w2fQ2jf1_1s1020e3M1518302020101010A24101021T201423Yy4011_22x33w32111021U22x3211-2210HccT2461T2e51K2510Y22x31y3510118010-e11750P251031T22x32x31y3410Z22F9112-2890N27Y2a60Gl3w3419Q2010x3af0F2n1230901070M17f0AH59W2410191h42211111L1714V51y3m605122W15-241g7040421130O1aZ_7213101f2015zu0z3c81J2910111035G25-2020w31y30c0S21y3610X2f70I2010x311240V22x36Z2310-2410_23-241011-575012O21y331050U2310-2330Y23Qi5-2a5080G23w331041U241010X2621V26Z2117501120J2920T27Y21y321121W261231d0C27e0J21SL40N10W1010101110B30J3140H30F3020G30J30J30J3090J301010E312120C3120E324010B3040D3050D30K30T3212171010Qu0J3120E30K30J3040E3031E30J30B7080A3040E30J3030F304020C30H3040H32x70J303110C301030E303020A30i0Zg0102030O6110U20h03010C3110G30K302120B3140w70M3031C3030E30102021A30I3040F30I3011101010C302011B302071H30202010B305010B305020N10P10q010O202010F302010B303020B30204060-20Ov020F30J3040E30J30203010B301120D30101110Ia030E312250y301040C30J3040E30J3060C3030F30I30a330114030121121102316i0y10i0Vu040Vr0J3011F31201010b0h0E2050R60z3090302021x3030G302010z30302070E3030202010B30202120C30101010B30301010A30K30501040201120101010101030L90J3013101040_20J30N3110F30w309030DE33g0t0Z10101331_2010232020z301010B31W601110202110_2120E31T30z303050V20z3090101020S202020V20804180M20i0Tb03040W20903020C30o0Q204110C302010Fh0z3030431020D3030m0B10G1220E302110E30x10Q10l0102040z303150b0D20e040E30405b2040Qu120E3040E30J3041Aa09010106021W90J3030i0Q20102031C30201010f0U20J30-d0D305041E3040D3210F303210F301080Z20AF2010B3720F3011G302021C305010B30301010B3050D30I321012B3120111010N10O10205032E301010E312010D303030B3040E351030_20204010A311011E304110242381t040Mt0P10P10402050A301020E321010D3010W1020F802010E30J30a0I30211120z3030F303010D303010E3030E312130A312010E3041N3030F34F3040E3020G3041D30J3040E3420C30T3211E30211050w302020E3010102011y313310z302020E30402140_2031E31131110I30I303030C3030E303020D30J3030F30I30K30T30M1080w5010K30H322010MM10402010869050-t0F3030J3214B312310A3021L32B303110C30J303020E3010542213P20107020Yu090111010I21o12021B31202050w303021I20o02121B32G30202010C303014A30304080A302160y331012A301490Z211014B3120K20p03031A3041_60111020C3114A301010F3031G30251011-2710A311040202020421620N9030-206210101110B302210e020Q21201010B304040A3020G3030La0z30902013A3023201030_20101030C303310B30101010R6040KB2j121A1161k101211Dv1304090j3d0H11e0O20V10F10z351210Ef0u0A223322107040G20409160h31032901210253221133312241011102130102280p12050Hj2x315012105013i1i1814043c131413232404091S112691Cl1y3611W284212a0j0k1i510131790m0Kk0z31j060m180901094j411R26h221B249180j04540103a318061248098Qe8101010R2111609090116350b71020p0j3j070M126026404393122021869090xj2x301070261320402120d02417b1h333V259010Gl110w30305680G211413312011813045101670a332A20h111Lj1z3430904810g1L1942108060x2180812366843110a0313220f046QK54_2080b28190904040A1181i090j09090404090101050909090X11202020129090909090z10909090909040409090909090909090909091s0909180909090101261b0d01080909090k0101022w43w3021111040a4j2918110h0909581403090901073i030f3807180914123h0914040909093404090909090g4Lf110w319199j0e040j2i1j39090j020a0501050d051n2h0j190104055152020A26c050904090907010931660j1j5zb620W2190929190909190909090921220H21504090909790j04040414030519090909096w115013909090909090909131G20KF13211310Vu2x311782213983102233404020131040a140349540503220503110m0e0918c6022a09020k0a2Q11_g61055d0y2182a0I2182j4i3111120w1h5131a0X1247504084Z1242i0j0P1010761060j1107410Na1y302129h0j010768720a093851091324255444240418491305a909196Pj4_20j01111101110204090M1010h710301021Z1lh5j0y1e50HK5412171010101311711612Pt1807h30e041d0103410h050157150f010a190J10Jo030Q3130k0j0g1304050107514j1j1j052j090K29a0351070201097b090Ag590Q26g2G208813412a102934909d74t7S1042j92036a330e0Z20Dd6Z2181921070a1908190908411101533302010204522102090445041j120521110103015601270O10404040824040404521324070Jg5-21l210g020b1l0k08511i09090902061R50B11i660b19280404393SWnc131711161310141f1u131310X50wp0z3ce0Erb102014172020a07015Et0109q60c3SR6b161116Jx1a2g30Q1010b098b11397K118530l0W14941f181010401050b3b0K362060U504031w963j1ap060p09hEr2721g143110h011z117a40Hri2060b5101111G1212641s3040514010604050r185Q50Hf71117111022Kx1724102210I208pb090o1Jm5-21862k32d0706033i4501k9010T11y30981fe2L118L170m06310_G2810811314L201030Suc16102011f020B115011102cT23125N110i0b033718010g09020Dk279M2aVr45l13e0M10107ss068Np3601011101017241220n020v1xs5-217j61r0l0228ul010b0x12731310e151Mk011311e13C2gPr36b11s1J16Z2095d0KP2010111326Ux13191e4060305020g0r09x112508010l0dgm032KK8p101y11c2g151120201518Gu2x35-20Xl2h013K211080Pr2x3be0F2342V2d40N2211Oi0z31M13K1710W26Z29W24_20Lca11S2aV22x31y31y31y31M11M11M111560y12B6010y361130R2830T24_21C601160V29E14J1720V27Y25-2820U2430X2240Y22Jc410x61z30y30z35-20z31y31y33w30z30z3010x3hO24_2dS24_23w38X23w3711Z5011w3610X26Vo2x3514Ur1y35-23w32x31y33w3440W22x33w33w39W24_24_2010x32x33w31y34D90b7M22x3711V22x33A619e12C271750e0-19W25C_4pG21ysb10S2he0A2iM212316Y80N12L1i2061C25I10R44_23w3340X23w3320101190K2670Ti040e0I5060R231110X237m12r0y101220Y201521Z20y64_2010x31101010122121M2312Y22B60801aK2bU21C681119J29b0K20101010603020c0y20A30y3010861h20f050g020i4_27A94_2i1l60C11b4Nc040AcbU2j6050h1M11Q48F10a618m2L11y33K111020T1050v01820B171330w1bU2010L17Y24J11M1c1490l1M13w31y32M10M10abt020I137010101012s2L1160F10N17H10M13w31M1tc073K11M11y32x31y31y33w3341E11M10z3210_27Y2712U2212101360P202011V21M181130z103023V206120_85I11M11M11M1cT23x30y31M1270D1013-21G911018E1012F1652R2340X209860G2013-2k90B23YG21y3n10G26Z26B91M14J1260E1110K1ez13K10z3fd0C2i11f4W13w38F1110K1310I17G12x31y3021x3aU24-229214L2410Z2eR23w3bU24LfbC16H1b21y13q2R3095Q21M1bd0o5R4121a1r220I11X10Y57Y241df0w2212xU1C119b0C101217S21y3120_2140x66I132129f090L96Z2d2020111512j0K16Vo6Z2210_26101a1340102790Xzqd21O26x12Z49e0103020i040K436090D1230309184511062718275229275e365e09090Xb3V591310l020P527271EJ1b175220A25e2N5816a0I58303038b1r71321421143631030ab20107050DI28b2N5610114011Q596010121020c18271-I1dS23Ic71010i36546d36277209273627180909097c5e181t0Oa5e2N58307kf0L45454275e3636g30Vcd5232E23g210L5b40T5ng542105a9a2010411069207091854a9810501012718110636090xD1c1ry8fU5810D18Zg1121012Ac27bi6115042105a30101040OX101010121111f210f36211409a30582412Ybli0X15e2h01110ybl8h60446gdc20d7d27c7092XE181011Cf5ekd05170b0Cgc105310Sbd51927aj36b1110408456d91210431227c511b0Bc710CcD1101021911093Gdf22T8b602083B5c213638111076115043131431a1CG3t14101011T1013g55265W4c22S573177c2303093302458bb11xF4w31Z1YRadS24j2F291540K201226Kl4f4856320M13g283911270G151011V2915P2373R2186P2130Gc3ga8eb0y1gP2490553e1196103420102022e016a412F209331YI71i11d112i4041s091909090a060E15-20i01A14030x101454P2311h4154iVd1i19c1c1210802060h7Yr3g047811415I119110JS73g0141111z211092258515T12Zo2h79410U1941Qr2h017125310a010G114340NoeR24_201140351410G2095E3011111040y2010Ri1i193y2w1y24Xo0j2701291944015302020i7Yr2213010203140102520VX32h6939hd0j1i28011206cH11a01210N2110w38Li380728610621072131051802010b1919473-1510Y2115Em82371j1q1q283901211914013c11520e050a3326012102350401840307030103051975012202190J1280_2210T211051Bc640U2612V23EN6o40Gu27g212111613033261268355b1313Lr319Vuc402b2010x10a0h01c419c20706010B1p11207132101020z1114wm01h16706141a1Gt2fb1h103112i213d19o1240h62091Op2a01r1ah21010163267Zr1aa17141114s017Ps0bf8011X1312304e10801013Qq9-uj47201032106011I1b2c4261111040M114910Lo17e14B271110Ur330wv5402051517d112412682033Ms1a01b2031Cu18920231131-181160Or1de1110152110b22310yt594401d10202210N1b102110K246b1441-nfp1Zt18d6d101021h014IRa01t16Y13f9172080k0x4i103522141119403e12Gj2x35d869w8263b4503323109270922130yj0i01dB50l2471055305174113526-i080e3E244770i621511h101041S91162168Te0201422R211412Ef2571111213630k6173d29D93121010U22l1i22a9111401325Uc17462A20Q90l02044faM10Wr612129131y21131f1021m2213610Qg074511644H10j58592y30Jx12x357010Qr2x34344510Hr0R11I14418352Brb1511K2e34q180D1090So210_2b11Rr940R231146301c1c80Fq02112201020Q10a0909090N10j0201030C20s0j091M10D10a09090X10B20T309080E10i0U3090z33-20101f11DK13671312Rb91360c091S148140404194402012H141022B11111034102210101426Cmg19Nx1325X56z6012Ni279111bf01cg0hm20G218310y11In05418L227540L2221By178c2020f2Dkb8b80DW5640U2183S241aHl6By19W2d61Kr26612a0107h1042Jz1187w141010Bn9431080HX4c10V5bQo17g1113yr4N90Ro27510151010d0V1216501296_12Zo22011m0y10B427f2150w2c4020zi012zv011102112_80-o01e1gx26Z2610X23Uld13121a7141O19W20zR16101611Ux1811Y53w33Ul5-237bFo513xy12x3m1ax22l0LQ50z3q3eE11d1205220Q2r5920d0E18Hf4Dy1e1dG518np0An27hQb8Li014x6670R2040491g108aZg8zy185052J2011646e12Y17s0_14149322l1Ek1a21031201015p0E1a1020j0w21C65yN20971059x2448Or03b4b42l0D1199Pu4_r825P24_2541236fUn12344";
const PIN_ALPHA = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_";
let PIN_SET = null;
function isRealPin(pin) {
  pin = String(pin || "").trim();
  if (!/^[1-9][0-9]{5}$/.test(pin)) return false;
  if (!PIN_SET) {
    PIN_SET = new Set();
    const read = (s, i) => { let v = 0, sh = 0; while (true) { const c = PIN_ALPHA.indexOf(s[i++]); v |= (c & 31) << sh; if (!(c & 32)) return [v, i]; sh += 5; } };
    let i = 0, lastEnd = 99999;
    while (i < PIN_RANGES_ENC.length) {
      let gap, len; [gap, i] = read(PIN_RANGES_ENC, i); [len, i] = read(PIN_RANGES_ENC, i);
      const start = lastEnd + 1 + gap;
      for (let p = start; p <= start + len; p++) PIN_SET.add(String(p));
      lastEnd = start + len;
    }
  }
  return PIN_SET.has(pin);
}
/* Saaf wajah ke saath error — graahak ko pata chale kya theek karna hai */
function placeError(d) {
  /* Sirf India ke pincode par delivery — server par bhi pakki jaanch,
     screen bypass karke videshi pincode ghusaya to order yahi rukega
     (payment se pehle computeCartPricing bhi yahi bulata hai). */
  if (!d || !RULES.pin(d.pin))
    return "Enter a valid pincode.";
  /* Sirf real pincode: farzi 6-digit (999999) server par hi ruke,
     payment se pehle (computeCartPricing yahi bulata hai). */
  if (!isRealPin(d.pin))
    return "This pincode does not exist. Enter a valid pincode.";
  if (hasScriptyText(d && d.address)) return "Pata me < > wale nishan nahi chalenge — saada pata likho, jaise 12, MG Road, Dhanbad.";
  if (d && String(d.address || "").trim().length >= 10 && junkPlaceText(d.address))
    return "Sahi pata likho — ghar number ke saath gali/area ka naam aksharon me likho. Sirf number wala ya ek hi akshar dohraaya pata nahi chalega.";
  if (hasScriptyText(d && d.city)) return "Sheher ke naam me < > wale nishan nahi chalenge — saada naam likho.";
  if (d && String(d.city || "").trim() && !RULES.city(d.city))
    return "Sahi sheher ka naam likho — aksharon me, jaise Dhanbad. Sirf number wala ya ek hi akshar dohraaya naam nahi chalega.";
  if (hasScriptyText(d && d.note)) return "Gift note me < > wale nishan nahi chalenge — saada sandesh likho.";
  return "";
}

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra } });
const bad = (msg, status = 400) => json({ ok: false, error: msg }, status);

function safeEqual(a, b) {
  a = String(a || ""); b = String(b || "");
  if (!a || !b || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
const isAdmin = (req, env) => !!env.ADMIN_PASSWORD && safeEqual(req.headers.get("x-admin-key"), env.ADMIN_PASSWORD);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const todayIST = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

/* ---------- structured logging + API timeout (25 Dec production fix) ----------
   Har zaroori ghatna ek JSON line me console.log — Cloudflare
   observability me dikhega. Secret/password/token/key wale khane
   kabhi log nahi hote, lambi value kat jati hai. */
const LOG_SECRET_KEY = /secret|password|passwd|token|api[-_]?key|authorization|auth|credential|signature/i;
function logEvent(event, fields) {
  try {
    const out = { at: new Date().toISOString(), event: String(event || "event").slice(0, 60) };
    for (const [k, v] of Object.entries(fields || {})) {
      if (LOG_SECRET_KEY.test(k)) continue;
      if (v == null) continue;
      out[k] = typeof v === "string" ? v.slice(0, 200)
        : (typeof v === "number" || typeof v === "boolean") ? v
        : String(v).slice(0, 200);
    }
    console.log(JSON.stringify(out));
  } catch (e) {}
}
/* Bahar ki har API call par samay-seema: jawab na aaye to 9 second me
   saaf error, graahak latka nahi rahega. Timeout par AbortError aata
   hai — bulane wale hisse pehle se try/catch me hain. */
const API_TIMEOUT_MS = 9000;
async function fetchWithTimeout(url, opts, ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms || API_TIMEOUT_MS);
  try {
    return await fetch(url, { ...(opts || {}), signal: ctrl.signal });
  } catch (e) {
    let host = "";
    try { host = new URL(String(url)).host; } catch (x) {}
    logEvent("api_call_failed", { host, timeout: !!(e && e.name === "AbortError") });
    throw e;
  } finally { clearTimeout(t); }
}

/* ---------- roz ka backup (25 Dec production fix) ----------
   Poora KV data (store, order, customer, sab) roz ek baar
   backup:YYYY-MM-DD key me copy hota hai; aakhri 14 din ke backup
   rehte hain, purane apne aap hat jate hain. Photo ki asal file
   (media:) backup me nahi jati — sirf unki id list jati hai, kyunki
   photo KV me alag surakshit rehti hai aur backup halka rehta hai.
   Restore sirf admin (x-admin-key) kar sakta hai, aur restore se
   pehle maujooda data ka ek suraksha snapshot bhi ban jata hai. */
const BACKUP_KEEP_DAYS = 14;
const backupKeyFor = (date) => "backup:" + date;
async function listAllKeys(env, prefix) {
  const names = []; let cursor;
  do {
    const l = await env.DATA.list({ ...(prefix ? { prefix } : {}), limit: 1000, ...(cursor ? { cursor } : {}) });
    for (const k of l.keys) names.push(k.name);
    if (l.list_complete) break;
    cursor = l.cursor;
  } while (cursor);
  return names;
}
async function makeBackup(env, label) {
  const names = await listAllKeys(env);
  const data = {}, mediaIds = [];
  for (const name of names) {
    if (name.startsWith("backup:")) continue;
    if (name.startsWith("media:")) { mediaIds.push(name.slice(6)); continue; }
    if (name.startsWith("rl:")) continue; /* rate-limit ka kachra backup me nahi */
    const v = await env.DATA.get(name);
    if (v != null) data[name] = v;
  }
  const bundle = { createdAt: new Date().toISOString(), label: label || "daily",
    keyCount: Object.keys(data).length, mediaIds, data };
  const key = backupKeyFor(label && /^\d{4}-\d{2}-\d{2}$/.test(label) ? label : todayIST());
  await env.DATA.put(key, JSON.stringify(bundle));
  /* purane backup seemit rakho — aakhri 14 din wale hi rahein */
  const backups = (await listAllKeys(env, "backup:"))
    .filter((k) => /^backup:\d{4}-\d{2}-\d{2}$/.test(k)).sort();
  for (const old of backups.slice(0, Math.max(0, backups.length - BACKUP_KEEP_DAYS)))
    await env.DATA.delete(old);
  logEvent("backup_done", { key, keys: bundle.keyCount, media: mediaIds.length });
  return { key, keyCount: bundle.keyCount, mediaCount: mediaIds.length, createdAt: bundle.createdAt };
}
async function restoreBackup(env, date) {
  const raw = await env.DATA.get(backupKeyFor(date));
  if (!raw) return { ok: false, error: "Us tareekh ka backup nahi mila." };
  let bundle; try { bundle = JSON.parse(raw); } catch (e) { return { ok: false, error: "Backup file kharab hai — restore nahi hua." }; }
  if (!bundle || typeof bundle.data !== "object" || !bundle.data.store)
    return { ok: false, error: "Backup adhura hai — restore nahi hua, maujooda data waisa hi hai." };
  /* restore se pehle maujooda data ka suraksha snapshot */
  const snapKey = "backup:pre-restore-" + new Date().toISOString().replace(/[:.]/g, "-");
  const names = await listAllKeys(env);
  const cur = {};
  for (const name of names) {
    if (name.startsWith("backup:") || name.startsWith("media:") || name.startsWith("rl:")) continue;
    const v = await env.DATA.get(name); if (v != null) cur[name] = v;
  }
  await env.DATA.put(snapKey, JSON.stringify({ createdAt: new Date().toISOString(),
    label: "pre-restore", keyCount: Object.keys(cur).length, mediaIds: [], data: cur }));
  let restored = 0;
  for (const [k, v] of Object.entries(bundle.data)) {
    if (k.startsWith("backup:") || k.startsWith("media:")) continue;
    await env.DATA.put(k, String(v)); restored++;
  }
  logEvent("backup_restored", { date, keys: restored });
  return { ok: true, restored, snapshot: snapKey };
}


async function supabaseUserFromRequest(req) {
  const auth = String(req.headers.get("authorization") || "");
  const m = auth.match(/^Bearer\s+(.+)$/i); if (!m) return null;
  try {
    const r = await fetchWithTimeout(SUPABASE_URL + "/auth/v1/user", { headers: { apikey: SUPABASE_ANON_KEY, authorization: "Bearer " + m[1] } });
    if (!r.ok) return null;
    const u = await r.json(); const email = String(u && u.email || "").trim().toLowerCase();
    if (!u || !u.id || !RULES.email(email)) return null;
    const meta = u.user_metadata || {};
    return { id: String(u.id), email, name: String(meta.name || meta.full_name || email.split("@")[0]).slice(0, 80), phone: normalizePhone(meta.phone || u.phone || ""), provider: String((u.app_metadata && u.app_metadata.provider) || "email") };
  } catch (e) { return null; }
}
async function rememberRegisteredAccount(env, user) {
  if (!user || !RULES.email(user.email)) return null;
  const key = "account:" + user.email; const now = new Date().toISOString();
  const old = (await env.DATA.get(key, "json")) || {};
  const account = { ...old, id: user.id, email: user.email, name: user.name || old.name || "", phone: normalizePhone(user.phone) || normalizePhone(old.phone) || "", provider: user.provider || old.provider || "email", registered: true, firstSeenAt: old.firstSeenAt || now, lastSeenAt: now };
  await env.DATA.put(key, JSON.stringify(account)); return account;
}

/* ---------- account wishlist ----------
   A signed-in customer's wishlist lives in KV under their own Supabase user
   id ("wishlist:<user-id>"), so it follows them to any phone/browser. The
   key is built ONLY from the verified session (supabaseUserFromRequest) —
   never from anything the browser sends — so nobody can read or change
   another customer's list. Guests keep their list in their own browser;
   on sign-in the browser list is merged into the account list (duplicates
   removed) and the merged list is saved back. Only real product ids from
   the published store are kept, at most WISHLIST_MAX of them. */
const WISHLIST_MAX = 200;
const wishlistKey = (userId) => "wishlist:" + String(userId || "");
/* Clean a client-sent list: must be an array of at most WISHLIST_MAX short
   strings; duplicates collapse, ids that are not real products in the
   published store are dropped (a deleted product must not wedge sync
   forever). Returns null when the shape itself is invalid. */
function cleanWishlistIds(input, store) {
  if (!Array.isArray(input) || input.length > WISHLIST_MAX) return null;
  const real = new Set(((store && store.products) || []).filter((p) => p && p.active !== false).map((p) => String(p.id)));
  const out = [], seen = new Set();
  for (const raw of input) {
    if (typeof raw !== "string") return null;
    const id = raw.trim();
    if (!id || id.length > 64 || seen.has(id) || !real.has(id)) continue;
    seen.add(id); out.push(id);
  }
  return out;
}
async function readAccountWishlist(env, userId, store) {
  const saved = await env.DATA.get(wishlistKey(userId), "json");
  const items = saved && Array.isArray(saved.items) ? saved.items : [];
  /* Re-clean on read too: products deleted since the save drop out here. */
  return cleanWishlistIds(items.slice(0, WISHLIST_MAX), store) || [];
}
async function saveAccountWishlist(env, userId, items) {
  await env.DATA.put(wishlistKey(userId), JSON.stringify({ items, updatedAt: new Date().toISOString() }));
  return items;
}

/* ---------- loyalty stamps & surprise-gift reward ----------
   One stamp per completed order: online orders earn it when the payment is
   confirmed (order creation), COD orders when marked Delivered. Stamps live
   on the customer's account, keyed by the account email ("loyalty:<email>")
   — the same identity orders/mine uses, and the one guest orders join via
   the auto-account — so a guest's stamps are waiting when they sign in.
   After `stampsPerReward` stamps (admin-set, default 5) a reward unlocks:
   the admin-chosen product goes free with a later order. The customer is
   NEVER told which item it is — every customer surface (account card,
   checkout, emails, invoice, tracking, API replies) only says "Surprise
   gift". The real item name exists only in the admin-only loyalty settings,
   the admin order view (order item `giftName`, stripped from every customer
   reply) and the owner email, so packing cannot go wrong. The browser can
   only send `loyaltyReward: true`; the item and its ₹0 price are chosen
   here, the reward must belong to the verified signed-in account whose
   email matches the order, and it can be spent exactly once.
   Settings live in their own KV record, never in the published store, so
   the reward item cannot leak through /api/store or be wiped by a publish. */
const LOYALTY_SURPRISE_MSG = "Surprise gift! Your order comes with a free surprise — it could be a plant or plant food.";
/* Reward ready nahi hai to shabd aise hon ki gift stamp poore hone par
   milega — 3/5 stamp par "is order ke saath gift" ulta padta tha. */
const loyaltySurpriseMsg = (ready, per) => ready
  ? LOYALTY_SURPRISE_MSG
  : `${per} stamp poore hone par surprise gift milega — plant ya plant food, kuch bhi ho sakta hai.`;
const loyaltyKey = (email) => "loyalty:" + String(email || "").trim().toLowerCase();
async function loyaltySettings(env) {
  const s = (await env.DATA.get("loyalty:settings", "json")) || {};
  const n = parseInt(s.stampsPerReward, 10);
  return { stampsPerReward: Number.isFinite(n) ? Math.max(1, Math.min(50, n)) : 5,
    rewardProductId: String(s.rewardProductId || ""), updatedAt: s.updatedAt || "" };
}
async function loyaltyRecord(env, email, name = "") {
  email = String(email || "").trim().toLowerCase();
  const rec = (await env.DATA.get(loyaltyKey(email), "json")) || {};
  return { email, name: String(name || rec.name || "").slice(0, 80),
    pending: Array.isArray(rec.pending) ? rec.pending.map(String) : [],
    rewards: Array.isArray(rec.rewards) ? rec.rewards : [],
    stamped: (rec.stamped && typeof rec.stamped === "object") ? rec.stamped : {},
    log: Array.isArray(rec.log) ? rec.log : [],
    createdAt: rec.createdAt || new Date().toISOString(), updatedAt: rec.updatedAt || "" };
}
async function loyaltySave(env, rec) {
  rec.updatedAt = new Date().toISOString();
  await env.DATA.put(loyaltyKey(rec.email), JSON.stringify(rec));
  return rec;
}
function loyaltyLog(rec, entry) {
  rec.log.push({ id: crypto.randomUUID(), at: new Date().toISOString(), ...entry });
  if (rec.log.length > 200) rec.log = rec.log.slice(-200);
}
const loyaltyReadyRewards = (rec) => rec.rewards.filter((r) => r && r.status === "ready");
/* Turn full stamp cards into ready rewards. `pending` holds one entry per
   stamp on the current card (the order id, or "admin" for a manual stamp),
   so stamps === pending.length always, and each reward remembers exactly
   which stamps built it — that is what lets a later cancel/refund unwind
   precisely. Returns the rewards created by this call. */
function loyaltyConvert(rec, settings) {
  const created = [];
  while (rec.pending.length >= settings.stampsPerReward) {
    const fromOrders = rec.pending.splice(0, settings.stampsPerReward);
    const reward = { id: "LR-" + randomCode(8), status: "ready", earnedAt: new Date().toISOString(),
      fromOrders, usedOrderId: "", usedAt: "", itemId: "", itemName: "", flag: "" };
    rec.rewards.push(reward); created.push(reward);
    loyaltyLog(rec, { type: "reward-earned", rewardId: reward.id, delta: 0, actor: "system",
      reason: `${settings.stampsPerReward} stamps completed` });
  }
  return created;
}
/* Customer-safe view: counts and the surprise message only — never the item. */
function loyaltyCustomerView(rec, settings) {
  const stamps = rec.pending.length;
  const ready = loyaltyReadyRewards(rec).length;
  return { stamps, stampsPerReward: settings.stampsPerReward,
    remaining: Math.max(0, settings.stampsPerReward - stamps),
    rewardsReady: ready,
    rewardsUsed: rec.rewards.filter((r) => r && r.status === "used").length,
    message: loyaltySurpriseMsg(ready > 0, settings.stampsPerReward) };
}
/* Stamp / reward emails go through the same Brevo path as every other
   customer email. A missing key or a Brevo failure must never block the
   order, the stamp or the reward, so this never throws. The item name is
   deliberately absent — the surprise is the point. */
async function loyaltyEmail(env, { email, name, kind, view, origin }) {
  try {
    if (!RULES.email(email)) return { sent: false };
    const first = esc(String(name || email.split("@")[0]).trim().split(" ")[0] || "friend");
    const accountLink = origin ? `<p style="margin:16px 0 0"><a href="${esc(origin)}/#/account" style="display:inline-block;background:#0F4632;color:#fff;text-decoration:none;padding:10px 14px;border-radius:8px">See my loyalty card</a></p>` : "";
    const giftBox = `<div style="background:#EFF6F1;border:1px solid #CFE3D6;border-radius:10px;padding:16px;margin:16px 0"><p style="font-size:15px;line-height:1.65;margin:0"><b>🎁 ${esc(view.message || loyaltySurpriseMsg(kind === "reward", view.stampsPerReward || 5))}</b></p></div>`;
    if (kind === "reward") {
      const many = view.rewardsReady > 1 ? ` You now have ${view.rewardsReady} surprise gifts ready in your account.` : "";
      return await mailCustomer(env, { to: email, name, subject: "Your free surprise gift is ready 🎁",
        html: shell("Your surprise gift is ready! 🎁",
          `<p style="font-size:15px;line-height:1.65">Hello ${first}, congratulations — your loyalty card is complete with ${view.stampsPerReward} stamps, so a free surprise gift has been unlocked in your Green Ocean account.${many}</p>${giftBox}
           <p style="font-size:15px;line-height:1.65"><b>How to claim it:</b> sign in, add anything you like to your basket, and at checkout tick <b>“Add my free surprise gift”</b> in the order summary. Your surprise will be added to that order completely free.</p>
           <p style="font-size:14px;line-height:1.65;color:#44554B">The reward stays safely in your account until you use it, and each reward can be used once. Thank you for growing with Green Ocean 🌿</p>${accountLink}`, env) });
    }
    return await mailCustomer(env, { to: email, name,
      subject: `You earned a loyalty stamp 🌿 ${view.stamps} of ${view.stampsPerReward}`,
      html: shell("You earned a loyalty stamp! 🌿",
        `<p style="font-size:15px;line-height:1.65">Hello ${first}, thank you for shopping with Green Ocean. You have earned a loyalty stamp — you now have <b>${view.stamps} of ${view.stampsPerReward} stamps</b>.</p>
         <p style="font-size:15px;line-height:1.65">${view.remaining === 1 ? "Just <b>1 more order</b>" : `<b>${view.remaining} more orders</b>`} and your free surprise gift unlocks.</p>${giftBox}
         <p style="font-size:14px;line-height:1.65;color:#44554B">Every completed order earns one stamp, automatically, on your Green Ocean account.</p>${accountLink}`, env) });
  } catch (e) { return { sent: false }; }
}
/* Add stamps (order or admin), convert full cards, save, then email once:
   the reward email when a reward unlocked, otherwise the stamp email.
   Email is best-effort and happens after the save, so it can never undo
   or block the stamp. */
async function loyaltyAddStamps(env, rec, settings, entries, { origin = "", email = true } = {}) {
  for (const e of entries) {
    rec.pending.push(e.ref);
    loyaltyLog(rec, { type: "stamp", delta: 1, orderId: e.orderId || "", actor: e.actor || "system", reason: e.reason || "" });
  }
  const created = loyaltyConvert(rec, settings);
  await loyaltySave(env, rec);
  if (email && entries.length)
    await loyaltyEmail(env, { email: rec.email, name: rec.name, kind: created.length ? "reward" : "stamp",
      view: loyaltyCustomerView(rec, settings), origin });
  return created;
}
/* Give the stamp for one order, exactly once. Re-marking Delivered, status
   going back and forth, or a webhook replay can never stamp twice; a stamp
   reversed by a cancel/refund can be given again if the order is reopened. */
async function loyaltyGiveOrderStamp(env, order, origin = "") {
  const email = String(order && order.email || "").trim().toLowerCase();
  if (!RULES.email(email) || !order.id) return { changed: false };
  const rec = await loyaltyRecord(env, email, order.name);
  if (rec.stamped[order.id] === "active") return { changed: false, rec };
  rec.stamped[order.id] = "active";
  const settings = await loyaltySettings(env);
  const created = await loyaltyAddStamps(env, rec, settings,
    [{ ref: String(order.id), orderId: String(order.id), actor: "system",
       reason: order.pay === "COD" ? "COD order delivered" : "Online order paid" }], { origin });
  return { changed: true, rec, created };
}
/* Take one order's stamp back (cancel / refund). If that stamp helped build
   a reward that is still unused, the reward is withdrawn and the other
   stamps return to the card; if the gift already went out, the reward is
   flagged for the admin instead of pretending it can be clawed back. */
async function loyaltyReverseOrderStamp(env, order, reason, origin = "") {
  const email = String(order && order.email || "").trim().toLowerCase();
  if (!RULES.email(email) || !order.id) return { changed: false };
  const rec = await loyaltyRecord(env, email, order.name);
  if (rec.stamped[order.id] !== "active") return { changed: false, rec };
  rec.stamped[order.id] = "reversed";
  const idx = rec.pending.indexOf(String(order.id));
  let created = [];
  if (idx >= 0) {
    rec.pending.splice(idx, 1);
    loyaltyLog(rec, { type: "stamp-reversed", delta: -1, orderId: String(order.id), actor: "system", reason });
  } else {
    const reward = rec.rewards.find((r) => r && Array.isArray(r.fromOrders) && r.fromOrders.includes(String(order.id)) && r.status !== "revoked");
    if (reward && reward.status === "ready") {
      reward.status = "revoked"; reward.revokedAt = new Date().toISOString();
      reward.flag = `Withdrawn: stamp from order ${order.id} was reversed (${reason}) before the reward was used.`;
      const restored = reward.fromOrders.filter((x) => x !== String(order.id));
      rec.pending = [...restored, ...rec.pending];
      loyaltyLog(rec, { type: "reward-revoked", delta: -1, orderId: String(order.id), rewardId: reward.id, actor: "system", reason });
      const settings = await loyaltySettings(env);
      created = loyaltyConvert(rec, settings); // only if the threshold dropped meanwhile
      await loyaltySave(env, rec);
      if (created.length)
        await loyaltyEmail(env, { email: rec.email, name: rec.name, kind: "reward",
          view: loyaltyCustomerView(rec, settings), origin });
      return { changed: true, rec, created };
    }
    if (reward && reward.status === "used") {
      reward.flag = `Stamp from order ${order.id} was reversed (${reason}) after this reward was already used in order ${reward.usedOrderId}. The gift has gone out — no automatic action taken.`;
      loyaltyLog(rec, { type: "stamp-reversed-after-reward-used", delta: -1, orderId: String(order.id), rewardId: reward.id, actor: "system", reason });
    } else {
      loyaltyLog(rec, { type: "stamp-reversed", delta: -1, orderId: String(order.id), actor: "system", reason });
    }
  }
  await loyaltySave(env, rec);
  return { changed: true, rec, created };
}
/* Single idempotent sync used by every order path (creation, admin status
   change, customer cancel, refund approval, COD auto-cancel): eligible
   orders hold exactly one stamp, ineligible ones hold none. */
async function loyaltySyncOrder(env, order, origin = "") {
  try {
    if (!order || !order.id) return;
    const eligible = order.status !== "Cancelled" && order.refundStatus !== "Approved" &&
      (order.pay !== "COD" || order.status === "Delivered");
    if (eligible) await loyaltyGiveOrderStamp(env, order, origin);
    else await loyaltyReverseOrderStamp(env, order,
      order.status === "Cancelled" ? "Order cancelled" : "Refund approved", origin);
  } catch (e) { /* loyalty must never break an order */ }
}
/* A reward spent on an order that is then cancelled returns to the account,
   ready to use again; reopening that order spends it again (or flags the
   order for the admin if it was spent elsewhere meanwhile). */
async function loyaltyRestoreRewardForOrder(env, order) {
  try {
    if (!order || !order.loyaltyRewardId) return;
    const rec = await loyaltyRecord(env, order.email, order.name);
    const reward = rec.rewards.find((r) => r && r.id === order.loyaltyRewardId);
    if (!reward || reward.status !== "used" || reward.usedOrderId !== order.id) return;
    reward.status = "ready"; reward.usedOrderId = ""; reward.usedAt = "";
    reward.itemId = ""; reward.itemName = "";
    loyaltyLog(rec, { type: "reward-restored", delta: 0, orderId: String(order.id), rewardId: reward.id,
      actor: "system", reason: "Order cancelled — reward returned to account" });
    await loyaltySave(env, rec);
  } catch (e) {}
}
async function loyaltyReconsumeRewardForOrder(env, order) {
  try {
    if (!order || !order.loyaltyRewardId) return;
    const rec = await loyaltyRecord(env, order.email, order.name);
    const reward = rec.rewards.find((r) => r && r.id === order.loyaltyRewardId);
    if (!reward) return;
    const gift = (order.items || []).find((i) => i && i.loyaltyReward);
    if (reward.status === "ready") {
      reward.status = "used"; reward.usedOrderId = String(order.id); reward.usedAt = new Date().toISOString();
      reward.itemId = gift ? String(gift.id) : ""; reward.itemName = gift ? String(gift.giftName || "") : "";
      loyaltyLog(rec, { type: "reward-used", delta: 0, orderId: String(order.id), rewardId: reward.id,
        actor: "system", reason: "Order reopened — reward spent again" });
      await loyaltySave(env, rec);
    } else if (!(reward.status === "used" && reward.usedOrderId === order.id)) {
      reward.flag = `Order ${order.id} was reopened with a loyalty gift, but this reward is now ${reward.status}${reward.usedOrderId ? " (order " + reward.usedOrderId + ")" : ""}. Please check packing for order ${order.id}.`;
      order.adminNote = ((order.adminNote || "") + ` Loyalty: reward ${reward.id} could not be re-spent on reopen — check the gift in this order.`).trim().slice(0, 800);
      await loyaltySave(env, rec);
    }
  } catch (e) {}
}
/* Checkout gate, checked before any payment is taken and again when the
   order is recorded: the account must hold a ready reward and the
   admin-chosen gift must exist and be in stock (counting the same product
   already in the basket). The browser never names the item or its price. */
async function loyaltyCheckRedemption(env, email, store, cartItems) {
  const unavailable = "Your loyalty surprise gift cannot be added right now. Your reward stays safe in your account — please place the order without it, or contact us and we will help.";
  const settings = await loyaltySettings(env);
  const rec = await loyaltyRecord(env, email);
  const reward = loyaltyReadyRewards(rec)[0];
  if (!reward) return { error: "No loyalty reward is ready on this account yet." };
  if (!settings.rewardProductId) return { error: unavailable };
  const product = ((store && store.products) || []).find((x) => String(x.id) === settings.rewardProductId);
  if (!product) return { error: unavailable };
  const inCart = (cartItems || []).filter((i) => String(i.id) === String(product.id))
    .reduce((n, i) => n + Math.max(1, Math.min(99, parseInt(i.qty, 10) || 1)), 0);
  if (Number(product.stock || 0) < inCart + 1) return { error: unavailable };
  return { rec, reward, product, settings };
}
async function loyaltyConsumeReward(env, rec, reward, orderId, product) {
  reward.status = "used"; reward.usedOrderId = String(orderId); reward.usedAt = new Date().toISOString();
  reward.itemId = String(product.id); reward.itemName = String(product.name || "");
  loyaltyLog(rec, { type: "reward-used", delta: 0, orderId: String(orderId), rewardId: reward.id,
    actor: "system", reason: "Surprise gift added to order" });
  await loyaltySave(env, rec);
}
/* The real gift name rides on the order item as `giftName` for admin packing
   only; strip it from anything a customer can receive. */
function stripGiftNames(order) {
  if (!order || !Array.isArray(order.items)) return order;
  return { ...order, items: order.items.map((i) => { const { giftName, ...rest } = i || {}; return rest; }) };
}

/* ---------- guest-order auto-account ----------
   A guest order creates a Supabase account for the customer's email so the
   order is never "lost": they can sign in later and see every order, even
   if they forget the order ID. The random password is returned ONLY to the
   caller for the confirmation email — it is never stored, logged, or put in
   any API response. Without SUPABASE_SERVICE_ROLE_KEY (or without
   BREVO_API_KEY to deliver the password) the step is skipped quietly and
   the order still goes through exactly as before. */
function strongPassword(len = 16) {
  const sets = ["ABCDEFGHJKMNPQRSTUVWXYZ", "abcdefghjkmnpqrstuvwxyz", "23456789", "!@#$%*?"];
  const all = sets.join("");
  const pick = (set) => { const b = new Uint8Array(1); crypto.getRandomValues(b); return set[b[0] % set.length]; };
  const chars = sets.map(pick); // one of each kind, guaranteed
  while (chars.length < len) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) { const b = new Uint8Array(1); crypto.getRandomValues(b); const j = b[0] % (i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join("");
}
async function supabaseFindUserByEmail(env, email) {
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  const headers = { apikey: key, authorization: `Bearer ${key}` };
  for (let page = 1; page <= 10; page++) {
    const r = await fetchWithTimeout(`${SUPABASE_URL}/auth/v1/admin/users?page=${page}&per_page=200`, { headers });
    if (!r.ok) return { error: true };
    const data = await r.json();
    const users = Array.isArray(data) ? data : (Array.isArray(data.users) ? data.users : []);
    const hit = users.find((u) => String(u.email || "").trim().toLowerCase() === email);
    if (hit) return { user: hit };
    if (users.length < 200) break;
  }
  return { user: null };
}
async function ensureGuestAccount(env, { email, name, phone, address }) {
  email = String(email || "").trim().toLowerCase();
  if (!RULES.email(email)) return { state: "skipped", reason: "bad-email" };
  if (!env.SUPABASE_SERVICE_ROLE_KEY) return { state: "skipped", reason: "no-service-key" };
  if (!env.BREVO_API_KEY) return { state: "skipped", reason: "no-brevo-key" }; // password could never reach the customer
  try {
    const marker = "autoacct:" + email;
    const known = await env.DATA.get("account:" + email, "json");
    if (known && known.registered) return { state: "existing", userId: String(known.id || "") };
    if (await env.DATA.get(marker)) return { state: "existing", userId: "" };
    const found = await supabaseFindUserByEmail(env, email);
    if (found.error) return { state: "failed", reason: "supabase-unreachable" };
    if (found.user) {
      const meta = found.user.user_metadata || {};
      await rememberRegisteredAccount(env, { id: String(found.user.id), email,
        name: String(meta.name || meta.full_name || name || ""), phone: normalizePhone(meta.phone || phone || ""),
        provider: String((found.user.app_metadata && found.user.app_metadata.provider) || "email") });
      await env.DATA.put(marker, "1");
      return { state: "existing", userId: String(found.user.id) };
    }
    const password = strongPassword();
    const key = env.SUPABASE_SERVICE_ROLE_KEY;
    const r = await fetchWithTimeout(`${SUPABASE_URL}/auth/v1/admin/users`, {
      method: "POST",
      headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ email, password, email_confirm: true,
        user_metadata: { name: String(name || "").slice(0, 80), phone: normalizePhone(phone), auto_created: true } }),
    });
    if (!r.ok) {
      const txt = await r.text().catch(() => "");
      if (r.status === 422 || /already|exists|registered/i.test(txt)) {
        await env.DATA.put(marker, "1");
        return { state: "existing", userId: "" };
      }
      return { state: "failed", reason: "create-failed-" + r.status };
    }
    const user = await r.json();
    const userId = String(user && user.id || "");
    // Profile row so the account page shows name/phone/address right away.
    // Best effort only — the account works without it.
    try {
      await fetchWithTimeout(`${SUPABASE_URL}/rest/v1/profiles`, {
        method: "POST",
        headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json", prefer: "resolution=merge-duplicates" },
        body: JSON.stringify({ id: userId, name: String(name || "").slice(0, 80), email,
          phone: normalizePhone(phone), address: String(address || "").slice(0, 300) }),
      });
    } catch (e) {}
    await rememberRegisteredAccount(env, { id: userId, email, name, phone, provider: "email" });
    await env.DATA.put(marker, "1");
    return { state: "created", userId, password };
  } catch (e) { return { state: "failed", reason: "exception" }; }
}

async function readJSON(req, limit = 200000) {
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > limit) throw new Error("too big");
  const text = await req.text();
  if (text.length > limit) throw new Error("too big");
  return JSON.parse(text || "{}");
}
/* The old seed shipped a secret 20%-off coupon in the public JS, so anyone
   could read and use it. That exact seed row (and the inactive seed WELCOME
   row) is dropped from stored data on every read, so it stops working at
   once. A coupon the owner created or edited (different id/value/min/
   display) never matches and is never touched. */
function isSeedSecretCoupon(c) {
  if (!c) return false;
  const code = String(c.code || "").toUpperCase();
  if (code === "PLANT20") return String(c.id) === "k2" && c.type === "percent" && Number(c.value) === 20 && Number(c.min) === 999 && !c.homePromo;
  if (code === "WELCOME") return String(c.id) === "k4" && c.type === "percent" && Number(c.value) === 15 && Number(c.min) === 399 && !c.active && !c.homePromo;
  return false;
}
/* 25 Dec 2026 — ek-baari daam badlav: har product ke daam (aur MRP)
   me ₹59 delivery jod do, delivery FREE. Nishan settings me lagta hai,
   isliye dobara kabhi nahi judega. Purane order isse bilkul nahi badalte
   (order apna hisaab alag rakhta hai). */
async function migrateDeliveryIntoPrice(env, s) {
  if (!s || !Array.isArray(s.products) || !s.products.length) return s;
  s.settings = (s.settings && typeof s.settings === "object") ? s.settings : {};
  if (s.settings.priceDelivery59Applied) return s;
  for (const p of s.products) {
    if (!p) continue;
    const price = Number(p.price);
    if (Number.isFinite(price) && price > 0) p.price = price + 59;
    const mrp = Number(p.mrp);
    if (Number.isFinite(mrp) && mrp > 0) p.mrp = mrp + 59;
  }
  s.settings.priceDelivery59Applied = true;
  s.settings.freeShipAbove = 0; s.settings.shipFee = 0;
  try { await saveStore(env, scrubStoreData(s)); } catch (e) { /* agli baar fir koshish hogi */ }
  logEvent("price_delivery59_migrated", { products: s.products.length });
  return s;
}
async function getStore(env) {
  let s = (await env.DATA.get("store", "json")) || null;
  if (s) s = await migrateDeliveryIntoPrice(env, s);
  if (s && Array.isArray(s.coupons)) s.coupons = s.coupons.filter((c) => !isSeedSecretCoupon(c));
  /* Scrub on every read, not just on display: order pricing, coupon minimums
     and contact details must use the corrected values even before the owner
     next publishes from Admin (which then persists the corrections). */
  return s ? scrubStoreData(s) : s;
}

async function saveStore(env, store, origin = "") {
  if (!store || !Array.isArray(store.products)) return null;
  store.updatedAt = new Date().toISOString();
  await env.DATA.put("store", JSON.stringify(store));
  await env.DATA.put("ver", store.updatedAt);
  if (origin && typeof caches !== "undefined") {
    try { await caches.default.delete(new Request(origin + "/api/version")); } catch (e) {}
  }
  return store.updatedAt;
}
async function logInventory(env, { productId, productName, before, after, reason, ref = "", actor = "system" }) {
  const at = new Date().toISOString();
  const entry = { id: crypto.randomUUID(), productId, productName, before: Number(before || 0), after: Number(after || 0),
    delta: Number(after || 0) - Number(before || 0), reason: String(reason || "Stock update").slice(0, 140), ref: String(ref || "").slice(0, 80), actor, at, date: todayIST() };
  await env.DATA.put(`invlog:${at}:${entry.id}`, JSON.stringify(entry));
  return entry;
}
async function findOrder(env, id) {
  const idx = await env.DATA.get("orderid:" + id);
  if (idx) { const order = await env.DATA.get(idx, "json"); if (order) return { key: idx, order }; }
  const l = await env.DATA.list({ prefix: "order:", limit: 1000 });
  for (const k of l.keys) {
    if (k.name.endsWith(":" + id)) { const order = await env.DATA.get(k.name, "json"); if (order) return { key: k.name, order }; }
  }
  return null;
}

const firstOrderOnly = (c) => !!(c && (c.firstOrderOnly || String(c.code || "").toUpperCase() === "FREESHIP"));
async function hasPriorOrder(env, email) {
  email = String(email || "").trim().toLowerCase();
  if (!email) return false;
  const marker = "ordered:" + email;
  if (await env.DATA.get(marker)) return true;
  let cursor;
  do {
    const l = await env.DATA.list({ prefix: "order:", limit: 1000, ...(cursor ? { cursor } : {}) });
    for (const k of l.keys) {
      const order = await env.DATA.get(k.name, "json");
      if (order && String(order.email || "").trim().toLowerCase() === email) {
        await env.DATA.put(marker, "1");
        return true;
      }
    }
    if (l.list_complete) break;
    cursor = l.cursor;
  } while (cursor);
  return false;
}
function pushOrderEvent(order, status, note = "") {
  order.events = Array.isArray(order.events) ? order.events : [];
  order.events.push({ status, note: String(note || "").slice(0, 180), at: new Date().toISOString() });
  if (order.events.length > 40) order.events = order.events.slice(-40);
}
/* Ek hi product ki duplicate lines jod do — warna stock/return ki jaanch
   har line par alag hokar kul quantity se zyada nikal jata tha. */
function mergeItemLines(list) {
  const byId = new Map();
  for (const it of (Array.isArray(list) ? list : [])) {
    const id = String((it && it.id) || "");
    if (!byId.has(id)) byId.set(id, { ...it });
    else byId.get(id).qty = (Number(byId.get(id).qty) || 0) + (Number(it.qty) || 0);
  }
  return [...byId.values()];
}
function orderItemsAmount(order, reqItems) {
  const wanted = mergeItemLines(reqItems);
  let total = 0;
  const items = [];
  for (const w of wanted) {
    const oi = (order.items || []).find((i) => String(i.id) === String(w.id) && !i.loyaltyReward);
    if (!oi) continue;
    const qty = Math.max(1, Math.min(Number(oi.qty || 1), parseInt(w.qty, 10) || 1));
    items.push({ id: oi.id, name: oi.name, qty, price: Number(oi.price || 0) });
    total += Number(oi.price || 0) * qty;
  }
  return { items, total: Math.min(total, Number(order.total || total)) };
}

/* ---------- managed admin media ---------- */
function mediaPathId(v) {
  try { const u = new URL(String(v || ""), "https://local.invalid"); const m = u.pathname.match(/^\/media\/([A-Za-z0-9-]+)$/); return m ? m[1] : ""; } catch { return ""; }
}
function collectManagedMedia(value, out = new Set()) {
  if (typeof value === "string") { const id = mediaPathId(value); if (id) out.add(id); return out; }
  if (Array.isArray(value)) { for (const x of value) collectManagedMedia(x, out); return out; }
  if (value && typeof value === "object") for (const x of Object.values(value)) collectManagedMedia(x, out);
  return out;
}
function decodeDataUrl(dataUrl) {
  const m = String(dataUrl || "").match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=\r\n]+)$/i);
  if (!m) throw new Error("Unsupported image format");
  const bin = atob(m[2].replace(/\s+/g, ""));
  if (bin.length > MAX_MEDIA_BYTES) throw new Error("Image is too large");
  const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  /* Ghoshit type par bharosa nahi — asal bytes bhi wahi image hon */
  const type = m[1].toLowerCase();
  const magicOk =
    (type === "image/png" && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) ||
    (type === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) ||
    (type === "image/gif" && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) ||
    (type === "image/webp" && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50);
  if (!magicOk) throw new Error("Unsupported image format");
  return { bytes, type };
}
async function serveManagedMedia(env, id) {
  const key = "media:" + id;
  const got = await env.DATA.getWithMetadata(key, "arrayBuffer");
  if (!got || !got.value) return new Response("Not found", { status: 404 });
  const type = (got.metadata && got.metadata.contentType) || "application/octet-stream";
  return new Response(got.value, { headers: { "content-type": type, "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
}
async function deleteUnreferencedOldMedia(env, oldStore, newStore) {
  const oldRefs = collectManagedMedia(oldStore), newRefs = collectManagedMedia(newStore);
  const jobs = []; for (const id of oldRefs) if (!newRefs.has(id)) jobs.push(env.DATA.delete("media:" + id));
  if (jobs.length) await Promise.all(jobs);
}

/* ---------- security helpers ---------- */
const CSP = [
  "default-src 'self'",
  // No inline scripts anywhere (analytics + image fallback + invoice print
  // are external files), so script-src carries no 'unsafe-inline' and inline
  // event handlers are refused outright. 'unsafe-eval' stays ONLY because the
  // Razorpay/Cashfree/Turnstile SDKs evaluate code in some browsers — removing
  // it risks breaking live payments, which cannot be re-tested from here.
  // style-src keeps 'unsafe-inline': the app renders hundreds of style=""
  // attributes and the payment modals inject their own <style> elements.
  "script-src 'self' 'unsafe-eval' https://www.googletagmanager.com https://connect.facebook.net https://cdn.jsdelivr.net https://challenges.cloudflare.com https://checkout.razorpay.com https://sdk.cashfree.com",
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://checkout.razorpay.com https://sdk.cashfree.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://cdn.jsdelivr.net https://en.wikipedia.org https://kkuxyrwklyszargqfgzw.supabase.co wss://kkuxyrwklyszargqfgzw.supabase.co https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://connect.facebook.net https://www.facebook.com https://challenges.cloudflare.com https://api.razorpay.com https://checkout.razorpay.com https://lumberjack.razorpay.com https://sdk.cashfree.com https://api.cashfree.com https://payments.cashfree.com",
  // Cashfree modal iframe api.cashfree.com/pg/view/sessions/checkout se
  // aata hai (SDK config checkoutURL) — frame-src me na ho to browser
  // "This content is blocked" dikhata hai aur dialog band bhi nahi hota.
  "frame-src 'self' https://challenges.cloudflare.com https://checkout.razorpay.com https://api.razorpay.com https://sdk.cashfree.com https://api.cashfree.com https://payments.cashfree.com https://www.facebook.com",
  "worker-src 'self' blob: https://cdn.jsdelivr.net",
  "media-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.razorpay.com https://api.razorpay.com https://sdk.cashfree.com https://api.cashfree.com https://payments.cashfree.com",
  "frame-ancestors 'self'",
].join("; ");
function withSecurity(resp) {
  if (!resp) return resp;
  const h = new Headers(resp.headers);
  h.set("content-security-policy", CSP);
  h.set("strict-transport-security", "max-age=31536000; includeSubDomains");
  h.set("x-content-type-options", "nosniff");
  h.set("x-frame-options", "SAMEORIGIN");
  h.set("referrer-policy", "strict-origin-when-cross-origin");
  h.set("permissions-policy", "camera=(), microphone=(), geolocation=()");
  h.set("cross-origin-opener-policy", "same-origin-allow-popups");
  return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers: h });
}
const clientIp = (req) => req.headers.get("cf-connecting-ip") || "local";
function randomCode(len = 8) {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O/1/I/L look-alikes
  const bytes = new Uint8Array(len); crypto.getRandomValues(bytes);
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
}
/* Order ID: GO + financial-year start year (Apr–Mar, IST) + 6 random digits,
   e.g. GO2026482917 for any order from 1 Apr 2026 to 31 Mar 2027. The owner
   reads the financial year straight off the ID for sales tracking. Tracking
   also requires the checkout mobile number and is rate-limited, so the
   6-digit random part cannot be brute-forced. Old GO<date>-<code> ids keep
   working: every lookup is by exact id. */
const fyStartYearIST = () => { const t = todayIST(); const y = +t.slice(0, 4), m = +t.slice(5, 7); return m >= 4 ? y : y - 1; };
function randomDigits(len = 6) {
  let out = "";
  while (out.length < len) {
    const bytes = new Uint8Array(len - out.length); crypto.getRandomValues(bytes);
    for (const b of bytes) { if (b < 250 && out.length < len) out += String(b % 10); } // rejection sampling: no modulo bias
  }
  return out;
}
const newOrderId = () => "GO" + fyStartYearIST() + randomDigits(6);
/* Uniqueness is checked against the orderid: index; on a collision a fresh
   random id is drawn. 1,000,000 ids per financial year, so retries stay rare. */
async function uniqueOrderId(env) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const id = newOrderId();
    if (!(await env.DATA.get("orderid:" + id))) return id;
  }
  throw new Error("Could not allocate a unique order id");
}

/* Admin-content URL hygiene: a stored javascript:/data:text link or image must never reach a browser.
   Round 15 — khana gin kar nahi, niyam se: *Link/*Url/href jaisa har
   khana (bottomPrimaryLink, ctaLink, promoCombosLink, shopLink…)
   ek jaise saaf hoga; *LinkText sirf dikhne wala shabd hai, link nahi.
   Footer ke [naam, link] jode bhi saaf honge. Tab/newline ghusa kar
   "java\tscript:" jaisa chhupaya roop bhi pakda jayega (browser use
   waisa hi padhta hai). Asal link (https, #/shop, wa.me, tel:,
   mailto:) bilkul bane rahenge. */
const LINK_KEYS = new Set(["link", "href", "url", "instagram", "facebook", "youtube", "domain"]);
const IMG_KEYS = new Set(["img", "av", "photo", "image", "logo", "hero"]);
/* Round 16 — khane ka naam jo bhi ho: naam me link/url/href aaye
   (ctaHref, link1, buttonUrl2, primary_link…) to wo link hai.
   *LinkText/*UrlLabel jaisa dikhne-wala shabd link nahi hai. */
const isLinkKey = (key) => LINK_KEYS.has(key) ||
  (/(link|url|href)/i.test(key) && !/(link|url|href)(text|label|title)$/i.test(key));
/* Asal text khane: inme "javascript" shabd vaakya me likha ho to wo
   text hai, link nahi — bilkul bana rahega. */
const TEXT_KEYS = new Set(["name", "sub", "desc", "description", "title", "body", "text",
  "label", "greeting", "address", "store", "tag", "keywords", "q", "a", "hoursText",
  "excerpt", "cta", "badge", "alt", "reason", "note", "adminNote", "city", "state"]);
function dangerousScheme(t) {
  const flat = String(t || "").replace(/[\u0000-\u0020]+/g, "");
  return /^(javascript|vbscript):/i.test(flat) || /^data:text/i.test(flat);
}
function safeStoredUrl(v, isImg) {
  let t = String(v || "").trim();
  if (!t) return t;
  const flat = t.replace(/[\u0000-\u0020]+/g, "");
  if (dangerousScheme(flat)) return isImg ? "" : "#/shop";
  if (isImg && /^data:/i.test(flat) && !/^data:image\/(png|jpeg|jpg|webp|gif);/i.test(flat)) return "";
  if (!isImg && /^data:/i.test(flat)) return "#/shop";
  /* Quote/angle wala "link" asal link nahi hota — attribute tod kar
     onclick ghusane ki koshish public data me kabhi na jaye. */
  if (/["<>`]/.test(t)) return isImg ? "" : "#/shop";
  /* Beech ka space asal link me %20 ban jaye, control akshar hatein. */
  t = t.replace(/[\u0000-\u001f\u007f]/g, "").replace(/ /g, "%20");
  return t;
}
function sanitizeStoreUrls(value, key = "") {
  if (typeof value === "string") {
    if (isLinkKey(key)) return safeStoredUrl(value, false);
    if (IMG_KEYS.has(key) || /(img|image|photo|avatar)$/i.test(key)) return safeStoredUrl(value, true);
    /* Naam anjaan ho tab bhi: poori value hi khatarnak scheme ho
       (javascript:/vbscript:/data:text…) to public JSON me na jaye.
       Text khane me vaakya (space wala) bana rahega — wo shabd hai,
       link nahi. Bina-space wali akeli scheme text bhi nahi hoti. */
    if (dangerousScheme(value) && !(TEXT_KEYS.has(key) && /\s/.test(value.trim())))
      return "#/shop";
    return value;
  }
  if (Array.isArray(value)) {
    /* Footer jaisi [naam, link, …] kataar: dusre hisse se aage jo
       bhi khatarnak scheme ho wo saaf; naam aur asal text bane rahein.
       Hissa 3, 4… bhi (pehle sirf theek-2 wali kataar saaf hoti thi). */
    if (value.length >= 2 && value.every((x) => typeof x === "string") &&
        value.slice(1).some((x) => dangerousScheme(x) || /^(#|https?:|tel:|mailto:)/i.test(x.trim())))
      return value.map((x, i) => i === 0 ? x
        : (dangerousScheme(x) || /^(#|https?:|tel:|mailto:)/i.test(x.trim()) ? safeStoredUrl(x, false) : x));
    return value.map((x) => sanitizeStoreUrls(x, key));
  }
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value))
      out[k] = (key === "media" && typeof v === "string") ? safeStoredUrl(v, true) : sanitizeStoreUrls(v, k);
    return out;
  }
  return value;
}

/* Store as STORED in KV (admin publish). Coupons + hiddenCustomers stay server-side only;
   admin credentials are never stored. The public GET uses publicViewStore() below. */
function publicStore(s) {
  if (!s || typeof s !== "object") return {};
  const out = {};
  for (const k of ["products", "categories", "banners", "coupons", "blogs", "pages", "reviews", "hiddenCustomers"]) if (Array.isArray(s[k])) out[k] = s[k];
  if (s.settings && typeof s.settings === "object") {
    /* Allowlist: settings me galti se koi secret field aa jaye to public
       /api/store par kabhi na jaye. Sirf ye jaane-pehchane khane bahar. */
    const allowed = ["store","domain","email","phone","address","gst","metaTitle","metaDesc","theme","content","chat","media","homeSlides","freeShipAbove","shipFee","priceDelivery59Applied","codEnabled","razorpayEnabled","cashfreeEnabled","orderMode","pinBlocked","pinZones","pinDaysMin","pinDaysMax","stampsPerReward","rewardProductId","tag","currency","instagram","facebook","youtube","whatsapp","social"];
    out.settings = {};
    for (const k of allowed) if (k in s.settings) out.settings[k] = s.settings[k];
  }
  if (out.reviews) out.reviews = out.reviews.filter((r) => r && r.status === "Published");
  const clean = scrubStoreData(sanitizeStoreUrls(out));
  clean.updatedAt = new Date().toISOString();
  return clean;
}
/* Store as SHOWN to the public: no hidden-customer emails, only coupons the owner
   chose to display (homePromo) plus FREESHIP — the first-order free-delivery
   code the site itself advertises everywhere (ticker, chat, product page), so
   the basket/cart/checkout hint can truthfully show only while it is active.
   Every other coupon stays secret and is validated server-side only; the
   FREESHIP row carries no value beyond free delivery and first-order is
   still re-checked by the Worker at validate/order time. */
function publicViewStore(s) {
  if (!s || typeof s !== "object") return null;
  const out = {};
  /* Round 12 — band (inactive) cheez public data me bilkul nahi:
     product/category/banner/blog/page ka naam, keemat, stock, body
     kuch leak na ho. Admin ko poora store /api/admin/store se milta
     hai, isliye admin me band cheez dikhna/badalna bana rehta hai. */
  for (const k of ["products", "categories", "banners", "blogs", "pages"])
    if (Array.isArray(s[k])) out[k] = s[k].filter((x) => x && x.active !== false);
  out.coupons = (Array.isArray(s.coupons) ? s.coupons : [])
    .filter((c) => c && c.active && c.homePromo && String(c.code || "").toUpperCase() !== "FREESHIP")
    .map((c) => ({ id: c.id, code: c.code, type: c.type, value: c.value, min: c.min, active: true, homePromo: !!c.homePromo, firstOrderOnly: firstOrderOnly(c) }));
  out.reviews = (Array.isArray(s.reviews) ? s.reviews : []).filter((r) => r && r.status === "Published");
  if (s.settings && typeof s.settings === "object") {
    const { adminPass, adminEmail, ...rest } = s.settings;
    out.settings = rest;
  }
  out.updatedAt = s.updatedAt || null;
  return scrubStoreData(sanitizeStoreUrls(out));
}

/* Honesty scrub for store data published by older versions: fixes the
   "Panters" spelling, drops demo reviews, removes the invented
   "10,000+ Plant Lovers" claim, aligns free-shipping wording with the real
   rule (₹499 or more), recomputes % OFF badges from price/MRP, and sets each
   product's rating/review-count from real published reviews only. */
const DEMO_REVIEW_IDS = new Set(["r1", "r2", "r3", "r4"]);
function scrubStoreText(s) {
  return s.replace(/Panters/g, "Planters").replace(/panters/g, "planters")
    /* 25 Dec 2026 niyam: delivery daam me shamil, har order par FREE.
       Purane ribbon/banner/FAQ sandesh jahan bhi bache hon, badal do. */
    .replace(/Free Pan-India Delivery on Orders (?:Above|of) (?:\{freeShipAbove\}|₹[\d,]+)(?: or More)?/g, "Free Pan-India Delivery on Every Order")
    .replace(/Use FREESHIP[^\n]*/g, "Free Delivery on Every Order")
    .replace(/Orders of ₹[\d,]+ or more (?:are delivered free|ship free); below that a flat ₹[\d,]+ (?:delivery charge )?applies\./g, "Delivery is free on every order — the delivery cost is already included in the product price.")
    .replace(/Orders of ₹[\d,]+ or more qualify for free standard delivery\. For orders below that value, the current standard delivery charge is ₹[\d,]+ unless an offer or coupon changes it\. The final delivery charge is shown before order confirmation\./g, "Delivery is free on every order — the delivery cost is already included in the product price, so no separate delivery charge is added at checkout.");
}
/* Dummy contact details from very old seed data must never be served to a
   customer. The storefront scrubs again before first paint; this keeps the
   published store itself clean (footer, contact page, invoice, emails). */
const REAL_CONTACT = { phone: "+91 97189 85034", email: "support@greenocean.co.in", address: "Balihari, Dhanbad, Jharkhand 828116" };
const isDummyPhone = (v) => { const d = String(v || "").replace(/[^0-9]/g, ""); return d.endsWith("9876543210") || d.endsWith("1234567890"); };
const isDummyEmail = (v) => /^(care@greenocean\.in|.*@example\.(com|in|org))$/i.test(String(v || "").trim());
const isDummyAddress = (v) => { const t = String(v || "").trim(); return !t || /^green ocean,?\s*india$/i.test(t) || /826004/.test(t); };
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
const DUMMY_PHONE_CORE = "(?:98765[\\s.-]?43210|12345[\\s.-]?67890)";
const DUMMY_PHONE_PREFIX = "(?:\\(\\+91\\)[\\s.-]?|(?:\\+|00)?91[\\s.-]?|\\(0\\)[\\s.-]?|0[\\s.-]?)?";
function scrubDummyText(s) {
  if (typeof s !== "string" || /^data:/i.test(s)) return s; /* photo data URLs are never text */
  return s
    .replace(new RegExp("(wa\\.me\\/)" + DUMMY_PHONE_PREFIX + DUMMY_PHONE_CORE + "(?!\\d)", "gi"), "$1919718985034")
    .replace(new RegExp("([?&]phone=)(?:\\((?:%2B|\\+)91\\)[\\s.-]?|(?:%2B|\\+|00)?91[\\s.-]?|\\(0\\)[\\s.-]?|0[\\s.-]?)?" + DUMMY_PHONE_CORE + "(?!\\d)", "gi"), "$1919718985034")
    .replace(new RegExp("(tel:)" + DUMMY_PHONE_PREFIX + DUMMY_PHONE_CORE + "(?!\\d)", "gi"), "$1+919718985034")
    .replace(new RegExp("(^|[^\\d+])" + DUMMY_PHONE_PREFIX + DUMMY_PHONE_CORE + "(?!\\d)", "g"), "$1" + REAL_CONTACT.phone)
    .replace(/(^|[^A-Za-z0-9._%+-])care@greenocean\.in(?![A-Za-z0-9-]|\.[A-Za-z0-9])/gi, "$1" + REAL_CONTACT.email)
    .replace(/(^|[^A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@example\.(?:com|in|org)(?![A-Za-z0-9-]|\.[A-Za-z0-9])/gi, "$1" + REAL_CONTACT.email)
    .replace(/(^|[^A-Za-z])green\s+ocean\s*,\s*india(?![A-Za-z])(?:\s*[-,·•|–—]?\s*(?:pin\s*[-:]?\s*)?826004(?!\d))?/gi, "$1" + REAL_CONTACT.address)
    .replace(/(^|[^A-Za-z])green\s+ocean\s+india(?![A-Za-z])(?:\s*[-,·•|–—]?\s*(?:pin\s*[-:]?\s*)?826004(?!\d))?/gi, "$1" + REAL_CONTACT.address)
    .replace(/(^|\D)826004(?!\d)/g, "$1828116");
}
/* The scrub runs over every string of the published store — banner, blog,
   product, category, page title/body, settings content (ribbon, footer,
   chat, home slides) — not just settings contact + page body. Structural/
   secret values are never rewritten: ids, slugs, coupon codes, credentials,
   GST, image/media values (a base64 photo can contain the dummy digits by
   chance), dates, and the admin-only hidden-customer list. */
const SCRUB_SKIP_KEYS = new Set(["id", "slug", "code", "sku", "cat", "key", "icon", "art", "type", "status",
  "adminPass", "adminEmail", "pass", "password", "token", "secret", "apiKey", "gst",
  "img", "photo", "av", "image", "logo", "hero", "media", "date", "createdAt", "updatedAt", "_key", "hiddenCustomers"]);
function scrubStoreStrings(value, key = "") {
  if (typeof value === "string")
    return (SCRUB_SKIP_KEYS.has(key) || /^data:/i.test(value)) ? value : scrubDummyText(scrubStoreText(value));
  if (Array.isArray(value)) return value.map((x) => scrubStoreStrings(x, key));
  if (value && typeof value === "object") {
    const out = {};
    /* A skipped subtree (media, hiddenCustomers) is copied as-is: children
       inherit the skip key so their strings are never rewritten. */
    for (const [k, v] of Object.entries(value))
      out[k] = scrubStoreStrings(v, SCRUB_SKIP_KEYS.has(key) ? key : k);
    return out;
  }
  return value;
}
const FAQ_PAYMENT_Q = "How can I pay? Is Cash on Delivery available? — Yes, Cash on Delivery (COD) is available — pay when your order arrives. You can also pay online with UPI, debit/credit card or netbanking at checkout.";
const FAQ_DELIVERY_Q = "How long does delivery take, and what does it cost? — Delivery usually takes 2–7 working days and is free on every order — the delivery cost is already included in the product price. Plants are dispatched Monday to Thursday so they never sit in a warehouse over a weekend.";
/* FAQ answers follow the live settings: the free-delivery threshold/charge
   and whether COD is on. Only the exact generated sentences are kept in
   step — an answer the owner wrote themselves is never rewritten. */
function faqSettings(store) {
  const s = (store && store.settings) || {};
  return { cod: s.codEnabled !== false, free: 0, fee: 0 };
}
function faqPaymentQ(store) {
  return faqSettings(store).cod ? FAQ_PAYMENT_Q
    : "How can I pay? Is Cash on Delivery available? — Cash on Delivery (COD) is not available right now. Please pay online with UPI, debit/credit card or netbanking at checkout.";
}
function faqDeliverySentence(store) {
  return "Delivery is free on every order — the delivery cost is already included in the product price.";
}
function faqDeliveryQ(store) {
  return "How long does delivery take, and what does it cost? — Delivery usually takes 2–7 working days. "
    + faqDeliverySentence(store)
    + " Plants are dispatched Monday to Thursday so they never sit in a warehouse over a weekend.";
}
function faqHasDeliveryAnswer(body) {
  return /how long[^?\n]*(delivery|shipping)/i.test(body)
    || /(delivery|shipping)[^.\n]{0,80}(working days|charge|cost|free|₹)/i.test(body)
    || /₹[\d,]+[^.\n]{0,60}(delivery|shipping)/i.test(body);
}
function scrubFaqPage(store, p) {
  if (!p || p.slug !== "faq" || typeof p.body !== "string") return;
  const f = faqSettings(store);
  if (f.cod) p.body = p.body.replace(/Cash on Delivery \(COD\) is not available right now\./g,
    "Yes, Cash on Delivery (COD) is available — pay when your order arrives.");
  else p.body = p.body.replace(/Yes, Cash on Delivery \(COD\) is available — pay when your order arrives\./g,
    "Cash on Delivery (COD) is not available right now.");
  p.body = p.body
    .replace(/2[–-]6 working days/g, "2–7 working days")
    .replace(/Orders of ₹[\d,]+ or more are delivered free; below that a flat ₹[\d,]+ delivery charge applies\./g, faqDeliverySentence(store))
    .replace(/Delivery is free on every order\./g, faqDeliverySentence(store));
  /* Payment and delivery answers are added on their own missing-ness: an
     old FAQ that mentions COD but never answers delivery time/cost gets
     only the delivery answer, and vice versa. */
  const add = [];
  if (!/cash on delivery|\bCOD\b/i.test(p.body)) add.push(faqPaymentQ(store));
  if (!faqHasDeliveryAnswer(p.body)) add.push(faqDeliveryQ(store));
  if (add.length) p.body = (p.body.trim() ? p.body.trim() + "\n\n" : "") + add.join("\n\n");
}
function scrubStoreData(store) {
  if (!store || typeof store !== "object") return store;
  const out = scrubStoreStrings(store);
  if (out.settings) {
    /* Delivery hamesha FREE (daam me shamil) — purani setting jo bhi ho */
    out.settings.freeShipAbove = 0; out.settings.shipFee = 0;
    if (isDummyPhone(out.settings.phone)) out.settings.phone = REAL_CONTACT.phone;
    if (isDummyEmail(out.settings.email)) out.settings.email = REAL_CONTACT.email;
    if (isDummyAddress(out.settings.address)) out.settings.address = REAL_CONTACT.address;
  }
  /* FAQ: older published data may miss the payment and/or delivery answer —
     add whichever is missing once; it stays editable from Admin → Pages. */
  if (Array.isArray(out.pages)) for (const p of out.pages) scrubFaqPage(out, p);
  /* Seed-row corrections, exact old seed values only. */
  if (Array.isArray(out.coupons)) for (const k of out.coupons)
    if (k && String(k.code || "").toUpperCase() === "FREESHIP") { k.min = 0; k.active = false; }
  if (Array.isArray(out.coupons)) out.coupons = out.coupons.filter((c) => !isSeedSecretCoupon(c));
  if (Array.isArray(out.reviews)) out.reviews = out.reviews.filter((r) => r && !DEMO_REVIEW_IDS.has(String(r.id)));
  const published = (Array.isArray(out.reviews) ? out.reviews : []).filter((r) => r && r.status === "Published");
  if (Array.isArray(out.products)) for (const p of out.products) {
    if (!p) continue;
    if (p.badge && /%|OFF/i.test(p.badge))
      p.badge = Number(p.mrp) > Number(p.price) ? Math.round((1 - Number(p.price) / Number(p.mrp)) * 100) + "% OFF" : "";
    if (p.name === "Areca Palm" && p.img === "img:cat_gardening") p.img = "img:content2";
    if (p.id === "p2" && p.name === "Money Plant" && Number(p.price) === 20 && Number(p.mrp) === 599) p.price = 299;
    const revs = published.filter((r) => r.product === p.name);
    p.reviews = revs.length;
    p.rating = revs.length ? Math.round((revs.reduce((a, r) => a + Number(r.rating || 0), 0) / revs.length) * 10) / 10 : 0;
  }
  const why = out.settings && out.settings.content && out.settings.content.home && out.settings.content.home.why;
  if (Array.isArray(why)) out.settings.content.home.why = why.map((t) =>
    Array.isArray(t) && /10,000\+|Plant Lovers/i.test(t.join(" ")) ? ["gift", "Gift-Ready Packing", "Safe, soil-sealed boxes"] : t);
  const sup = out.settings && out.settings.content && out.settings.content.footer && out.settings.content.footer.support;
  if (Array.isArray(sup)) out.settings.content.footer.support = sup.map((x) =>
    Array.isArray(x) && x[0] === "Track Order" && x[1] === "#/orders" ? ["Track Order", "#/track"] : x);
  return out;
}

/* Fixed-window KV limiter: max `n` hits per `sec` window for an arbitrary key. */
async function limitedKey(env, key, n, sec) {
  const now = Date.now();
  let rec = null;
  try { rec = await env.DATA.get(key, "json"); } catch (e) {}
  if (!rec || typeof rec !== "object" || !rec.until || rec.until <= now) rec = { n: 0, until: now + sec * 1000 };
  if (rec.n >= n) return true;
  rec.n += 1;
  await env.DATA.put(key, JSON.stringify(rec), { expirationTtl: Math.max(60, Math.ceil((rec.until - now) / 1000)) });
  return false;
}
async function limited(env, req, bucket, n, sec) {
  return limitedKey(env, `rl:${bucket}:${clientIp(req)}`, n, sec);
}
/* Admin brute-force lockout: 5 DISTINCT wrong passwords from one IP lock admin
   access for 15 minutes; a correct password clears the counter. Only distinct
   wrong keys count (stored as truncated hashes, never the keys themselves):
   an old admin tab polling every 15s with the same stale key is one distinct
   failure and can no longer lock the owner out, while guessing different
   passwords still locks at 5. (Cloudflare WAF rate-limiting should ALSO be
   enabled in the dashboard — code alone cannot stop a distributed attack.) */
async function adminGuard(req, env) {
  if (!env.ADMIN_PASSWORD) return bad("Admin login wala hissa abhi on nahi hai — jisne website banayi hai, use bata do, wo on kar dega.", 503);
  const key = `rl:adminfail:${clientIp(req)}`;
  const now = Date.now();
  let rec = null;
  try { rec = await env.DATA.get(key, "json"); } catch (e) {}
  if (rec && rec.lockUntil && rec.lockUntil > now)
    return bad("Too many wrong admin passwords. Please wait 15 minutes and try again.", 429);
  if (isAdmin(req, env)) {
    if (rec) { try { await env.DATA.delete(key); } catch (e) {} }
    return null;
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(req.headers.get("x-admin-key") || "")));
  const hash = [...new Uint8Array(digest)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
  const seen = rec && rec.until && rec.until > now && Array.isArray(rec.hashes) ? rec.hashes : [];
  if (!seen.includes(hash)) seen.push(hash);
  const lockUntil = seen.length >= 5 ? now + 15 * 60 * 1000 : 0;
  await env.DATA.put(key, JSON.stringify({ hashes: seen.slice(-20), until: now + 15 * 60 * 1000, lockUntil }), { expirationTtl: 15 * 60 });
  logEvent("admin_login_fail", { tries: seen.length, locked: !!lockUntil });
  return bad(lockUntil ? "Too many wrong admin passwords. Admin access is locked for 15 minutes." : "Wrong admin password.", lockUntil ? 429 : 401);
}
/* Blocked delivery pincodes: the same Admin → Website Settings list (and the
   same prefix rule) the storefront pincode checker uses. Entries may be full
   pincodes or prefixes, e.g. "799, 744101" blocks 799xxx and 744101. */
function pinBlockedError(store, pin) {
  const p = String(pin || "").replace(/[^0-9]/g, "");
  if (!/^[1-9][0-9]{5}$/.test(p)) return "";
  const blocked = String((store && store.settings && store.settings.pinBlocked) || "")
    .split(/[\s,]+/).map((x) => x.replace(/[^0-9]/g, "")).filter(Boolean);
  if (!blocked.some((b) => p.startsWith(b))) return "";
  const phone = String((store && store.settings && store.settings.phone) || "").trim();
  return `Sorry, we cannot deliver to ${p} yet.` + (phone ? ` Please WhatsApp us on ${phone} and we will try to help.` : " Please contact us and we will try to help.");
}
const paymentEnabled = (store, pay) => {
  const s = (store && store.settings) || {};
  if (pay === "COD") return s.codEnabled !== false;
  if (pay === "Razorpay") return s.razorpayEnabled !== false;
  if (pay === "Cashfree") return s.cashfreeEnabled !== false;
  return false;
};
async function verifyTurnstile(env, token, req) {
  if (!env.TURNSTILE_SECRET_KEY) return { configured: false, ok: false };
  if (!token) return { configured: true, ok: false };
  try {
    const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: String(token), remoteip: clientIp(req) });
    const r = await fetchWithTimeout("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const data = await r.json().catch(() => ({}));
    return { configured: true, ok: !!(r.ok && data.success) };
  } catch (e) { return { configured: true, ok: false }; }
}
/* Order ownership (Round 9): matching email PLUS either a verified sign-in
   token for that email, or the FULL 10-digit mobile number used at checkout
   (+91/0 prefix theek hai). Sirf aakhri 4 digit se poora order (naam, poora
   mobile, poora pata) khul jata tha — Track page poora number mangta tha,
   ye raaste bhi ab wahi mangte hain. */
async function orderOwnership(req, env, order, email, phone) {
  const em = String(email || "").trim().toLowerCase();
  if (!order || !RULES.email(em) || String(order.email || "").toLowerCase() !== em) return false;
  const full = normalizePhone(phone);
  if (full && normalizePhone(order.phone) === full) return true;
  const user = await supabaseUserFromRequest(req);
  return !!(user && user.email === em);
}
/* Invoice link ka signed token: email wala link bina mobile number URL me
   daale khule, aur andaze se na bane. Secret ka naam/value kabhi bahar nahi. */
async function invoiceToken(env, order) {
  /* Token ki chaabi admin password se KABHI nahi — warna koi bhi customer
     apne invoice link se offline password guess karke admin panel khol
     sakta tha. Alag INVOICE_SECRET secret set ho tabhi token banta hai;
     na ho to invoice sirf email+mobile se khulta hai. */
  if (!env.INVOICE_SECRET || !order) return "";
  const hex = await hmacHex(env.INVOICE_SECRET, "invoice:" + order.id + ":" + String(order.email || "").toLowerCase());
  return hex.slice(0, 40);
}
async function hmacBytes(secret, msg) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}
const hmacHex = async (secret, msg) => [...await hmacBytes(secret, msg)].map((b) => b.toString(16).padStart(2, "0")).join("");
const hmacB64 = async (secret, msg) => btoa(String.fromCharCode(...await hmacBytes(secret, msg)));
/* All Indian states + union territories (same list as the checkout form). */
const INDIAN_STATES = ["Andaman and Nicobar Islands","Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chandigarh","Chhattisgarh","Dadra and Nagar Haveli and Daman and Diu","Delhi","Goa","Gujarat","Haryana","Himachal Pradesh","Jammu and Kashmir","Jharkhand","Karnataka","Kerala","Ladakh","Lakshadweep","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Puducherry","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal"];
const cleanState = (v) => { const t = String(v || "").trim(); return INDIAN_STATES.includes(t) ? t : ""; };
/* Checkout draft saved when a gateway order is created, so a payment webhook can
   still create the order if the customer's browser closes after paying. */
function checkoutDraft(d) {
  if (!d || !RULES.name(d.name) || !RULES.phone(d.phone) || !RULES.email(d.email) ||
      !RULES.address(d.address) || !RULES.pin(d.pin) || !RULES.city(d.city) || !RULES.note(d.note) ||
      !Array.isArray(d.items) || !d.items.length || d.items.length > 50 ||
      d.items.some((i) => !i || validQty(i.qty) === null)) return null;
  return { name: String(d.name).trim(), phone: normalizePhone(d.phone), email: String(d.email).trim().toLowerCase(),
    address: String(d.address).trim(), city: String(d.city).trim(), state: cleanState(d.state), pin: String(d.pin).trim(),
    note: String(d.note || "").slice(0, 200), coupon: String(d.coupon || ""), via: d.via === "WhatsApp" ? "WhatsApp" : "Website",
    items: d.items.map((i) => ({ id: String(i.id), qty: validQty(i.qty) })) };
}
async function savePendingDraft(env, gateway, ref, d, loyaltyEmail = "") {
  const draft = checkoutDraft(d);
  /* The loyalty reward flag rides in the draft so a webhook-recovered order
     still gets its gift. loyaltyEmail is written ONLY from the verified
     sign-in token at payment time — never from anything the browser sent —
     and /api/orders trusts it only on the internal webhook path. */
  if (draft && ref) await env.DATA.put(`pending:${gateway}:${ref}`, JSON.stringify({ ...draft,
    ...(d && d.loyaltyReward === true && loyaltyEmail ? { loyaltyReward: true, loyaltyEmail } : {}),
    savedAt: new Date().toISOString() }), { expirationTtl: 7 * 24 * 3600 });
}
/* Loyalty gate for the payment-order endpoints: prove the reward can be
   spent BEFORE money moves, so a customer never pays and then loses the
   gift. Returns the verified account email, "" when no reward was asked
   for, or { error }. */
async function loyaltyGateForPayment(req, env, d, store) {
  if (!d || d.loyaltyReward !== true) return "";
  const user = await supabaseUserFromRequest(req);
  const email = String(d.email || "").trim().toLowerCase();
  if (!user || user.email !== email)
    return { error: "Please sign in with the account that earned the reward to add your free surprise gift." };
  const check = await loyaltyCheckRedemption(env, email, store, d.items);
  if (check.error) return { error: check.error };
  return email;
}

/* ---------- email ---------- */
function b64utf8(s) { const bytes = new TextEncoder().encode(s); let bin = ""; bytes.forEach((b) => (bin += String.fromCharCode(b))); return btoa(bin); }
function mime({ from, fromName, to, replyTo, subject, html, text }) {
  const boundary = "go_" + crypto.randomUUID().replace(/-/g, "");
  const head = [
    `From: =?UTF-8?B?${b64utf8(fromName || "Green Ocean Website")}?= <${from}>`,
    `To: <${to}>`,
    replyTo ? `Reply-To: <${replyTo}>` : null,
    `Subject: =?UTF-8?B?${b64utf8(subject)}?=`,
    `Message-ID: <${crypto.randomUUID()}@${from.split("@")[1]}>`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ].filter(Boolean).join("\r\n");
  const part = (type, body) => `--${boundary}\r\nContent-Type: ${type}; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64utf8(body).replace(/.{1,76}/g, "$&\r\n")}`;
  return `${head}\r\n\r\n${part("text/plain", text)}\r\n${part("text/html", html)}\r\n--${boundary}--\r\n`;
}
async function mailOwner(env, { subject, html, text, replyTo }) {
  if (!env.MAIL || !env.OWNER_EMAIL || !env.FROM_EMAIL) return { sent: false, reason: "mail not configured" };
  try {
    const raw = mime({ from: env.FROM_EMAIL, fromName: `${env.STORE_NAME || "Green Ocean"} Website`, to: env.OWNER_EMAIL, replyTo, subject, html, text });
    await env.MAIL.send(new EmailMessage(env.FROM_EMAIL, env.OWNER_EMAIL, raw));
    return { sent: true };
  } catch (e) { logEvent("email_fail", { kind: "owner" }); return { sent: false, reason: String(e && e.message || e) }; }
}
async function mailCustomer(env, { to, name, subject, html }) {
  if (!env.BREVO_API_KEY) return { sent: false, reason: "email bhejne wala hissa abhi on nahi hai" };
  try {
    const r = await fetchWithTimeout("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: { name: env.STORE_NAME || "Green Ocean", email: env.SUPPORT_EMAIL || env.FROM_EMAIL },
        to: [{ email: to, name }], replyTo: { email: env.SUPPORT_EMAIL || env.FROM_EMAIL }, subject, htmlContent: html }),
    });
    if (!r.ok) logEvent("email_fail", { kind: "customer", status: r.status });
    return { sent: r.ok };
  } catch (e) { logEvent("email_fail", { kind: "customer" }); return { sent: false }; }
}
function shell(title, inner, env) {
  return `<!doctype html><html><body style="margin:0;background:#F3F6F2;font-family:Arial,Helvetica,sans-serif;color:#16221C">
  <div style="max-width:560px;margin:0 auto;padding:24px 16px">
   <div style="background:#0C3A28;color:#fff;border-radius:14px 14px 0 0;padding:18px 22px;font-size:20px;font-weight:bold">🌿 ${esc(env.STORE_NAME || "Green Ocean")}</div>
   <div style="background:#fff;border-radius:0 0 14px 14px;padding:22px;border:1px solid #E2E7E3;border-top:0">
    <h2 style="margin:0 0 12px;font-size:19px;color:#0C3A28">${esc(title)}</h2>${inner}</div>
   <p style="text-align:center;font-size:12px;color:#6B7A72;margin:14px 0 0">${esc(env.STORE_NAME || "Green Ocean")} · Balihari, Dhanbad, Jharkhand 828116 · ${esc(env.SUPPORT_EMAIL || "")}</p>
  </div></body></html>`;
}
const row = (k, v) => `<tr><td style="padding:6px 0;color:#6B7A72;width:130px;vertical-align:top">${esc(k)}</td><td style="padding:6px 0">${esc(v)}</td></tr>`;

async function mailOrderUpdate(env, order, title, message) {
  if (!order || !RULES.email(order.email)) return { sent: false };
  const track = order.trackingUrl ? `<p style="margin:14px 0"><a href="${esc(order.trackingUrl)}" style="display:inline-block;background:#0F4632;color:#fff;text-decoration:none;padding:10px 14px;border-radius:8px">Track shipment</a></p>` : "";
  const ship = order.awb || order.courier ? `<table style="width:100%;font-size:14px">${order.courier ? row("Courier", order.courier) : ""}${order.awb ? row("AWB / Tracking", order.awb) : ""}</table>` : "";
  return mailCustomer(env, { to: order.email, name: order.name, subject: `${title} — ${order.id}`,
    html: shell(title, `<p style="font-size:15px;line-height:1.65">${esc(message)}</p>${ship}${track}<p style="font-size:13px;color:#6B7A72">Order ${esc(order.id)} · ${inr(order.total)}</p>`, env) });
}


async function supabaseAdminUsers(env) {
  if (!env.SUPABASE_SERVICE_ROLE_KEY) return { ok: false, status: 503, error: "Customer login wala hissa abhi on nahi hai." };
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  const headers = { apikey: key, authorization: `Bearer ${key}` };
  const out = [];
  try {
    for (let page = 1; page <= 10; page++) {
      const r = await fetchWithTimeout(`${SUPABASE_URL}/auth/v1/admin/users?page=${page}&per_page=200`, { headers });
      if (!r.ok) return { ok: false, status: 502, error: "Could not load Supabase Auth users." };
      const data = await r.json();
      const users = Array.isArray(data) ? data : (Array.isArray(data.users) ? data.users : []);
      for (const u of users) {
        const meta = u.user_metadata || {};
        const bannedUntil = u.banned_until || null;
        const blocked = !!(bannedUntil && new Date(bannedUntil).getTime() > Date.now());
        out.push({ id: String(u.id || ""), email: String(u.email || "").toLowerCase(), phone: normalizePhone(meta.phone || u.phone || ""),
          name: String(meta.name || meta.full_name || (u.email || "").split("@")[0] || "Customer").slice(0, 100),
          provider: String((u.app_metadata && u.app_metadata.provider) || "email"), createdAt: u.created_at || "", lastSignInAt: u.last_sign_in_at || "", blocked, bannedUntil });
      }
      if (users.length < 200) break;
    }
    return { ok: true, users: out.filter(u => u.id && RULES.email(u.email)) };
  } catch (e) { return { ok: false, status: 502, error: "Could not reach Supabase Auth." }; }
}
async function supabaseAdminUserAction(env, id, action) {
  if (!env.SUPABASE_SERVICE_ROLE_KEY) return { ok: false, status: 503, error: "Customer login wala hissa abhi on nahi hai." };
  id = String(id || "").trim(); if (!/^[A-Za-z0-9-]{20,80}$/.test(id)) return { ok: false, status: 400, error: "A valid Supabase user id is required." };
  const key = env.SUPABASE_SERVICE_ROLE_KEY, headers = { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };
  const url = `${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(id)}`;
  try {
    const r = action === "delete"
      ? await fetchWithTimeout(url, { method: "DELETE", headers })
      : await fetchWithTimeout(url, { method: "PUT", headers, body: JSON.stringify({ ban_duration: action === "block" ? "87600h" : "none" }) });
    if (!r.ok) return { ok: false, status: 502, error: `Could not ${action} that Supabase account.` };
    return { ok: true };
  } catch (e) { return { ok: false, status: 502, error: "Could not reach Supabase Auth." }; }
}
async function sendNewsletterCampaign(env, campaign, subscribers) {
  let sent = 0, failed = 0;
  const cleanBody = esc(campaign.body).replace(/\n/g, "<br>");
  const html = shell(campaign.subject, `<p style="font-size:15px;line-height:1.7">${cleanBody}</p><p style="font-size:12px;color:#6B7A72;margin-top:20px">You received this because you subscribed to Green Ocean updates.</p>`, env);
  for (let i = 0; i < subscribers.length; i += 20) {
    const batch = subscribers.slice(i, i + 20);
    const res = await Promise.allSettled(batch.map(s => mailCustomer(env, { to: s.email, name: (s.name || s.email || "friend").split("@")[0], subject: campaign.subject, html })));
    res.forEach(x => { if (x.status === "fulfilled" && x.value && x.value.sent) sent++; else failed++; });
  }
  campaign.sent = sent; campaign.failed = failed; campaign.status = failed && !sent ? "Failed" : "Sent"; campaign.completedAt = new Date().toISOString();
  await env.DATA.put(campaign._key, JSON.stringify(campaign));
}

/* Round 12 — qty saaf jaanch: 0 / negative / dashamlav / akshar wala
   qty chup-chaap 1 nahi banega, saaf error milega. 1–99 poora number
   hi chalega (string "2" chalega, "2.5" nahi). */
function validQty(v) {
  if (typeof v === "number") return Number.isInteger(v) && v >= 1 && v <= 99 ? v : null;
  const t = String(v == null ? "" : v).trim();
  if (!/^\d+$/.test(t)) return null;
  const n = parseInt(t, 10);
  return n >= 1 && n <= 99 ? n : null;
}
const QTY_ERROR = "Basket me kisi plant ki quantity galat hai — quantity 1 se 99 ke beech ka poora number rakho (0, minus ya dashamlav nahi chalega), fir dobara try karo.";
/* Coupon minimum error har jagah ek jaisa Hinglish (validate / payment
   / order teeno) — GREEN10 par English wala purana sandesh band. */
function couponMinError(code, min, sub) {
  return `“${String(code).slice(0, 14)}” ${inr(min || 0)} ya usse bade order par lagta hai — ${inr(Math.max(0, Number(min || 0) - Number(sub || 0)))} ka aur jodo, fir lag jayega.`;
}

/* Round 12 — order idempotency (double-submit par duplicate order band).
   Client har checkout koshish ke liye ek orderKey bhejta hai (draft me
   bachta hai, safal order par draft ke saath saaf ho jata hai — isliye
   asal dusra order nayi key se kabhi nahi rukta). Key na ho (seedha API
   double-submit) to payload ke fingerprint se 10 minute tak wahi order
   wapas milta hai, naya nahi banta; payload badla (qty/pata/note/coupon)
   to fingerprint badal jata hai aur asal alag order ban jata hai.
   Record me sirf hash + order id + email rehta hai, payload nahi. */
async function sha256Hex(msg) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(msg));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function orderFingerprint(d) {
  const items = (Array.isArray(d.items) ? d.items : [])
    .map((i) => String(i && i.id) + ":" + String(i && i.qty)).sort().join(",");
  return [String(d.email || "").trim().toLowerCase(), normalizePhone(d.phone),
    String(d.name || "").trim().toLowerCase(), String(d.address || "").trim().toLowerCase(),
    String(d.city || "").trim().toLowerCase(), cleanState(d.state), String(d.pin || "").trim(),
    String(d.pay || ""), String(d.coupon || "").trim().toUpperCase(),
    String(d.note || ""), d.loyaltyReward === true ? "loyalty" : "", items].join("|");
}
async function orderIdemRecord(env, d) {
  const fp = await sha256Hex(orderFingerprint(d));
  const clientKey = /^[A-Za-z0-9-]{16,80}$/.test(String(d.orderKey || "")) ? String(d.orderKey) : "";
  const email = String(d.email || "").trim().toLowerCase();
  const key = "idem:" + await sha256Hex(clientKey ? "key:" + email + ":" + clientKey : "fp:" + fp);
  let rec = null;
  try { rec = await env.DATA.get(key, "json"); } catch (e) {}
  /* Round 17 — same client key par BADLA payload chup-chaap naya order
     nahi banayega (ping-pong me teesra bhi ban jata tha). Record
     conflict ke roop me wapas milega; caller graahak se pakka puchhega,
     haan par nayi key se naya order, mana par koi naya nahi. */
  const conflict = clientKey && rec && rec.fp !== fp ? rec : null;
  return { key, fp, clientKey, rec: rec && rec.fp === fp ? rec : null, conflict };
}
function orderKeyConflictResponse(rec) {
  if (rec && rec.state === "done" && rec.orderId)
    return json({ ok: false, code: "order_key_conflict", conflict: true, needsConfirm: true,
      existingOrderId: rec.orderId,
      error: `Pehla order ban chuka hai (order ${rec.orderId}). Ye naya order usse alag hai — naya order pakka bhejun?` }, 409);
  return json({ ok: false, code: "order_pending", conflict: true, needsConfirm: false,
    existingOrderId: (rec && rec.orderId) || "",
    error: "Tumhara pehla order abhi ban raha hai — thoda ruko, dobara dabane ki zaroorat nahi. Order ID email par aa jayega." }, 409);
}
function duplicateOrderResponse(o) {
  return json({ ok: true, id: o.id, total: o.total, subtotal: o.subtotal, discount: o.discount,
    delivery: o.delivery, coupon: o.coupon, items: publicOrderItems(o.items),
    ownerMailed: false, customerMailed: false, duplicate: true });
}

/* ---------- Payments (Razorpay / Cashfree) ---------- */
// Shared cart pricing used both to size the payment-gateway charge and, again, to record the
// final order — so a race (price/stock/coupon changing mid-checkout) can never let the two drift apart.
async function computeCartPricing(d, store, env) {
  const pinErr = pinBlockedError(store, d && d.pin);
  if (pinErr) return { error: pinErr };
  /* Gift note seema se lamba ho to pata ki tarah saaf error — chup-chaap
     200 par kat kar save kabhi nahi (paisa lagne se pehle hi ruk jaye) */
  if (d && String(d.note || "").length > 200)
    return { error: `Gift note bahut lamba hai — 200 akshar ke andar rakho (abhi ${String(d.note).length} akshar hai), thoda chhota karo.` };
  const pErr = placeError(d);
  if (pErr) return { error: pErr };
  if (!Array.isArray(store.products) || !store.products.length) return { error: "Store abhi taiyaar nahi hai — thodi der baad try karo." };
  const prods = new Map(store.products.map((x) => [x.id, x]));
  const items = [];
  for (const it of mergeItemLines(d.items || [])) {
    const qty = validQty(it && it.qty);
    if (qty === null) return { error: QTY_ERROR };
    const pr = prods.get(it.id);
    if (!pr) return { error: `“${String(it.name || it.id).slice(0, 40)}” is no longer available.` };
    const price = Number(pr.price);
    if (pr && pr.active === false) return { error: "Basket ka ek plant ab uplabdh nahi hai — use hata kar dobara try karo." };
    if (!(price > 0)) return { error: "A product in your basket has no price." };
    if (pr && Number(pr.stock || 0) < qty) return { error: `Only ${Math.max(0, Number(pr.stock || 0))} of “${String(pr.name || it.id).slice(0, 40)}” is left in stock.` };
    items.push({ id: String(it.id), name: pr ? pr.name : String(it.name || "").slice(0, 80), price, qty, art: pr ? pr.art : it.art || "", img: pr && pr.img && pr.img.startsWith("img:") ? pr.img : "" });
  }
  if (!items.length) return { error: "Your basket is empty." };
  const s = store.settings || {};
  const sub = items.reduce((x, i) => x + i.price * i.qty, 0);
  let off = 0, ship = 0, coupon = ""; /* delivery daam me shamil, hamesha FREE */
  if (d.coupon) {
    const code = String(d.coupon).trim().toUpperCase();
    const c = (store.coupons || []).find((k) => k && String(k.code || "").toUpperCase() === code);
    /* Galat aur band coupon par ek hi aam sandesh — guess karke pata
       na chale ki code asal me hai (jaankari leak nahi) */
    if (code === "FREESHIP") return { error: "Delivery pehle se FREE hai — har product ke daam me delivery shamil hai, isliye FREESHIP code ki zaroorat nahi hai." };
    if (!c || !c.active) return { error: `“${code.slice(0, 14)}” is order par nahi lag sakta. Code check karke dobara try karo.` };
    if (sub < Number(c.min || 0)) return { error: couponMinError(code, c.min, sub) };
    if (firstOrderOnly(c) && env && await hasPriorOrder(env, String(d.email || "").trim().toLowerCase())) return { error: `“${code}” nahi lagega — is email se pehla order ho chuka hai, aur “${code}” sirf pehle order par hai.` };
    coupon = String(c.code || code).toUpperCase();
    if (c.type === "percent") off = Math.min(Math.round((sub * Math.min(90, Math.max(0, Number(c.value || 0)))) / 100), sub);
    if (c.type === "ship") ship = 0;
  }
  return { items, sub, off, ship, coupon, total: Math.max(0, sub - off + ship) };
}
async function verifyRazorpaySignature(orderId, paymentId, signature, secret) {
  try {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode(orderId + "|" + paymentId));
    const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
    return safeEqual(hex, String(signature || ""));
  } catch (e) { return false; }
}
async function razorpayOrderStatus(orderId, env) {
  try {
    const auth = btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`);
    const r = await fetchWithTimeout(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, { headers: { authorization: `Basic ${auth}` } });
    if (!r.ok) return null;
    const data = await r.json();
    return { amountPaid: (data.amount_paid || 0) / 100, status: data.status };
  } catch (e) { return null; }
}
async function cashfreeOrderStatus(orderId, env) {
  try {
    const r = await fetchWithTimeout(`https://api.cashfree.com/pg/orders/${encodeURIComponent(orderId)}`, {
      headers: { "x-client-id": env.CASHFREE_APP_ID, "x-client-secret": env.CASHFREE_SECRET_KEY, "x-api-version": "2023-08-01" },
    });
    if (!r.ok) return null;
    const data = await r.json();
    return { amountPaid: data.order_status === "PAID" ? Number(data.order_amount) : 0, status: data.order_status, cfOrderId: data.cf_order_id };
  } catch (e) { return null; }
}

/* ---------- auto refunds (Razorpay / Cashfree) ----------
   Cancelling or refunding a paid online order from the admin panel (or a
   customer cancelling their own paid order, or approving a return refund)
   sends the money back through the gateway API — no dashboard visit.
   Every refund is an entry on order.refunds:
     { reference, gateway, amount, status, gatewayRefundId, reason, error,
       attempts, initiatedAt, updatedAt, completedAt, emailSent }
   status: initiated → processing → done, or failed (admin can retry).
   Idempotency, three layers so a double click / two tabs / webhook replay
   can never refund twice or exceed the amount paid:
   1. The reference is deterministic — order id + the cumulative refunded
      total in paise after this refund — so the same refund asked for twice
      always carries the same reference. It is sent to the gateway
      (Cashfree refund_id, which Cashfree deduplicates; Razorpay receipt).
   2. The entry + a KV claim (refundref:<reference>) are saved BEFORE the
      gateway call; a repeat that finds an active entry or claim returns
      the existing refund instead of calling the gateway again.
   3. The amount is checked server-side against paid − already refunded,
      and both gateways themselves refuse refunds beyond the payment.
   A retry of a failed refund reuses the same reference and first asks the
   gateway whether that refund already exists (covers a network failure
   after the gateway accepted it), adopting it instead of creating another.
   COD orders have no online payment, so they are refused clearly.
   Gateway secrets come only from env and never appear in replies or logs.
   order.refundStatus/refundAmount keep their old meaning (loyalty stamp
   reversal keys off refundStatus "Approved"), updated on every change. */
const REFUND_ACTIVE = ["initiated", "processing", "done"];
const toPaise = (n) => Math.round(Number(n || 0) * 100);
const refundGatewayOf = (order) => {
  const g = (order && order.payment && order.payment.gateway) || (order && order.pay);
  return ["Razorpay", "Cashfree"].includes(g) ? g : "";
};
const refundPaidAmount = (order) => {
  const a = Number(order && order.payment && order.payment.amountPaid);
  return a > 0 ? a : Number((order && order.total) || 0);
};
const refundEntries = (order) => (Array.isArray(order && order.refunds) ? order.refunds : []);
function refundedTotal(order) {
  const entries = refundEntries(order);
  if (entries.length)
    return entries.filter((e) => REFUND_ACTIVE.includes(e.status))
      .reduce((n, e) => n + Number(e.amount || 0), 0);
  /* Orders refunded by hand before this feature: refundAmount is the only
     record, and it still counts so they cannot be refunded twice. */
  return order && order.refundStatus === "Approved" ? Number(order.refundAmount || 0) : 0;
}
const refundRemaining = (order) =>
  Math.max(0, (toPaise(refundPaidAmount(order)) - toPaise(refundedTotal(order))) / 100);
function refundAdminView(order) {
  return { gateway: refundGatewayOf(order), paid: refundPaidAmount(order),
    refunded: refundedTotal(order), remaining: refundRemaining(order),
    entries: refundEntries(order) };
}
/* What the customer may see: amount + plain status only. No gateway refund
   id, no internal error, no admin fields. A failed attempt that the admin
   still has to retry reads as "processing" with a contact-us backstop. */
function customerRefundView(order) {
  const entries = refundEntries(order).filter((e) => REFUND_ACTIVE.includes(e.status));
  if (!entries.length) {
    if (order && order.refundStatus === "Approved" && Number(order.refundAmount) > 0)
      return { status: "processing", amount: Number(order.refundAmount),
        message: `Refund of ${inr(order.refundAmount)} is being processed to your original payment method. It usually reaches within 5–7 working days, depending on your bank.` };
    return null;
  }
  const amount = entries.reduce((n, e) => n + Number(e.amount || 0), 0);
  const done = entries.every((e) => e.status === "done");
  const latest = entries[entries.length - 1];
  return { status: done ? "done" : "processing", amount,
    updatedAt: latest.completedAt || latest.updatedAt || latest.initiatedAt || "",
    message: done
      ? `Refund of ${inr(amount)} has been sent to your original payment method. Your bank may take a few working days to show it in your account.`
      : `Refund of ${inr(amount)} is on its way to your original payment method. It usually reaches within 5–7 working days, depending on your bank. If it has not reached you after 7 working days, please contact us.` };
}
/* Customer-safe order: no gift names, no admin note, no payment internals,
   no raw refund entries — just the plain refund summary above. */
function stripCustomerOrder(order) {
  const { adminNote, payment, refunds, refundAmount, refundStatus, ...safe } = stripGiftNames(order);
  const refund = customerRefundView(order);
  return { ...safe, ...(refund ? { refund } : {}) };
}
const refundStatusMap = (gateway, s) => {
  s = String(s || "").toLowerCase();
  if (gateway === "Razorpay")
    return s === "processed" ? "done" : s === "failed" ? "failed" : "processing";
  return s === "success" ? "done"
    : ["failed", "cancelled", "canceled"].includes(s) ? "failed" : "processing";
};
/* Gateway error text for the admin, scrubbed of anything secret-shaped and
   capped. Gateway messages describe the problem (amount, age, balance);
   they never contain our keys, but strip long tokens defensively. */
function refundGatewayError(data, status) {
  const e = (data && (data.error || data)) || {};
  let msg = String(e.description || e.message || (data && data.message) || "").trim();
  msg = msg.replace(/[A-Za-z0-9_\-]{32,}/g, "…").slice(0, 240);
  return msg || `The payment gateway refused the refund (HTTP ${status}).`;
}
async function razorpayFindRefund(env, paymentId, reference) {
  try {
    const auth = btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`);
    const r = await fetchWithTimeout(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refunds`,
      { headers: { authorization: `Basic ${auth}` } });
    if (!r.ok) return null;
    const data = await r.json();
    const items = Array.isArray(data && data.items) ? data.items : [];
    return items.find((x) => x && String(x.receipt || "") === reference) || null;
  } catch (e) { return null; }
}
async function cashfreeFindRefund(env, cfOrderId, reference) {
  try {
    const r = await fetchWithTimeout(`https://api.cashfree.com/pg/orders/${encodeURIComponent(cfOrderId)}/refunds/${encodeURIComponent(reference)}`,
      { headers: { "x-client-id": env.CASHFREE_APP_ID, "x-client-secret": env.CASHFREE_SECRET_KEY, "x-api-version": "2023-08-01" } });
    if (!r.ok) return null;
    const data = await r.json();
    return data && data.refund_id ? data : null;
  } catch (e) { return null; }
}
/* One gateway call. Returns { gatewayRefundId, status } on acceptance,
   { error, uncertain } otherwise. `uncertain` means we never got an answer
   (network), so the refund may exist at the gateway — a retry checks first. */
async function gatewayCreateRefund(env, order, entry) {
  const gateway = entry.gateway;
  try {
    if (gateway === "Razorpay") {
      if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET)
        return { error: "Razorpay se paisa wapas bhejne wala hissa abhi on nahi hai, isliye refund apne aap nahi gaya. Jisne website banayi hai use bata do — tab tak customer ko haath se refund karna hoga." };
      const paymentId = String(order.payment && order.payment.ref || "");
      const existing = entry.attempts > 1 ? await razorpayFindRefund(env, paymentId, entry.reference) : null;
      if (existing) return { gatewayRefundId: String(existing.id || ""),
        status: refundStatusMap(gateway, existing.status), adopted: true };
      const auth = btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`);
      const r = await fetchWithTimeout(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
        method: "POST", headers: { authorization: `Basic ${auth}`, "content-type": "application/json" },
        body: JSON.stringify({ amount: toPaise(entry.amount), speed: "normal", receipt: entry.reference,
          notes: { order_id: String(order.id), reason: String(entry.reason || "Order refund").slice(0, 120) } }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.id) return { error: refundGatewayError(data, r.status) };
      return { gatewayRefundId: String(data.id), status: refundStatusMap(gateway, data.status) };
    }
    if (!env.CASHFREE_APP_ID || !env.CASHFREE_SECRET_KEY)
      return { error: "Cashfree se paisa wapas bhejne wala hissa abhi on nahi hai, isliye refund apne aap nahi gaya. Jisne website banayi hai use bata do — tab tak customer ko haath se refund karna hoga." };
    const cfOrderId = String(order.payment && order.payment.orderRef || "");
    if (entry.attempts > 1) {
      const existing = await cashfreeFindRefund(env, cfOrderId, entry.reference);
      if (existing) return { gatewayRefundId: String(existing.cf_refund_id || existing.refund_id || ""),
        status: refundStatusMap(gateway, existing.refund_status), adopted: true };
    }
    const r = await fetchWithTimeout(`https://api.cashfree.com/pg/orders/${encodeURIComponent(cfOrderId)}/refunds`, {
      method: "POST",
      headers: { "x-client-id": env.CASHFREE_APP_ID, "x-client-secret": env.CASHFREE_SECRET_KEY,
        "x-api-version": "2023-08-01", "content-type": "application/json" },
      body: JSON.stringify({ refund_amount: Number(entry.amount), refund_id: entry.reference,
        refund_note: String(entry.reason || "Order refund").slice(0, 120), refund_speed: "STANDARD" }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !(data.cf_refund_id || data.refund_id)) {
      /* Same refund_id already at Cashfree (double submit / earlier attempt
         whose reply was lost): adopt that refund, never create a second. */
      const existing = await cashfreeFindRefund(env, cfOrderId, entry.reference);
      if (existing) return { gatewayRefundId: String(existing.cf_refund_id || existing.refund_id || ""),
        status: refundStatusMap(gateway, existing.refund_status), adopted: true };
      return { error: refundGatewayError(data, r.status) };
    }
    return { gatewayRefundId: String(data.cf_refund_id || data.refund_id),
      status: refundStatusMap(gateway, data.refund_status) };
  } catch (e) {
    return { uncertain: true,
      error: "Could not reach the payment gateway to confirm the refund. Press Retry — it first checks with the gateway, so the customer cannot be refunded twice." };
  }
}
/* Customer refund email (Brevo). Best effort: a mail failure never blocks
   or undoes a refund. Timeline wording is the gateways' usual window, not
   a promise. Sent once per refund entry (emailSent flag). */
async function mailRefundUpdate(env, order, entry, origin = "") {
  try {
    if (!RULES.email(order.email) || entry.emailSent) return { sent: false };
    const first = esc(String(order.name || "friend").trim().split(" ")[0] || "friend");
    const done = entry.status === "done";
    const trackLink = origin
      ? `<p style="margin:16px 0 0"><a href="${esc(origin)}/#/track?id=${encodeURIComponent(order.id)}" style="display:inline-block;background:#0F4632;color:#fff;text-decoration:none;padding:10px 14px;border-radius:8px">Track this order</a></p>` : "";
    const res = await mailCustomer(env, { to: order.email, name: order.name,
      subject: `Your refund of ${inr(entry.amount)} for order ${order.id} is ${done ? "sent" : "on its way"}`,
      html: shell(done ? "Your refund has been sent" : "Your refund is on its way",
        `<p style="font-size:15px;line-height:1.65">Hello ${first}, we have ${done ? "sent" : "started"} a refund of <b>${inr(entry.amount)}</b> for your Green Ocean order <b>${esc(order.id)}</b>, back to your original payment method (${esc(entry.gateway)}).</p>
         <p style="font-size:15px;line-height:1.65">Refunds usually reach your account within <b>5–7 working days</b>, depending on your bank. If the money has not reached you after 7 working days, please reply to this email and we will check it for you.</p>
         <p style="font-size:14px;line-height:1.65;color:#44554B">We are sorry this order did not work out. Thank you for shopping with Green Ocean 🌿</p>${trackLink}`, env) });
    if (res.sent) entry.emailSent = true;
    return res;
  } catch (e) { return { sent: false }; }
}
/* Keep the legacy fields + loyalty in step after any refund change. The
   stamp reversal rule is unchanged: refundStatus "Approved" (set as soon
   as a refund is accepted by the gateway, partial included) takes the
   order's stamp back via loyaltySyncOrder. */
async function refundAfterChange(env, order, orderKey, origin = "") {
  const total = refundedTotal(order);
  if (total > 0) { order.refundStatus = "Approved"; order.refundAmount = total; }
  await env.DATA.put(orderKey, JSON.stringify(order));
  if (total > 0) await loyaltySyncOrder(env, order, origin);
}
/* Start (or safely repeat / retry) a refund. amount omitted = everything
   still refundable. Returns { ok, refund, duplicate?, error?, status? };
   the caller decides how to surface a failure. Never throws. */
/* Serialize refunds per order inside this isolate, so two tabs / a double
   click landing together queue up instead of racing the KV claim. (Other
   isolates still rely on the claim + deterministic reference + the
   gateway's own cap at the amount paid.) */
const refundLocks = new Map();
async function initiateRefund(env, order, orderKey, opts = {}) {
  const id = String(order && order.id || "");
  const prev = refundLocks.get(id) || Promise.resolve();
  let release; const mine = new Promise((r) => { release = r; });
  const chain = prev.then(() => mine);
  refundLocks.set(id, chain);
  await prev;
  try {
    /* Re-read the refund fields: a queued duplicate must see the refund
       the first call just saved, not the stale copy it was handed. Only
       refund fields merge — the caller may hold unsaved changes (e.g. an
       admin cancel that has not been written yet). */
    const fresh = await env.DATA.get(orderKey, "json");
    if (fresh) {
      order.refunds = Array.isArray(fresh.refunds) ? fresh.refunds : order.refunds;
      if (fresh.refundStatus) order.refundStatus = fresh.refundStatus;
      if (fresh.refundAmount !== undefined) order.refundAmount = fresh.refundAmount;
    }
    return await initiateRefundLocked(env, order, orderKey, opts);
  } finally {
    release();
    if (refundLocks.get(id) === chain) refundLocks.delete(id);
  }
}
async function initiateRefundLocked(env, order, orderKey, { amount, reason = "", origin = "", actor = "admin", email = true } = {}) {
  try {
    const gateway = refundGatewayOf(order);
    if (!gateway)
      return { ok: false, status: 409,
        error: "This is a Cash on Delivery order — no online payment was taken, so there is nothing to refund through a gateway." };
    const paymentRef = gateway === "Razorpay"
      ? String(order.payment && order.payment.ref || "")
      : String(order.payment && order.payment.orderRef || "");
    if (!paymentRef)
      return { ok: false, status: 409,
        error: `This order has no ${gateway} payment reference saved, so the refund cannot be sent automatically. Please check the ${gateway} dashboard.` };
    const remaining = refundRemaining(order);
    if (remaining <= 0)
      return { ok: false, status: 409,
        error: `This order has already been refunded in full (${inr(refundedTotal(order))} of ${inr(refundPaidAmount(order))} paid). No further refund can be sent.` };
    const amt = amount === undefined || amount === null || amount === ""
      ? remaining : Math.round(Number(amount) * 100) / 100;
    if (!Number.isFinite(amt) || amt <= 0)
      return { ok: false, status: 400, error: "Enter a refund amount greater than ₹0." };
    if (toPaise(amt) > toPaise(remaining))
      return { ok: false, status: 400,
        error: `Only ${inr(remaining)} of the ${inr(refundPaidAmount(order))} paid is still refundable on this order. Enter ${inr(remaining)} or less.` };
    /* Double-click / two tabs asking for the SAME amount at the same time:
       the second one is the same refund, not a second partial refund.
       An identical amount genuinely needed again can be sent after
       2 minutes; a different amount is never blocked by this guard. */
    const recentSame = refundEntries(order).find((e) => e &&
      REFUND_ACTIVE.includes(e.status) && toPaise(e.amount) === toPaise(amt) &&
      Date.now() - new Date(e.initiatedAt || 0).getTime() < 120000);
    if (recentSame) return { ok: true, duplicate: true, refund: recentSame };
    const reference = `gor_${order.id}_${toPaise(refundedTotal(order)) + toPaise(amt)}`;
    order.refunds = refundEntries(order);
    let entry = order.refunds.find((e) => e && e.reference === reference);
    if (entry && REFUND_ACTIVE.includes(entry.status))
      return { ok: true, duplicate: true, refund: entry };
    if (!entry) {
      const claim = await env.DATA.get("refundref:" + reference, "json");
      if (claim && claim.orderId === order.id)
        return { ok: true, duplicate: true,
          refund: { reference, gateway, amount: amt, status: "processing" } };
      entry = { reference, gateway, amount: amt, status: "initiated", gatewayRefundId: "",
        reason: String(reason || "").slice(0, 200), error: "", attempts: 0,
        initiatedAt: new Date().toISOString(), updatedAt: "", completedAt: "", emailSent: false, actor };
      order.refunds.push(entry);
    }
    entry.attempts = Number(entry.attempts || 0) + 1;
    entry.status = "initiated"; entry.error = "";
    if (reason) entry.reason = String(reason).slice(0, 200);
    entry.updatedAt = new Date().toISOString();
    /* Claim + entry are saved before the gateway is called, so a second
       click, tab or retry finds this refund instead of starting another. */
    await env.DATA.put("refundref:" + reference,
      JSON.stringify({ orderId: order.id, amount: amt, at: entry.updatedAt }));
    await env.DATA.put(orderKey, JSON.stringify(order));
    const result = await gatewayCreateRefund(env, order, entry);
    entry.updatedAt = new Date().toISOString();
    if (result.error) {
      entry.status = "failed"; entry.error = result.error; entry.uncertain = !!result.uncertain;
      await env.DATA.put(orderKey, JSON.stringify(order));
      const at = entry.updatedAt;
      await env.DATA.put(`adminlog:${at}:${crypto.randomUUID()}`,
        JSON.stringify({ at, action: "refund-failed", orderId: order.id, amount: amt,
          gateway, reference, actor, error: result.error }));
      return { ok: false, status: 502, error: result.error, refund: entry };
    }
    entry.status = result.status;
    entry.gatewayRefundId = result.gatewayRefundId || entry.gatewayRefundId || "";
    entry.uncertain = false;
    if (entry.status === "done") entry.completedAt = entry.updatedAt;
    pushOrderEvent(order, "Refund " + (entry.status === "done" ? "sent" : "initiated"),
      `${inr(amt)} via ${gateway}`);
    await refundAfterChange(env, order, orderKey, origin);
    if (email) {
      await mailRefundUpdate(env, order, entry, origin);
      if (entry.emailSent) await env.DATA.put(orderKey, JSON.stringify(order));
    }
    const at = entry.updatedAt;
    await env.DATA.put(`adminlog:${at}:${crypto.randomUUID()}`,
      JSON.stringify({ at, action: "refund-initiated", orderId: order.id, amount: amt,
        gateway, reference, gatewayRefundId: entry.gatewayRefundId, actor }));
    return { ok: true, refund: entry };
  } catch (e) {
    return { ok: false, status: 500,
      error: "The refund could not be started. Please try again; if it keeps failing, check the gateway dashboard before retrying." };
  }
}
/* Apply a gateway refund status (webhook). Idempotent: replaying the same
   event changes nothing and sends no second email. A refund the admin made
   directly in the gateway dashboard is recorded here too, so the order's
   refunded total stays truthful and cannot be refunded again by mistake. */
async function applyGatewayRefundUpdate(env, { gateway, reference, gatewayRefundId, amount, status, orderHint = "", origin = "" }) {
  let found = null;
  if (reference) {
    const claim = await env.DATA.get("refundref:" + reference, "json");
    if (claim && claim.orderId) found = await findOrder(env, claim.orderId);
  }
  if (!found && orderHint) found = await findOrder(env, orderHint);
  if (!found) return { ok: false, orphan: true };
  const order = found.order;
  order.refunds = refundEntries(order);
  let entry = order.refunds.find((e) => e &&
    ((reference && e.reference === reference) ||
     (gatewayRefundId && e.gatewayRefundId === gatewayRefundId)));
  const mapped = refundStatusMap(gateway, status);
  if (!entry) {
    const amt = Math.round(Number(amount || 0) * 100) / 100;
    if (!(amt > 0)) return { ok: false, orphan: true };
    entry = { reference: reference || `gor_${order.id}_gw_${gatewayRefundId}`,
      gateway, amount: amt, status: mapped, gatewayRefundId: gatewayRefundId || "",
      reason: "Refund recorded from gateway", error: "", attempts: 1,
      initiatedAt: new Date().toISOString(), updatedAt: "", completedAt: "",
      emailSent: false, actor: "gateway" };
    order.refunds.push(entry);
    await env.DATA.put("refundref:" + entry.reference,
      JSON.stringify({ orderId: order.id, amount: amt, at: entry.initiatedAt }));
  }
  if (entry.status === mapped && (!gatewayRefundId || entry.gatewayRefundId === gatewayRefundId))
    return { ok: true, duplicate: true, refund: entry };
  entry.status = mapped;
  if (gatewayRefundId) entry.gatewayRefundId = gatewayRefundId;
  entry.error = mapped === "failed"
    ? "The gateway reported this refund as failed. Press Retry to send it again." : "";
  entry.updatedAt = new Date().toISOString();
  if (mapped === "done" && !entry.completedAt) entry.completedAt = entry.updatedAt;
  if (mapped === "done") pushOrderEvent(order, "Refund sent", `${inr(entry.amount)} via ${gateway}`);
  await refundAfterChange(env, order, found.key, origin);
  if (mapped !== "failed" && !entry.emailSent) {
    await mailRefundUpdate(env, order, entry, origin);
    if (entry.emailSent) await env.DATA.put(found.key, JSON.stringify(order));
  }
  return { ok: true, refund: entry };
}

/* ---------- API ---------- */
async function api(req, env, url, ctx, internal = false) {
  const p = url.pathname.replace(/\/+$/, "");
  const m = req.method;
  if (!env.DATA) return bad("Website ka data wala hissa abhi juda nahi hai — jisne website banayi hai, use bata do.", 503);

  if (p === "/api/health") return json({ ok: true }); // no config detail for strangers

  /* admin-managed image upload. Files live in KV; store data only keeps /media/<id> URLs. */
  if (p === "/api/admin/media" && m === "POST") {
    const denied = await adminGuard(req, env); if (denied) return denied;
    let d; try { d = await readJSON(req, MAX_MEDIA_JSON_BYTES); } catch { return bad("Image upload is too large or broken."); }
    let decoded; try { decoded = decodeDataUrl(d.dataUrl); } catch (e) { return bad(String(e && e.message || "Invalid image")); }
    const id = crypto.randomUUID();
    await env.DATA.put("media:" + id, decoded.bytes.buffer, { metadata: { contentType: decoded.type, createdAt: new Date().toISOString() } });
    return json({ ok: true, url: "/media/" + id });
  }
  if (p.startsWith("/api/admin/media/") && m === "DELETE") {
    const denied = await adminGuard(req, env); if (denied) return denied;
    const id = p.slice("/api/admin/media/".length); if (!/^[A-Za-z0-9-]+$/.test(id)) return bad("Invalid media id.");
    await env.DATA.delete("media:" + id); return json({ ok: true });
  }

  /* public store */
  if (p === "/api/store" && m === "GET") {
    const s = await getStore(env);
    return json({ ok: true, store: publicViewStore(s), v: s ? s.updatedAt : null, mail: !!(env.MAIL && env.OWNER_EMAIL && env.FROM_EMAIL), admin: !!env.ADMIN_PASSWORD }, 200, { "cache-control": "no-cache" });
  }
  /* tiny "has anything changed?" check that visitors poll; cached 10s at the edge */
  if (p === "/api/version" && m === "GET") {
    const cache = typeof caches !== "undefined" ? caches.default : null;
    const ck = new Request(url.origin + "/api/version");
    if (cache) { const hit = await cache.match(ck); if (hit) return json(await hit.json()); }
    const v = (await env.DATA.get("ver")) || null;
    // edge keeps it 10s (saves KV reads); browsers must always ask again
    if (cache) await cache.put(ck, json({ ok: true, v }, 200, { "cache-control": "public, max-age=10" }));
    return json({ ok: true, v });
  }
  if (p === "/api/store" && m === "PUT") {
    const denied = await adminGuard(req, env); if (denied) return denied;
    let body; try { body = await readJSON(req, MAX_STORE_BYTES); } catch { return bad("Store data is too large or broken."); }
    const pub = publicStore(body);
    if (!Array.isArray(pub.products)) return bad("Store data is missing products.");
    /* Round 15 — settings ki server jaanch (UI jaisi hi): dukaan ka
       phone galat (12345) API se save hokar public me aa gaya tha.
       Galat phone/email/social link par poora save rukega, purani
       sahi value bani rahegi. Sahi phone +91/91/0/0091 se normalize
       hokar saaf roop me save hoga; asal sahi value kabhi nahi rukegi. */
    /* Round 16 — zaroori khana gayab ho to bhi save rukega, purana
       bana rahega: pehle phone/email khana hi hata kar bhejne par
       save ho jata tha aur public me null aa jata tha. Zaroori khane
       wahi jo Settings form me * lage hain: store, email, phone,
       freeShipAbove, shipFee. Social link khali/gayab chalega (icon
       chhup jata hai), par galat link nahi chalega. */
    if (!pub.settings || typeof pub.settings !== "object")
      return bad("Dukaan ki settings adhuri hain — kuch save nahi hua, purani settings waisi hi rakhi hain.");
    {
      const st = pub.settings;
      if (!String(st.store || "").trim())
        return bad("Dukaan ka naam khali hai — naam likho. Kuch save nahi hua, purana naam waisa hi rakha hai.");
      {
        const ten = normalizePhone(st.phone);
        if (!ten) return bad("Dukaan ka phone number sahi nahi hai — 10-digit mobile number likho (6, 7, 8 ya 9 se shuru). +91, 0 ya 0091 aage ho to chalega. Purana number waisa hi rakha hai, kuch save nahi hua.");
        st.phone = "+91 " + ten.slice(0, 5) + " " + ten.slice(5);
      }
      {
        const em = String(st.email || "").trim();
        if (!RULES.email(em)) return bad("Dukaan ka email sahi nahi hai — sahi email likho, jaise support@greenocean.co.in. Purana email waisa hi rakha hai, kuch save nahi hua.");
        st.email = em;
      }
      for (const [key, label] of [["instagram", "Instagram"], ["facebook", "Facebook"], ["youtube", "YouTube"], ["domain", "Website address"]]) {
        if (!(key in st)) continue;
        const v = String(st[key] || "").trim();
        if (!v) { st[key] = ""; continue; }
        /* Round 16 — HTTPS:// bade akshar me likha asal link bhi
           chalega; scheme + website-naam chhote akshar me normalize
           hoga, aage ka raasta (username) jaisa likha waisa rahega. */
        let u = null;
        try { u = new URL(v); } catch (e) {}
        if (!u || !/^https?:$/.test(u.protocol) || !u.hostname.includes(".") || /\s/.test(v))
          return bad(label + " ka link sahi nahi hai — poora link https:// se shuru karke likho, ya khana khali chhod do. Kuch save nahi hua.");
        st[key] = u.protocol + "//" + u.host + u.pathname + u.search + u.hash;
      }
      /* Keemat wale khane: UI number mangta hai; galat/negative/gayab
         server par bhi na save ho (delivery hisaab bigad jayega). */
      /* Delivery daam me shamil hai — ye khane ab istemal me nahi,
         hamesha 0 rahenge, malik galti se charge wapas nahi laga sakta. */
      st.freeShipAbove = 0; st.shipFee = 0;
    }
    /* Server-side coupon guard: percent 0–90, no duplicate codes — browser
       checks alone are not enough. */
    if (Array.isArray(pub.coupons)) {
      const seen = new Set();
      for (const k of pub.coupons) {
        if (!k) continue;
        const code = String(k.code || "").trim().toUpperCase();
        if (!code) return bad("A coupon has no code. Please fix it in Admin → Coupons.");
        if (seen.has(code)) return bad(`Duplicate coupon code “${code}” — each code can exist only once. Please fix it in Admin → Coupons.`);
        seen.add(code);
        if (k.type === "percent" && (!Number.isInteger(Number(k.value)) || Number(k.value) < 0 || Number(k.value) > 90))
          return bad(`Coupon “${code}” has ${k.value}% off — percent must be between 0 and 90. Please fix it in Admin → Coupons.`);
        if (Number(k.min || 0) < 0) return bad(`Coupon “${code}” has a negative minimum order.`);
      }
    }
    const oldStore = await getStore(env);
    /* Daam me delivery shamil wala nishan hamesha bana rahe. Purane
       browser (migration se pehle ke daam) se publish ho to har daam
       me ₹59 jod kar sahi karo — dobara judna bhi nahi, ghatna bhi nahi. */
    if (oldStore && oldStore.settings && oldStore.settings.priceDelivery59Applied) {
      pub.settings.priceDelivery59Applied = true;
      const oldById = new Map((oldStore.products || []).map((p) => [p && p.id, p]));
      const looksOld = (pub.products || []).length > 0 && (pub.products || []).every((p) => {
        const o = p && oldById.get(p.id);
        return !o || Number(p.price) === Number(o.price) - 59 || Number(p.price) === Number(o.price);
      }) && (pub.products || []).some((p) => { const o = p && oldById.get(p.id); return o && Number(p.price) === Number(o.price) - 59; });
      if (looksOld) for (const p of pub.products) {
        const o = p && oldById.get(p.id);
        if (o && Number(p.price) === Number(o.price) - 59) { p.price = Number(p.price) + 59; if (Number(p.mrp) > 0) p.mrp = Number(p.mrp) + 59; }
      }
    }
    pub.settings.freeShipAbove = 0; pub.settings.shipFee = 0;
    await env.DATA.put("store", JSON.stringify(pub));
    await env.DATA.put("ver", pub.updatedAt);
    try { await deleteUnreferencedOldMedia(env, oldStore, pub); } catch (e) {}
    if (typeof caches !== "undefined") { try { await caches.default.delete(new Request(url.origin + "/api/version")); } catch (e) {} }
    return json({ ok: true, updatedAt: pub.updatedAt });
  }
  if (p === "/api/admin/check" && m === "POST") {
    const denied = await adminGuard(req, env); if (denied) return denied;
    return json({ ok: true });
  }

  /* roz ka backup — dekhna / abhi banana / restore, sirf admin */
  if (p === "/api/admin/backups" && m === "GET") {
    const denied = await adminGuard(req, env); if (denied) return denied;
    const keys = (await listAllKeys(env, "backup:"))
      .filter((k) => /^backup:\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse();
    const list = [];
    for (const k of keys) {
      let meta = {};
      try { const b = JSON.parse((await env.DATA.get(k)) || "{}");
        meta = { createdAt: b.createdAt || "", keyCount: b.keyCount || 0,
                 mediaCount: Array.isArray(b.mediaIds) ? b.mediaIds.length : 0 }; } catch (e) {}
      list.push({ date: k.slice(7), ...meta });
    }
    return json({ ok: true, backups: list, keepDays: BACKUP_KEEP_DAYS });
  }
  if (p === "/api/admin/backups/run" && m === "POST") {
    const denied = await adminGuard(req, env); if (denied) return denied;
    const r = await makeBackup(env, todayIST());
    return json({ ok: true, ...r });
  }
  if (p === "/api/admin/backups/restore" && m === "POST") {
    const denied = await adminGuard(req, env); if (denied) return denied;
    let d; try { d = await readJSON(req); } catch { return bad("Request padh nahi paya."); }
    const date = String(d.date || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || d.confirm !== true)
      return bad("Restore ke liye tareekh aur pakki haan dono chahiye.");
    const r = await restoreBackup(env, date);
    if (!r.ok) return bad(r.error, 404);
    return json({ ok: true, restored: r.restored, date });
  }

  /* coupon validation — used by checkout before the customer proceeds to payment */
  if (p === "/api/coupons/validate" && m === "POST") {
    if (await limited(env, req, "coupon", 20, 600)) return bad("Too many coupon tries. Please wait a few minutes.", 429);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read the coupon request."); }
    const store = (await getStore(env)) || {};
    const code = String(d.code || "").trim().toUpperCase().slice(0, 40);
    /* Error me poora lamba code wapas nahi — chhota karke dikhao. */
    const shown = code.length > 14 ? code.slice(0, 14) + "…" : code;
    const coupon = (store.coupons || []).find((c) => c && String(c.code || "").toUpperCase() === code);
    if (!code) return bad("Pehle coupon code likho, fir Apply dabao.");
    /* Galat aur band dono par ek jaisa aam sandesh — band code guess
       karne par pata na chale ki code asal hai. Rate-limit upar hai. */
    if (!coupon || !coupon.active) return bad(`“${shown}” is order par nahi lag sakta. Code check karke dobara try karo.`);
    const sub = Math.max(0, Number(d.subtotal || 0));
    if (sub < Number(coupon.min || 0)) return bad(couponMinError(shown, coupon.min, sub));
    if (firstOrderOnly(coupon)) {
      const email = String(d.email || "").trim().toLowerCase();
      if (!RULES.email(email)) return bad("Ye pehle order wala coupon hai — pehle Address step me apna email likho, fir coupon lagao.");
      if (await hasPriorOrder(env, email)) return bad(`“${shown}” nahi lagega — is email se pehla order ho chuka hai, aur “${shown}” sirf pehle order par hai.`);
    }
    return json({ ok: true, code: coupon.code, type: coupon.type, value: Number(coupon.value || 0), min: Number(coupon.min || 0), firstOrderOnly: firstOrderOnly(coupon) });
  }

  /* verified customer account sync — no Supabase schema/table changes required */
  if (p === "/api/account/sync" && m === "POST") {
    if (await limited(env, req, "account-sync", 30, 600)) return bad("Too many account sync requests. Please try again shortly.", 429);
    const user = await supabaseUserFromRequest(req);
    if (!user) return bad("Your sign-in session could not be verified. Please sign in again.", 401);
    const account = await rememberRegisteredAccount(env, user);
    return json({ ok: true, account });
  }

  /* account wishlist — signed-in customers only. GET reads the list, PUT
     replaces it (every add/remove while signed in), POST .../merge unions
     the guest browser list into the account list at sign-in. The account is
     taken from the verified Supabase session only; any user id/email in the
     request is ignored, so one customer can never touch another's list. */
  if ((p === "/api/account/wishlist" && (m === "GET" || m === "PUT")) ||
      (p === "/api/account/wishlist/merge" && m === "POST")) {
    if (await limited(env, req, "wishlist", 120, 600)) return bad("Too many wishlist requests. Please try again shortly.", 429);
    const user = await supabaseUserFromRequest(req);
    if (!user) return bad("Please sign in to use your account wishlist.", 401);
    if (await limitedKey(env, "rl:wishlist:" + user.id, 120, 600)) return bad("Too many wishlist requests. Please try again shortly.", 429);
    const store = await getStore(env);
    if (!store || !Array.isArray(store.products)) return bad("Wishlist is temporarily unavailable. Please try again shortly.", 503);
    if (m === "GET") return json({ ok: true, items: await readAccountWishlist(env, user.id, store) });
    let d; try { d = await readJSON(req, 20000); } catch { return bad("Could not read that wishlist request."); }
    const incoming = cleanWishlistIds(d && d.items, store);
    if (!incoming) return bad(`Wishlist must be a list of at most ${WISHLIST_MAX} products.`);
    if (m === "PUT") return json({ ok: true, items: await saveAccountWishlist(env, user.id, incoming) });
    /* merge: account items keep their order, guest-only items append;
       duplicates never appear twice, and the result stays within the cap */
    const merged = await readAccountWishlist(env, user.id, store);
    for (const id of incoming) if (!merged.includes(id) && merged.length < WISHLIST_MAX) merged.push(id);
    return json({ ok: true, items: await saveAccountWishlist(env, user.id, merged) });
  }

  /* loyalty card — signed-in customers only, account taken from the
     verified session. The reply carries stamp counts and the surprise
     message only; the reward item is never named here. */
  if (p === "/api/account/loyalty" && m === "GET") {
    if (await limited(env, req, "loyalty", 60, 600)) return bad("Too many requests. Please try again shortly.", 429);
    const user = await supabaseUserFromRequest(req);
    if (!user) return bad("Please sign in to see your loyalty card.", 401);
    if (await limitedKey(env, "rl:loyalty:" + user.id, 60, 600)) return bad("Too many requests. Please try again shortly.", 429);
    const settings = await loyaltySettings(env);
    const rec = await loyaltyRecord(env, user.email, user.name);
    /* a lowered threshold can unlock a reward on the spot */
    const created = loyaltyConvert(rec, settings);
    if (created.length) {
      await loyaltySave(env, rec);
      await loyaltyEmail(env, { email: rec.email, name: rec.name, kind: "reward",
        view: loyaltyCustomerView(rec, settings), origin: url.origin });
    }
    return json({ ok: true, loyalty: loyaltyCustomerView(rec, settings) });
  }

  /* Mobile-number sign-in stays server-side: the browser never receives the
     account email for a phone number (that lookup used to run against Supabase
     profiles directly and depended entirely on RLS being configured right). */
  if (p === "/api/auth/phone-signin" && m === "POST") {
    let d; try { d = await readJSON(req); } catch { return bad("Could not read that request."); }
    const phone = normalizePhone(d.phone);
    const generic = "That mobile number or password is not right";
    if (!RULES.phone(phone) || !d.pass) return bad(generic, 401);
    if (await limited(env, req, "phonesignin", 8, 600) || await limitedKey(env, "rl:phonesignin:" + phone, 8, 600))
      return bad("Too many sign-in attempts. Please wait a few minutes.", 429);
    const lookupKey = env.SUPABASE_SERVICE_ROLE_KEY; if (!lookupKey) return bad(generic, 401);
    let email = "";
    try {
      const r = await fetchWithTimeout(`${SUPABASE_URL}/rest/v1/profiles?select=email&phone=eq.${encodeURIComponent(phone)}&limit=1`,
        { headers: { apikey: lookupKey, authorization: "Bearer " + lookupKey } });
      if (r.ok) { const rows = await r.json(); email = String((rows && rows[0] && rows[0].email) || "").trim().toLowerCase(); }
    } catch (e) {}
    if (!RULES.email(email)) return bad(generic, 401);
    try {
      const body = { email, password: String(d.pass) };
      if (d.captchaToken) body.gotrue_meta_security = { captcha_token: String(d.captchaToken) };
      const r = await fetchWithTimeout(SUPABASE_URL + "/auth/v1/token?grant_type=password", {
        method: "POST", headers: { apikey: SUPABASE_ANON_KEY, "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.access_token || !data.refresh_token) return bad(generic, 401);
      return json({ ok: true, session: { access_token: data.access_token, refresh_token: data.refresh_token } });
    } catch (e) { return bad("Sign-in is temporarily unavailable. Please try again shortly.", 502); }
  }

  /* orders */
  if (p === "/api/payment/razorpay/order" && m === "POST") {
    if (await limited(env, req, "payorder", 20, 600)) return bad("Too many attempts. Please try again in a few minutes.", 429);
    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return bad("Online payment wala hissa abhi on nahi hai — Cash on Delivery chun lo, ya thodi der me dobara try karo.", 503);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read the request."); }
    const store = (await getStore(env)) || {};
    if (!paymentEnabled(store, "Razorpay")) return bad("Online payment is not available right now. Please choose another payment method.", 409);
    /* State is required before any money moves: refuse to even create the
       gateway order without it. (After payment, /api/orders recovery still
       never loses a paid order over a missing state — see there.) */
    if (!cleanState(d.state)) return bad("Apna state chuno — list me se ek select karo.");
    const pricing = await computeCartPricing(d, store, env);
    if (pricing.error) return bad(pricing.error);
    const loyaltyEmail = await loyaltyGateForPayment(req, env, d, store);
    if (loyaltyEmail && loyaltyEmail.error) return bad(loyaltyEmail.error);
    /* Paisa katne se PEHLE order-key jaanch: same key par pehla order
       ban chuka ho (wahi ya badla payload) to dusri payment shuru hi
       nahi hogi — dohra charge kabhi nahi. */
    const payIdem = await orderIdemRecord(env, d);
    if (payIdem.conflict) return orderKeyConflictResponse(payIdem.conflict);
    if (payIdem.rec && payIdem.rec.state === "done" && payIdem.rec.orderId)
      return json({ ok: false, code: "order_already_placed", existingOrderId: payIdem.rec.orderId,
        error: `Ye order pehle hi ban chuka hai (order ${payIdem.rec.orderId}) — dobara payment nahi liya gaya.` }, 409);
    if (payIdem.rec && payIdem.rec.state === "pending") return orderKeyConflictResponse(payIdem.rec);
    const amountPaise = Math.round(pricing.total * 100);
    if (amountPaise < 100) return bad("Order total is too small to pay online.");
    const auth = btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`);
    const r = await fetchWithTimeout("https://api.razorpay.com/v1/orders", {
      method: "POST", headers: { authorization: `Basic ${auth}`, "content-type": "application/json" },
      body: JSON.stringify({ amount: amountPaise, currency: "INR", receipt: "go_" + Date.now(), notes: { email: String(d.email || "").slice(0, 80), source: "greenocean.co.in" } }),
    });
    if (!r.ok) return bad("Could not start payment. Please try again.", 502);
    const data = await r.json();
    await savePendingDraft(env, "Razorpay", data.id, d, loyaltyEmail);
    return json({ ok: true, orderId: data.id, amount: data.amount, key: env.RAZORPAY_KEY_ID });
  }
  if (p === "/api/payment/cashfree/order" && m === "POST") {
    if (await limited(env, req, "payorder", 20, 600)) return bad("Too many attempts. Please try again in a few minutes.", 429);
    if (!env.CASHFREE_APP_ID || !env.CASHFREE_SECRET_KEY) return bad("Online payment wala hissa abhi on nahi hai — Cash on Delivery chun lo, ya thodi der me dobara try karo.", 503);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read the request."); }
    const store = (await getStore(env)) || {};
    if (!paymentEnabled(store, "Cashfree")) return bad("Online payment is not available right now. Please choose another payment method.", 409);
    /* Same pre-payment state gate as Razorpay above. */
    if (!cleanState(d.state)) return bad("Apna state chuno — list me se ek select karo.");
    const pricing = await computeCartPricing(d, store, env);
    if (pricing.error) return bad(pricing.error);
    const loyaltyEmail = await loyaltyGateForPayment(req, env, d, store);
    if (loyaltyEmail && loyaltyEmail.error) return bad(loyaltyEmail.error);
    const payIdem = await orderIdemRecord(env, d);
    if (payIdem.conflict) return orderKeyConflictResponse(payIdem.conflict);
    if (payIdem.rec && payIdem.rec.state === "done" && payIdem.rec.orderId)
      return json({ ok: false, code: "order_already_placed", existingOrderId: payIdem.rec.orderId,
        error: `Ye order pehle hi ban chuka hai (order ${payIdem.rec.orderId}) — dobara payment nahi liya gaya.` }, 409);
    if (payIdem.rec && payIdem.rec.state === "pending") return orderKeyConflictResponse(payIdem.rec);
    if (pricing.total < 1) return bad("Order total is too small to pay online.");
    if (!RULES.email(d.email)) return bad("A valid email is required.");
    if (!RULES.phone(d.phone)) return bad("A valid 10-digit mobile number is required.");
    const orderId = "go" + Date.now() + randomCode(6).toLowerCase();
    const r = await fetchWithTimeout("https://api.cashfree.com/pg/orders", {
      method: "POST",
      headers: { "x-client-id": env.CASHFREE_APP_ID, "x-client-secret": env.CASHFREE_SECRET_KEY, "x-api-version": "2023-08-01", "content-type": "application/json" },
      body: JSON.stringify({ order_id: orderId, order_amount: pricing.total, order_currency: "INR", order_note: "Green Ocean order for " + String(d.email).trim().toLowerCase().slice(0, 80),
        customer_details: { customer_id: "cust" + Date.now(), customer_phone: normalizePhone(d.phone), customer_email: String(d.email).trim().toLowerCase() } }),
    });
    if (!r.ok) return bad("Could not start payment. Please try again.", 502);
    const data = await r.json();
    await savePendingDraft(env, "Cashfree", data.order_id, d, loyaltyEmail);
    return json({ ok: true, orderId: data.order_id, sessionId: data.payment_session_id });
  }
  if (p === "/api/orders" && m === "POST") {
    if (!internal && await limited(env, req, "order", 10, 600)) return bad("Too many orders from this connection. Please try again in a few minutes.", 429);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read the order."); }
    if (d.website) return json({ ok: true, id: "0" }); // honeypot
    const errs = [];
    if (!RULES.name(d.name)) errs.push("name"); if (!RULES.phone(d.phone)) errs.push("phone"); if (!RULES.email(d.email)) errs.push("email");
    if (!RULES.address(d.address)) errs.push("address"); if (!RULES.pin(d.pin)) errs.push("pin"); if (!RULES.city(d.city)) errs.push("city"); if (!RULES.note(d.note)) errs.push("note");
    /* State is required at checkout. It is enforced here for direct COD
       orders (no money has moved yet). For paid orders and webhook recovery
       a missing/invalid state must never lose a paid order, so it is stored
       only when it is a real state name. */
    if (!internal && d.pay === "COD" && !cleanState(d.state)) errs.push("state");
    if (!Array.isArray(d.items) || !d.items.length || d.items.length > 50) errs.push("items");
    /* Gift note lamba ho to pata ki tarah saaf error, kata hua save nahi.
       Paid/webhook raaste par paisa lag chuka hota hai — wahan order
       khona nahi chahiye, isliye ye jaanch sirf seedhe (bina-payment)
       order par hai; payment se pehle computeCartPricing rokta hai. */
    if (!internal && d.pay === "COD" && String(d.note || "").length > 200) errs.push("note");
    /* Galat quantity rate-limit se pehle pakdo — saaf Hinglish error,
       chup-chaap 1 nahi, aur COD ginati bhi nahi khayegi */
    if (!internal && d.pay === "COD" && Array.isArray(d.items) && d.items.some(it=>it&&validQty(it.qty)===null))
      return bad(QTY_ERROR);
    const plErr = placeError(d); if (plErr && errs.length) return bad(plErr);
    /* Farzi pincode wala seedha (COD/bina-payment) order yahi ruke.
       Internal paid/webhook order par ye rok nahi — paisa aa chuka
       hota hai, order khona nahi chahiye; payment se pehle wali
       jaanch (computeCartPricing) farzi pincode pehle hi rok deti hai. */
    if (!internal && plErr) return bad(plErr);
    if (errs.length) return bad("Ye khane check karo: " + errs.map(e=>({name:"naam",phone:"mobile number",email:"email",address:"pata",pin:"pincode",city:"sheher",state:"state",items:"basket",note:"gift note (200 akshar ke andar rakho)"}[e]||e)).join(", "));
    // Only real, verifiable payment routes exist. A bare "UPI"/"Card" label from
    // the API used to create an unpaid order that looked paid.
    if (!["COD", "Razorpay", "Cashfree"].includes(d.pay)) return bad("Please choose Cash on Delivery or online payment.");
    /* Double-submit ki pehli jaanch COD rate-limit se pehle — dobara
       bheja gaya wahi order limit kha kar 429 nahi dega, wahi purana
       order wapas milega. Paid order par payment-ref wali jaanch hi
       asal hai (neeche), isliye wahan ye raasta nahi. */
    const idem = internal ? null : await orderIdemRecord(env, d);
    if (idem && d.pay === "COD" && idem.conflict) return orderKeyConflictResponse(idem.conflict);
    if (idem && d.pay === "COD" && idem.rec) {
      if (idem.rec.state === "done" && idem.rec.orderId) {
        const ex = await findOrder(env, idem.rec.orderId);
        if (ex && String(ex.order.email || "").toLowerCase() === String(d.email).trim().toLowerCase())
          return duplicateOrderResponse(ex.order);
      }
      if (idem.rec.state === "pending")
        return bad("Tumhara order abhi ban raha hai — thoda ruko, dobara dabane ki zaroorat nahi. Order ID email par aa jayega.", 409);
    }
    const orderStore0 = (await getStore(env)) || {};
    if (d.pay === "COD" && !paymentEnabled(orderStore0, "COD")) return bad("Cash on Delivery is not available right now. Please pay online.", 409);
    let codConfirmation = "";
    if (d.pay === "COD" && !internal) {
      const phoneDigits = normalizePhone(d.phone);
      if (await limited(env, req, "cod", 5, 3600)) return bad("Too many Cash on Delivery orders from this connection. Please try again later or pay online.", 429);
      const codDayKey = `codcount:${phoneDigits}:${todayIST()}`;
      const codToday = parseInt((await env.DATA.get(codDayKey)) || "0", 10);
      if (codToday >= 3) return bad("This mobile number already has 3 Cash on Delivery orders today. Please pay online or contact us.", 429);
      const ts = await verifyTurnstile(env, d.turnstileToken, req);
      if (ts.configured && !ts.ok) return bad("Please complete the security check and try again.");
      // No captcha secret configured yet: the order is taken but flagged so the
      // owner confirms by phone/WhatsApp before dispatch (and it auto-cancels
      // after 72 hours unconfirmed, releasing the reserved stock).
      codConfirmation = ts.ok ? "captcha-verified" : "pending";
    }
    const orderEmail0 = String(d.email).trim().toLowerCase();
    let paymentInfo = null;
    if (d.pay === "Razorpay") {
      if (!env.RAZORPAY_KEY_SECRET || !d.razorpay_order_id || !d.razorpay_payment_id || !d.razorpay_signature) return bad("Payment details missing.");
      const sigOk = await verifyRazorpaySignature(d.razorpay_order_id, d.razorpay_payment_id, d.razorpay_signature, env.RAZORPAY_KEY_SECRET);
      if (!sigOk) return bad("Payment verification failed. If money was deducted, it will be auto-refunded within a few days; contact us if it isn't.");
      const info = await razorpayOrderStatus(d.razorpay_order_id, env);
      if (!info || !(info.amountPaid > 0)) return bad("Payment could not be confirmed. Please try again or contact us if money was deducted.");
      paymentInfo = { gateway: "Razorpay", ref: d.razorpay_payment_id, orderRef: d.razorpay_order_id, amountPaid: info.amountPaid };
    } else if (d.pay === "Cashfree") {
      if (!env.CASHFREE_SECRET_KEY || !d.cashfree_order_id) return bad("Payment details missing.");
      const info = await cashfreeOrderStatus(d.cashfree_order_id, env);
      if (!info || info.status !== "PAID" || !(info.amountPaid > 0)) return bad("Payment could not be confirmed. Please try again or contact us if money was deducted.");
      paymentInfo = { gateway: "Cashfree", ref: info.cfOrderId || d.cashfree_order_id, orderRef: d.cashfree_order_id, amountPaid: info.amountPaid };
    }
    if (paymentInfo) {
      // one payment can only ever create one order (stops replay), and a repeated submit just returns the same order
      const prior = await env.DATA.get("pay:" + paymentInfo.gateway + ":" + paymentInfo.ref);
      if (prior) {
        const ex = await findOrder(env, prior);
        if (ex && String(ex.order.email || "").toLowerCase() === orderEmail0) {
          const o2 = ex.order;
          return json({ ok: true, id: o2.id, total: o2.total, subtotal: o2.subtotal, discount: o2.discount, delivery: o2.delivery, coupon: o2.coupon, items: publicOrderItems(o2.items), ownerMailed: false, customerMailed: false, duplicate: true });
        }
        return bad("This payment has already been used for another order.");
      }
    }
    // If money was taken but the order can't be created (stock/coupon/price changed), never lose track of it.
    const failOrder = async (msg) => {
      if (!paymentInfo) return bad(msg);
      logEvent("payment_fail", { gateway: paymentInfo && paymentInfo.gateway || "webhook" }); await env.DATA.put("payfail:" + Date.now() + ":" + paymentInfo.ref, JSON.stringify({ ...paymentInfo, email: orderEmail0, phone: normalizePhone(d.phone), name: String(d.name), reason: msg, at: new Date().toISOString() }));
      ctx.waitUntil(mailOwner(env, { subject: `⚠️ Payment received but order NOT created — ${paymentInfo.ref}`,
        text: `${paymentInfo.gateway} payment ${paymentInfo.ref} of ${inr(paymentInfo.amountPaid)} from ${d.name} (${orderEmail0}, ${d.phone}) could not become an order: ${msg}`,
        html: shell("Payment received, order not created", `<table style="width:100%;font-size:14px">${row("Gateway", paymentInfo.gateway)}${row("Payment ref", paymentInfo.ref)}${row("Amount", inr(paymentInfo.amountPaid))}${row("Customer", String(d.name))}${row("Email", orderEmail0)}${row("Mobile", String(d.phone))}${row("Why", msg)}</table><p style="font-size:14px;line-height:1.6">Please refund this payment from your ${esc(paymentInfo.gateway)} dashboard or contact the customer.</p>`, env) }).catch(() => {}));
      return bad(msg + " Your payment was received, our team has been alerted and will refund or contact you shortly.");
    };
    const store = orderStore0;
    const verifiedUser = await supabaseUserFromRequest(req);
    const pinErr = pinBlockedError(store, d.pin);
    if (pinErr) return await failOrder(pinErr);
    if (paymentInfo && !paymentEnabled(store, d.pay)) return await failOrder("This payment method was switched off by the store.");
    const prods = new Map((store.products || []).map((x) => [x.id, x]));
    const items = [];
    for (const it of mergeItemLines(d.items)) {
      const qty = validQty(it && it.qty);
      if (qty === null) return await failOrder(QTY_ERROR);
      const pr = prods.get(it.id);
      // price always comes from the published store, never from the browser
      if (!pr) return await failOrder(`“${String(it.name || it.id).slice(0, 40)}” is no longer available.`);
      const price = Number(pr.price);
      if (pr && pr.active === false) return await failOrder("Basket ka ek plant ab uplabdh nahi hai — use hata kar dobara try karo.");
      if (!(price > 0)) return await failOrder("A product in your basket has no price.");
      if (pr && Number(pr.stock || 0) < qty) return await failOrder(`Only ${Math.max(0, Number(pr.stock || 0))} of “${String(pr.name || it.id).slice(0, 40)}” is left in stock.`);
      items.push({ id: String(it.id), name: pr ? pr.name : String(it.name || "").slice(0, 80), price, qty, art: pr ? pr.art : it.art || "", img: pr && pr.img && pr.img.startsWith("img:") ? pr.img : "" });
    }
    /* Loyalty surprise gift: the browser only asks (loyaltyReward: true).
       The account is the verified sign-in — or, on the internal webhook
       path only, the email verified when the payment order was created —
       and it must be the order's own email. Item and ₹0 price are chosen
       here; the customer-facing name is only ever "Surprise gift", the
       real name rides along as giftName for admin packing. */
    let loyaltyGift = null;
    if (d.loyaltyReward === true) {
      const identity = (verifiedUser && verifiedUser.email) ||
        (internal ? String(d.loyaltyEmail || "").trim().toLowerCase() : "");
      if (!identity || identity !== orderEmail0)
        return await failOrder("Please sign in with the account that earned the reward to add your free surprise gift.");
      const check = await loyaltyCheckRedemption(env, identity, store, items);
      if (check.error) return await failOrder(check.error);
      loyaltyGift = check;
      items.push({ id: String(check.product.id), name: "Surprise gift", giftName: String(check.product.name || ""),
        price: 0, qty: 1, art: check.product.art || "", img: "", loyaltyReward: true });
    }
    const s = store.settings || {};
    const sub = items.reduce((x, i) => x + i.price * i.qty, 0);
    let off = 0, ship = 0, coupon = ""; /* delivery daam me shamil, hamesha FREE */
    if (d.coupon) {
      const code = String(d.coupon).trim().toUpperCase();
      const c = (store.coupons || []).find((k) => k && String(k.code || "").toUpperCase() === code);
      if (code === "FREESHIP") return await failOrder("Delivery pehle se FREE hai — har product ke daam me delivery shamil hai, isliye FREESHIP code ki zaroorat nahi hai.");
    if (!c || !c.active) return await failOrder(`“${code.slice(0, 14)}” is order par nahi lag sakta. Code check karke dobara try karo.`);
      if (sub < Number(c.min || 0)) return await failOrder(couponMinError(code, c.min, sub));
      if (firstOrderOnly(c) && await hasPriorOrder(env, String(d.email).trim().toLowerCase())) return await failOrder(`“${code}” nahi lagega — is email se pehla order ho chuka hai, aur “${code}” sirf pehle order par hai.`);
      coupon = String(c.code || code).toUpperCase();
      if (c.type === "percent") off = Math.min(Math.round((sub * Math.min(90, Math.max(0, Number(c.value || 0)))) / 100), sub);
      if (c.type === "ship") ship = 0;
    }
    const computedTotal = sub - off + ship;
    // Underpaid (cart changed after the payment was sized, or a tampered cart) => no order, owner alerted.
    if (paymentInfo && paymentInfo.amountPaid < computedTotal - 0.02) return await failOrder(`The order total is ${inr(computedTotal)} but ${inr(paymentInfo.amountPaid)} was paid.`);
    const total = computedTotal;
    const overpaid = !!paymentInfo && paymentInfo.amountPaid > computedTotal + 0.02;
    /* Idempotency claim: saari jaanch pass hone ke baad, order banne se
       theek pehle. Dusri koshish yahan done/pending record dekh kar wahi
       order wapas degi (paid par failOrder malik ko alert karega taaki
       dusri payment refund ho sake). Claim 2 minute me khud khatm ho
       jata hai agar beech me kuch gir jaye — retry hamesha mumkin hai. */
    if (idem) {
      const fresh = await orderIdemRecord(env, d);
      if (fresh.conflict) {
        /* Paisa kat chuka ho to naya order nahi, malik ko alert +
           refund raasta (failOrder); bina payment ke saaf confirm-jawab. */
        if (paymentInfo) return await failOrder(fresh.conflict.orderId
          ? `Pehla order ban chuka hai (order ${fresh.conflict.orderId}), isliye is payment ka dusra order nahi banaya gaya.`
          : "Tumhara pehla order abhi ban raha hai, isliye is payment ka dusra order nahi banaya gaya.");
        return orderKeyConflictResponse(fresh.conflict);
      }
      if (fresh.rec && fresh.rec.state === "done" && fresh.rec.orderId) {
        const ex = await findOrder(env, fresh.rec.orderId);
        if (ex && String(ex.order.email || "").toLowerCase() === orderEmail0) {
          if (paymentInfo && !(ex.order.payment && ex.order.payment.ref === paymentInfo.ref))
            return await failOrder("Ye order pehle hi ban chuka hai, isliye dusri payment ka order nahi banaya gaya.");
          return duplicateOrderResponse(ex.order);
        }
      }
      if (fresh.rec && fresh.rec.state === "pending")
        return await failOrder("Tumhara order abhi ban raha hai — thoda ruko, dobara dabane ki zaroorat nahi.");
      await env.DATA.put(idem.key, JSON.stringify({ state: "pending", fp: idem.fp, email: orderEmail0, at: new Date().toISOString() }), { expirationTtl: 120 });
    }
    const id = await uniqueOrderId(env); // GO + FY year + 6 random digits, uniqueness-checked
    const createdAt = new Date().toISOString();
    const orderEmail = String(d.email).trim().toLowerCase();
    const accountRegistered = !!(verifiedUser && verifiedUser.email === orderEmail);
    if (accountRegistered) await rememberRegisteredAccount(env, verifiedUser);
    const order = { id, name: String(d.name).trim(), phone: normalizePhone(d.phone), email: orderEmail,
      address: composeAddress(d.address, d.city, cleanState(d.state), d.pin),
      city: String(d.city).trim(), state: cleanState(d.state), items, subtotal: sub, discount: off, delivery: ship,
      total, coupon, pay: d.pay, codConfirmation, note: String(d.note || "").slice(0, 200),
      via: d.via === "WhatsApp" && d.pay === "COD" ? "WhatsApp" : "Website", status: "Processing", fulfillmentStatus: "Unfulfilled", courier: "", awb: "", trackingUrl: "", adminNote: overpaid ? `Customer paid ${inr(paymentInfo.amountPaid)} but the order total is ${inr(computedTotal)} — refund the difference.` : (codConfirmation === "pending" ? "COD — confirm with customer before dispatch." : ""),
      payment: paymentInfo || undefined,
      accountRegistered, accountId: accountRegistered ? verifiedUser.id : "",
      loyaltyRewardId: loyaltyGift ? loyaltyGift.reward.id : "",
      stockRestored: false, refundStatus: "", returnStatus: "", date: todayIST(), createdAt, events: [{ status: "Processing", note: "Order received", at: createdAt }] };
    if (paymentInfo) {
      await env.DATA.put("pay:" + paymentInfo.gateway + ":" + paymentInfo.ref, id);
      /* Gateway-order → our order, so a refund webhook can find its order
         even for a refund started in the gateway dashboard. */
      if (paymentInfo.orderRef)
        await env.DATA.put("payorder:" + paymentInfo.gateway + ":" + paymentInfo.orderRef, id);
    }
    const orderKey = "order:" + order.createdAt + ":" + id;
    await env.DATA.put(orderKey, JSON.stringify(order));
    await env.DATA.put("orderid:" + id, orderKey);
    logEvent("order_placed", { orderId: id, total: order.total, pay: order.pay });
    await env.DATA.put("ordered:" + order.email, "1");
    if (idem) await env.DATA.put(idem.key,
      JSON.stringify({ state: "done", fp: idem.fp, email: order.email, orderId: id, at: new Date().toISOString() }),
      { expirationTtl: idem.clientKey ? 7 * 24 * 3600 : 600 });
    if (d.pay === "COD") {
      const codDayKey = `codcount:${order.phone.slice(-10)}:${todayIST()}`;
      const codToday = parseInt((await env.DATA.get(codDayKey)) || "0", 10);
      await env.DATA.put(codDayKey, String(codToday + 1), { expirationTtl: 36 * 3600 });
    }
    if (paymentInfo) { try { await env.DATA.delete(`pending:${paymentInfo.gateway}:${paymentInfo.orderRef}`); } catch (e) {} }
    // Inventory is reserved immediately when the order is accepted.
    const LOW_STOCK_AT = 5;
    const lowStockNow = [];
    if (Array.isArray(store.products)) {
      const logs = [];
      for (const it of items) {
        const pr = store.products.find((x) => x.id === it.id); if (!pr) continue;
        const before = Number(pr.stock || 0), after = Math.max(0, before - it.qty); pr.stock = after;
        logs.push({ productId: pr.id, productName: pr.name, before, after, reason: it.loyaltyReward ? "Loyalty surprise gift" : "Website order", ref: id, actor: "system" });
        if (before > LOW_STOCK_AT && after <= LOW_STOCK_AT) lowStockNow.push({ name: pr.name, stock: after });
      }
      await saveStore(env, store, url.origin);
      await Promise.all(logs.map((x) => logInventory(env, x)));
    }
    if (lowStockNow.length) ctx.waitUntil(mailOwner(env, {
      subject: `⚠️ Low stock: ${lowStockNow.map((p) => p.name).join(", ")}`,
      text: lowStockNow.map((p) => `${p.name}: ${p.stock} left`).join("\n"),
      html: shell("Low stock alert", `<p style="font-size:15px;line-height:1.6">These items just dropped to ${LOW_STOCK_AT} or fewer after order ${id}:</p><table style="width:100%;font-size:14px">${lowStockNow.map((p) => row(p.name, p.stock + " left")).join("")}</table><p style="font-size:14px;color:#6B7A72;margin-top:14px">Update stock from Admin → Inventory once you've restocked.</p>`, env),
    }).catch(() => {}));
    /* Guest order → auto-account (see ensureGuestAccount). Runs after the
       order is safely saved and can never fail the order. The password, when
       a new account was created, goes only into the customer email below. */
    let autoAccount = { state: accountRegistered ? "signed-in" : "skipped" };
    if (!accountRegistered) {
      autoAccount = await ensureGuestAccount(env, { email: order.email, name: order.name, phone: order.phone, address: order.address });
      if (autoAccount.state === "created" || autoAccount.state === "existing") {
        order.accountRegistered = true;
        if (autoAccount.userId) order.accountId = autoAccount.userId;
        try { await env.DATA.put(orderKey, JSON.stringify(order)); } catch (e) {}
      }
    }
    /* Spend the loyalty reward exactly once, now the order is safely saved,
       then run the stamp sync: a paid online order earns its stamp here
       (and the stamp/reward email goes out); a COD order earns it when the
       admin marks it Delivered. Neither step can fail the order. */
    if (loyaltyGift) {
      try { await loyaltyConsumeReward(env, loyaltyGift.rec, loyaltyGift.reward, id, loyaltyGift.product); }
      catch (e) { try { await env.DATA.put(`adminlog:${new Date().toISOString()}:${crypto.randomUUID()}`,
        JSON.stringify({ at: new Date().toISOString(), action: "loyalty-consume-failed", orderId: id, rewardId: loyaltyGift.reward.id, email: order.email, actor: "system" })); } catch (e2) {} }
    }
    await loyaltySyncOrder(env, order, url.origin);
    const accountSection = autoAccount.state === "created"
      ? `<div style="background:#EFF6F1;border:1px solid #CFE3D6;border-radius:10px;padding:16px;margin:16px 0">
          <p style="font-size:15px;line-height:1.6;margin:0 0 8px"><b>Your Green Ocean account is ready 🌿</b></p>
          <p style="font-size:14px;line-height:1.65;margin:0 0 8px">We have created an account for you so this order is never lost — sign in any time to see your orders and track delivery, even if you forget the order ID.</p>
          <table style="width:100%;font-size:14px">${row("Sign-in email", order.email)}${row("Password", autoAccount.password)}</table>
          <p style="font-size:14px;line-height:1.65;margin:8px 0 0">Please change this password after your first sign-in. We will never ask for your password on phone or WhatsApp.</p>
          <p style="margin:12px 0 0"><a href="${url.origin}/#/login" style="display:inline-block;background:#0F4632;color:#fff;text-decoration:none;padding:10px 14px;border-radius:8px">Sign in to see your order</a>
          <a href="${url.origin}/#/track?id=${encodeURIComponent(id)}" style="display:inline-block;margin-left:8px;color:#14532d;font-weight:700;text-decoration:none">Track this order</a></p></div>`
      : autoAccount.state === "existing"
      ? `<p style="font-size:14px;line-height:1.65;margin:14px 0">This order is saved to your Green Ocean account. <a href="${url.origin}/#/login" style="color:#14532d;font-weight:700;text-decoration:none">Sign in</a> any time to see your orders and track delivery — or <a href="${url.origin}/#/track?id=${encodeURIComponent(id)}" style="color:#14532d;font-weight:700;text-decoration:none">track this order</a> without signing in.</p>`
      : "";
    const lines = items.map((i) => `<tr><td style="padding:6px 0">${esc(i.name)} × ${i.qty}${i.loyaltyReward ? " 🎁" : ""}</td><td style="padding:6px 0;text-align:right">${i.loyaltyReward ? "Free" : inr(i.price * i.qty)}</td></tr>`).join("");
    const ownerLines = items.map((i) => `<tr><td style="padding:6px 0">${esc(i.loyaltyReward && i.giftName ? i.giftName + " (FREE loyalty surprise gift — pack this)" : i.name)} × ${i.qty}</td><td style="padding:6px 0;text-align:right">${i.loyaltyReward ? "Free" : inr(i.price * i.qty)}</td></tr>`).join("");
    const ownerTable = `<table style="width:100%;border-collapse:collapse;font-size:14px">${ownerLines}
      <tr><td style="padding:6px 0;color:#6B7A72">Delivery</td><td style="text-align:right">${ship ? inr(ship) : "Free"}</td></tr>
      ${off ? `<tr><td style="padding:6px 0;color:#6B7A72">Discount (${esc(coupon)})</td><td style="text-align:right">− ${inr(off)}</td></tr>` : ""}
      <tr><td style="padding:10px 0;font-weight:bold;border-top:1px solid #E2E7E3">Total</td><td style="text-align:right;font-weight:bold;border-top:1px solid #E2E7E3">${inr(order.total)}</td></tr></table>`;
    const table = `<table style="width:100%;border-collapse:collapse;font-size:14px">${lines}
      <tr><td style="padding:6px 0;color:#6B7A72">Delivery</td><td style="text-align:right">${ship ? inr(ship) : "Free"}</td></tr>
      ${off ? `<tr><td style="padding:6px 0;color:#6B7A72">Discount (${esc(coupon)})</td><td style="text-align:right">− ${inr(off)}</td></tr>` : ""}
      <tr><td style="padding:10px 0;font-weight:bold;border-top:1px solid #E2E7E3">Total</td><td style="text-align:right;font-weight:bold;border-top:1px solid #E2E7E3">${inr(order.total)}</td></tr></table>`;
    const invTok = await invoiceToken(env, order);
    const invoiceLinkQ = invTok ? "&t=" + invTok : "&phone=" + encodeURIComponent(order.phone);
    const [ownerMail, custMail] = await Promise.all([
      mailOwner(env, {
        subject: `🛒 New order ${id} — ${order.name} — ${inr(order.total)}`, replyTo: order.email,
        text: `New order ${id}\n${order.name}, ${order.phone}, ${order.email}\n${dedupeAddressDisplay(order.address, order.city, order.state)}\n\n${items.map((i) => `${i.loyaltyReward && i.giftName ? i.giftName + " (FREE loyalty surprise gift — pack this; customer sees only 'Surprise gift')" : i.name} x ${i.qty} = ${inr(i.price * i.qty)}`).join("\n")}\nTotal ${inr(order.total)} (${order.pay})`,
        html: shell(`New order ${id}`, `<table style="width:100%;font-size:14px">${row("Customer", order.name)}${row("Mobile", order.phone)}${row("Email", order.email)}${row("Address", dedupeAddressDisplay(order.address, order.city, order.state))}${row("Payment", order.pay)}${row("Came via", order.via)}${order.note ? row("Gift note", order.note) : ""}</table><hr style="border:0;border-top:1px solid #E2E7E3;margin:14px 0">${ownerTable}`, env),
      }),
      mailCustomer(env, { to: order.email, name: order.name, subject: `Thank you, ${order.name.split(" ")[0]}! Your Green Ocean order ${id} is received 🌿`,
        html: shell(`Thank you, ${order.name.split(" ")[0]}! 🌿`, `<p style="font-size:15px;line-height:1.6">We have received your order and our nursery team is already picking the healthiest plants for you. Your payment method is <b>${esc(order.pay)}</b>. We will contact you on <b>${esc(order.phone)}</b> only if we need to confirm a delivery detail.</p>${loyaltyGift ? `<div style="background:#EFF6F1;border:1px solid #CFE3D6;border-radius:10px;padding:14px 16px;margin:14px 0"><p style="font-size:15px;line-height:1.65;margin:0"><b>🎁 ${esc(LOYALTY_SURPRISE_MSG)}</b> Your loyalty reward has been added to this order, completely free.</p></div>` : ""}${table}<p style="margin:14px 0"><a href="${url.origin}/invoice/${encodeURIComponent(id)}?email=${encodeURIComponent(order.email)}${invoiceLinkQ}" style="color:#14532d;font-weight:700;text-decoration:none">📄 Download your invoice</a></p><p style="font-size:14px;color:#6B7A72;margin-top:14px">Delivering to: ${esc(dedupeAddressDisplay(order.address, order.city, order.state))}</p>${accountSection}<p style="font-size:14px;line-height:1.6">Questions? Just reply to this email.<br>— Team Green Ocean</p>`, env) }),
    ]);
    // Only flags go back to the browser — never the password.
    return json({ ok: true, id, total: order.total, subtotal: sub, discount: off, delivery: ship, coupon, items: publicOrderItems(items), ownerMailed: ownerMail.sent, customerMailed: custMail.sent,
      accountCreated: autoAccount.state === "created", accountLinked: autoAccount.state === "existing",
      loyaltyRewardApplied: !!loyaltyGift });
  }



  /* Payment webhooks: if the customer paid but the browser closed before the
     order was created, the gateway tells us here and we create the order from
     the checkout draft saved when the gateway order was made. Idempotent: the
     pay:<gateway>:<ref> record in /api/orders makes replays return the same order. */
  if (p === "/api/webhooks/razorpay" && m === "POST") {
    if (!env.RAZORPAY_WEBHOOK_SECRET) return bad("Payment ki pushti wala hissa abhi on nahi hai.", 503);
    const raw = await req.text();
    const expected = await hmacHex(env.RAZORPAY_WEBHOOK_SECRET, raw);
    if (!safeEqual(String(req.headers.get("x-razorpay-signature") || ""), expected)) return bad("Invalid signature.", 401);
    let evt; try { evt = JSON.parse(raw || "{}"); } catch { return bad("Bad payload."); }
    /* Refund status updates (subscribe the webhook to refund.created,
       refund.processed, refund.failed). Signature already verified above;
       applying the same event twice is a no-op. */
    if (["refund.created", "refund.processed", "refund.failed"].includes(evt.event)) {
      const rf = evt.payload && evt.payload.refund && evt.payload.refund.entity;
      if (!rf || !rf.id) return json({ ok: true, ignored: true });
      const hint = rf.payment_id ? await env.DATA.get("pay:Razorpay:" + rf.payment_id) : "";
      const applied = await applyGatewayRefundUpdate(env, { gateway: "Razorpay",
        reference: String(rf.receipt || ""), gatewayRefundId: String(rf.id),
        amount: (Number(rf.amount) || 0) / 100, status: rf.status,
        orderHint: hint || "", origin: url.origin });
      return json({ ok: true, ...(applied.duplicate ? { duplicate: true } : {}),
        ...(applied.orphan ? { orphan: true } : {}) });
    }
    const pay = evt && evt.payload && evt.payload.payment && evt.payload.payment.entity;
    if (!["payment.captured", "order.paid"].includes(evt.event) || !pay || !pay.id || !pay.order_id) return json({ ok: true, ignored: true });
    if (await env.DATA.get("pay:Razorpay:" + pay.id)) return json({ ok: true, duplicate: true });
    const draft = await env.DATA.get("pending:Razorpay:" + pay.order_id, "json");
    if (!draft) {
      logEvent("payment_fail", { gateway: "Razorpay", reason: "webhook_no_draft" }); await env.DATA.put("payfail:" + Date.now() + ":" + pay.id, JSON.stringify({ gateway: "Razorpay", ref: pay.id, orderRef: pay.order_id, amountPaid: (pay.amount || 0) / 100, reason: "Webhook: no checkout draft found", at: new Date().toISOString() }));
      ctx.waitUntil(mailOwner(env, { subject: `⚠️ Razorpay payment ${pay.id} received but no order draft found`,
        text: `Razorpay payment ${pay.id} of ${inr((pay.amount || 0) / 100)} (order ${pay.order_id}) arrived by webhook but no checkout details were saved. Please check the Razorpay dashboard and contact/refund the customer.`,
        html: shell("Payment received, order not created", `<p style="font-size:14px;line-height:1.6">Razorpay payment <b>${esc(pay.id)}</b> of ${inr((pay.amount || 0) / 100)} arrived but no checkout details were saved for it. Please check the Razorpay dashboard and contact or refund the customer.</p>`, env) }).catch(() => {}));
      return json({ ok: true, orphan: true });
    }
    const signature = await hmacHex(env.RAZORPAY_KEY_SECRET || "", pay.order_id + "|" + pay.id);
    const inner = new Request(url.origin + "/api/orders", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...draft, pay: "Razorpay", razorpay_order_id: pay.order_id, razorpay_payment_id: pay.id, razorpay_signature: signature }) });
    const res = await api(inner, env, new URL(url.origin + "/api/orders"), ctx, true);
    return res.status >= 500 ? res : json({ ok: true });
  }
  if (p === "/api/webhooks/cashfree" && m === "POST") {
    const secret = env.CASHFREE_WEBHOOK_SECRET || env.CASHFREE_SECRET_KEY;
    if (!secret) return bad("Payment ki pushti wala hissa abhi on nahi hai.", 503);
    const raw = await req.text();
    const ts = String(req.headers.get("x-webhook-timestamp") || "");
    const expected = await hmacB64(secret, ts + raw);
    if (!ts || !safeEqual(String(req.headers.get("x-webhook-signature") || ""), expected)) return bad("Invalid signature.", 401);
    let evt; try { evt = JSON.parse(raw || "{}"); } catch { return bad("Bad payload."); }
    const data = (evt && evt.data) || {};
    /* Refund status updates (Cashfree "refund status" webhook). Signature
       already verified above; applying the same event twice is a no-op.
       Auto-refunds for failed payment attempts have no order — ignored. */
    if (evt.type === "REFUND_STATUS_WEBHOOK" && data.refund) {
      const rf = data.refund;
      const hint = rf.order_id ? await env.DATA.get("payorder:Cashfree:" + rf.order_id) : "";
      const applied = await applyGatewayRefundUpdate(env, { gateway: "Cashfree",
        reference: String(rf.refund_id || ""),
        gatewayRefundId: String(rf.cf_refund_id || rf.refund_id || ""),
        amount: Number(rf.refund_amount) || 0, status: rf.refund_status,
        orderHint: hint || "", origin: url.origin });
      return json({ ok: true, ...(applied.duplicate ? { duplicate: true } : {}),
        ...(applied.orphan ? { orphan: true } : {}) });
    }
    const cfOrder = data.order || {}, cfPay = data.payment || {};
    const paid = cfPay.payment_status === "SUCCESS" || cfOrder.order_status === "PAID" || evt.type === "PAYMENT_SUCCESS_WEBHOOK";
    if (!paid || !cfOrder.order_id) return json({ ok: true, ignored: true });
    const draft = await env.DATA.get("pending:Cashfree:" + cfOrder.order_id, "json");
    if (!draft) {
      const info = await cashfreeOrderStatus(cfOrder.order_id, env);
      if (info && await env.DATA.get("pay:Cashfree:" + (info.cfOrderId || cfOrder.order_id))) return json({ ok: true, duplicate: true });
      logEvent("payment_fail", { gateway: "Cashfree", reason: "webhook_no_draft" }); await env.DATA.put("payfail:" + Date.now() + ":" + cfOrder.order_id, JSON.stringify({ gateway: "Cashfree", ref: String(cfPay.cf_payment_id || cfOrder.order_id), orderRef: cfOrder.order_id, amountPaid: Number(cfOrder.order_amount || 0), reason: "Webhook: no checkout draft found", at: new Date().toISOString() }));
      ctx.waitUntil(mailOwner(env, { subject: `⚠️ Cashfree payment for ${cfOrder.order_id} received but no order draft found`,
        text: `Cashfree order ${cfOrder.order_id} of ${inr(cfOrder.order_amount || 0)} was paid but no checkout details were saved. Please check the Cashfree dashboard and contact/refund the customer.`,
        html: shell("Payment received, order not created", `<p style="font-size:14px;line-height:1.6">Cashfree order <b>${esc(cfOrder.order_id)}</b> of ${inr(cfOrder.order_amount || 0)} was paid but no checkout details were saved. Please check the Cashfree dashboard and contact or refund the customer.</p>`, env) }).catch(() => {}));
      return json({ ok: true, orphan: true });
    }
    const inner = new Request(url.origin + "/api/orders", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...draft, pay: "Cashfree", cashfree_order_id: cfOrder.order_id }) });
    const res = await api(inner, env, new URL(url.origin + "/api/orders"), ctx, true);
    return res.status >= 500 ? res : json({ ok: true });
  }

  /* signed-in browser order refresh */
  if (p === "/api/orders/status" && m === "POST") {
    if (await limited(env, req, "orderstatus", 30, 600)) return bad("Too many requests. Please try again in a few minutes.", 429);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read that request."); }
    const email = String(d.email || "").trim().toLowerCase(), ids = Array.isArray(d.ids) ? d.ids.slice(0, 30).map(String) : [];
    if (!RULES.email(email) || !ids.length) return bad("Account email and order numbers are required.");
    const phones = (d.phones && typeof d.phones === "object") ? d.phones : {};
    const out = [];
    for (const id of ids) {
      const found = await findOrder(env, id); if (!found) continue;
      if (!await orderOwnership(req, env, found.order, email, phones[id] || d.phone)) continue;
      out.push(stripCustomerOrder(found.order));
    }
    return json({ ok: true, orders: out });
  }

  /* signed-in customer's full order history, from the server — so orders
     show on any phone after login, not only in the browser that ordered.
     Ownership is the verified Supabase token; the email comes from the token,
     never from the request body. */
  if (p === "/api/orders/mine" && m === "POST") {
    if (await limited(env, req, "ordermine", 30, 600)) return bad("Too many requests. Please try again in a few minutes.", 429);
    const user = await supabaseUserFromRequest(req);
    if (!user || !user.email) return bad("Please sign in to see your orders.", 401);
    const email = String(user.email).trim().toLowerCase();
    const out = [];
    let cursor;
    do {
      const l = await env.DATA.list({ prefix: "order:", limit: 1000, ...(cursor ? { cursor } : {}) });
      for (const k of l.keys) {
        const order = await env.DATA.get(k.name, "json");
        if (order && String(order.email || "").trim().toLowerCase() === email)
          out.push(stripCustomerOrder(order));
      }
      if (l.list_complete) break;
      cursor = l.cursor;
    } while (cursor);
    out.sort((a, b) => String(b.createdAt || b.date || "").localeCompare(String(a.createdAt || a.date || "")));
    return json({ ok: true, orders: out.slice(0, 50) });
  }

  /* guest order tracking: order id + the mobile number used at checkout
     (full number, or its last 4 digits). Rate-limited per connection and per
     order id; the reply carries status only — no email, no full address. */
  if (p === "/api/orders/track" && m === "POST") {
    if (await limited(env, req, "ordertrack", 10, 600)) return bad("Too many tracking tries. Please wait a few minutes.", 429);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read that request."); }
    const id = String(d.id || "").trim().toUpperCase();
    /* Poora 10-digit mobile hi chalega (+91/0 aage ho to theek) — sirf
       aakhri 4 digit se order khulna suraksha ke liye theek nahi tha. */
    const phone = normalizePhone(d.phone);
    const generic = "Is order ID aur mobile number se koi order nahi mila. Dono check karke dobara try karo — poora 10-digit mobile number chahiye.";
    if (!/^[A-Z0-9-]{4,40}$/.test(id) || !phone) return bad(generic, 404);
    if (await limitedKey(env, "rl:ordertrack:" + id, 10, 600)) return bad("Too many tracking tries for this order. Please wait a few minutes.", 429);
    const found = await findOrder(env, id);
    if (!found) return bad(generic, 404);
    const o = found.order;
    if (normalizePhone(o.phone) !== phone) return bad(generic, 404);
    const refund = customerRefundView(o);
    return json({ ok: true, order: {
      id: o.id, status: o.status, date: o.date, createdAt: o.createdAt || "",
      items: (o.items || []).map((i) => ({ name: i.name, qty: i.qty, price: i.price })),
      total: o.total, pay: o.pay, courier: o.courier || "", awb: o.awb || "",
      trackingUrl: safeStoredUrl(o.trackingUrl || "", false) === "#/shop" ? "" : (o.trackingUrl || ""),
      events: (o.events || []).map((e) => ({ status: e.status, at: e.at })),
      ...(refund ? { refund } : {}),
    } });
  }

  /* customer order cancellation — only before shipment */
  if (p === "/api/orders/cancel" && m === "POST") {
    if (await limited(env, req, "cancel", 8, 600)) return bad("Too many requests. Please try again in a few minutes.", 429);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read that request."); }
    const id = String(d.id || "").trim(), email = String(d.email || "").trim().toLowerCase();
    if (!id || !RULES.email(email)) return bad("Order number and account email are required.");
    const found = await findOrder(env, id); if (!found) return bad("Order not found.", 404);
    const order = found.order;
    if (!await orderOwnership(req, env, order, email, d.phone)) return bad("This order does not match that account.", 403);
    if (!["Processing", "Packed"].includes(order.status)) return bad("This order can no longer be cancelled online. Please contact support.");
    const store = await getStore(env);
    if (store && Array.isArray(store.products) && !order.stockRestored) {
      const logs = [];
      for (const it of order.items || []) {
        const pr = store.products.find((x) => x.id === it.id); if (!pr) continue;
        const before = Number(pr.stock || 0), after = before + Number(it.qty || 0); pr.stock = after;
        logs.push({ productId: pr.id, productName: pr.name, before, after, reason: "Customer cancellation", ref: order.id, actor: "customer" });
      }
      await saveStore(env, store, url.origin); await Promise.all(logs.map((x) => logInventory(env, x))); order.stockRestored = true;
    }
    order.status = "Cancelled"; order.cancelledAt = new Date().toISOString(); pushOrderEvent(order, "Cancelled", "Cancelled by customer");
    await env.DATA.put(found.key, JSON.stringify(order));
    await loyaltySyncOrder(env, order, url.origin);
    await loyaltyRestoreRewardForOrder(env, order);
    /* Paid online order: the full remaining amount goes back through the
       gateway automatically. A gateway failure never blocks the cancel —
       the failed refund stays on the order for the admin to retry. */
    let refundNote = "";
    if (refundGatewayOf(order) && refundRemaining(order) > 0) {
      const rr = await initiateRefund(env, order, found.key,
        { reason: "Order cancelled by customer", origin: url.origin, actor: "customer" });
      refundNote = rr.ok
        ? ` A refund of ${inr(rr.refund.amount)} has been started to your original payment method; it usually reaches within 5–7 working days.`
        : " Our team will process your refund shortly.";
    }
    await mailOrderUpdate(env, order, "Order cancelled",
      "Your order has been cancelled. Any reserved stock has been released." + refundNote);
    return json({ ok: true, order: stripCustomerOrder(order) });
  }

  /* customer return / refund request */
  if (p === "/api/returns" && m === "POST") {
    if (await limited(env, req, "return", 6, 900)) return bad("Too many return requests. Please try again later.", 429);
    let d; try { d = await readJSON(req, 400000); } catch { return bad("Could not read the return request."); }
    const orderId = String(d.orderId || "").trim(), email = String(d.email || "").trim().toLowerCase();
    if (!orderId || !RULES.email(email) || !RULES.text(d.reason, 2, 100) || !RULES.text(d.details, 8, 1600)) return bad("Please complete the return request.");
    const found = await findOrder(env, orderId); if (!found) return bad("Order not found.", 404);
    const order = found.order;
    if (!await orderOwnership(req, env, order, email, d.phone)) return bad("This order does not match that account.", 403);
    if (order.status !== "Delivered") return bad("A return can be requested after the order is delivered.");
    const delivered = new Date(order.deliveredAt || order.createdAt || order.date); const age = (Date.now() - delivered.getTime()) / 86400000;
    if (Number.isFinite(age) && age > 7.99) return bad("The 7-day return request window for this order has ended.");
    const selected = orderItemsAmount(order, d.items);
    if (!selected.items.length) return bad("Select at least one item from the order.");
    const existingList = await env.DATA.list({ prefix: "return:", limit: 1000 });
    for (const k of existingList.keys) { const r = await env.DATA.get(k.name, "json"); if (r && r.orderId === orderId && !["Rejected", "Closed"].includes(r.status)) return bad("A return request for this order is already open."); }
    const at = new Date().toISOString(), id = "RET" + todayIST().replace(/-/g, "").slice(2) + "-" + randomCode(8);
    const rr = { id, orderId, orderKey: found.key, name: order.name, email: order.email, phone: normalizePhone(order.phone) || order.phone, items: selected.items,
      amount: selected.total, reason: String(d.reason).trim().slice(0, 100), details: String(d.details).trim().slice(0, 1600),
      preferred: ["Refund", "Replacement"].includes(d.preferred) ? d.preferred : "Refund", status: "Requested", resolution: "", adminNote: "",
      replacementStockCommitted: false, createdAt: at, updatedAt: at, date: todayIST(), events: [{ status: "Requested", at, note: "Customer submitted request" }] };
    const key = `return:${at}:${id}`; await env.DATA.put(key, JSON.stringify(rr));
    order.returnStatus = "Requested"; await env.DATA.put(found.key, JSON.stringify(order));
    await mailOwner(env, { subject: `↩️ Return request ${id} — order ${orderId}`, replyTo: order.email,
      text: `${rr.name} requested a ${rr.preferred.toLowerCase()} for ${orderId}.\nReason: ${rr.reason}\n${rr.details}`,
      html: shell(`Return request ${id}`, `<table style="width:100%;font-size:14px">${row("Order", orderId)}${row("Customer", rr.name)}${row("Preferred", rr.preferred)}${row("Reason", rr.reason)}${row("Requested value", inr(rr.amount))}</table><p style="white-space:pre-wrap;line-height:1.6">${esc(rr.details)}</p>`, env) });
    await mailCustomer(env, { to: rr.email, name: rr.name, subject: `We received your return request ${id}`,
      html: shell(`Return request received`, `<p style="font-size:15px;line-height:1.65">We received your request for order <b>${esc(orderId)}</b>. Our team will review it and update you by email.</p><p style="font-size:13px;color:#6B7A72">Request ${esc(id)} · ${esc(rr.preferred)} · ${inr(rr.amount)}</p>`, env) });
    return json({ ok: true, id, status: rr.status, returnStatus: rr.status, amount: rr.amount });
  }

  /* contact */
  if (p === "/api/contact" && m === "POST") {
    if (await limited(env, req, "contact", 5, 600)) return bad("You have sent several messages already. Please wait a few minutes.", 429);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read the message."); }
    if (d.website) return json({ ok: true }); // honeypot
    if (!RULES.name(d.name) || !RULES.email(d.email) || !RULES.phone(d.phone) || !RULES.text(d.msg, 10, 3000)) return bad("Please fill every field correctly.");
    if (await limitedKey(env, "rl:contact-email:" + String(d.email).trim().toLowerCase(), 3, 3600)) return bad("You have sent several messages already. Please wait a few minutes.", 429);
    const msg = { id: crypto.randomUUID(), name: String(d.name).trim(), email: String(d.email).trim().toLowerCase(), phone: normalizePhone(d.phone),
      msg: String(d.msg).trim(), date: todayIST(), createdAt: new Date().toISOString(), read: false };
    await env.DATA.put("msg:" + msg.createdAt + ":" + msg.id, JSON.stringify(msg));
    const first = msg.name.split(" ")[0];
    ctx.waitUntil(Promise.all([
      mailOwner(env, { subject: `✉️ Website message from ${msg.name}`, replyTo: msg.email,
        text: `${msg.name} (${msg.email}, ${msg.phone}) wrote:\n\n${msg.msg}`,
        html: shell(`New message from ${msg.name}`, `<table style="width:100%;font-size:14px">${row("Name", msg.name)}${row("Email", msg.email)}${row("Mobile", msg.phone)}</table><div style="background:#F1F7F3;border-radius:10px;padding:14px;margin-top:12px;font-size:15px;line-height:1.6;white-space:pre-wrap">${esc(msg.msg)}</div><p style="font-size:13px;color:#6B7A72">Press Reply to answer ${esc(msg.name)} directly.</p>`, env) }),
      mailCustomer(env, { to: msg.email, name: msg.name, subject: `Thank you for writing to Green Ocean, ${first} 🌿`,
        html: shell(`Hi ${first}, we got your message 🌿`, `<p style="font-size:15px;line-height:1.6">Thank you for reaching out. A real person from our nursery will read it and reply within one working day.</p><div style="background:#F1F7F3;border-radius:10px;padding:14px;font-size:14px;color:#445;white-space:pre-wrap">${esc(msg.msg)}</div><p style="font-size:14px;line-height:1.6;margin-top:14px">Warm regards,<br>Team Green Ocean</p>`, env) }),
    ]).catch(()=>{}));
    return json({ ok: true });
  }

  /* newsletter */
  if (p === "/api/subscribe" && m === "POST") {
    if (await limited(env, req, "sub", 5, 600)) return bad("Please try again in a few minutes.", 429);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read that."); }
    if (d.website) return json({ ok: true }); // honeypot
    if (!RULES.email(d.email)) return bad("Please enter a valid email.");
    const email = String(d.email).trim().toLowerCase();
    const key = "sub:" + email;
    if (await env.DATA.get(key)) return json({ ok: true, already: true });
    await env.DATA.put(key, JSON.stringify({ id: key, email, date: todayIST() }));
    return json({ ok: true });
  }

  /* reviews from customers wait for approval */
  if (p === "/api/reviews" && m === "POST") {
    if (await limited(env, req, "rev", 5, 600)) return bad("Please try again in a few minutes.", 429);
    let d; try { d = await readJSON(req); } catch { return bad("Could not read the review."); }
    if (d.website) return json({ ok: true }); // honeypot
    const rating = parseInt(d.rating, 10);
    if (!RULES.name(d.name) || !RULES.text(d.text, 3, 1000) || !(rating >= 1 && rating <= 5) || !RULES.text(d.product, 2, 80)) return bad("Please fill the review correctly.");
    const photo = String(d.photo || "");
    if (photo && (!/^data:image\/jpeg;base64,/i.test(photo) || photo.length > 160000)) return bad("That review photo is too large or is not a supported image.");
    const rv = { id: "r" + Date.now().toString(36), product: String(d.product), name: String(d.name).trim(), rating, text: String(d.text).trim(), ...(photo ? { photo } : {}), date: todayIST(), status: "Pending" };
    await env.DATA.put("rev:" + rv.id, JSON.stringify(rv));
    return json({ ok: true });
  }

  /* ---------- admin commerce ---------- */
  if (p.startsWith("/api/admin/")) {
    const denied = await adminGuard(req, env); if (denied) return denied;
    /* Full stored store for the signed-in admin only (all coupons + hidden
       customers). The public /api/store never contains these. */
    if (p === "/api/admin/store" && m === "GET") {
      const s = await getStore(env);
      /* Never echo legacy admin credentials back, even to the signed-in
         admin. Coupons (incl. secret ones) and hiddenCustomers are returned
         in full so publishing can never wipe them. */
      let store = s;
      if (s && s.settings && typeof s.settings === "object") {
        const { adminPass, adminEmail, ...settings } = s.settings;
        store = { ...s, settings };
      }
      return json({ ok: true, store, v: s ? s.updatedAt : null });
    }
    /* Plant identification from a photo (Pl@ntNet, free tier). The API key
       lives only in a server secret; without it this stays off
       and the admin form falls back to OCR/manual naming. Only the admin's
       own product photo is sent, never a customer photo. */
    if (p === "/api/admin/identify-plant" && m === "POST") {
      if (!env.PLANTNET_API_KEY) return json({ ok: false, disabled: true,
        error: "Photo se plant pehchanne wala hissa abhi on nahi hai — plant ka naam haath se likh do. Ye hissa website banane wale ke haath me hai, use bata do, wo on kar dega." });
      if (await limited(env, req, "identify", 30, 3600)) return bad("Too many identification requests. Please wait a while.", 429);
      const d = await req.json().catch(() => ({}));
      const img = String(d.image || "");
      const mm = img.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!mm || img.length > 2800000) return bad("Please choose a clear plant photo (JPG/PNG, under about 2 MB).");
      const bytes = Uint8Array.from(atob(mm[2]), (c) => c.charCodeAt(0));
      const fd = new FormData();
      fd.append("images", new Blob([bytes], { type: "image/" + mm[1] }), "plant." + (mm[1] === "jpeg" ? "jpg" : mm[1]));
      fd.append("organs", "auto");
      let r;
      try {
        r = await fetchWithTimeout("https://my-api.plantnet.org/v2/identify/all?api-key=" +
          encodeURIComponent(env.PLANTNET_API_KEY) + "&lang=en&nb-results=3",
          { method: "POST", body: fd });
      } catch (e) { return bad("Plant identification service could not be reached. Please write the name manually.", 502); }
      if (r.status === 404) return json({ ok: true, suggestions: [] });
      if (!r.ok) return bad("Plant identification failed (service error " + r.status + "). Please write the name manually.", 502);
      const out = await r.json().catch(() => ({}));
      const suggestions = (out.results || []).slice(0, 3).map((x) => ({
        name: (x.species && (x.species.scientificNameWithoutAuthor || x.species.scientificName)) || "",
        common: (x.species && x.species.commonNames && x.species.commonNames[0]) || "",
        score: Math.round((x.score || 0) * 100),
      })).filter((x) => x.name);
      return json({ ok: true, suggestions });
    }
    const grab = async (prefix, limit) => {
      const l = await env.DATA.list({ prefix, limit: 1000 });
      const keys = l.keys.map((k) => k.name).sort().reverse().slice(0, limit);
      const vals = await Promise.all(keys.map((k) => env.DATA.get(k, "json")));
      return vals.map((v, i) => v ? ({ ...v, _key: keys[i] }) : null).filter(Boolean);
    };
    if (p === "/api/admin/inbox" && m === "GET") {
      const [orders, messages, subscribers, reviews, returns, inventoryLogs] = await Promise.all([
        grab("order:", 400), grab("msg:", 200), grab("sub:", 1000), grab("rev:", 200), grab("return:", 250), grab("invlog:", 300)
      ]);
      return json({ ok: true, orders, messages, subscribers, reviews, returns, inventoryLogs });
    }
    if (p === "/api/admin/customers" && m === "GET") {
      const accounts = await grab("account:", 2000);
      const clean = accounts.map(({ _key, ...a }) => a).filter(a => a && a.registered && RULES.email(a.email));
      return json({ ok: true, emails: clean.map(a => String(a.email).toLowerCase()), accounts: clean });
    }
    /* Supabase Auth administration stays server-side; the service-role secret is never sent to the browser. */
    if (p === "/api/admin/auth-users" && m === "GET") {
      const result = await supabaseAdminUsers(env);
      return result.ok ? json({ ok: true, users: result.users }) : bad(result.error, result.status || 500);
    }
    /* Admin password reset: a fresh random password is set server-side and
       emailed ONLY to the customer. The admin never sees it — the response
       carries no password, and nothing is stored or logged. The email
       address comes from Supabase, never from the request body. */
    if (p === "/api/admin/customers/reset-password" && m === "POST") {
      if (await limited(env, req, "adminreset", 10, 3600)) return bad("Too many password resets. Please wait a while and try again.", 429);
      const body = await readJSON(req).catch(() => ({}));
      const uid = String(body.id || "").trim();
      if (!/^[A-Za-z0-9-]{20,80}$/.test(uid)) return bad("Customer account ki sahi pehchan nahi mili — page refresh karke dobara try karo.");
      if (!env.SUPABASE_SERVICE_ROLE_KEY) return bad("Customer login wala hissa abhi on nahi hai — password reset abhi nahi ho sakta.", 503);
      if (!env.BREVO_API_KEY) return bad("Email bhejne wala hissa abhi on nahi hai — naya password email se jata hai, isliye reset abhi nahi ho sakta.", 503);
      if (await limitedKey(env, "rl:adminreset:" + uid, 3, 3600)) return bad("This customer's password was already reset recently. Please wait before resetting again.", 429);
      const key = env.SUPABASE_SERVICE_ROLE_KEY;
      const headers = { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };
      let custEmail = "", custName = "";
      try {
        const gr = await fetchWithTimeout(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(uid)}`, { headers });
        if (!gr.ok) return bad("Could not find that customer account.", 404);
        const gu = await gr.json();
        custEmail = String(gu.email || "").trim().toLowerCase();
        custName = String((gu.user_metadata && (gu.user_metadata.name || gu.user_metadata.full_name)) || custEmail.split("@")[0] || "Customer").slice(0, 80);
      } catch (e) { return bad("Customer login wala hissa abhi jawab nahi de raha — thodi der me dobara try karo.", 502); }
      if (!RULES.email(custEmail)) return bad("That account has no valid email address.", 400);
      const password = strongPassword();
      try {
        const ur = await fetchWithTimeout(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(uid)}`,
          { method: "PUT", headers, body: JSON.stringify({ password }) });
        if (!ur.ok) return bad("Could not reset that customer's password.", 502);
      } catch (e) { return bad("Customer login wala hissa abhi jawab nahi de raha — thodi der me dobara try karo.", 502); }
      const mail = {
        to: custEmail, name: custName,
        subject: "Your Green Ocean password has been reset 🌿",
        html: shell("Your password has been reset", `<p style="font-size:15px;line-height:1.65">Hello ${esc(custName.split(" ")[0])}, as requested, we have reset the password for your Green Ocean account.</p>
          <table style="width:100%;font-size:14px">${row("Sign-in email", custEmail)}${row("New password", password)}</table>
          <p style="font-size:14px;line-height:1.65;margin:10px 0 0">Please sign in and change this password right away from your account page. If you did not ask for this reset, please contact us immediately. We will never ask for your password on phone or WhatsApp.</p>
          <p style="margin:14px 0 0"><a href="${url.origin}/#/login" style="display:inline-block;background:#0F4632;color:#fff;text-decoration:none;padding:10px 14px;border-radius:8px">Sign in to Green Ocean</a></p>`, env),
      };
      let sent = await mailCustomer(env, mail);
      if (!sent.sent) sent = await mailCustomer(env, mail); // one retry — the password is already changed
      const at = new Date().toISOString();
      await env.DATA.put(`adminlog:${at}:${crypto.randomUUID()}`, JSON.stringify({ at, action: "auth-reset-password", userId: uid, email: custEmail, actor: "admin", emailed: !!sent.sent }));
      if (!sent.sent) return bad("The password was reset but the email could not be sent. Ask the customer to use “Forgot password?” on the sign-in page.", 502);
      return json({ ok: true, action: "reset-password", emailed: true });
    }
    if (["block","unblock","delete"].some(a => p === `/api/admin/customers/${a}`) && m === "POST") {
      const action = p.split("/").pop(); const body = await readJSON(req).catch(() => ({}));
      const result = await supabaseAdminUserAction(env, body.id, action);
      if (!result.ok) return bad(result.error, result.status || 500);
      /* a deleted account's saved wishlist goes with it */
      if (action === "delete") { try { await env.DATA.delete(wishlistKey(String(body.id || "").trim())); } catch (e) {} }
      const at = new Date().toISOString();
      await env.DATA.put(`adminlog:${at}:${crypto.randomUUID()}`, JSON.stringify({ at, action: `auth-${action}`, userId: String(body.id || ""), email: String(body.email || ""), actor: "admin" }));
      return json({ ok: true, action });
    }
    if (p === "/api/admin/newsletter" && m === "GET") {
      const draft = (await env.DATA.get("campaign:draft", "json")) || { subject: "", body: "" };
      const campaigns = await grab("campaign:", 40);
      return json({ ok: true, draft, campaigns: campaigns.filter(x => x._key !== "campaign:draft").map(({_key,...x})=>x) });
    }
    if (p === "/api/admin/newsletter/draft" && m === "PUT") {
      const body = await readJSON(req).catch(() => ({})); const subject = String(body.subject || "").trim(), message = String(body.body || "").trim();
      if (!subject || subject.length > 160 || !message || message.length > 8000) return bad("Enter a subject and message within the allowed length.");
      const draft = { subject, body: message, updatedAt: new Date().toISOString() }; await env.DATA.put("campaign:draft", JSON.stringify(draft));
      return json({ ok: true, draft });
    }
    if (p === "/api/admin/newsletter/send" && m === "POST") {
      if (!env.BREVO_API_KEY) return bad("Email bhejne wala hissa abhi on nahi hai, isliye newsletter abhi nahi ja sakta. Draft save kar lo — ye hissa website banane wale ke haath me hai, use bata do, wo on kar dega.", 503);
      const body = await readJSON(req).catch(() => ({})); const subject = String(body.subject || "").trim(), message = String(body.body || "").trim();
      if (!subject || subject.length > 160 || !message || message.length > 8000) return bad("Enter a subject and message within the allowed length.");
      const subscribers = (await grab("sub:", 1000)).filter(x => RULES.email(x.email)); if (!subscribers.length) return bad("There are no newsletter subscribers yet.", 409);
      const createdAt = new Date().toISOString(), id = crypto.randomUUID(), key = `campaign:${createdAt}:${id}`;
      const campaign = { id, _key: key, subject, body: message, createdAt, status: "Queued", recipients: subscribers.length, sent: 0, failed: 0 };
      await env.DATA.put(key, JSON.stringify(campaign)); await env.DATA.delete("campaign:draft");
      ctx.waitUntil(sendNewsletterCampaign(env, campaign, subscribers));
      return json({ ok: true, queued: true, recipients: subscribers.length, id });
    }
    /* ---------- loyalty admin ----------
       Settings (stamps per reward + which product is the free surprise),
       every customer's stamps/rewards with the REAL item name for packing,
       and manual stamp add/remove with a recorded reason. All behind
       adminGuard above; writes are rate-limited too. */
    if (p === "/api/admin/loyalty" && m === "GET") {
      const settings = await loyaltySettings(env);
      const store = await getStore(env);
      const rewardProduct = settings.rewardProductId
        ? ((store && store.products) || []).find((x) => String(x.id) === settings.rewardProductId) : null;
      const rows = await grab("loyalty:", 2000);
      const customers = rows.filter((r) => r && RULES.email(r.email) && r._key !== "loyalty:settings").map((r) => {
        const pending = Array.isArray(r.pending) ? r.pending : [];
        const rewards = Array.isArray(r.rewards) ? r.rewards : [];
        const log = Array.isArray(r.log) ? r.log : [];
        return { email: r.email, name: r.name || "", stamps: pending.length,
          stampsPerReward: settings.stampsPerReward,
          rewardsReady: rewards.filter((x) => x && x.status === "ready").length,
          rewards: rewards.slice().reverse(),
          totalStampsEarned: log.filter((x) => x && x.type === "stamp").length,
          log: log.slice(-20).reverse(), updatedAt: r.updatedAt || "" };
      }).sort((a, b) => (b.rewardsReady - a.rewardsReady) || (b.stamps - a.stamps) || String(b.updatedAt).localeCompare(String(a.updatedAt)));
      return json({ ok: true, settings,
        rewardProduct: rewardProduct ? { id: rewardProduct.id, name: rewardProduct.name,
          stock: Number(rewardProduct.stock || 0), active: rewardProduct.active !== false,
          price: Number(rewardProduct.price || 0) } : null,
        customers,
        totals: { customers: customers.length,
          stampsOnCards: customers.reduce((n, c) => n + c.stamps, 0),
          rewardsReady: customers.reduce((n, c) => n + c.rewardsReady, 0),
          rewardsUsed: customers.reduce((n, c) => n + c.rewards.filter((x) => x && x.status === "used").length, 0) } });
    }
    if (p === "/api/admin/loyalty/settings" && m === "PUT") {
      if (await limited(env, req, "adminloyalty", 30, 600)) return bad("Too many loyalty changes. Please wait a few minutes.", 429);
      const body = await readJSON(req).catch(() => ({}));
      const n = parseInt(body.stampsPerReward, 10);
      if (!Number.isFinite(n) || n < 1 || n > 50) return bad("Stamps per reward must be a whole number between 1 and 50.");
      const rewardProductId = String(body.rewardProductId || "").trim();
      const store = await getStore(env);
      if (rewardProductId && !((store && store.products) || []).some((x) => String(x.id) === rewardProductId))
        return bad("That reward product was not found. Please choose a product from the list.");
      const settings = { stampsPerReward: n, rewardProductId, updatedAt: new Date().toISOString() };
      await env.DATA.put("loyalty:settings", JSON.stringify(settings));
      /* A lowered threshold unlocks rewards for cards already full enough —
         those customers get the reward email straight away. */
      let unlocked = 0;
      const rows = await grab("loyalty:", 2000);
      for (const row of rows) {
        if (!row || row._key === "loyalty:settings" || !RULES.email(row.email)) continue;
        const rec = await loyaltyRecord(env, row.email, row.name);
        const created = loyaltyConvert(rec, settings);
        if (!created.length) continue;
        unlocked += created.length;
        await loyaltySave(env, rec);
        await loyaltyEmail(env, { email: rec.email, name: rec.name, kind: "reward",
          view: loyaltyCustomerView(rec, settings), origin: url.origin });
      }
      const at = new Date().toISOString();
      await env.DATA.put(`adminlog:${at}:${crypto.randomUUID()}`,
        JSON.stringify({ at, action: "loyalty-settings", stampsPerReward: n, rewardProductId, unlocked, actor: "admin" }));
      return json({ ok: true, settings, unlocked });
    }
    if (p === "/api/admin/loyalty/adjust" && m === "POST") {
      if (await limited(env, req, "adminloyalty", 30, 600)) return bad("Too many loyalty changes. Please wait a few minutes.", 429);
      const body = await readJSON(req).catch(() => ({}));
      const email = String(body.email || "").trim().toLowerCase();
      const delta = parseInt(body.delta, 10);
      const reason = String(body.reason || "").trim().slice(0, 200);
      if (!RULES.email(email)) return bad("Enter the customer's email address.");
      if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 50)
        return bad("Enter how many stamps to add or remove (for example 1 or -1).");
      if (reason.length < 3) return bad("Please write the reason — it stays on the customer's loyalty record.");
      const settings = await loyaltySettings(env);
      const account = await env.DATA.get("account:" + email, "json");
      const rec = await loyaltyRecord(env, email, (account && account.name) || "");
      let applied = 0, created = [];
      if (delta > 0) {
        const entries = Array.from({ length: delta }, () => ({ ref: "admin", orderId: "", actor: "admin", reason }));
        created = await loyaltyAddStamps(env, rec, settings, entries, { origin: url.origin });
        applied = delta;
      } else {
        /* Remove from the card first; if the card is empty but an unused
           reward is ready, withdraw that reward and take from its stamps.
           Never below zero, and a used reward is never touched here. */
        let need = -delta;
        while (need > 0) {
          if (rec.pending.length) { rec.pending.pop(); need--; applied--; continue; }
          const ready = loyaltyReadyRewards(rec);
          const reward = ready[ready.length - 1];
          if (!reward) break;
          reward.status = "revoked"; reward.revokedAt = new Date().toISOString();
          reward.flag = `Withdrawn by admin stamp adjustment: ${reason}`;
          rec.pending = [...(reward.fromOrders || []), ...rec.pending];
          loyaltyLog(rec, { type: "reward-revoked", delta: 0, rewardId: reward.id, actor: "admin", reason });
        }
        if (applied) loyaltyLog(rec, { type: "stamp-adjusted", delta: applied, actor: "admin", reason });
        await loyaltySave(env, rec);
      }
      const at = new Date().toISOString();
      await env.DATA.put(`adminlog:${at}:${crypto.randomUUID()}`,
        JSON.stringify({ at, action: "loyalty-adjust", email, delta, applied, reason, actor: "admin" }));
      return json({ ok: true, applied, loyalty: loyaltyCustomerView(rec, settings),
        rewardsUnlocked: created.length });
    }
    /* ---------- auto refund (admin) ----------
       POST /api/admin/order/<order-id>/refund { amount?, reason? }
       Amount omitted = everything still refundable. Behind adminGuard
       (whole /api/admin/ block) and rate-limited per connection and per
       order. The same call is the retry for a failed refund: the
       deterministic reference makes repeats safe (see initiateRefund). */
    const rfm = p.match(/^\/api\/admin\/order\/([^/]+)\/refund$/);
    if (rfm && m === "POST") {
      if (await limited(env, req, "adminrefund", 30, 600))
        return bad("Too many refund attempts. Please wait a few minutes.", 429);
      const orderId = decodeURIComponent(rfm[1]).trim().toUpperCase();
      if (await limitedKey(env, "rl:adminrefund:" + orderId, 12, 600))
        return bad("Too many refund attempts for this order. Please wait a few minutes.", 429);
      const found = await findOrder(env, orderId);
      if (!found) return bad("Order not found.", 404);
      const body = await readJSON(req).catch(() => ({}));
      const result = await initiateRefund(env, found.order, found.key,
        { amount: body.amount, reason: String(body.reason || "").slice(0, 200),
          origin: url.origin, actor: "admin" });
      if (!result.ok)
        return json({ ok: false, error: result.error,
          refund: result.refund || null, summary: refundAdminView(found.order) },
          result.status || 400);
      return json({ ok: true, duplicate: !!result.duplicate, refund: result.refund,
        summary: refundAdminView(found.order) });
    }
    const sm = p.match(/^\/api\/admin\/stock\/(.+)$/);
    if (sm && m === "PATCH") {
      const productId = decodeURIComponent(sm[1]); const d = await readJSON(req);
      const store = await getStore(env); if (!store || !Array.isArray(store.products)) return bad("Store data is not published yet.", 409);
      const pr = store.products.find((x) => String(x.id) === productId); if (!pr) return bad("Product not found.", 404);
      const next = Math.max(0, Math.floor(Number(d.stock))); if (!Number.isFinite(next)) return bad("Enter a valid stock quantity.");
      const before = Number(pr.stock || 0); pr.stock = next;
      const ver = await saveStore(env, store, url.origin);
      await logInventory(env, { productId: pr.id, productName: pr.name, before, after: next, reason: String(d.reason || "Manual stock adjustment"), ref: String(d.ref || ""), actor: "admin" });
      return json({ ok: true, product: { id: pr.id, stock: next }, updatedAt: ver });
    }
    const rm = p.match(/^\/api\/admin\/return\/(.+)$/);
    if (rm && m === "PATCH") {
      const key = decodeURIComponent(rm[1]); if (!key.startsWith("return:")) return bad("Unknown return request.");
      const rr = await env.DATA.get(key, "json"); if (!rr) return bad("Return request not found.", 404);
      const d = await readJSON(req); const allowed = ["Requested", "Under review", "Approved", "Replacement approved", "Refund approved", "Rejected", "Closed"];
      if (d.status && !allowed.includes(d.status)) return bad("Unknown return status.");
      const prev = rr.status;
      /* Approving a refund on a paid online order sends the money through
         the gateway right away (amount editable by the admin, capped at
         what was paid). If the gateway refuses, the return request is left
         unchanged and the admin sees why — approving again retries safely.
         COD returns keep the old manual flow: no online payment exists. */
      let refundResult = null;
      if (d.status === "Refund approved" && prev !== "Refund approved") {
        const rf = await findOrder(env, rr.orderId);
        if (rf && refundGatewayOf(rf.order)) {
          if (await limited(env, req, "adminrefund", 30, 600))
            return bad("Too many refund attempts. Please wait a few minutes.", 429);
          refundResult = await initiateRefund(env, rf.order, rf.key,
            { amount: d.refundAmount !== undefined ? d.refundAmount : Number(rr.amount || 0),
              reason: `Return ${rr.id} approved`, origin: url.origin, actor: "admin", email: false });
          if (!refundResult.ok)
            return bad(refundResult.error + " The return request has not been changed — approve again to retry.", refundResult.status || 502);
        }
      }
      if (d.status) rr.status = d.status;
      if (typeof d.adminNote === "string") rr.adminNote = d.adminNote.slice(0, 800);
      if (typeof d.resolution === "string") rr.resolution = d.resolution.slice(0, 200);
      rr.updatedAt = new Date().toISOString(); rr.events = Array.isArray(rr.events) ? rr.events : [];
      if (rr.status !== prev) rr.events.push({ status: rr.status, at: rr.updatedAt, note: rr.adminNote || "Admin updated request" });
      const found = await findOrder(env, rr.orderId); const order = found && found.order;
      if (rr.status === "Replacement approved" && !rr.replacementStockCommitted) {
        const store = await getStore(env); if (!store || !Array.isArray(store.products)) return bad("Store inventory is unavailable.", 409);
        for (const it of rr.items || []) { const pr = store.products.find((x) => x.id === it.id); if (!pr || Number(pr.stock || 0) < Number(it.qty || 0)) return bad(`Not enough stock for replacement: ${it.name}`); }
        const logs=[];
        for (const it of rr.items || []) { const pr = store.products.find((x) => x.id === it.id); const before=Number(pr.stock||0), after=before-Number(it.qty||0); pr.stock=after; logs.push({productId:pr.id,productName:pr.name,before,after,reason:"Replacement approved",ref:rr.id,actor:"admin"}); }
        await saveStore(env, store, url.origin); await Promise.all(logs.map((x)=>logInventory(env,x))); rr.replacementStockCommitted=true;
      }
      if (order && found) {
        order.returnStatus = rr.status;
        if (rr.status === "Refund approved") {
          order.refundStatus = "Approved";
          order.refundAmount = refundEntries(order).length ? refundedTotal(order) : Number(rr.amount || 0);
        }
        await env.DATA.put(found.key, JSON.stringify(order));
        if (rr.status === "Refund approved") await loyaltySyncOrder(env, order, url.origin);
      }
      await env.DATA.put(key, JSON.stringify(rr));
      if (rr.status !== prev && RULES.email(rr.email)) {
        const msg = rr.status === "Refund approved" && refundResult && refundResult.ok
          ? `Your refund request for order ${rr.orderId} has been approved. A refund of ${inr(refundResult.refund.amount)} has been started to your original payment method; it usually reaches your account within 5–7 working days, depending on your bank. If it has not reached you after 7 working days, please contact us.`
          : rr.status === "Refund approved" ? `Your refund request for order ${rr.orderId} has been approved. Our team will process ${inr(rr.amount)} using the applicable refund method.` :
          rr.status === "Replacement approved" ? `A replacement for your approved items from order ${rr.orderId} has been approved. We will prepare fresh replacement stock.` :
          rr.status === "Rejected" ? `We reviewed your request for order ${rr.orderId}. It could not be approved. ${rr.adminNote || "Please contact support if you need more help."}` :
          `Your return request for order ${rr.orderId} is now: ${rr.status}.`;
        const sentMail = await mailCustomer(env,{to:rr.email,name:rr.name,subject:`Return ${rr.id}: ${rr.status}`,html:shell(`Return request update`, `<p style="font-size:15px;line-height:1.65">${esc(msg)}</p>${rr.adminNote?`<p style="font-size:13px;color:#6B7A72">Note: ${esc(rr.adminNote)}</p>`:""}`, env)});
        /* This email already told the customer about the refund, so the
           webhook must not send a second one for the same refund. */
        if (sentMail.sent && refundResult && refundResult.ok && order && found) {
          const e = refundEntries(order).find((x) => x && x.reference === refundResult.refund.reference);
          if (e && !e.emailSent) { e.emailSent = true; await env.DATA.put(found.key, JSON.stringify(order)); }
        }
      }
      return json({ ok: true, item: rr, refund: refundResult ? refundResult.refund : null });
    }
    const km = p.match(/^\/api\/admin\/item\/(.+)$/);
    if (km) {
      const key = decodeURIComponent(km[1]);
      if (!/^(order|msg|sub|rev):/.test(key)) return bad("Unknown item.");
      if (m === "DELETE") { await env.DATA.delete(key); return json({ ok: true }); }
      if (m === "PATCH") {
        const cur = await env.DATA.get(key, "json"); if (!cur) return bad("Not found.", 404);
        const d = await readJSON(req);
        let refundResult = null;
        if (key.startsWith("order:")) {
          const allowed = ["Processing", "Packed", "Shipped", "Out for delivery", "Delivered", "Cancelled"];
          const prev = cur.status;
          if (d.status && !allowed.includes(d.status)) return bad("Unknown order status.");
          if (typeof d.courier === "string") cur.courier = d.courier.slice(0, 80);
          if (typeof d.awb === "string") cur.awb = d.awb.slice(0, 100);
          if (typeof d.trackingUrl === "string") cur.trackingUrl = /^https?:\/\//i.test(d.trackingUrl) ? d.trackingUrl.slice(0, 500) : "";
          if (typeof d.adminNote === "string") cur.adminNote = d.adminNote.slice(0, 800);
          if (d.status && d.status !== prev) {
            if (d.status === "Cancelled" && ["Shipped","Out for delivery","Delivered"].includes(prev)) return bad("A shipped or delivered order cannot be cancelled here. Use Returns & Refunds instead.");
            /* Validate the refund amount BEFORE cancelling, so a typo can
               never cancel the order and then fail to refund. The gateway
               call itself happens after the cancel; if it fails, the order
               stays cancelled and the failed refund waits for Retry. */
            if (d.status === "Cancelled" && refundGatewayOf(cur) && !d.skipRefund &&
                d.refundAmount !== undefined && d.refundAmount !== null && d.refundAmount !== "") {
              const amt = Math.round(Number(d.refundAmount) * 100) / 100;
              if (!Number.isFinite(amt) || amt <= 0)
                return bad("Enter a refund amount greater than ₹0, or choose cancel without refund.");
              if (toPaise(amt) > toPaise(refundRemaining(cur)))
                return bad(`Only ${inr(refundRemaining(cur))} of the ${inr(refundPaidAmount(cur))} paid is still refundable on this order.`);
            }
            if (d.status === "Cancelled" && !cur.stockRestored && Array.isArray(cur.items)) {
              const store = await getStore(env); if (store && Array.isArray(store.products)) {
                const logs=[];
                for (const it of cur.items) { const pr=store.products.find((x)=>x.id===it.id); if(!pr)continue; const before=Number(pr.stock||0),after=before+Number(it.qty||0);pr.stock=after;logs.push({productId:pr.id,productName:pr.name,before,after,reason:"Admin cancellation",ref:cur.id,actor:"admin"}); }
                await saveStore(env,store,url.origin);await Promise.all(logs.map((x)=>logInventory(env,x)));cur.stockRestored=true;
              }
            }
            if (prev === "Cancelled" && d.status !== "Cancelled" && cur.stockRestored && Array.isArray(cur.items)) {
              const store=await getStore(env); if(!store||!Array.isArray(store.products))return bad("Inventory unavailable.",409);
              for(const it of cur.items){const pr=store.products.find((x)=>x.id===it.id);if(!pr||Number(pr.stock||0)<Number(it.qty||0))return bad(`Not enough stock to reopen order ${cur.id}.`);}
              const logs=[];for(const it of cur.items){const pr=store.products.find((x)=>x.id===it.id);const before=Number(pr.stock||0),after=before-Number(it.qty||0);pr.stock=after;logs.push({productId:pr.id,productName:pr.name,before,after,reason:"Order reopened",ref:cur.id,actor:"admin"});}
              await saveStore(env,store,url.origin);await Promise.all(logs.map((x)=>logInventory(env,x)));cur.stockRestored=false;
            }
            cur.status=d.status; const at=new Date().toISOString(); pushOrderEvent(cur,d.status,cur.adminNote||"");
            if (["Packed", "Shipped", "Out for delivery", "Delivered"].includes(d.status) && cur.codConfirmation === "pending") cur.codConfirmation = "confirmed";
            if(d.status==="Packed")cur.packedAt=at;if(d.status==="Shipped")cur.shippedAt=at;if(d.status==="Out for delivery")cur.outForDeliveryAt=at;if(d.status==="Delivered")cur.deliveredAt=at;if(d.status==="Cancelled")cur.cancelledAt=at;
            /* Cancelling a paid online order refunds it automatically —
               the full remaining amount, or the smaller amount the admin
               entered (e.g. delivery charge kept). skipRefund cancels
               without refunding. COD has nothing to refund. */
            if (d.status === "Cancelled" && refundGatewayOf(cur) && !d.skipRefund && refundRemaining(cur) > 0) {
              refundResult = await initiateRefund(env, cur, key,
                { amount: d.refundAmount, reason: String(d.refundReason || "Order cancelled by admin").slice(0, 200),
                  origin: url.origin, actor: "admin" });
            }
            if (prev === "Cancelled" && d.status !== "Cancelled" && refundedTotal(cur) > 0)
              cur.adminNote = ((cur.adminNote || "") +
                ` Reopened after a refund of ${inr(refundedTotal(cur))} — the customer must pay again for this order.`).trim().slice(0, 800);
            const messages={Packed:"Your order has been packed by our nursery team and is being prepared for dispatch.",Shipped:"Your Green Ocean order has been shipped.","Out for delivery":"Your order is out for delivery today.",Delivered:"Your order has been marked delivered. We hope your plants arrived healthy and happy.",Cancelled:"Your order has been cancelled and reserved stock has been released." +
              (refundResult && refundResult.ok ? ` A refund of ${inr(refundResult.refund.amount)} has been started to your original payment method; it usually reaches within 5–7 working days.` :
               refundResult ? " Our team will process your refund shortly." : "")};
            if(messages[d.status]) await mailOrderUpdate(env,cur,`Order ${d.status}`,messages[d.status]);
            /* Loyalty: COD earns its stamp on Delivered, cancel takes the
               stamp back and returns any reward spent on this order,
               reopening spends it again. All idempotent. */
            await loyaltySyncOrder(env,cur,url.origin);
            if(d.status==="Cancelled")await loyaltyRestoreRewardForOrder(env,cur);
            if(prev==="Cancelled"&&d.status!=="Cancelled")await loyaltyReconsumeRewardForOrder(env,cur);
          }
        }
        if (key.startsWith("msg:") && typeof d.read === "boolean") cur.read = d.read;
        await env.DATA.put(key, JSON.stringify(cur));
        return json({ ok: true, item: cur,
          refund: refundResult ? refundResult.refund : null,
          refundError: refundResult && !refundResult.ok ? refundResult.error : "" });
      }
    }
  }
  return bad("Not found.", 404);
}


/* ---------- Clean routes, crawlable metadata & structured data ---------- */
const xmlEsc = (v) => String(v == null ? "" : v).replace(/[<>&"']/g, (c) => ({"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;","'":"&apos;"}[c]));
function siteBase(store, url) {
  const d = String(store?.settings?.domain || "").trim().replace(/\/+$/, "");
  if (/^https?:\/\//i.test(d)) return d;
  if (/(^|\.)greenocean\.co\.in$/i.test(url.hostname)) return "https://www.greenocean.co.in";
  return url.origin;
}
function cleanPathname(p) { p = String(p || "/").replace(/\/{2,}/g, "/"); return p !== "/" ? p.replace(/\/+$/, "") : p; }
function isAppRoute(path) {
  path = cleanPathname(path);
  return path === "/" || /^\/(shop|product(?:\/[^/]+)?|blog(?:\/[^/]+)?|page(?:\/[^/]+)?|cart|wishlist|checkout|thanks(?:\/[^/]+)?|orders|track|account|login|signup|sitemap|csboss(?:\/[^/]+)?|admin(?:\/[^/]+)?)$/.test(path);
}
function pageParts(store, url) {
  const path = cleanPathname(url.pathname), seg = path.split("/").filter(Boolean), base = siteBase(store, url);
  const builtinImages={"img:prod_snake":"/assets/img/prod_snake.jpg?v=1998f728","img:prod_money":"/assets/img/prod_money.jpg?v=30b0e63f","img:prod_peace":"/assets/img/prod_peace.jpg?v=ac88d711","img:prod_aloe":"/assets/img/prod_aloe.jpg?v=1446cc53","img:prod_zz":"/assets/img/prod_zz.jpg?v=7d864a9e","img:hero":"/assets/img/hero.jpg?v=5f203695"};
  let title = store?.settings?.metaTitle || "Green Ocean — Plants, Planters & Gifts";
  let desc = store?.settings?.metaDesc || "Healthy nursery-fresh plants, planters and gifts delivered across India.";
  let robots = "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1";
  const schemas = [];
  const abs = (v) => { if (!v) return ""; const raw=builtinImages[String(v)]||String(v); if(/^data:/i.test(raw))return ""; try { return new URL(raw, base).href; } catch { return ""; } };
  const media=store?.settings?.media||{};
  const rawAddr=String(store?.settings?.address||"").trim();
  const pinMatch=rawAddr.match(/\b(\d{6})\b/);
  const biz = {"@context":"https://schema.org","@type":"LocalBusiness","@id":base+"/#business",name:store?.settings?.store||"Green Ocean",url:base+"/",image:media.hero?base+media.hero:base+"/assets/img/hero.jpg",logo:media.logo?base+media.logo:base+"/assets/img/logo.png",telephone:store?.settings?.phone||"",email:store?.settings?.email||"",address:{"@type":"PostalAddress",streetAddress:rawAddr||"Balihari",addressLocality:"Dhanbad",addressRegion:"Jharkhand",postalCode:pinMatch?pinMatch[1]:"828116",addressCountry:"IN"},priceRange:"₹₹"};
  const crumbs = (items) => ({"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:items.map((x,i)=>({"@type":"ListItem",position:i+1,name:x[0],item:base+x[1]}))});
  const privatePage = ["csboss","admin","account","orders","track","cart","checkout","thanks","login","signup","wishlist"].includes(seg[0]||"");
  if (privatePage) robots = "noindex,follow"; else schemas.push(biz);
  if (!seg.length) {
    title = "Green Ocean — Buy Indoor Plants, Planters & Plant Gifts Online";
    schemas.push(crumbs([["Home","/"]]));
  } else if (seg[0] === "product" && seg[1]) {
    const product = (store?.products||[]).find(x=>String(x.id)===seg[1]&&x.active!==false);
    if (product) {
      const category=(store?.categories||[]).find(c=>c.id===product.cat&&c.active!==false);
      title = scrubStoreText(product.seoTitle || `${product.name} | Buy Online at Green Ocean`); desc = product.seoDesc || product.desc || product.sub || desc;
      const revs=(store?.reviews||[]).filter(r=>r.status==="Published"&&r.product===product.name&&!DEMO_REVIEW_IDS.has(String(r.id)));
      const ps={"@context":"https://schema.org","@type":"Product","@id":base+path+"#product",name:product.name,description:product.desc||product.sub||"",image:[abs(product.img)||base+"/assets/img/hero.jpg"],sku:String(product.sku||product.id),brand:{"@type":"Brand",name:"Green Ocean"},offers:{"@type":"Offer",url:base+path,priceCurrency:"INR",price:Number(product.price||0).toFixed(2),availability:Number(product.stock||0)>0?"https://schema.org/InStock":"https://schema.org/OutOfStock",itemCondition:"https://schema.org/NewCondition",seller:{"@id":base+"/#business"}}};
      if(revs.length){const avg=revs.reduce((a,r)=>a+Number(r.rating||0),0)/revs.length;ps.aggregateRating={"@type":"AggregateRating",ratingValue:avg.toFixed(1),reviewCount:revs.length};ps.review=revs.slice(0,8).map(r=>({"@type":"Review",author:{"@type":"Person",name:r.name},datePublished:r.date,reviewBody:r.text,reviewRating:{"@type":"Rating",ratingValue:Number(r.rating||0),bestRating:5,worstRating:1},...(r.photo?{image:r.photo}:{})}));}
      schemas.push(ps,crumbs([["Home","/"],["Shop","/shop"],[category?.name||"Category","/shop?cat="+encodeURIComponent(product.cat)],[product.name,path]]));
    }
  } else if (seg[0] === "shop") {
    const catId=url.searchParams.get("cat"),category=(store?.categories||[]).find(c=>c.id===catId&&c.active!==false),items=(store?.products||[]).filter(p=>p.active!==false&&(!catId||(category&&p.cat===category.id)));
    title=category?(category.seoTitle||`${category.name} | Green Ocean Online Nursery`):"Shop Plants, Planters & Gardening | Green Ocean";desc=category?(category.seoDesc||category.desc||`Shop ${category.name} from Green Ocean.`):"Shop nursery-fresh plants, planters, gardening essentials and plant gifts from Green Ocean.";
    schemas.push({"@context":"https://schema.org","@type":"CollectionPage",name:category?.name||"Plants, Planters & Gardening",url:base+path+(url.search||""),mainEntity:{"@type":"ItemList",itemListElement:items.slice(0,24).map((p,i)=>({"@type":"ListItem",position:i+1,url:base+"/product/"+encodeURIComponent(p.id),name:p.name}))}},crumbs(category?[["Home","/"],["Shop","/shop"],[category.name,"/shop?cat="+encodeURIComponent(category.id)]]:[["Home","/"],["Shop","/shop"]]));
  } else if (seg[0] === "page" && seg[1]) {
    const pg=(store?.pages||[]).find(x=>x.slug===seg[1]&&x.active!==false); if(pg){title=pg.seoTitle||`${pg.title} | Green Ocean`;desc=pg.seoDesc||String(pg.body||"").replace(/\s+/g," ").slice(0,155)||desc;schemas.push(crumbs([["Home","/"],[pg.title,path]]));
      if(pg.slug==="faq"){const blocks=String(pg.body||"").split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean),qa=blocks.map(block=>{const m=block.match(/^(.+?)\s+[—–-]\s+([\s\S]+)$/);return m?{q:m[1].trim(),a:m[2].trim()}:null;}).filter(Boolean);if(qa.length)schemas.push({"@context":"https://schema.org","@type":"FAQPage",mainEntity:qa.map(x=>({"@type":"Question",name:x.q,acceptedAnswer:{"@type":"Answer",text:x.a}}))});}
    }
  } else if (seg[0] === "blog") {
    const post=seg[1]&&(store?.blogs||[]).find(x=>String(x.id)===seg[1]&&x.active!==false);title=post?(post.seoTitle||`${post.title} | Green Ocean Plant Care`):"Green Ocean Plant Care — Guides & Tips";desc=post?(post.seoDesc||String(post.excerpt||post.body||"").replace(/\s+/g," ").slice(0,155)):"Practical plant care guides for watering, light, repotting and healthier indoor plants.";schemas.push(crumbs(post?[["Home","/"],["Plant Care","/blog"],[post.title,path]]:[["Home","/"],["Plant Care","/blog"]]));
  }
  let canonical = base + path;
  if (seg[0] === "shop") { const c=url.searchParams.get("cat"); if(c) canonical += "?cat="+encodeURIComponent(c); }
  return { title: scrubStoreText(title), desc: scrubStoreText(desc), robots, canonical, schemas };
}
function replaceTag(html, re, replacement) { return re.test(html) ? html.replace(re, replacement) : html.replace("</head>", replacement+"\n</head>"); }
function injectSEO(html, parts) {
  html = replaceTag(html, /<title>[\s\S]*?<\/title>/i, `<title>${esc(parts.title)}</title>`);
  html = replaceTag(html, /<meta\s+name=["']description["'][^>]*>/i, `<meta name="description" content="${esc(parts.desc)}">`);
  html = replaceTag(html, /<meta\s+name=["']robots["'][^>]*>/i, `<meta name="robots" content="${esc(parts.robots)}">`);
  html = replaceTag(html, /<link\s+rel=["']canonical["'][^>]*>/i, `<link rel="canonical" href="${esc(parts.canonical)}">`);
  html = replaceTag(html, /<meta\s+property=["']og:title["'][^>]*>/i, `<meta property="og:title" content="${esc(parts.title)}">`);
  html = replaceTag(html, /<meta\s+property=["']og:description["'][^>]*>/i, `<meta property="og:description" content="${esc(parts.desc)}">`);
  html = replaceTag(html, /<meta\s+property=["']og:url["'][^>]*>/i, `<meta property="og:url" content="${esc(parts.canonical)}">`);
  const jsonld=(parts.schemas||[]).filter(Boolean).map((x,i)=>`<script type="application/ld+json" data-ssr-schema="${i}">${JSON.stringify(x).replace(/</g,"\\u003c")}</script>`).join("\n");
  if(jsonld)html=html.replace("</head>",jsonld+"\n</head>");
  return html;
}
async function serveApp(req, env, url) {
  const store=(await getStore(env))||{};
  const indexURL=new URL("/index.html",url.origin);
  const ar=await env.ASSETS.fetch(new Request(indexURL,{method:"GET",headers:req.headers}));
  if(!ar.ok)return ar;
  const html=injectSEO(await ar.text(),pageParts(store,url));
  const h=new Headers(ar.headers);h.set("content-type","text/html; charset=UTF-8");h.set("cache-control","no-cache");
  return new Response(html,{status:200,headers:h});
}
async function serveSitemap(env,url){
  const store=(await getStore(env))||{},base=siteBase(store,url),paths=["/","/shop","/blog"];
  for(const slug of ["story","contact","faq","shipping","returns","privacy","terms"]){
    const pg=(store.pages||[]).find(x=>x.slug===slug);
    if(!pg||pg.active!==false)paths.push("/page/"+slug);
  }
  for(const c of (store.categories||[]).filter(x=>x.active!==false))paths.push("/shop?cat="+encodeURIComponent(c.id));
  for(const p of (store.products||[]).filter(x=>x.active!==false))paths.push("/product/"+encodeURIComponent(p.id));
  for(const b of (store.blogs||[]).filter(x=>x.active!==false))paths.push("/blog/"+encodeURIComponent(b.id));
  const xml=`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...new Set(paths)].map(p=>`  <url><loc>${xmlEsc(base+p)}</loc></url>`).join("\n")}\n</urlset>`;
  return new Response(xml,{headers:{"content-type":"application/xml; charset=UTF-8","cache-control":"public, max-age=3600"}});
}
/* Invoice galat link par raw JSON nahi — saaf sandesh-page, wapas
   jaane ka raasta. Suraksha waisi hi: status wahi, jaankari kuch nahi. */
function invoiceBad(msg,status){
  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Invoice — Green Ocean</title>
<style>body{font-family:Arial,Helvetica,sans-serif;color:#1a2e22;margin:0;padding:28px 18px;background:#F4F8F5}.box{max-width:440px;margin:8vh auto;background:#fff;border:1px solid #DFE9E1;border-radius:16px;padding:26px 22px;text-align:center}h1{font-size:20px;margin:0 0 10px}p{font-size:14.5px;line-height:1.65;color:#41534A;margin:0 0 18px}a.btn{display:block;margin:9px 0;padding:13px 16px;border-radius:999px;background:#14532d;color:#fff;font-weight:700;text-decoration:none;font-size:14.5px}a.btn.line{background:#fff;color:#14532d;border:1.5px solid #14532d}</style></head>
<body><div class="box"><h1>Invoice nahi khula</h1><p>${esc(msg)}</p>
<a class="btn" href="/orders">Apne orders dekho</a>
<a class="btn line" href="/track">Order track karo</a>
<a class="btn line" href="/">Green Ocean home</a></div></body></html>`;
  return new Response(html,{status:status||400,headers:{"content-type":"text/html; charset=UTF-8","cache-control":"no-cache"}});
}
async function serveInvoice(req,env,url,orderId){
  if(await limited(env,req,"invoice",20,600))return invoiceBad("Bahut zyada koshish ho gayi hai. Kuch minute ruk kar dobara try karo.",429);
  if(await limitedKey(env,"rl:invoice:"+String(orderId||"").toUpperCase(),20,600))return invoiceBad("Bahut zyada koshish ho gayi hai. Kuch minute ruk kar dobara try karo.",429);
  const store=scrubStoreData((await getStore(env))||{}), s=store.settings||{};
  const email=String(url.searchParams.get("email")||"").trim().toLowerCase();
  /* Round 9: sirf aakhri 4 digit se invoice (naam, poora mobile, poora
     pata) nahi khulega — email ke saath poora 10-digit number, ya email
     wale link ka signed token chahiye. */
  const phone=normalizePhone(url.searchParams.get("phone")||"");
  const tok=String(url.searchParams.get("t")||"");
  if(!RULES.email(email)||(!phone&&!/^[a-f0-9]{40}$/.test(tok)))return invoiceBad("Invoice apne order wale email ke link se kholo, ya Orders page se. Poora 10-digit mobile number chahiye — sirf aakhri 4 digit se invoice nahi khulega.",400);
  const found=await findOrder(env,orderId); if(!found)return invoiceBad("Is order ID se koi order nahi mila. Order ID check karke dobara try karo.",404);
  const o=found.order;
  const tokOk=tok&&safeEqual(tok,await invoiceToken(env,o));
  if(String(o.email||"").toLowerCase()!==email||(!tokOk&&normalizePhone(o.phone)!==phone))return invoiceBad("Ye email aur mobile number is order se mel nahi khate. Wahi email aur poora mobile number use karo jo order karte samay diya tha.",403);
  const itemRows=(o.items||[]).map(i=>`<tr><td>${esc(i.name)}</td><td style="text-align:center">${i.qty}</td><td style="text-align:right">${inr(i.price)}</td><td style="text-align:right">${inr(i.price*i.qty)}</td></tr>`).join("");
  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Invoice ${esc(o.id)}</title>
<style>
@page{size:A4;margin:0}
body{font-family:Arial,Helvetica,sans-serif;color:#1a2e22;margin:0;padding:14px;font-size:12px}
.sheet{width:99mm;max-width:100%;margin:0 auto}
h1{font-size:15px;margin:0 0 2px}
.muted{color:#6B7A72;font-size:10.5px}
.row{display:flex;justify-content:space-between;gap:10px;margin:10px 0;flex-wrap:wrap;font-size:11px}
table{width:100%;border-collapse:collapse;margin-top:8px}
th,td{padding:4px 3px;border-bottom:1px solid #E2E7E3;font-size:10.5px;text-align:left}
th{color:#6B7A72;font-weight:600;font-size:9px;text-transform:uppercase}
.totals{width:100%;margin-top:6px}
.totals div{display:flex;justify-content:space-between;padding:2px 0;font-size:11px}
.totals .grand{font-weight:700;font-size:13px;border-top:2px solid #1a2e22;margin-top:4px;padding-top:5px}
.print-btn{margin:0 0 14px;padding:9px 18px;border-radius:999px;border:0;background:#14532d;color:#fff;font-size:13px;cursor:pointer;min-height:44px}
.foot{font-size:9px;margin-top:14px}
/* Phone par invoice poori chaudi, bade akshar — sirf screen par,
   Print/PDF ka A5 naap jaisa tha waisa (@media print neeche). */
@media screen and (max-width:600px){
body{padding:18px 16px 30px;font-size:14px}
.sheet{width:100%}
h1{font-size:21px}
.muted{font-size:12.5px;line-height:1.55}
.row{font-size:13.5px;line-height:1.6;gap:14px;margin:14px 0}
th,td{padding:8px 4px;font-size:13.5px}
th{font-size:11px}
.totals div{font-size:13.5px;padding:4px 0}
.totals .grand{font-size:16px}
.print-btn{width:100%;font-size:15px;padding:13px 18px}
.foot{font-size:11.5px;line-height:1.6}
}
@media print{.print-btn{display:none}body{padding:0}.sheet{width:105mm;height:148.5mm;padding:8mm;box-sizing:border-box;page-break-after:always}}
</style></head><body><div class="sheet">
<button class="print-btn" id="invoicePrint">Print / Save as PDF</button>
<script src="/assets/js/invoice-print.js?v=1"></script>
<h1>${esc(s.store||"Green Ocean")}</h1>
<div class="muted">${esc(s.address||"")}${s.gst?` · GSTIN: ${esc(s.gst)}`:""}</div>
<div class="muted">${esc(s.email||"")} · ${esc(s.phone||"")}</div>
<div class="row">
  <div><b>Tax Invoice</b><br><span class="muted">Order: ${esc(o.id)}</span><br><span class="muted">Date: ${esc(o.date||"")}</span></div>
  <div><b>Billed to</b><br>${esc(o.name)}<br>${esc(dedupeAddressDisplay(o.address, o.city, o.state))}${o.state ? `<br>State: ${esc(o.state)}` : ""}<br>${esc(o.phone)} · ${esc(o.email)}</div>
</div>
<table><thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Price</th><th style="text-align:right">Amount</th></tr></thead>
<tbody>${itemRows}</tbody></table>
<div class="totals">
  <div><span>Subtotal</span><span>${inr(o.subtotal)}</span></div>
  ${o.discount?`<div><span>Discount${o.coupon?` (${esc(o.coupon)})`:""}</span><span>-${inr(o.discount)}</span></div>`:""}
  <div><span>Shipping</span><span>${o.delivery?inr(o.delivery):"Free"}</span></div>
  <div class="grand"><span>Total</span><span>${inr(o.total)}</span></div>
</div>
<p class="foot muted">Payment: ${esc(o.pay)}${o.payment&&o.payment.ref?` · Ref: ${esc(o.payment.ref)}`:""}. Prices are inclusive of applicable taxes.</p>
</div></body></html>`;
  return new Response(html,{headers:{"content-type":"text/html; charset=UTF-8","cache-control":"no-cache"}});
}
async function serveRobots(env,url){const store=(await getStore(env))||{},base=siteBase(store,url);return new Response(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /csboss\nDisallow: /track\nDisallow: /checkout\nDisallow: /account\n\nUser-agent: OAI-SearchBot\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`,{headers:{"content-type":"text/plain; charset=UTF-8","cache-control":"public, max-age=3600"}});}

/* Unconfirmed COD orders (no captcha configured) older than 72 hours are
   auto-cancelled and their stock released, so fake orders cannot lock stock.
   Needs the cron trigger in wrangler.jsonc. */
async function expirePendingCod(env) {
  const cutoff = Date.now() - 72 * 3600 * 1000;
  let cursor;
  do {
    const l = await env.DATA.list({ prefix: "order:", limit: 1000, ...(cursor ? { cursor } : {}) });
    for (const k of l.keys) {
      const order = await env.DATA.get(k.name, "json");
      if (!order || order.codConfirmation !== "pending" || order.status !== "Processing") continue;
      if (new Date(order.createdAt || 0).getTime() > cutoff) continue;
      const store = await getStore(env);
      if (store && Array.isArray(store.products) && !order.stockRestored) {
        const logs = [];
        for (const it of order.items || []) {
          const pr = store.products.find((x) => x.id === it.id); if (!pr) continue;
          const before = Number(pr.stock || 0), after = before + Number(it.qty || 0); pr.stock = after;
          logs.push({ productId: pr.id, productName: pr.name, before, after, reason: "Unconfirmed COD auto-cancel", ref: order.id, actor: "system" });
        }
        await saveStore(env, store);
        await Promise.all(logs.map((x) => logInventory(env, x)));
        order.stockRestored = true;
      }
      order.status = "Cancelled"; order.cancelledAt = new Date().toISOString();
      pushOrderEvent(order, "Cancelled", "COD not confirmed within 72 hours");
      await env.DATA.put(k.name, JSON.stringify(order));
      await loyaltySyncOrder(env, order);
      await loyaltyRestoreRewardForOrder(env, order);
      await mailOrderUpdate(env, order, "Order cancelled", "Your Cash on Delivery order was cancelled because we could not confirm it. Please order again or contact us if this was a mistake.");
    }
    if (l.list_complete) break;
    cursor = l.cursor;
  } while (cursor);
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(expirePendingCod(env).catch(() => {}));
    /* Roz ka backup: raat 3 baje IST ke baad pehle cron par, din me
       ek hi baar (aaj ka backup pehle se ho to dobara nahi). Purana
       ghante wala cron hi kaafi hai; wrangler me alag raat wala cron
       bhi joda hai taaki samay pakka rahe. */
    ctx.waitUntil((async () => {
      try {
        const istHour = new Date(Date.now() + 5.5 * 3600e3).getUTCHours();
        if (istHour < 3) return;
        if (await env.DATA.get(backupKeyFor(todayIST()))) return;
        await makeBackup(env, todayIST());
      } catch (e) { logEvent("backup_fail", {}); }
    })());
  },
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    let resp;
    if (url.pathname.startsWith("/api/")) {
      try { resp = await api(req, env, url, ctx); }
      catch (e) { logEvent("api_error", { path: url.pathname }); resp = bad("Something went wrong on our side. Please try again.", 500); }
      return withSecurity(resp);
    }
    if (req.method === "GET" && /^\/media\/[A-Za-z0-9-]+$/.test(url.pathname)) return withSecurity(await serveManagedMedia(env, url.pathname.split("/").pop()));
    if (req.method === "GET" && /^\/invoice\/[A-Za-z0-9-]+$/.test(url.pathname)) return withSecurity(await serveInvoice(req, env, url, url.pathname.split("/").pop()));
    if (req.method === "GET" && cleanPathname(url.pathname) === "/sitemap.xml") return withSecurity(await serveSitemap(env, url));
    if (req.method === "GET" && cleanPathname(url.pathname) === "/robots.txt") return withSecurity(await serveRobots(env, url));
    if (req.method === "GET" && url.pathname === "/favicon.ico") return withSecurity(Response.redirect(url.origin + "/assets/img/favicon.png", 301));
    if (req.method === "GET" && isAppRoute(url.pathname)) {
      try { return withSecurity(await serveApp(req, env, url)); }
      catch (e) { return withSecurity(bad("The website could not be loaded right now.", 500)); }
    }
    const asset = await env.ASSETS.fetch(req);
    if (asset.ok && /\/assets\//.test(url.pathname)) {
      /* 19 Dec — version wali file par 1 saal immutable tha: index.html
         kabhi purana reh jaye to purane visitor ke browser me purana
         JS saal bhar chipka rehta tha (City/State autofill live par
         isiliye nahi chala). Ab 1 din cache + background refresh —
         naya code zyada se zyada 1 din me sab tak pahunchega. */
      const h = new Headers(asset.headers); h.set("cache-control", url.searchParams.has("v") ? "public, max-age=86400, stale-while-revalidate=604800" : "public, max-age=86400");
      return withSecurity(new Response(asset.body, { status: asset.status, headers: h }));
    }
    return withSecurity(asset);
  },
};
