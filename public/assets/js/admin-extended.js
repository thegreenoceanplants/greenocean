/* ================= ADMIN EXTENDED CONNECTIONS =================
   Adds missing Admin -> backend/storefront connections without changing the approved layout.
   Canonical backend remains src/worker.js. Privileged Supabase actions are always server-side.
*/

const SPECIAL_PAGE_DEFAULTS={
  story:{
    kicker:'Our Story · Green Ocean',title:'Growing plants. Building greener everyday spaces.',
    sub:'Green Ocean is a nursery-led plant store from Balihari, Dhanbad, Jharkhand — bringing healthy plants, useful planters and practical plant-care guidance into one simple online experience.',
    primaryText:'Explore plants',primaryLink:'#/shop',secondaryText:'Read plant-care guides',secondaryLink:'#/blog',
    facts:[['home','Balihari, Dhanbad',''],['leaf','Nursery-led plant store',''],['truck','Pan-India shopping support','']],
    noteTitle:'Plants make better days.',noteText:'From selecting a plant to caring for it after delivery, we want the journey to feel simple and useful.',
    trust:[['leaf','Nursery roots','Built around living plants and everyday gardening.'],['shield','7-day plant guarantee','Clear support for eligible unhealthy arrivals.'],['doc','Care guidance','Useful watering, light and repotting articles.'],['mail','Human support','Order, delivery and plant-help contact options.']],
    introLabel:'Where Green Ocean began',introTitle:'A nursery story that moved online without losing the plant-first thinking.',introExtra:'Today, the same idea shapes the Green Ocean website: clear plant categories, useful care information, straightforward delivery and return policies, and support that continues after checkout.',
    journeyLabel:'From nursery to your home',journeyTitle:'How the Green Ocean journey works',journeySub:'Four simple stages keep plant shopping understandable before, during and after an order.',
    steps:[['search','Discover the right plant','Browse indoor plants, flowering plants, planters and gardening products with clearer product information.'],['leaf','Prepare living products carefully','Plants need more thoughtful handling than ordinary parcels, so packing and dispatch are approached with that in mind.'],['truck','Keep delivery transparent','Shipping information, order status and support pages help customers understand what happens after checkout.'],['sun','Help the plant keep growing','Care articles cover practical topics such as watering, light, repotting and everyday plant health.']],
    valuesLabel:'What matters to us',valuesTitle:'Simple principles behind the store',values:[['shield','Clear before checkout','Useful product details, visible policies and support links help customers make informed choices.'],['heart','Care after delivery','The relationship should not end when a box arrives, especially when the product is a living plant.'],['leaf','Practical plant knowledge','Plant care becomes easier when guidance is simple enough to use in everyday homes and workspaces.']],
    exploreLabel:'Explore Green Ocean',exploreTitle:'Find a green match for your space.',exploreSub:'Start with the collections customers use most, then explore the full nursery catalogue.',exploreLinkText:'View all products →',
    quote:'A greener home can begin with one plant you understand, enjoy and keep growing.',quoteBy:'Green Ocean · Balihari, Dhanbad, Jharkhand',
    bottomTitle:'Ready to bring a little more green home?',bottomSub:'Browse the nursery collection or read practical plant-care guidance before choosing.',bottomPrimaryText:'Shop plants',bottomPrimaryLink:'#/shop',bottomSecondaryText:'Contact Green Ocean',bottomSecondaryLink:'#/page/contact'
  },
  returns:{
    kicker:'Returns & Refunds',title:'Plant support that is clear and practical.',sub:'Plants are living products, so our returns process focuses first on transit damage, unhealthy arrival and genuine order issues. Read the steps below before submitting a request.',
    badges:[['shield','7-Day Healthy Plant Guarantee',''],['mail','Support by email',''],['wallet','Refund or replacement after approval','']],
    guaranteeTitle:'7-Day Healthy Plant Guarantee',
    processTitle:'How a return or refund request works',
    steps:[['doc','1. Contact us within 7 days','Share the order number, registered contact details and a short description of what went wrong.'],['image','2. Send useful photos','For transit damage or an unhealthy plant, photos of the plant, product and package help us review the condition.'],['check','3. We review the request','If the request is approved, we will arrange the appropriate resolution based on the order and product condition.'],['wallet','4. Replacement or refund','Approved refunds are normally processed to the original payment method within 5–7 working days. Cash-on-delivery refunds are made to a bank account or UPI.']],
    features:[['check','Issues we can review','Plants arriving damaged or unhealthy, wrong items, missing items, or eligible products damaged in transit.'],['x','What is generally not covered','Change of mind for living plants, or damage after delivery caused by over-watering, under-watering, pests, unsuitable placement or accidents.'],['back','Order cancellation','You can cancel an order before dispatch from Your Orders when that option is available. Once dispatched, cancellation may no longer be possible.'],['box','Planters and accessories','For a planter or non-living item damaged during delivery, contact us promptly with order details and photos of the item and package.']],
    beforeTitle:'Before you send a request',beforeText:'Keep the damaged item and original packaging until your request has been reviewed. Do not discard a plant, planter or shipping box if we may need additional photos or information to resolve the issue.',beforeNote:'This page should be read together with our Terms & Conditions and Shipping Policy.',
    ctaTitle:'Need help with a delivered order?',ctaSub:'Send your order details and we’ll guide you through the next step.',ctaText:'Contact Support',ctaLink:'#/page/contact'
  },
  contact:{
    kicker:'Contact Green Ocean',title:'Questions about plants or an order? Talk to us.',sub:'Contact our nursery team for plant shopping questions, delivery support, order issues, planters, plant gifts and general Green Ocean help.',locationBadge:'Balihari, Dhanbad',hours:'Mon–Sat · 9 AM–7 PM',
    callTitle:'Call us',callNote:'Monday to Saturday, 9 AM to 7 PM',emailTitle:'Email support',emailNote:'Useful for order, return and policy questions.',whatsappTitle:'WhatsApp',whatsappText:'Chat with Green Ocean',whatsappNote:'Share your order number when asking about an existing order.',nurseryTitle:'Nursery',nurseryNote:'Green Ocean plant nursery, Jharkhand.',
    formTitle:'Send us a message',formSub:'Tell us what you need help with. For an order issue, include your order number.',formPlaceholder:'Order number (if any) + how we can help',securityNote:'Please do not send passwords, card PINs, CVV numbers or other sensitive payment credentials in a message.',
    helpTitle:'What we can help with',help:[['search','Choosing plants','Questions about indoor plants, flowering plants, planters, gifting and product details.'],['truck','Orders & delivery','Order status, shipping questions, address issues and delivery support.'],['shield','Returns & plant guarantee','Help with damaged or unhealthy arrivals and eligible refund or replacement requests.'],['leaf','Plant care guidance','Start with our Plant Care Blog for practical watering, light and repotting guidance.']],
    ctaTitle:'Shopping for plants online?',ctaSub:'Browse Green Ocean’s indoor plants, flowering plants, planters, gardening essentials and plant gifts.',ctaText:'Browse Plants',ctaLink:'#/shop',
    asideTitle:'Before contacting us',asideText:'For faster order support, keep your order number, registered mobile number and delivery details ready.'
  }
};
function spClone(v){return JSON.parse(JSON.stringify(v));}
function specialPageMeta(p){if(!p||!SPECIAL_PAGE_DEFAULTS[p.slug])return null;p.meta=deepFill(p.meta||{},SPECIAL_PAGE_DEFAULTS[p.slug]);return p.meta;}
function spTriples(v){return parseTripleLines(v);}
function spTripleText(a){return tripleLines(a||[]);}
function spField(label,name,value,hint=''){return `<div class="field"><label>${esc(label)}</label><input class="inp" name="${esc(name)}" value="${esc(value||'')}">${hint?`<small class="hint">${esc(hint)}</small>`:''}</div>`;}
function spText(label,name,value,hint=''){return `<div class="field"><label>${esc(label)}</label><textarea class="inp" name="${esc(name)}" style="min-height:88px">${esc(value||'')}</textarea>${hint?`<small class="hint">${esc(hint)}</small>`:''}</div>`;}
function specialPageFields(slug,m){
  if(slug==='story')return `<div class="media-guide-note"><b>Designed Our Story page:</b> these fields feed the current approved layout; the layout itself is unchanged.</div>
    ${spField('Hero kicker','spKicker',m.kicker)}${spField('Hero title','spTitle',m.title)}${spText('Hero description','spSub',m.sub)}
    <div class="row2">${spField('Primary button text','spPrimaryText',m.primaryText)}${spField('Primary button link','spPrimaryLink',m.primaryLink)}</div>
    <div class="row2">${spField('Secondary button text','spSecondaryText',m.secondaryText)}${spField('Secondary button link','spSecondaryLink',m.secondaryLink)}</div>
    ${spText('Hero facts','spFacts',spTripleText(m.facts),'Format: icon|text|optional note.')}${spField('Hero note title','spNoteTitle',m.noteTitle)}${spText('Hero note text','spNoteText',m.noteText)}
    ${spText('Trust items','spTrust',spTripleText(m.trust),'Format: icon|title|description.')}${spField('Intro label','spIntroLabel',m.introLabel)}${spField('Intro title','spIntroTitle',m.introTitle)}${spText('Intro closing paragraph','spIntroExtra',m.introExtra)}
    ${spField('Journey label','spJourneyLabel',m.journeyLabel)}${spField('Journey title','spJourneyTitle',m.journeyTitle)}${spText('Journey description','spJourneySub',m.journeySub)}${spText('Journey steps','spSteps',spTripleText(m.steps),'Format: icon|title|description.')}
    ${spField('Values label','spValuesLabel',m.valuesLabel)}${spField('Values title','spValuesTitle',m.valuesTitle)}${spText('Value cards','spValues',spTripleText(m.values),'Format: icon|title|description.')}
    ${spField('Explore label','spExploreLabel',m.exploreLabel)}${spField('Explore title','spExploreTitle',m.exploreTitle)}${spText('Explore description','spExploreSub',m.exploreSub)}${spField('Explore link text','spExploreLinkText',m.exploreLinkText)}
    ${spText('Quote','spQuote',m.quote)}${spField('Quote byline','spQuoteBy',m.quoteBy)}${spField('Bottom CTA title','spBottomTitle',m.bottomTitle)}${spText('Bottom CTA description','spBottomSub',m.bottomSub)}
    <div class="row2">${spField('Bottom primary text','spBottomPrimaryText',m.bottomPrimaryText)}${spField('Bottom primary link','spBottomPrimaryLink',m.bottomPrimaryLink)}</div><div class="row2">${spField('Bottom secondary text','spBottomSecondaryText',m.bottomSecondaryText)}${spField('Bottom secondary link','spBottomSecondaryLink',m.bottomSecondaryLink)}</div>`;
  if(slug==='returns')return `<div class="media-guide-note"><b>Designed Returns page:</b> edit the content below without changing the current visual layout. The main Content box above is used for the 7-day guarantee paragraph.</div>
    ${spField('Hero kicker','spKicker',m.kicker)}${spField('Hero title','spTitle',m.title)}${spText('Hero description','spSub',m.sub)}${spText('Hero badges','spBadges',spTripleText(m.badges),'Format: icon|text|optional note.')}
    ${spField('Guarantee card title','spGuaranteeTitle',m.guaranteeTitle)}${spField('Process heading','spProcessTitle',m.processTitle)}${spText('Process steps','spSteps',spTripleText(m.steps),'Format: icon|title|description.')}${spText('Coverage cards','spFeatures',spTripleText(m.features),'Format: icon|title|description.')}
    ${spField('Before-request heading','spBeforeTitle',m.beforeTitle)}${spText('Before-request text','spBeforeText',m.beforeText)}${spText('Before-request note','spBeforeNote',m.beforeNote)}
    ${spField('Bottom CTA title','spCtaTitle',m.ctaTitle)}${spText('Bottom CTA description','spCtaSub',m.ctaSub)}<div class="row2">${spField('CTA button text','spCtaText',m.ctaText)}${spField('CTA button link','spCtaLink',m.ctaLink)}</div>`;
  if(slug==='contact')return `<div class="media-guide-note"><b>Designed Contact page:</b> phone, email and address still come from Website Settings; these fields control the surrounding labels/copy only.</div>
    ${spField('Hero kicker','spKicker',m.kicker)}${spField('Hero title','spTitle',m.title)}${spText('Hero description','spSub',m.sub)}<div class="row2">${spField('Location badge','spLocationBadge',m.locationBadge)}${spField('Opening hours','spHours',m.hours)}</div>
    <div class="row2">${spField('Call card title','spCallTitle',m.callTitle)}${spField('Call card note','spCallNote',m.callNote)}</div><div class="row2">${spField('Email card title','spEmailTitle',m.emailTitle)}${spField('Email card note','spEmailNote',m.emailNote)}</div>
    <div class="row2">${spField('WhatsApp card title','spWhatsappTitle',m.whatsappTitle)}${spField('WhatsApp link text','spWhatsappText',m.whatsappText)}</div>${spText('WhatsApp note','spWhatsappNote',m.whatsappNote)}<div class="row2">${spField('Nursery card title','spNurseryTitle',m.nurseryTitle)}${spField('Nursery note','spNurseryNote',m.nurseryNote)}</div>
    ${spField('Form heading','spFormTitle',m.formTitle)}${spText('Form description','spFormSub',m.formSub)}${spField('Message placeholder','spFormPlaceholder',m.formPlaceholder)}${spText('Form security note','spSecurityNote',m.securityNote)}
    ${spField('Help section heading','spHelpTitle',m.helpTitle)}${spText('Help cards','spHelp',spTripleText(m.help),'Format: icon|title|description.')}
    ${spField('Bottom CTA title','spCtaTitle',m.ctaTitle)}${spText('Bottom CTA description','spCtaSub',m.ctaSub)}<div class="row2">${spField('CTA button text','spCtaText',m.ctaText)}${spField('CTA button link','spCtaLink',m.ctaLink)}</div>
    ${spField('Sidebar heading','spAsideTitle',m.asideTitle)}${spText('Sidebar text','spAsideText',m.asideText)}`;
  return '';
}

/* Override only the page editor: existing Pages UI and routes stay unchanged. */
function pageForm(id){
  const p=id==='new'?{id:'',title:'',slug:'',body:'',active:true,seoTitle:'',seoDesc:'',meta:null}:DB.pages.find(x=>x.id===id); if(!p)return;
  const special=!!SPECIAL_PAGE_DEFAULTS[p.slug],m=special?specialPageMeta(p):null;
  openModal(id==='new'?'Add page':'Edit page',`<form id="pgForm" novalidate>
    <div class="field"><label>Title <span class="req" aria-hidden="true">*</span></label><input class="inp" name="title" data-v="text" data-label="Title" value="${esc(p.title)}"></div>
    <div class="field"><label>Address</label><input class="inp" name="slug" data-v="slug" data-label="Address" value="${esc(p.slug)}" placeholder="about" ${special?'readonly':''}>${special?'<small class="hint">Built-in designed page address is locked so existing links do not break.</small>':''}</div>
    <div class="field"><label>Content <span class="req" aria-hidden="true">*</span></label><textarea class="inp" name="body" data-v="msg" data-label="Content" style="min-height:150px">${esc(p.body||'')}</textarea>${special?'<small class="hint">This remains part of the designed page and is not discarded.</small>':''}</div>
    <div class="row2">${spField('Google par dikhne wala title (optional)','seoTitle',p.seoTitle||'')}${spField('Google par dikhne wali jaankari (optional)','seoDesc',p.seoDesc||'')}</div>
    ${specialPageFields(p.slug,m)}
    <label style="display:flex;gap:8px;align-items:center;font-size:13.5px"><input type="checkbox" name="active" ${p.active?'checked':''}> Live on website</label>
    <input type="hidden" name="id" value="${esc(p.id)}"></form>`,
    `<button class="btn btn-line btn-sq" data-close="1">Cancel</button><button class="btn btn-primary btn-sq" id="pgSave">Save page</button>`);
  $('#pgSave').onclick=()=>{const f=$('#pgForm');if(!validateForm(f))return;const d=Object.fromEntries(new FormData(f).entries());const slug=String(d.slug||'').trim();
    const obj={id:d.id||uid('pg'),title:d.title,slug,body:d.body,active:!!d.active,seoTitle:(d.seoTitle||'').trim(),seoDesc:(d.seoDesc||'').trim()};
    if(SPECIAL_PAGE_DEFAULTS[slug]){const mm=specialPageMeta(p)||spClone(SPECIAL_PAGE_DEFAULTS[slug]);
      if(slug==='story')Object.assign(mm,{kicker:d.spKicker,title:d.spTitle,sub:d.spSub,primaryText:d.spPrimaryText,primaryLink:d.spPrimaryLink,secondaryText:d.spSecondaryText,secondaryLink:d.spSecondaryLink,noteTitle:d.spNoteTitle,noteText:d.spNoteText,introLabel:d.spIntroLabel,introTitle:d.spIntroTitle,introExtra:d.spIntroExtra,journeyLabel:d.spJourneyLabel,journeyTitle:d.spJourneyTitle,journeySub:d.spJourneySub,valuesLabel:d.spValuesLabel,valuesTitle:d.spValuesTitle,exploreLabel:d.spExploreLabel,exploreTitle:d.spExploreTitle,exploreSub:d.spExploreSub,exploreLinkText:d.spExploreLinkText,quote:d.spQuote,quoteBy:d.spQuoteBy,bottomTitle:d.spBottomTitle,bottomSub:d.spBottomSub,bottomPrimaryText:d.spBottomPrimaryText,bottomPrimaryLink:d.spBottomPrimaryLink,bottomSecondaryText:d.spBottomSecondaryText,bottomSecondaryLink:d.spBottomSecondaryLink});
      if(slug==='story'){const a=spTriples(d.spFacts);if(a.length)mm.facts=a;const b=spTriples(d.spTrust);if(b.length)mm.trust=b;const c=spTriples(d.spSteps);if(c.length)mm.steps=c;const v=spTriples(d.spValues);if(v.length)mm.values=v;}
      if(slug==='returns'){Object.assign(mm,{kicker:d.spKicker,title:d.spTitle,sub:d.spSub,guaranteeTitle:d.spGuaranteeTitle,processTitle:d.spProcessTitle,beforeTitle:d.spBeforeTitle,beforeText:d.spBeforeText,beforeNote:d.spBeforeNote,ctaTitle:d.spCtaTitle,ctaSub:d.spCtaSub,ctaText:d.spCtaText,ctaLink:d.spCtaLink});const a=spTriples(d.spBadges);if(a.length)mm.badges=a;const b=spTriples(d.spSteps);if(b.length)mm.steps=b;const c=spTriples(d.spFeatures);if(c.length)mm.features=c;}
      if(slug==='contact'){Object.assign(mm,{kicker:d.spKicker,title:d.spTitle,sub:d.spSub,locationBadge:d.spLocationBadge,hours:d.spHours,callTitle:d.spCallTitle,callNote:d.spCallNote,emailTitle:d.spEmailTitle,emailNote:d.spEmailNote,whatsappTitle:d.spWhatsappTitle,whatsappText:d.spWhatsappText,whatsappNote:d.spWhatsappNote,nurseryTitle:d.spNurseryTitle,nurseryNote:d.spNurseryNote,formTitle:d.spFormTitle,formSub:d.spFormSub,formPlaceholder:d.spFormPlaceholder,securityNote:d.spSecurityNote,helpTitle:d.spHelpTitle,ctaTitle:d.spCtaTitle,ctaSub:d.spCtaSub,ctaText:d.spCtaText,ctaLink:d.spCtaLink,asideTitle:d.spAsideTitle,asideText:d.spAsideText});const h=spTriples(d.spHelp);if(h.length)mm.help=h;}
      obj.meta=mm;
    } else if(p.meta)obj.meta=p.meta;
    if(d.id)Object.assign(DB.pages.find(x=>x.id===d.id),obj);else DB.pages.push(obj);save();closeLayer('saved');paint();toast('Page saved');};
}

/* Storefront overrides use the exact existing class names/layout, only content source changes. */
function viewStoryPage(p){
  setGreenOceanPageSEO('story'); ensureGreenOceanSchema(); const m=specialPageMeta(p),paras=(p.body||'').split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean),cats=DB.categories.filter(c=>c&&c.name&&c.active!==false).slice(0,3),catImgs=['cat_indoor','cat_flowering','cat_planters'];
  return header('story')+`<main class="story-premium"><div class="story-shell">${backBar('Back to home','#/')}<section class="story-hero-v2"><div class="story-hero-copy"><span class="story-kicker">${ic('leaf',13)} ${esc(m.kicker)}</span><h1>${esc(m.title)}</h1><p>${esc(m.sub)}</p><div class="story-hero-actions"><a class="btn btn-primary" href="${esc(safeLink(m.primaryLink))}">${esc(m.primaryText)} ${ic('arrow',13)}</a><a class="btn btn-line" href="${esc(safeLink(m.secondaryLink))}">${esc(m.secondaryText)}</a></div><div class="story-hero-facts">${m.facts.map(x=>`<span>${ic(x[0]||'leaf',13)} ${esc(x[1])}</span>`).join('')}</div></div><div class="story-hero-media"><img src="${src('img:hero')}" alt="Green Ocean nursery plants in Dhanbad"><div class="story-hero-note"><span class="ico">${ic('leaf',19)}</span><span><b>${esc(m.noteTitle)}</b><small>${esc(m.noteText)}</small></span></div></div></section>
  <section class="story-trust-v2" aria-label="Green Ocean highlights">${m.trust.map(x=>`<div class="story-trust-item"><span class="ti">${ic(x[0]||'leaf',17)}</span><span><b>${esc(x[1])}</b><small>${esc(x[2]||'')}</small></span></div>`).join('')}</section>
  <section class="story-intro-v2"><article class="story-content-card"><div class="story-section-label">${esc(m.introLabel)}</div><h2>${esc(m.introTitle)}</h2><p>${esc(paras[0]||'Green Ocean began with a simple idea: make healthy plants easier to discover and buy with confidence.')}</p>${paras[1]?`<p>${esc(paras[1])}</p>`:''}<p>${esc(m.introExtra)}</p></article><div class="story-image-stack" aria-label="Green Ocean plant collection"><div class="story-image-tile big"><img src="${src('img:hero')}" alt="Healthy indoor plants from Green Ocean"><span>Healthy greens for homes, workspaces and gifting.</span></div><div class="story-image-tile"><img src="${src('img:content1')}" alt="Green Ocean plants and gardening"><span>Plant shopping with useful care context.</span></div><div class="story-image-tile"><img src="${src('img:content4')}" alt="Plant care and nursery experience"><span>Support that continues after delivery.</span></div></div></section>
  <div class="story-section-head"><div><div class="story-section-label">${esc(m.journeyLabel)}</div><h2>${esc(m.journeyTitle)}</h2><p>${esc(m.journeySub)}</p></div></div><section class="story-steps-v2">${m.steps.map((x,i)=>`<article class="story-step-v2" data-step="${String(i+1).padStart(2,'0')}"><span class="si">${ic(x[0]||'leaf',17)}</span><b>${esc(x[1])}</b><p>${esc(x[2]||'')}</p></article>`).join('')}</section>
  <div class="story-section-head"><div><div class="story-section-label">${esc(m.valuesLabel)}</div><h2>${esc(m.valuesTitle)}</h2></div></div><section class="story-values-v2">${m.values.map(x=>`<article class="story-value-v2"><span class="vi">${ic(x[0]||'leaf',18)}</span><b>${esc(x[1])}</b><p>${esc(x[2]||'')}</p></article>`).join('')}</section>
  <div class="story-section-head"><div><div class="story-section-label">${esc(m.exploreLabel)}</div><h2>${esc(m.exploreTitle)}</h2><p>${esc(m.exploreSub)}</p></div><a href="#/shop">${esc(m.exploreLinkText)}</a></div><section class="story-categories-v2">${cats.map((c,i)=>`<a class="story-category-v2" href="#/shop?cat=${encodeURIComponent(c.id)}"><img src="${src('img:'+catImgs[i])}" alt="${esc(c.name)} from Green Ocean" data-fb="${esc(artURI(c.art||'bush').replace(/'/g,'%27'))}"><span><b>${esc(c.name)}</b><small>${esc(c.desc||'Explore this Green Ocean collection')}</small></span></a>`).join('')}</section>
  <section class="story-founder-note"><blockquote>“${esc(m.quote)}”<small>${esc(m.quoteBy)}</small></blockquote><span class="story-founder-mark">${ic('leaf',30)}</span></section><section class="story-bottom-v2"><div><h3>${esc(m.bottomTitle)}</h3><p>${esc(m.bottomSub)}</p></div><div class="story-bottom-actions"><a class="btn btn-primary" href="${esc(safeLink(m.bottomPrimaryLink))}">${esc(m.bottomPrimaryText)}</a><a class="btn btn-line" href="${esc(safeLink(m.bottomSecondaryLink))}">${esc(m.bottomSecondaryText)}</a></div></section></div></main>`+footer();
}
function viewReturnsPage(p){
  setGreenOceanPageSEO('returns');ensureGreenOceanSchema();const m=specialPageMeta(p),guarantee=(p.body||'If a plant or eligible product reaches you damaged or unhealthy, contact support within 7 days of delivery.').trim();
  return header('returns')+`<main class="brand-page"><div class="brand-wrap">${backBar('Back to home','#/')}<section class="brand-hero returns"><div class="brand-hero-inner"><span class="brand-kicker">${ic('shield',14)} ${esc(m.kicker)}</span><h1>${esc(m.title)}</h1><p>${esc(m.sub)}</p><div class="brand-badges">${m.badges.map(x=>`<span>${ic(x[0]||'shield',14)} ${esc(x[1])}</span>`).join('')}</div></div></section><div class="brand-grid"><div class="brand-main">
  <section class="brand-card"><div class="brand-icon-title"><span class="bi">${ic('shield',19)}</span><div><h2>${esc(m.guaranteeTitle)}</h2></div></div><p>${esc(guarantee)}</p></section>
  <section class="brand-card"><h2>${esc(m.processTitle)}</h2>${m.steps.map(x=>`<div class="return-rule"><span class="ri">${ic(x[0]||'doc',18)}</span><div><b>${esc(x[1])}</b><p>${esc(x[2]||'')}</p></div></div>`).join('')}</section>
  <div class="brand-features">${m.features.map(x=>`<article class="brand-feature"><span class="bi">${ic(x[0]||'leaf',18)}</span><b>${esc(x[1])}</b><p>${esc(x[2]||'')}</p></article>`).join('')}</div>
  <section class="brand-card"><div class="brand-icon-title"><span class="bi">${ic('mail',19)}</span><div><h2>${esc(m.beforeTitle)}</h2></div></div><p>${esc(m.beforeText)}</p><p>${esc(m.beforeNote)}</p></section><div class="brand-cta"><div><h3>${esc(m.ctaTitle)}</h3><p>${esc(m.ctaSub)}</p></div><a class="btn btn-primary btn-sq" href="${esc(safeLink(m.ctaLink))}">${ic('mail',15)} ${esc(m.ctaText)}</a></div></div><aside class="brand-side">${brandSideNav('returns')}<div class="brand-side-card"><h3>Related policies</h3><a class="brand-side-link" href="#/page/shipping"><span class="bi">${ic('truck',15)}</span><span>Shipping Policy</span><span class="arr">›</span></a><a class="brand-side-link" href="#/page/terms"><span class="bi">${ic('doc',15)}</span><span>Terms & Conditions</span><span class="arr">›</span></a><a class="brand-side-link" href="#/page/faq"><span class="bi">${ic('doc',15)}</span><span>FAQ</span><span class="arr">›</span></a></div>${seoDiscoveryCard()}</aside></div></div></main>`+footer();
}
function viewContactPage(p){
  setGreenOceanPageSEO('contact');ensureGreenOceanSchema();const m=specialPageMeta(p),phone=DB.settings.phone||'+91 97189 85034',email=DB.settings.email||'support@greenocean.co.in',address=DB.settings.address||'Balihari, Dhanbad, Jharkhand 828116';
  return header('contact')+`<main class="brand-page"><div class="brand-wrap">${backBar('Back to home','#/')}<section class="brand-hero contact"><div class="brand-hero-inner"><span class="brand-kicker">${ic('mail',14)} ${esc(m.kicker)}</span><h1>${esc(m.title)}</h1><p>${esc(m.sub)}</p><div class="brand-badges"><span>${ic('home',14)} ${esc(m.locationBadge)}</span><span>${ic('phone',14)} ${esc(m.hours)}</span><span>${ic('mail',14)} ${esc(email)}</span></div></div></section><div class="brand-grid"><div class="brand-main">
  <div class="contact-cards"><article class="contact-card"><span class="ci">${ic('phone',19)}</span><div><b>${esc(m.callTitle)}</b><a href="tel:${esc(phone.replace(/[^0-9+]/g,''))}">${esc(phone)}</a><p>${esc(m.callNote)}</p></div></article><article class="contact-card"><span class="ci">${ic('mail',19)}</span><div><b>${esc(m.emailTitle)}</b><a href="mailto:${esc(email)}">${esc(email)}</a><p>${esc(m.emailNote)}</p></div></article><article class="contact-card"><span class="ci">${ic('phone',19)}</span><div><b>${esc(m.whatsappTitle)}</b><a href="https://wa.me/${esc(waNumber())}" target="_blank" rel="noopener">${esc(m.whatsappText)}</a><p>${esc(m.whatsappNote)}</p></div></article><article class="contact-card"><span class="ci">${ic('home',19)}</span><div><b>${esc(m.nurseryTitle)}</b><p>${esc(address)}</p><p>${esc(m.nurseryNote)}</p></div></article></div>
  <section class="brand-card contact-form-card"><div class="contact-form-head"><span class="ci">${ic('mail',19)}</span><div><h2>${esc(m.formTitle)}</h2><p>${esc(m.formSub)}</p></div></div><form data-act="contactForm" novalidate><div class="row2">${authField('Your name','name','text','name','')}${authField('Email','email','email','email','','')}</div>${authField('Mobile number','phone','tel','phone','','')}<div class="field"><label>Message <span class="req" aria-hidden="true">*</span></label><textarea class="inp" name="msg" data-v="msg" data-label="Message" maxlength="3000" placeholder="${esc(m.formPlaceholder)}"></textarea></div><input type="text" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true"><div style="display:flex;gap:8px;flex-wrap:wrap">${API.on?`<button class="btn btn-primary btn-sq btn-lg" data-via="api">${ic('mail',15)} Send message</button>`:`<button class="btn btn-primary btn-sq" data-via="wa">${ic('phone',15)} Send on WhatsApp</button><button class="btn btn-line btn-sq" data-via="mail">${ic('mail',15)} Send by email</button>`}</div></form><p class="brand-note">${esc(m.securityNote)}</p></section>
  <section class="brand-card"><div class="brand-icon-title"><span class="bi">${ic('leaf',19)}</span><div><h2>${esc(m.helpTitle)}</h2></div></div><div class="brand-features">${m.help.map(x=>`<article class="brand-feature"><span class="bi">${ic(x[0]||'leaf',18)}</span><b>${esc(x[1])}</b><p>${esc(x[2]||'')}</p></article>`).join('')}</div></section><div class="brand-cta"><div><h3>${esc(m.ctaTitle)}</h3><p>${esc(m.ctaSub)}</p></div><a class="btn btn-primary btn-sq" href="${esc(safeLink(m.ctaLink))}">${ic('bag',15)} ${esc(m.ctaText)}</a></div></div><aside class="brand-side">${brandSideNav('contact')}<div class="brand-side-card"><h3>${esc(m.asideTitle)}</h3><p>${esc(m.asideText)}</p><a class="brand-side-link" href="#/orders"><span class="bi">${ic('bag',15)}</span><span>View Your Orders</span><span class="arr">›</span></a><a class="brand-side-link" href="#/page/faq"><span class="bi">${ic('doc',15)}</span><span>Read FAQ</span><span class="arr">›</span></a></div>${seoDiscoveryCard()}</aside></div></div></main>`+footer();
}


/* ===== New-plant auto-fill: name -> description + care =====
   Store match first (same care as a similar plant already in the store),
   else a free Wikipedia summary. Only empty / untouched fields are filled —
   anything the admin typed by hand is never overwritten. Price and stock
   are never auto-filled. Photo-based recognition is not available; the
   plant name drives this. */
async function wikiPlantSummary(name){
  const get=async url=>{const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),6000);
    try{const r=await fetch(url,{headers:{'Accept':'application/json'},signal:ctl.signal});
    if(!r.ok)throw new Error('wiki '+r.status);return await r.json();}finally{clearTimeout(t);}};
  try{
    const d=await get('https://en.wikipedia.org/api/rest_v1/page/summary/'+
      encodeURIComponent(name.replace(/\b\w/g,c=>c.toUpperCase())));
    if(d&&d.extract&&d.type!=='disambiguation'&&/plant|tree|shrub|herb|flower|species|genus|leaf|leaves/i.test(d.extract))return {title:d.title||name,extract:d.extract};
  }catch(e){}
  try{
    const sr=await get('https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=3&srsearch='+
      encodeURIComponent(name+' plant'));
    for(const h of ((sr&&sr.query&&sr.query.search)||[])){
      try{
        const d=await get('https://en.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(h.title));
        if(d&&d.extract&&d.type!=='disambiguation'&&/plant|tree|shrub|herb|flower|species|genus|leaf|leaves/i.test(d.extract))
          return {title:d.title||h.title,extract:d.extract};
      }catch(e){}
    }
  }catch(e){}
  return null;
}
function wirePlantAutoFill(p){
  const form=$('#pForm'),btn=$('#pAutoFill'),note=$('#pAutoNote');
  if(!form||!btn)return;
  const nameEl=form.querySelector('[name="name"]');
  const DEFAULT_CARE=['Bright indirect','Weekly','Keep away from pets'];
  form.querySelectorAll('input[name],textarea[name]').forEach(el=>{
    if(!el.name||el.name==='name'||el.type==='file'||el.type==='hidden')return;
    const v=String(el.value||'').trim();
    if(v&&(p.id||!DEFAULT_CARE.includes(v)))el.dataset.touched='1';
  });
  form.addEventListener('input',e=>{
    if(e.target&&e.target.name&&e.target.name!=='name')e.target.dataset.touched='1';
  });
  let busy=false,lastAutoName='';
  const LABELS={desc:'description',sub:'short line',light:'light',water:'water',pet:'pet note',
    potSize:'pot size',plantHeight:'plant height',inBox:"what's in the box"};
  async function run(force){
    const name=(nameEl.value||'').trim();
    if(busy)return;
    if(name.length<3){ if(force)note.textContent='Pehle plant ka naam likho, fir Auto fill dabao.'; return; }
    if(!force&&name===lastAutoName)return;
    busy=true;btn.disabled=true;note.textContent='Jaankari dhundh raha hu…';
    try{
      let plan=planPlantAutoFill(name,DB.products,null,p.id||'');
      if(plan.source==='none'){
        const wiki=await wikiPlantSummary(name);
        plan=planPlantAutoFill(name,DB.products,wiki,p.id||'');
      }
      lastAutoName=name;
      if(plan.source==='none'){
        note.textContent='"'+name+'" ki pakki jaankari nahi mili — description aur care haath se bharna hoga. Galat jaankari nahi bhari gayi hai.';
        return;
      }
      const filled=[],kept=[];
      Object.keys(plan.fields).forEach(k=>{
        const el=form.querySelector('[name="'+k+'"]'); if(!el)return;
        if(el.dataset.touched&&String(el.value).trim()){kept.push(LABELS[k]||k);return;}
        el.value=plan.fields[k]; filled.push(LABELS[k]||k);
      });
      const manual=plan.missing.map(k=>LABELS[k]||k);
      note.textContent=(plan.source==='store'
          ?'Store ke "'+plan.matched+'" se bhar diya: '
          :plan.source==='kb'
          ?'Plant jaankari se bhar diya (aam dekhbhal — ek baar check kar lena): '
          :'Wikipedia ("'+plan.matched+'") se bhar diya: ')
        +(filled.length?filled.join(', '):'kuch naya nahi')
        +(kept.length?'. Aapki likhi cheez nahi badli: '+kept.join(', '):'')
        +(manual.length?'. Haath se bharna hai: '+manual.join(', '):'')
        +'. Keemat aur stock aap bharo.';
      if(typeof saveDraft==='function')saveDraft(form);
    }catch(e){
      note.textContent='Jaankari nahi mil payi (internet?) — description haath se bhar do.';
    }finally{ busy=false;btn.disabled=false; }
  }
  btn.onclick=()=>run(true);
  nameEl.addEventListener('blur',()=>{
    const desc=form.querySelector('[name="desc"]');
    if(desc&&!String(desc.value).trim())run(false);
  });
  return run;
}

/* ===== Photo se auto naam (OCR) =====
   Owner ki product photos par plant ka naam neeche likha hota hai. Photo
   chunte hi Tesseract.js (Apache-2.0, free) browser me naam padhta hai —
   library sirf admin product form me, photo chunne par hi load hoti hai,
   customer pages par kabhi nahi. Padha naam admin ko dikha kar pakka
   karwaya jata hai; haan par hi naam + auto-fill lagta hai. Naam na mile
   to andaz nahi — manual likhne ko bola jata hai. Manual naam wala raasta
   pehle jaisa chalta rehta hai. */
let tesseractLoading=null;
/* OCR library paths — default CDN; window.GO_OCR_PATHS se self-host bhi ho
   sakta hai (local test isi se asal library chala kar parakhta hai). */
function ocrPaths(){
  const d={script:'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js',
    workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/worker.min.js',
    corePath:'https://cdn.jsdelivr.net/npm/tesseract.js-core@5',
    langPath:'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng/4.0.0_best_int'};
  return Object.assign(d,(typeof window!=='undefined'&&window.GO_OCR_PATHS)||{});
}
function loadTesseract(){
  if(window.Tesseract)return Promise.resolve(window.Tesseract);
  if(tesseractLoading)return tesseractLoading;
  tesseractLoading=new Promise((resolve,reject)=>{
    const sc=document.createElement('script');
    sc.src=ocrPaths().script;
    sc.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(new Error('ocr load'));
    sc.onerror=()=>{tesseractLoading=null;reject(new Error('ocr load'));};
    document.head.appendChild(sc);
  });
  return tesseractLoading;
}
function ocrNameStrip(file){
  return new Promise((resolve,reject)=>{
    const img=new Image(),url=URL.createObjectURL(file);
    img.onload=()=>{ URL.revokeObjectURL(url);
      try{
        const sy=Math.floor(img.height*0.72), sh=img.height-sy;
        const scale=Math.min(2.5,1600/img.width);
        const cv=document.createElement('canvas');
        cv.width=Math.round(img.width*scale); cv.height=Math.round(sh*scale);
        const cx=cv.getContext('2d');
        cx.fillStyle='#fff'; cx.fillRect(0,0,cv.width,cv.height);
        cx.filter='grayscale(1) contrast(1.25)';
        cx.drawImage(img,0,sy,img.width,sh,0,0,cv.width,cv.height);
        cv.toBlob(b=>b?resolve(b):reject(new Error('strip')),'image/png');
      }catch(e){reject(e);}
    };
    img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('img'));};
    img.src=url;
  });
}
/* Round 8 — photo chunte hi crop tool aur naam-confirm ek saath aa
   jate the. Kram pakka: pehle crop, fir naam confirm. Confirm tabhi
   khule jab crop overlay band ho chuka ho. */
async function waitForCropClosed(note){
  if(!document.querySelector('.go-crop-ov'))return;
  if(note)note.textContent='Photo mil gayi — pehle crop kar lo, fir naam confirm karenge.';
  while(document.querySelector('.go-crop-ov'))await new Promise(r=>setTimeout(r,300));
}
function wirePhotoNameOcr(runAutoFill){
  const form=$('#pForm'),fileEl=$('#pFile'),note=$('#pAutoNote');
  if(!form||!fileEl)return;
  const nameEl=form.querySelector('[name="name"]');
  fileEl.addEventListener('change',async()=>{
    const file=fileEl.files&&fileEl.files[0];
    if(!file||!/^image\//.test(file.type))return;
    if(note)note.textContent='Photo par likha naam padh raha hu…';
    let T;
    try{
      T=await loadTesseract();
    }catch(e){
      /* Naam padhne wala hissa hi load nahi hua — "naam nahi mila" kehna
         gumrah karega, photo padhi hi nahi gayi. */
      await identifyFromPhoto(file,'Naam padhne wala hissa load nahi hua, isliye photo par likha naam padha nahi ja saka.');
      return;
    }
    try{
      const paths=ocrPaths();
      const opts={workerPath:paths.workerPath,corePath:paths.corePath,langPath:paths.langPath};
      /* Naam aam taur par photo ke neeche bade aksharon me hota hai. Poori
         photo par OCR use chhota kar deta hai, isliye pehle neeche wala
         hissa kaat kar bada + saaf karke padho, fir poori photo. */
      let found='';
      const strip=await ocrNameStrip(file).catch(()=>null);
      if(strip){
        const r1=await T.recognize(strip,'eng',opts);
        found=extractPlantNameFromOcr((r1&&r1.data&&r1.data.text)||'');
      }
      if(!found){
        const r=await T.recognize(file,'eng',opts);
        found=extractPlantNameFromOcr((r&&r.data&&r.data.text)||'');
      }
      if(!found){
        await identifyFromPhoto(file);
        return;
      }
      await waitForCropClosed(note);
      if(!document.contains(form))return;
      const yes=confirm('Photo se naam mila: '+found+'\n\nSahi hai? OK dabane par ye naam bhar jayega aur description/care auto-fill ho jayega.');
      if(!yes){
        if(note)note.textContent='Theek hai, photo wala naam nahi lagaya. Naam haath se likho — auto-fill usse bhi chalega.';
        return;
      }
      nameEl.value=found;
      if(typeof saveDraft==='function')saveDraft(form);
      if(runAutoFill)runAutoFill(true);
    }catch(e){
      await identifyFromPhoto(file,'Photo par likha naam padha nahi ja saka.');
    }
  });
  /* OCR se naam na mile to photo se pehchan (Pl@ntNet, server secret se).
     Sujhaav pakki-dar ke saath admin ko dikhta hai; haan par hi naam lagta
     hai. Service band ho (key na ho) to imaandaar sandesh, manual raasta. */
  async function identifyFromPhoto(file,ocrNote){
    if(note)note.textContent='Photo se plant pehchan raha hu…';
    try{
      const dataUrl=await new Promise((resolve,reject)=>{
        const img=new Image(),url=URL.createObjectURL(file);
        img.onload=()=>{ URL.revokeObjectURL(url);
          const sc=Math.min(1,1024/Math.max(img.width,img.height));
          const cv=document.createElement('canvas');
          cv.width=Math.max(1,Math.round(img.width*sc));cv.height=Math.max(1,Math.round(img.height*sc));
          cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
          resolve(cv.toDataURL('image/jpeg',0.85)); };
        img.onerror=()=>{ URL.revokeObjectURL(url); reject(new Error('img')); };
        img.src=url;
      });
      const r=await API.call('/api/admin/identify-plant',{method:'POST',admin:true,body:{image:dataUrl},timeout:30000});
      if(!r.ok){
        if(note)note.textContent=(ocrNote?ocrNote+' ':'')+(r.disabled
          ?'Photo-pehchan bhi abhi on nahi hai — plant ka naam haath se likho, fir description/care apne aap bhar jayega.'
          :'Photo se pehchan bhi nahi ho payi — plant ka naam haath se likho, fir description/care apne aap bhar jayega.');
        return;
      }
      const top=topIdentifySuggestion(r.suggestions);
      if(!top){
        if(note)note.textContent=(ocrNote?ocrNote+' ':'')+'Photo se plant pehchana nahi gaya — naam haath se likho, fir description/care apne aap bhar jayega.';
        return;
      }
      const warn=top.lowConfidence?'\n\nDhyaan do: pakki-dar kam hai, ye galat bhi ho sakta hai — haath se pakka karke hi haan karo.':'';
      await waitForCropClosed(note);
      if(!document.contains(form))return;
      const yes=confirm('Photo se lagta hai ye hai: '+top.name+' ('+top.pct+'% pakka)'+warn+'\n\nSahi hai? OK dabane par ye naam bhar jayega aur description/care auto-fill ho jayega.');
      if(!yes){
        if(note)note.textContent='Theek hai, pehchan wala naam nahi lagaya. Naam haath se likho — auto-fill usse bhi chalega.';
        return;
      }
      nameEl.value=top.fillName;
      if(typeof saveDraft==='function')saveDraft(form);
      if(runAutoFill)runAutoFill(true);
    }catch(e){
      if(note)note.textContent=(ocrNote?ocrNote+' ':'')+'Photo se pehchan nahi ho payi — naam haath se likho, auto-fill usse bhi chalega.';
    }
  }
}

/* Exact image dimensions shown in Admin are now also used during upload. */
function productForm(id){
  const p=id==='new'?{id:'',name:'',sub:'',cat:DB.categories[0].id,price:'',mrp:'',stock:10,art:'bush',img:'',desc:'',active:true,featured:false,order:DB.products.length+1,sku:'',seoTitle:'',seoDesc:'',rating:0,reviews:0,badge:'',care:{light:'Bright indirect',water:'Weekly',pet:'Keep away from pets'}}:prod(id);if(!p)return;
  openModal(id==='new'?'Add new product':'Edit product',`<form id="pForm" novalidate><div class="field"><label>Product name <span class="req" aria-hidden="true">*</span></label><input class="inp" name="name" data-v="title" data-label="Product name" value="${esc(p.name)}"><div style="display:flex;gap:8px;align-items:center;margin-top:7px;flex-wrap:wrap"><button type="button" class="btn btn-line btn-sq btn-sm" id="pAutoFill">Auto fill details</button><small id="pAutoNote" style="color:var(--muted)">Naam likho — description aur care apne aap bhar jayega. Keemat/stock aapko bharna hai.</small></div></div><div class="row2"><div class="field"><label>Short line</label><input class="inp" name="sub" value="${esc(p.sub||'')}" placeholder="Air purifying"></div><div class="field"><label>Category</label><select class="inp" name="cat">${DB.categories.map(c=>`<option value="${c.id}" ${p.cat===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div></div>
  <div class="row2"><div class="field"><label>Selling price (₹) <span class="req" aria-hidden="true">*</span></label><input class="inp" type="number" name="price" data-v="price" data-label="Price" min="1" value="${p.price}"></div><div class="field"><label>MRP (₹)</label><input class="inp" type="number" name="mrp" min="0" value="${p.mrp||''}"></div></div><div class="row2"><div class="field"><label>Stock <span class="req" aria-hidden="true">*</span></label><input class="inp" type="number" name="stock" data-v="num" data-label="Stock" min="0" value="${p.stock}"></div><div class="field"><label>Badge</label><input class="inp" name="badge" value="${esc(p.badge||'')}" placeholder="Bestseller / New"></div></div>
  <div class="row2"><div class="field"><label>Apna code number (optional)</label><input class="inp" name="sku" value="${esc(p.sku||'')}" placeholder="GO-PLANT-001"></div><div class="field"><label>Display order</label><input class="inp" type="number" min="1" name="order" value="${p.order||DB.products.indexOf(p)+1}"></div></div><div class="field"><label>Description <span class="req" aria-hidden="true">*</span></label><textarea class="inp" name="desc" data-v="text" data-label="Description">${esc(p.desc||'')}</textarea></div>
  <div class="row2"><div class="field"><label>Light</label><input class="inp" name="light" value="${esc(p.care.light)}"></div><div class="field"><label>Water</label><input class="inp" name="water" value="${esc(p.care.water)}"></div></div><div class="field"><label>Pet note</label><input class="inp" name="pet" value="${esc(p.care.pet)}"></div>
  <div class="row2"><div class="field"><label>Pot size (optional)</label><input class="inp" name="potSize" value="${esc(p.potSize||'')}" placeholder="e.g. 4 inch nursery pot"></div><div class="field"><label>Plant height (optional)</label><input class="inp" name="plantHeight" value="${esc(p.plantHeight||'')}" placeholder="e.g. 12–18 inches with pot"></div></div><div class="field"><label>What's in the box (optional)</label><input class="inp" name="inBox" value="${esc(p.inBox||'')}" placeholder="e.g. 1 plant in pot, care card"></div>
  <div class="row2"><div class="field"><label>Google par dikhne wala title (optional)</label><input class="inp" name="seoTitle" value="${esc(p.seoTitle||'')}"></div><div class="field"><label>Google par dikhne wali jaankari (optional)</label><input class="inp" name="seoDesc" value="${esc(p.seoDesc||'')}"></div></div>
  <div class="field"><label>Photo</label><div style="display:flex;gap:10px;align-items:center">${pic(p,'thumb')}<input class="inp" type="file" accept="image/*" id="pFile"></div><small class="img-size-hint">Choose a photo and the crop tool opens — drag, zoom and turn it. Product size is <b>1200 × 1200 px</b> (1:1 square); you can change the size inside the tool.</small></div>
  <label style="display:flex;gap:8px;align-items:center;font-size:13.5px"><input type="checkbox" name="active" ${p.active?'checked':''}> Show on website</label><label style="display:flex;gap:8px;align-items:center;font-size:13.5px;margin-top:7px"><input type="checkbox" name="featured" ${p.featured?'checked':''}> Feature in homepage bestselling section</label><input type="hidden" name="id" value="${esc(p.id)}"></form>`, `<button class="btn btn-line btn-sq" data-close="1">Cancel</button><button class="btn btn-primary btn-sq" id="pSave">${id==='new'?'Add product':'Save changes'}</button>`);
  let newImg=draftPhotoFor('#pForm')||null;if(newImg)showPhotoPreview('#pForm',newImg);wirePhotoNameOcr(wirePlantAutoFill(p));cropOnChange($('#pFile'),{title:'Crop product photo',presetId:'product'},u=>{newImg=u;rememberDraftPhoto('#pForm',u);showPhotoPreview('#pForm',u);toast('Photo ready — press save');});$('#pSave').onclick=async()=>{const f=$('#pForm');if(!validateForm(f))return;if(!confirmNoPhoto(id==='new',!!(newImg||p.img),'Product'))return;const btn=$('#pSave'),label=btn.textContent,d=Object.fromEntries(new FormData(f).entries());btn.disabled=true;btn.textContent=newImg?'Uploading…':'Saving…';try{const img=newImg?await storeImageValue(newImg,p.img||''):(p.img||'');const obj={id:d.id||uid('p'),name:d.name,sub:d.sub,cat:d.cat,price:+d.price,mrp:+d.mrp||+d.price,stock:+d.stock,badge:d.badge,desc:d.desc,active:!!d.active,featured:!!d.featured,order:+d.order||999,sku:(d.sku||'').trim(),seoTitle:(d.seoTitle||'').trim(),seoDesc:(d.seoDesc||'').trim(),potSize:(d.potSize||'').trim(),plantHeight:(d.plantHeight||'').trim(),inBox:(d.inBox||'').trim(),art:p.art||'bush',img,rating:p.rating||0,reviews:p.reviews||0,care:{light:d.light,water:d.water,pet:d.pet}};if(d.id)Object.assign(prod(d.id),obj);else DB.products.unshift(obj);save();closeLayer('saved');paint();toast(d.id?'Product updated':'Product added');}catch(e){btn.disabled=false;btn.textContent=label;toast(e.message||'Photo upload failed',true);}};
}
function catForm(id){
  const c=id==='new'?{id:'',name:'',slug:'',desc:'',art:'bush',img:'',active:true,order:DB.categories.length+1,seoTitle:'',seoDesc:''}:cat(id);if(!c)return;
  openModal(id==='new'?'Add category':'Edit category',`<form id="cForm" novalidate><div class="field"><label>Name <span class="req" aria-hidden="true">*</span></label><input class="inp" name="name" data-v="title" data-label="Category name" value="${esc(c.name)}"></div><div class="field"><label>Short description</label><input class="inp" name="desc" value="${esc(c.desc||'')}"></div><div class="row2"><div class="field"><label>Display order</label><input class="inp" type="number" min="1" name="order" value="${c.order||DB.categories.indexOf(c)+1}"></div><label style="display:flex;gap:8px;align-items:center;font-size:13.5px;padding-top:28px"><input type="checkbox" name="active" ${c.active!==false?'checked':''}> Visible on storefront</label></div><div class="row2"><div class="field"><label>Google par dikhne wala title (optional)</label><input class="inp" name="seoTitle" value="${esc(c.seoTitle||'')}"></div><div class="field"><label>Google par dikhne wali jaankari (optional)</label><input class="inp" name="seoDesc" value="${esc(c.seoDesc||'')}"></div></div><div class="field"><label>Photo</label><div style="display:flex;gap:10px;align-items:center">${pic(c,'thumb')}<input class="inp" type="file" accept="image/*" id="cFile"></div><small class="img-size-hint">Choose a photo and the crop tool opens — drag, zoom and turn it. Category size is <b>1000 × 1000 px</b> (1:1 square); you can change the size inside the tool.</small></div><input type="hidden" name="id" value="${esc(c.id)}"></form>`, `<button class="btn btn-line btn-sq" data-close="1">Cancel</button><button class="btn btn-primary btn-sq" id="cSave">Save</button>`);
  let ni=draftPhotoFor('#cForm')||null;if(ni)showPhotoPreview('#cForm',ni);cropOnChange($('#cFile'),{title:'Crop category photo',presetId:'category'},u=>{ni=u;rememberDraftPhoto('#cForm',u);showPhotoPreview('#cForm',u);toast('Photo ready — press save');});$('#cSave').onclick=async()=>{const f=$('#cForm');if(!validateForm(f))return;if(!confirmNoPhoto(id==='new',!!(ni||c.img),'Category'))return;const btn=$('#cSave'),label=btn.textContent,d=Object.fromEntries(new FormData(f).entries());btn.disabled=true;btn.textContent=ni?'Uploading…':'Saving…';try{const img=ni?await storeImageValue(ni,c.img||''):(c.img||'');const obj={id:d.id||uid('c'),name:d.name,desc:d.desc,slug:d.name.toLowerCase().replace(/\W+/g,'-'),active:!!d.active,order:+d.order||99,seoTitle:(d.seoTitle||'').trim(),seoDesc:(d.seoDesc||'').trim(),art:c.art||'bush',img};if(d.id)Object.assign(cat(d.id),obj);else DB.categories.push(obj);DB.categories.sort((a,b)=>(a.order||99)-(b.order||99));save();closeLayer('saved');paint();toast('Category saved');}catch(e){btn.disabled=false;btn.textContent=label;toast(e.message||'Photo upload failed',true);}};
}
function blogForm(id){
  const b=id==='new'?{id:'',title:'',excerpt:'',body:'',date:today(),active:true,featured:false,art:'bush',img:'',seoTitle:'',seoDesc:''}:DB.blogs.find(x=>x.id===id);if(!b)return;
  openModal(id==='new'?'New post':'Edit post',`<form id="gForm" novalidate><div class="field"><label>Title <span class="req" aria-hidden="true">*</span></label><input class="inp" name="title" data-v="text" data-label="Title" value="${esc(b.title)}"></div><div class="field"><label>One-line summary</label><input class="inp" name="excerpt" value="${esc(b.excerpt)}"></div><div class="row2"><div class="field"><label>Publish date</label><input class="inp" type="date" name="date" value="${esc(b.date||today())}"></div><div class="field"><label>Google par dikhne wala title (optional)</label><input class="inp" name="seoTitle" value="${esc(b.seoTitle||'')}"></div></div><div class="field"><label>Google par dikhne wali jaankari (optional)</label><input class="inp" name="seoDesc" value="${esc(b.seoDesc||'')}"></div><div class="field"><label>Body <span class="req" aria-hidden="true">*</span></label><textarea class="inp" name="body" data-v="msg" data-label="Body" style="min-height:140px">${esc(b.body)}</textarea></div><div class="field"><label>Cover photo</label><div style="display:flex;gap:10px;align-items:center">${pic(b,'thumb')}<input class="inp" type="file" accept="image/*" id="gFile"></div><small class="img-size-hint">Choose a photo and the crop tool opens — drag, zoom and turn it. Blog cover size is <b>1200 × 800 px</b> (3:2 landscape); you can change the size inside the tool.</small></div><label style="display:flex;gap:8px;align-items:center;font-size:13.5px"><input type="checkbox" name="active" ${b.active?'checked':''}> Published</label><label style="display:flex;gap:8px;align-items:center;font-size:13.5px;margin-top:7px"><input type="checkbox" name="featured" ${b.featured?'checked':''}> Featured guide on Plant Care page</label><input type="hidden" name="id" value="${esc(b.id)}"></form>`, `<button class="btn btn-line btn-sq" data-close="1">Cancel</button><button class="btn btn-primary btn-sq" id="gSave">Save post</button>`);
  let ni=draftPhotoFor('#gForm')||null;if(ni)showPhotoPreview('#gForm',ni);cropOnChange($('#gFile'),{title:'Crop blog cover photo',presetId:'blog'},u=>{ni=u;rememberDraftPhoto('#gForm',u);showPhotoPreview('#gForm',u);toast('Photo ready — press save');});$('#gSave').onclick=async()=>{const f=$('#gForm');if(!validateForm(f))return;if(!confirmNoPhoto(id==='new',!!(ni||b.img),'Blog post'))return;const btn=$('#gSave'),label=btn.textContent,d=Object.fromEntries(new FormData(f).entries());btn.disabled=true;btn.textContent=ni?'Uploading…':'Saving…';try{const img=ni?await storeImageValue(ni,b.img||''):(b.img||'');const obj={id:d.id||uid('g'),title:d.title,excerpt:d.excerpt,body:d.body,active:!!d.active,featured:!!d.featured,date:d.date||b.date||today(),seoTitle:(d.seoTitle||'').trim(),seoDesc:(d.seoDesc||'').trim(),art:b.art||'bush',img};if(obj.featured)DB.blogs.forEach(x=>x.featured=false);if(d.id)Object.assign(DB.blogs.find(x=>x.id===d.id),obj);else DB.blogs.unshift(obj);save();closeLayer('saved');paint();toast('Post saved');}catch(e){btn.disabled=false;btn.textContent=label;toast(e.message||'Cover upload failed',true);}};
}

/* 900 x 900 review image helper, while keeping the Worker payload limit safe. */
function readReviewImage(file,done){
  if(!file||!/^image\//.test(file.type)){toast('Please choose a photo file',true);return;}const fr=new FileReader();fr.onload=()=>{const img=new Image();img.onload=()=>{const size=900,cv=document.createElement('canvas');cv.width=size;cv.height=size;const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,size,size);const sc=Math.max(size/img.width,size/img.height),iw=img.width*sc,ih=img.height*sc;cx.drawImage(img,(size-iw)/2,(size-ih)/2,iw,ih);let q=.72,out=cv.toDataURL('image/jpeg',q);while(out.length>155000&&q>.34){q-=.08;out=cv.toDataURL('image/jpeg',q);}if(out.length>155000){toast('Photo is too detailed for the review upload. Please choose a simpler image.',true);return;}done(out);};img.onerror=()=>toast('That photo could not be read',true);img.src=fr.result;};fr.readAsDataURL(file);
}

/* Supabase Auth users are loaded through the Worker only when the optional server secret exists. */
API.authUsers=API.authUsers||[];API.authAdminAvailable=API.authAdminAvailable??null;API.authAdminNote=API.authAdminNote||'';API.authAt=API.authAt||0;API.newsletterDraft=API.newsletterDraft||{subject:'',body:''};API.newsletterCampaigns=API.newsletterCampaigns||[];API.newsAt=API.newsAt||0;
function mergeAuthCustomers(){
  const auth=API.authUsers||[],hidden=new Set((DB.hiddenCustomers||[]).map(x=>String(x).toLowerCase())),map=new Map((DB.customers||[]).map(c=>[(c.email||'').toLowerCase(),c]));
  auth.forEach(u=>{const email=String(u.email||'').toLowerCase();if(!email||hidden.has(email))return;let c=map.get(email);if(!c){c={id:'auth_'+u.id,name:u.name||email.split('@')[0],email,phone:u.phone||'',city:'',orders:0,spent:0,joined:(u.createdAt||'').slice(0,10)||today(),registered:true,accountId:u.id};DB.customers.push(c);map.set(email,c);}Object.assign(c,{registered:true,accountId:u.id,blocked:!!u.blocked,provider:u.provider||c.provider||'email',lastSignInAt:u.lastSignInAt||''});});
  DB.customers.sort((a,b)=>(b.spent||0)-(a.spent||0));
}
const _baseLoadInbox=loadInbox;
/* Round 8 — Customers/Newsletter par lagataar repaint loop band.
   Pehle wrapper bina shart softRepaint() karta tha; har paint() phir
   loadInbox(false) bulata tha aur base ki 12s throttle wrapper ko
   nahi rokti thi — gol loop, 1000+ DOM badlav/second, phone garam.
   Ab repaint SIRF tab jab asal me auth/newsletter data fetch hua ho
   (paint se aaya dusra loadInbox kuch fetch nahi karta, isliye loop
   wahi ruk jata hai). Saath me in-flight guard: ek samay par ek hi
   loadInbox; beech me aaya force wala refresh baad me ek baar chalega. */
let _inboxBusy=false,_inboxAgain=false;
loadInbox=async function(force){
  if(_inboxBusy){if(force)_inboxAgain=true;return;}
  _inboxBusy=true;
  try{
    await _baseLoadInbox(force);
    if(!API.on||!API.key||!DB.admin)return;
    const now=Date.now();let fetched=false;
    if(force||now-API.authAt>60000){fetched=true;API.authAt=now;
      try{const r=await API.call('/api/admin/auth-users',{admin:true,timeout:20000});
        if(r.ok){API.authUsers=r.users||[];API.authAdminAvailable=true;API.authAdminNote='';mergeAuthCustomers();}
        else{API.authAdminAvailable=false;API.authAdminNote=r.error||'Customer login sambhalne wala hissa abhi on nahi hai.';}
      }catch(e){API.authAdminAvailable=false;API.authAdminNote='Customer login ki list abhi load nahi ho payi — thodi der me dobara try karo.';}}
    if(API.authUsers&&API.authUsers.length)mergeAuthCustomers();
    if(force||now-API.newsAt>30000){fetched=true;API.newsAt=now;
      try{const n=await API.call('/api/admin/newsletter',{admin:true,timeout:15000});
        if(n.ok){API.newsletterDraft=n.draft||{subject:'',body:''};API.newsletterCampaigns=n.campaigns||[];}}catch(e){}}
    save();
    if(fetched&&(appPath().startsWith('/csboss/customers')||appPath().startsWith('/csboss/newsletter')))softRepaint();
    if(appPath().startsWith('/csboss/loyalty'))loadLoyalty(false);
  }finally{
    _inboxBusy=false;
    if(_inboxAgain){_inboxAgain=false;loadInbox(true);}
  }
};

function admCustomers(q){
  const term=(new URLSearchParams(q||'').get('q')||'').trim();
  const allCust=DB.customers||[];let visible=allCust;
  if(term){const t=term.toLowerCase();const digits=term.replace(/[^0-9]/g,'');
    visible=visible.filter(c=>String(c.name||'').toLowerCase().includes(t)
      ||String(c.email||'').toLowerCase().includes(t)
      ||String(c.city||'').toLowerCase().includes(t)
      ||String(c.state||'').toLowerCase().includes(t)
      ||(digits.length>=3&&String(c.phone||'').replace(/[^0-9]/g,'').includes(digits)));}
  const registered=allCust.filter(c=>c.registered||(DB.registeredEmails||[]).includes((c.email||'').toLowerCase())).length,blocked=allCust.filter(c=>c.blocked).length,repeat=allCust.filter(c=>(+c.orders||0)>1).length,spend=allCust.reduce((n,c)=>n+(+c.spent||0),0);
  return adminShell('customers',`${API.authAdminAvailable===false?`<div class="media-guide-note"><b>Customer login sambhalne wala hissa abhi on nahi hai.</b> Order se bane customer yahan aam taur par dikhte rahenge, koi kaam ruka nahi hai. Login wala hissa website banane wale ke haath me hai — use bata do, wo on kar dega.</div>`:''}<div class="customer-summary"><div class="admin-mini-stat"><span class="msi">${ic('users',16)}</span><span><small>Customers</small><b>${allCust.length}</b></span></div><div class="admin-mini-stat"><span class="msi">${ic('check',16)}</span><span><small>Registered</small><b>${registered}</b></span></div><div class="admin-mini-stat"><span class="msi">${ic('lock',16)}</span><span><small>Blocked</small><b>${blocked}</b></span></div><div class="admin-mini-stat"><span class="msi">${ic('wallet',16)}</span><span><small>Customer value</small><b>${money(spend)}</b></span></div></div><div class="panel"><div class="scroll-x"><table class="tbl"><thead><tr><th>Customer</th><th>Contact</th><th>City</th><th>Account</th><th>Orders</th><th>Spent</th><th>Joined</th><th>Actions</th></tr></thead><tbody>${visible.map(c=>{const initials=(c.name||c.email||'C').split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase(),reg=!!c.registered||(DB.registeredEmails||[]).includes((c.email||'').toLowerCase());return `<tr><td><div class="customer-name"><span class="customer-avatar">${esc(initials)}</span><span><b>${esc(c.name||'Customer')}</b><small>${(+c.orders||0)>1?'Returning customer':(reg?'Registered customer':'Customer')}</small></span></div></td><td>${esc(c.email)}<br><small style="color:var(--muted)">${esc(c.phone||'')}</small></td><td>${esc(c.city)||(c.state?esc(c.state)+' <small style="color:var(--muted)">(state)</small>':'—')}</td><td>${reg?`<span class="pill ${c.blocked?'red':'green'}">${c.blocked?'Blocked':'Registered'}</span>`:'<span class="pill grey">Guest</span>'}</td><td>${c.orders||0}</td><td><b>${money(c.spent||0)}</b></td><td>${esc(c.joined||'—')}</td><td><div class="customer-actions"><button class="btn btn-sm btn-line btn-sq" data-view-cust="${esc(c.id)}">View</button>${c.accountId&&API.authAdminAvailable?`<button class="btn btn-sm btn-line btn-sq" data-auth-action="reset-password" data-user-id="${esc(c.accountId)}" data-email="${esc(c.email)}">Reset password</button><button class="btn btn-sm ${c.blocked?'btn-soft':'btn-line'} btn-sq" data-auth-action="${c.blocked?'unblock':'block'}" data-user-id="${esc(c.accountId)}" data-email="${esc(c.email)}">${c.blocked?'Unblock':'Block'}</button><button class="btn btn-sm btn-danger btn-sq" data-auth-action="delete" data-user-id="${esc(c.accountId)}" data-email="${esc(c.email)}">Delete login</button>`:''}<button class="btn btn-sm btn-line customer-delete adm-icon-btn" data-del-cust="${esc(c.id)}" aria-label="Remove customer">${ic('trash',14)}</button></div></td></tr>`}).join('')||`<tr><td colspan="8"><div class="empty">${term?'Is search par koi customer nahi mila.<br>Naam, email, phone ya sheher check karo, ya upar search saaf karke saare customer dekho.':'No customers yet.<br>Pehla order aane par customer yahan dikhega.'}</div></td></tr>`}</tbody></table></div><p style="margin:12px 0 0;color:var(--adm-muted);font-size:10.5px">“Reset password” emails a new random password only to the customer — it is never shown in Admin. “Delete login” sirf customer ka login account hatata hai (pehle pakka puchha jata hai). Historical orders remain. “Remove” hides the customer from this Admin list without deleting orders.</p></div>`, 'Customers',`${allCust.length} customers${term?' · search par '+visible.length+' mile':''} · ${registered} registered · ${repeat} returning`);
}

function admNewsletter(){
  const d=API.newsletterDraft||{subject:'',body:''},hist=API.newsletterCampaigns||[];
  return adminShell('newsletter',`<div class="two"><div class="panel"><div class="card-h"><h3>Subscribers</h3><span class="pill green">${DB.subscribers.length}</span></div><div class="scroll-x"><table class="tbl"><thead><tr><th>Email</th><th>Joined</th><th></th></tr></thead><tbody>${DB.subscribers.map(s=>`<tr><td>${esc(s.email)}</td><td>${esc(s.date)}</td><td><button class="btn btn-sm btn-danger btn-sq adm-icon-btn" data-del-sub="${s.id}" aria-label="Remove subscriber ${esc(s.email)}">${ic('trash',13)}</button></td></tr>`).join('')||'<tr><td colspan="3"><div class="empty">No one has subscribed yet.<br>Website se koi subscribe karega to uska email yahan dikhega.</div></td></tr>'}</tbody></table></div><button class="btn btn-line btn-sq btn-block" data-act="exportSubs" style="margin-top:10px">Email list download karo (Excel file)</button></div><div class="panel"><div class="card-h"><h3>Write a campaign</h3><span class="pill ${API.on?'green':'grey'}">${API.on?'Website se juda hai':'Preview'}</span></div><form data-act="campaign"><div class="field"><label>Subject <span class="req" aria-hidden="true">*</span></label><input class="inp" name="subject" required value="${esc(d.subject||'')}" placeholder="New arrivals this week"></div><div class="field"><label>Message <span class="req" aria-hidden="true">*</span></label><textarea class="inp" name="body" required style="min-height:170px" placeholder="Write something short and useful.">${esc(d.body||'')}</textarea></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-line btn-sq" type="submit" name="mode" value="draft">Save draft</button><button class="btn btn-primary btn-sq" type="submit" name="mode" value="send" ${!API.on||!DB.subscribers.length?'disabled':''}>Send to ${DB.subscribers.length} subscriber${DB.subscribers.length===1?'':'s'}</button></div></form><p style="font-size:11.5px;color:var(--muted);margin-top:10px">Campaign email surakshit tareeke se jata hai — aapko kuch set nahi karna hai.</p></div></div><div class="panel" style="margin-top:14px"><div class="card-h"><h3>Recent campaigns</h3></div>${hist.length?hist.map(x=>`<div class="orow"><span style="flex:1"><b>${esc(x.subject)}</b><small style="display:block;color:var(--muted)">${esc(x.createdAt||'')}</small></span><span class="pill ${x.status==='Sent'?'green':x.status==='Failed'?'red':'amber'}">${esc(x.status||'Queued')}</span><small>${x.sent||0}/${x.recipients||0} sent</small></div>`).join(''):'<div class="empty">No campaigns sent yet.<br>Pehla newsletter bhejne par uska haal yahan dikhega.</div>'}</div>`, 'Newsletter','Subscribers, drafts and email campaigns from one place.');
}

/* Capture only our newly connected actions before the legacy generic handlers. */
document.addEventListener('submit',async e=>{const f=e.target;if(!f||f.dataset.act!=='campaign')return;e.preventDefault();e.stopImmediatePropagation();if(!validateForm(f))return;const d=Object.fromEntries(new FormData(f).entries()),mode=(e.submitter&&e.submitter.value)||'draft';if(!API.on){toast('Open the live store dashboard to save or send campaigns.',true);return;}if(mode==='send'){if(!DB.subscribers.length){toast('There are no subscribers to send to.',true);return;}if(!confirm(`Send this campaign to ${DB.subscribers.length} subscriber${DB.subscribers.length===1?'':'s'}?`))return;const r=await API.call('/api/admin/newsletter/send',{method:'POST',admin:true,body:{subject:d.subject,body:d.body},timeout:20000});if(!r.ok){toast(r.error,true);return;}API.newsletterDraft={subject:'',body:''};toast('Campaign queued for sending');await loadInbox(true);return;}const r=await API.call('/api/admin/newsletter/draft',{method:'PUT',admin:true,body:{subject:d.subject,body:d.body}});if(!r.ok){toast(r.error,true);return;}API.newsletterDraft={subject:d.subject,body:d.body};toast('Campaign draft saved');},true);

document.addEventListener('click',async e=>{const t=e.target.closest&&e.target.closest('[data-auth-action]');if(!t)return;e.preventDefault();e.stopImmediatePropagation();const action=t.dataset.authAction,id=t.dataset.userId,email=t.dataset.email||'this customer';if(!id)return;const msg=action==='delete'?`${email} ka login account hata dein? Purane order bane rahenge.`:action==='reset-password'?`Reset the password for ${email}? A new random password will be emailed only to the customer — it will not be shown here.`:`${action==='block'?'Block':'Unblock'} sign-in for ${email}?`;if(!confirm(msg))return;t.disabled=true;const r=await API.call('/api/admin/customers/'+action,{method:'POST',admin:true,body:{id,email},timeout:20000});t.disabled=false;if(!r.ok){toast(r.error,true);return;}toast(action==='delete'?'Login account deleted':action==='block'?'Customer sign-in blocked':action==='reset-password'?`Password reset email sent to ${email}`:'Customer sign-in restored');API.authAt=0;await loadInbox(true);},true);

/* Guard core connections: built-in designed pages cannot be deleted accidentally, and categories in use must be reassigned first. */
document.addEventListener('click',e=>{
  const pg=e.target.closest&&e.target.closest('[data-del-page]');
  if(pg){const p=DB.pages.find(x=>x.id===pg.dataset.delPage);if(p&&['story','returns','contact','faq','shipping','privacy','terms'].includes(p.slug)){e.preventDefault();e.stopImmediatePropagation();toast('This built-in page is connected to website navigation and cannot be deleted. You can edit or hide it instead.',true);return;}}
  const ct=e.target.closest&&e.target.closest('[data-del-cat]');if(!ct)return;const c=cat(ct.dataset.delCat);if(!c)return;const used=DB.products.filter(p=>p.cat===c.id);if(!used.length)return;
  e.preventDefault();e.stopImmediatePropagation();const alternatives=DB.categories.filter(x=>x.id!==c.id);if(!alternatives.length){toast('Add another category before deleting this one, because products still use it.',true);return;}
  openModal('Delete category safely',`<p style="margin:0 0 12px;color:var(--muted)"><b>${esc(c.name)}</b> is used by ${used.length} product${used.length===1?'':'s'}. Choose where those products should move before deleting the category.</p><div class="field"><label>Move products to</label><select class="inp" id="catReassign">${alternatives.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select></div>`,`<button class="btn btn-line btn-sq" data-close="1">Cancel</button><button class="btn btn-danger btn-sq" id="catDeleteSafe">Reassign & delete</button>`);
  $('#catDeleteSafe').onclick=()=>{const to=$('#catReassign').value;DB.products.forEach(p=>{if(p.cat===c.id)p.cat=to;});DB.categories=DB.categories.filter(x=>x.id!==c.id);save();closeLayer('saved');paint();toast('Products reassigned and category deleted');};
},true);

/* ================= LOYALTY & REWARDS (admin) =================
   Settings + every customer's stamps/rewards. The real gift item is shown
   ONLY here (and in the admin order view) so packing is never wrong; the
   customer only ever sees "Surprise gift". Data comes from the Worker
   (/api/admin/loyalty, admin-guarded) — nothing loyalty-related is kept in
   the published store or in this browser's saved DB. */
API.loyalty=API.loyalty||null; API.loyaltyAt=API.loyaltyAt||0; API.loyaltyErr=API.loyaltyErr||'';
async function loadLoyalty(force){
  if(!API.on||!API.key||!DB.admin)return;
  if(!force&&Date.now()-API.loyaltyAt<15000)return;
  API.loyaltyAt=Date.now();
  const r=await API.call('/api/admin/loyalty',{admin:true,timeout:20000});
  if(r.ok){API.loyalty=r;API.loyaltyErr='';}
  else{API.loyaltyErr=r.error||'Could not load loyalty data.';if(r.status===401){adminSignOut();toast('Please sign in to the admin panel again',true);return;}}
  if(appPath().startsWith('/csboss/loyalty'))softRepaint(true);
}
function loyaltyRewardPill(r){
  if(r.status==='ready')return '<span class="pill green">Ready to use</span>';
  if(r.status==='used')return `<span class="pill blue">Used · order ${esc(r.usedOrderId||'')}</span>`;
  return '<span class="pill grey">Withdrawn</span>';
}
function admLoyalty(){
  const L=API.loyalty;
  if(!API.on)return adminShell('loyalty',`<div class="panel empty">${ic('gift',28)}<h3>Loyalty works on the live website</h3><p>Stamp aur inaam live website par rehte hain, isliye unhe sambhalne ke liye live admin kholo.</p></div>`,'Loyalty & Rewards','Stamps, surprise-gift reward and customer cards.');
  if(!L)return adminShell('loyalty',`<div class="panel empty">${ic('gift',28)}<h3>${API.loyaltyErr?esc(API.loyaltyErr):'Loading loyalty…'}</h3><p>One moment please.</p></div>`,'Loyalty & Rewards','Stamps, surprise-gift reward and customer cards.');
  const st=L.settings||{stampsPerReward:5,rewardProductId:''}, rp=L.rewardProduct, t=L.totals||{};
  const productOptions=`<option value="">— Not set yet —</option>`+(DB.products||[]).map(p=>
    `<option value="${esc(p.id)}" ${String(st.rewardProductId)===String(p.id)?'selected':''}>${esc(p.name)} · ${money(p.price)} · stock ${+p.stock||0}${p.active===false?' · hidden from shop':''}</option>`).join('');
  const settingsPanel=`<div class="panel" style="margin-bottom:14px"><div class="card-h"><h3>Reward settings</h3>
    ${rp?`<span class="pill green">Gift: ${esc(rp.name)} · stock ${rp.stock}</span>`:'<span class="pill amber">Gift item not set</span>'}</div>
    <form data-act="loyaltySettings">
      <div class="row2">
        <div class="field"><label>Stamps needed for one reward <span class="req" aria-hidden="true">*</span></label>
          <input class="inp" type="number" name="stampsPerReward" min="1" max="50" step="1" value="${+st.stampsPerReward||5}">
          <small class="hint">One stamp per completed order (online = paid, COD = delivered). Default 5.</small></div>
        <div class="field"><label>Free surprise gift item</label>
          <select class="inp" name="rewardProductId" title="Free surprise gift item">${productOptions}</select>
          <small class="hint">This exact product goes free with the customer's order. The customer is never told its name — they only see “Surprise gift”. You can change it any time; rewards already earned stay valid.</small></div>
      </div>
      ${rp&&rp.stock<3?`<p style="margin:0 0 10px;color:var(--red);font-size:12.5px"><b>Gift stock is low (${rp.stock} left).</b> Restock it, or customers with a ready reward will not be able to claim until it is back.</p>`:''}
      ${!rp?`<p style="margin:0 0 10px;color:#8A6D1A;font-size:12.5px"><b>Set the gift item to switch rewards on.</b> Stamps are already being collected; customers just cannot claim until an item is chosen. Tip: a product hidden from the shop also works as the gift.</p>`:''}
      <button class="btn btn-primary btn-sq" type="submit">Save loyalty settings</button>
    </form></div>`;
  const stats=`<div class="customer-summary">
    <div class="admin-mini-stat"><span class="msi">${ic('users',16)}</span><span><small>Customers with stamps</small><b>${t.customers||0}</b></span></div>
    <div class="admin-mini-stat"><span class="msi">${ic('star',16)}</span><span><small>Stamps on cards</small><b>${t.stampsOnCards||0}</b></span></div>
    <div class="admin-mini-stat"><span class="msi">${ic('gift',16)}</span><span><small>Rewards ready</small><b>${t.rewardsReady||0}</b></span></div>
    <div class="admin-mini-stat"><span class="msi">${ic('check',16)}</span><span><small>Rewards used</small><b>${t.rewardsUsed||0}</b></span></div></div>`;
  const rows=(L.customers||[]).map(c=>{
    const rewards=(c.rewards||[]).map(r=>`<div style="margin:2px 0">${loyaltyRewardPill(r)}${r.status==='used'&&r.itemName?` <small>packed: <b>${esc(r.itemName)}</b></small>`:''}${r.flag?`<div style="color:var(--red);font-size:11px;line-height:1.45;max-width:340px">⚠️ ${esc(r.flag)}</div>`:''}</div>`).join('');
    const log=(c.log||[]).slice(0,6).map(x=>`<div style="font-size:11px;color:var(--muted);line-height:1.5">${esc(String(x.at||'').slice(0,10))} · ${x.delta>0?'+':''}${x.delta||0} · ${esc(x.reason||x.type||'')}${x.orderId?' · '+esc(x.orderId):''} (${esc(x.actor||'system')})</div>`).join('');
    return `<tr><td><b>${esc(c.name||'Customer')}</b><br><small style="color:var(--muted)">${esc(c.email)}</small></td>
      <td><b>${c.stamps}</b> / ${c.stampsPerReward}<br><small style="color:var(--muted)">${c.totalStampsEarned} earned in total</small></td>
      <td>${rewards||'<small style="color:var(--muted)">No reward yet</small>'}</td>
      <td>${log||'<small style="color:var(--muted)">—</small>'}</td>
      <td><button class="btn btn-sm btn-line btn-sq" data-loyalty-adjust="${esc(c.email)}" data-loyalty-name="${esc(c.name||'')}">Add / remove stamps</button></td></tr>`;
  }).join('');
  const table=`<div class="panel"><div class="card-h"><h3>Customer loyalty cards</h3>
    <button class="btn btn-line btn-sq btn-sm" data-loyalty-adjust="" data-loyalty-name="">Adjust any customer by email</button></div>
    <div class="scroll-x"><table class="tbl"><thead><tr><th>Customer</th><th>Stamps</th><th>Rewards (real item — admin only)</th><th>Recent activity</th><th></th></tr></thead>
    <tbody>${rows||'<tr><td colspan="5"><div class="empty">No stamps yet. The first completed order will start a card here.</div></td></tr>'}</tbody></table></div>
    <p style="margin:12px 0 0;color:var(--adm-muted);font-size:10.5px">Cancelling or refunding an order takes its stamp back automatically; if that stamp had unlocked an unused reward, the reward is withdrawn and the other stamps return to the card. If the gift already went out, the reward is flagged above instead. Manual changes always need a reason and stay on the record. Customers get an email when a stamp lands and when a reward unlocks — the gift item is never named in it.</p></div>`;
  return adminShell('loyalty',settingsPanel+stats+table,'Loyalty & Rewards',
    `${t.customers||0} customers · ${t.rewardsReady||0} rewards ready · gift: ${rp?rp.name:'not set'}`);
}
function loyaltyAdjustModal(email,name){
  openModal('Add / remove stamps',`<form id="loyAdjForm" novalidate>
    <div class="field"><label>Customer email <span class="req" aria-hidden="true">*</span></label><input class="inp" name="email" type="email" value="${esc(email||'')}" placeholder="customer@example.com" ${email?'readonly':''}></div>
    ${name?`<p style="margin:-4px 0 10px;color:var(--muted);font-size:12.5px">${esc(name)}</p>`:''}
    <div class="field"><label>Stamps to add (+) or remove (−) <span class="req" aria-hidden="true">*</span></label><input class="inp" name="delta" type="number" step="1" min="-50" max="50" value="1"></div>
    <div class="field"><label>Reason (stays on the record) <span class="req" aria-hidden="true">*</span></label><input class="inp" name="reason" placeholder="e.g. Offline order delivered / correction"></div>
    <p class="fulfill-note">Adding stamps can unlock a reward, and the customer gets the usual stamp/reward email. Removing stamps never touches a gift that already went out.</p></form>`,
    `<button class="btn btn-line btn-sq" data-close="1">Cancel</button><button class="btn btn-primary btn-sq" id="loyAdjSave">Save stamps</button>`);
  $('#loyAdjSave').onclick=async()=>{
    const d=Object.fromEntries(new FormData($('#loyAdjForm')).entries());
    const btn=$('#loyAdjSave'),label=btn.textContent;btn.disabled=true;btn.textContent='Saving…';
    const r=await API.call('/api/admin/loyalty/adjust',{method:'POST',admin:true,body:{email:d.email,delta:+d.delta,reason:d.reason},timeout:20000});
    btn.disabled=false;btn.textContent=label;
    if(!r.ok){toast(r.error,true);return;}
    closeLayer('saved');
    toast(r.rewardsUnlocked?`Stamps saved — reward unlocked for ${d.email}`:`Stamps saved for ${d.email} (${r.applied>0?'+':''}${r.applied})`);
    await loadLoyalty(true);
  };
}
document.addEventListener('submit',async e=>{
  const f=e.target; if(!f||f.dataset.act!=='loyaltySettings')return;
  e.preventDefault(); e.stopImmediatePropagation();
  const d=Object.fromEntries(new FormData(f).entries());
  const btn=f.querySelector('button[type="submit"]'),label=btn?btn.textContent:'';
  if(btn){btn.disabled=true;btn.textContent='Saving…';}
  const r=await API.call('/api/admin/loyalty/settings',{method:'PUT',admin:true,
    body:{stampsPerReward:+d.stampsPerReward,rewardProductId:d.rewardProductId},timeout:30000});
  if(btn){btn.disabled=false;btn.textContent=label;}
  if(!r.ok){toast(r.error,true);return;}
  toast(r.unlocked?`Loyalty settings saved — ${r.unlocked} reward(s) unlocked and emailed`:'Loyalty settings saved');
  await loadLoyalty(true);
},true);
document.addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('[data-loyalty-adjust]'); if(!t)return;
  e.preventDefault(); e.stopImmediatePropagation();
  loyaltyAdjustModal(t.dataset.loyaltyAdjust||'',t.dataset.loyaltyName||'');
},true);

/* ================= AUTO REFUND (admin actions) =================
   Refund now / Retry from the order view, and Cancel for a paid online
   order opens a cancel + refund choice (full amount by default, admin may
   reduce it or cancel without refunding). COD cancel keeps the old path.
   The Worker re-checks the amount and makes repeats safe, so a double
   click or a second tab cannot refund twice. */
function cancelRefundModal(o){
  const info=refundInfo(o);
  openModal('Cancel order #'+o.id,`<p style="margin:0 0 12px;color:var(--muted);line-height:1.6">This order was paid online via <b>${esc(info.gateway)}</b> (${money(info.paid)} paid, ${money(info.remaining)} still refundable). Cancelling releases the reserved stock.</p>
    <div class="field"><label>Refund amount to send back (₹) <span class="req" aria-hidden="true">*</span></label>
      <input class="inp" id="cancelRefundAmount" type="number" min="1" step="0.01" max="${info.remaining}" value="${info.remaining}">
      <small class="hint">Full remaining amount is filled in. Reduce it only if you are keeping part, e.g. the delivery charge.</small></div>
    <div class="field"><label>Reason (optional)</label><input class="inp" id="cancelRefundReason" placeholder="e.g. Out of stock / customer asked to cancel"></div>
    <p class="fulfill-note">The refund goes to the customer's original payment method and usually reaches within 5–7 working days. The customer is emailed automatically.</p>`,
    `<button class="btn btn-line btn-sq" data-close="1">Close</button>
     <button class="btn btn-line btn-sq" id="cancelNoRefund">Cancel without refund</button>
     <button class="btn btn-danger btn-sq" id="cancelWithRefund">Cancel order &amp; refund</button>`);
  $('#cancelNoRefund').onclick=()=>{
    if(!confirm('Cancel order '+o.id+' WITHOUT refunding '+money(info.remaining)+'? You can still refund later from the order view.'))return;
    closeLayer();
    updateOrder(o,{status:'Cancelled',skipRefund:true}).then(ok=>{if(ok)toast('Order cancelled without refund');});
  };
  $('#cancelWithRefund').onclick=async()=>{
    const amount=parseFloat($('#cancelRefundAmount').value);
    const reason=$('#cancelRefundReason').value||'';
    if(!(amount>0)){toast('Enter a refund amount greater than ₹0.',true);return;}
    if(amount>info.remaining){toast('Only '+money(info.remaining)+' is still refundable on this order.',true);return;}
    const btn=$('#cancelWithRefund'),label=btn.textContent;btn.disabled=true;btn.textContent='Cancelling & refunding…';
    const ok=await updateOrder(o,{status:'Cancelled',refundAmount:amount,refundReason:reason});
    btn.disabled=false;btn.textContent=label;
    if(!ok)return;
    closeLayer();
    if(o._refundError)toast('Order cancelled, but the refund failed: '+o._refundError+' Open the order and press Retry refund.',true);
    else toast('Order cancelled — refund of '+money(amount)+' started via '+info.gateway);
  };
}
document.addEventListener('click',async e=>{
  const t=e.target.closest&&e.target.closest('[data-refund-now],[data-refund-retry],[data-cancel-admin]');
  if(!t)return;
  if(t.dataset.cancelAdmin){
    const o=DB.orders.find(x=>x.id===t.dataset.cancelAdmin);
    if(!o)return;
    const info=refundInfo(o);
    if(!info.gateway||info.remaining<=0)return; /* COD / fully refunded: legacy cancel path */
    e.preventDefault();e.stopImmediatePropagation();
    cancelRefundModal(o);return;
  }
  e.preventDefault();e.stopImmediatePropagation();
  const id=t.dataset.refundNow||t.dataset.refundRetry;
  const o=DB.orders.find(x=>x.id===id);
  if(!o)return;
  if(!API.on){toast('Open the live store dashboard to send refunds.',true);return;}
  let amount,reason='';
  if(t.dataset.refundNow){
    amount=parseFloat((document.getElementById('refundAmountInput')||{}).value);
    reason=(document.getElementById('refundReasonInput')||{}).value||'';
    if(!(amount>0)){toast('Enter a refund amount greater than ₹0.',true);return;}
    if(!confirm('Send a refund of '+money(amount)+' for order '+id+' back to the customer\'s original payment method?'))return;
  }else{
    amount=parseFloat(t.dataset.amount);
    if(!confirm('Retry the refund of '+money(amount)+' for order '+id+'? Pehle payment company se jaanch hoti hai, isliye customer ko do baar refund nahi ja sakta.'))return;
  }
  const label=t.textContent;t.disabled=true;t.textContent='Sending refund…';
  const r=await API.call('/api/admin/order/'+encodeURIComponent(id)+'/refund',
    {method:'POST',admin:true,body:{amount,reason},timeout:30000});
  t.disabled=false;t.textContent=label;
  await loadInbox(true);
  if(!r.ok){toast('Refund failed: '+r.error,true);orderView(id);return;}
  toast(r.duplicate
    ?'This refund was already started — no second refund was sent.'
    :'Refund of '+money(r.refund.amount)+' started via '+r.refund.gateway+' — customer emailed');
  orderView(id);
},true);

/* ================= HELP CHAT (admin settings) =================
   Chat greeting, support hours and quick questions live in store
   settings, so saving here publishes them like any other setting.
   Customer chat messages are never stored on the server. */
function admChat(){
  const c=(DB.settings&&DB.settings.chat)||{};
  const faqs=(Array.isArray(c.faqs)&&c.faqs.length)?c.faqs:(typeof chatDefaultFaqs==='function'?chatDefaultFaqs():[]);
  const faqText=faqs.map(f=>[f.q||'',f.a||'',f.keywords||''].join(' | ')).join('\n');
  return adminShell('chat',`<div class="panel" style="margin-bottom:14px"><div class="card-h"><h3>Help chat on the website</h3>
    <span class="pill ${c.enabled===false?'grey':'green'}" id="chatStatePill" data-saved="${c.enabled===false?'off':'on'}">${c.enabled===false?'Chat is OFF':'Chat is ON'}</span></div>
    <p style="font-size:12.5px;color:var(--muted);margin:0 0 12px">Customers see a chat button on every page. It greets them, answers the quick questions below instantly, and hands over to WhatsApp when a person is needed. Chat messages are not stored anywhere.</p>
    <form data-act="chatSettings">
      <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;margin-bottom:12px"><input type="checkbox" name="enabled" ${c.enabled===false?'':'checked'}> Show the help chat on the website (when off, the floating WhatsApp button returns)</label>
      <div class="field"><label>Greeting message</label>
        <textarea class="inp" name="greeting" maxlength="300" rows="4" style="min-height:104px;line-height:1.55">${esc(c.greeting||'Namaste! Green Ocean me swagat hai. Plant, delivery ya apne order ke baare me kuch bhi puchho — ya neeche wala koi sawaal dabao.')}</textarea>
        <small class="hint">Poori greeting yahin dikhegi — teesri line kati nahi rahegi.</small></div>
      <div class="row2">
        <div class="field"><label>Support hours (shown in chat)</label>
          <input class="inp" name="hoursText" maxlength="60" value="${esc(c.hoursText||'Mon–Sat, 9 am – 7 pm')}"></div>
        <div class="row2">
          <div class="field"><label>Opens at (hour, IST)</label>
            <input class="inp" type="number" name="openHour" min="0" max="23" value="${Number.isFinite(+c.openHour)?+c.openHour:9}"></div>
          <div class="field"><label>Closes at (hour, IST)</label>
            <input class="inp" type="number" name="closeHour" min="0" max="23" value="${Number.isFinite(+c.closeHour)?+c.closeHour:19}"></div>
        </div>
      </div>
      <div class="field"><label>Quick questions &amp; answers — one per line</label>
        <textarea class="inp" name="faqs" style="min-height:220px;font-size:12.5px" placeholder="Question | Answer | matching words">${esc(faqText)}</textarea>
        <small class="hint">Format per line: <b>Question | Answer | matching words</b>. The first 8 questions show as tap buttons. Matching words help the chat answer typed questions (example: track, order, status). Keep answers true to your delivery and return policy.</small></div>
      <button class="btn btn-primary btn-sq" type="submit">Save chat settings</button>
    </form></div>`,
  'Help Chat','Greeting, support hours and instant answers for the website chat.');
}
/* Round 16 — checkbox badalte hi pill sach bole: save se pehle
   "Chat is ON" chipka nahi rahega jab malik band kar chuka ho. */
document.addEventListener('change',e=>{
  const cb=e.target;
  if(!cb||cb.name!=='enabled'||!cb.closest||!cb.closest('form[data-act="chatSettings"]'))return;
  const pill=document.getElementById('chatStatePill'); if(!pill)return;
  const savedOn=pill.dataset.saved!=='off';
  if(cb.checked&&savedOn){pill.className='pill green';pill.textContent='Chat is ON';}
  else if(cb.checked&&!savedOn){pill.className='pill amber';pill.textContent='Save karne par chat ON hoga';}
  else if(!cb.checked&&savedOn){pill.className='pill amber';pill.textContent='Save karne par chat band hoga';}
  else{pill.className='pill grey';pill.textContent='Chat is OFF';}
});
document.addEventListener('submit',e=>{
  const f=e.target; if(!f||f.dataset.act!=='chatSettings')return;
  e.preventDefault(); e.stopImmediatePropagation();
  const d=Object.fromEntries(new FormData(f).entries());
  const faqs=String(d.faqs||'').split('\n').map(line=>{
    const parts=line.split('|').map(x=>x.trim());
    return parts[0]&&parts[1]?{q:parts[0].slice(0,80),a:parts[1].slice(0,600),keywords:(parts[2]||'').slice(0,200)}:null;
  }).filter(Boolean).slice(0,20);
  DB.settings.chat={
    enabled:!!d.enabled,
    greeting:String(d.greeting||'').slice(0,300),
    hoursText:String(d.hoursText||'').slice(0,60),
    openHour:Math.min(23,Math.max(0,+d.openHour||9)),
    closeHour:Math.min(23,Math.max(0,+d.closeHour||19)),
    faqs
  };
  save(); paint(); toast('Chat settings saved — live on the website');
},true);
