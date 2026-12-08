'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {parseHTML}=require('linkedom');
const ROOT=path.resolve(__dirname,'..');
const codes=require('../data/i18n/locales.json').locales.map(l=>l.code);
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function model(){return JSON.parse(fs.readFileSync(path.join(ROOT,'data/analytics-privacy-copy.json'),'utf8'));}
function validate(data=model()){
 assert.equal(data.contact,'ant79798@gmail.com');
 assert.deepEqual(Object.keys(data.locales).sort(),[...codes].sort());
 assert(/^\d{4}-\d{2}-\d{2}$/.test(data.updatedOn));
 for(const locale of codes){
  const c=data.locales[locale];
  for(const key of ['title','intro','stop','resume','stopped','active','pending','blocked','bannerTitle','bannerBody','settings','updatedLabel','adSettings','vendorList','rights','corrections','affiliate']){
   assert(typeof c[key]==='string'&&c[key].trim(),locale+' '+key);
  }
  assert.notEqual(c.stop,c.resume,locale+' distinct analytics choices');
  assert.equal(new Set([c.active,c.stopped,c.pending,c.blocked]).size,4,locale+' distinct analytics states');
  assert.equal(c.sections.length,7);
  assert(c.sections[4].body.includes('AdSense')&&c.sections[4].body.includes('YourAdChoices')&&c.sections[4].storage.includes('localStorage'),locale+' privacy choices');
  for(const section of c.sections)assert(section.heading&&section.body);
 }
 return {locales:codes.length,sections:7};
}
function advertising(c,locale){
 const [label]=require('../data/privacy-choices.json')[locale];
 const links=[
  ['https://myadcenter.google.com/',c.adSettings],
  ['https://www.aboutads.info/choices/','YourAdChoices'],
  ['https://policies.google.com/technologies/partner-sites','Google · '+c.sections[4].heading],
  ['https://support.google.com/admanager/answer/94149',c.vendorList]
 ];
 return '<p><a href="/'+locale+'/#privacy-choices">'+escape(label)+'</a></p><ul>'+links.map(([url,text])=>'<li><a href="'+url+'" rel="noopener noreferrer">'+escape(text)+'</a></li>').join('')+'</ul><p>'+escape(c.sections[4].storage)+'</p><p>'+escape(c.affiliate)+'</p>';
}
function render(locale,data=model()){
 validate(data);const c=data.locales[locale];assert(c,'Unsupported policy locale');
 return `<article class="analytics-policy" data-analytics-policy="1"><header class="hero-card"><span class="eyebrow">PRIVACY</span><h1>${escape(c.title)}</h1><p>${escape(c.intro)}</p><p>${escape(c.updatedLabel)} <time datetime="${data.updatedOn}">${data.updatedOn}</time></p></header>${c.sections.map((s,i)=>`<section class="section-card"><h2 id="article-section-${i+1}">${escape(s.heading)}</h2><p>${escape(s.body)}</p>${i===4?advertising(c,locale):''}${i===3?`<div class="analytics-controls"><button type="button" data-analytics-stop>${escape(c.stop)}</button><button type="button" data-analytics-resume>${escape(c.resume)}</button></div><p data-analytics-status data-active="${escape(c.active)}" data-stopped="${escape(c.stopped)}" data-pending="${escape(c.pending)}" data-blocked="${escape(c.blocked)}" role="status"></p>`:''}${i===6?`<p><a href="mailto:${data.contact}">${data.contact}</a></p>`:''}</section>`).join('')}<nav class="analytics-policy-links" aria-label="Google"><a href="https://policies.google.com/privacy" rel="noopener noreferrer">Google Privacy Policy</a><a href="https://support.google.com/analytics/answer/9976101" rel="noopener noreferrer">Google Consent Mode</a></nav></article>`;
}
function project(input,locale){
 const data=model();validate(data);const stripped=require('./build-v6-system').strip(input),d=parseHTML(stripped).document,main=d.querySelector('main');assert(main,'Privacy main missing');
 const crumb=main.querySelector('.breadcrumb')?.outerHTML||'';
 const original=stripped.match(/<main\b[^>]*>[\s\S]*?<\/main>/)?.[0];assert(original,'Privacy source main missing');
 const next=original.replace(/(<main\b[^>]*>)[\s\S]*<\/main>$/,(_,start)=>start+crumb+render(locale,data)+'</main>');
 let html=stripped.replace(original,next).replace(/<!-- TS_ANALYTICS_POLICY_ASSET_BEGIN -->[\s\S]*?<!-- TS_ANALYTICS_POLICY_ASSET_END -->/g,'');
 const digest=crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,'css/analytics-policy.css'))).digest('hex').slice(0,12);
 html=html.replace('</head>',`<!-- TS_ANALYTICS_POLICY_ASSET_BEGIN --><link rel="stylesheet" href="/css/analytics-policy.css?v=${digest}" data-analytics-policy-asset><!-- TS_ANALYTICS_POLICY_ASSET_END --></head>`);
 return html;
}
function validateOwnership(html,locale){
 const d=parseHTML(require('./build-v6-system').strip(html)).document,articles=d.querySelectorAll('[data-analytics-policy]');assert.equal(articles.length,1,'Exactly one analytics policy');
 const actual=articles[0];
 const expected=parseHTML(render(locale)).document.querySelector('[data-analytics-policy]');
 assert.equal(actual.outerHTML,expected.outerHTML,'Analytics policy drift '+locale);
 const main=d.querySelector('main');assert(main,'Privacy main missing');
 const crumb=main.querySelector('.breadcrumb')?.outerHTML||'';
 const expectedMain=parseHTML('<main>'+crumb+render(locale)+'</main>').document.querySelector('main');
 assert.equal(main.innerHTML,expectedMain.innerHTML,'Unexpected privacy main content '+locale);
 const assets=d.querySelectorAll('[data-analytics-policy-asset]');assert.equal(assets.length,1,'Exactly one analytics policy stylesheet');
 const digest=crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,'css/analytics-policy.css'))).digest('hex').slice(0,12);
 assert.equal(assets[0].tagName,'LINK');assert.equal(assets[0].getAttribute('rel'),'stylesheet');assert.equal(assets[0].getAttribute('href'),'/css/analytics-policy.css?v='+digest,'Privacy stylesheet drift');
 return true;
}
const infoPages=['about','contact','terms','affiliate-disclosure'];
// Keep the opening summary and replace only the duplicate paragraph. Later
// builds own that precise node, leaving surrounding headings and links intact.
function projectInfo(input,locale,slug,data=model()){
 const c=data.locales[locale];
 assert(c && infoPages.includes(slug),'Unknown information page '+locale+'/'+slug);
 const html=require('./build-v6-system').strip(input);
 const d=parseHTML(html).document,main=d.querySelector('main');
 const link='<a href="mailto:'+data.contact+'">'+data.contact+'</a>';
 const blocks={
  about:escape(c.corrections)+' '+link,
  terms:escape(c.rights),
  contact:escape(c.corrections)+' <a href="/'+locale+'/privacy/">'+escape(c.sections[6].heading)+'</a> · '+link,
  'affiliate-disclosure':escape(c.affiliate)
 };
 const marker='data-site-info="'+slug+'"', prior=main.querySelectorAll('['+marker+']');
 assert(prior.length<=1,'Duplicate info paragraph '+locale+'/'+slug);
 const extended=slug==='about'&&['ko','ru'].includes(locale);
 const old=prior[0] || (extended?main.querySelector('#article-section-3')?.closest('section')?.querySelector('p:last-child'):main.querySelector('.legal-copy p'));
 assert(old&&old.tagName==='P','Missing source paragraph '+locale+'/'+slug);
 if(!prior.length&&!extended)assert.equal(old.textContent,main.querySelector('.hero-card p')?.textContent,'Review new source copy before replacing '+locale+'/'+slug);
 const source=old.outerHTML,offset=html.indexOf(source,html.indexOf('<main'));
 assert(offset>=0,'Missing exact source markup '+locale+'/'+slug);
 // The same paragraph may also occur in the hero. Use the legal section's position.
 const start=prior.length||extended?offset:html.indexOf(source,html.indexOf('legal-copy',html.indexOf('<main')));
 assert(start>=0&&start<html.indexOf('</main>',html.indexOf('<main')),'Invalid legal paragraph '+locale+'/'+slug);
 return html.slice(0,start)+'<p '+marker+'>'+blocks[slug]+'</p>'+html.slice(start+source.length);
}
function build(){
 const data=model();validate(data);let changed=0;
 for(const locale of codes)for(const slug of ['privacy',...infoPages]){
  const file=path.join(ROOT,locale,slug,'index.html'),before=fs.readFileSync(file,'utf8');
  const after=slug==='privacy'?project(before,locale):projectInfo(before,locale,slug,data);
  if(before!==after){fs.writeFileSync(file,after);changed++;}
 }
 const result={locales:codes.length,changed};console.log(JSON.stringify(result));return result;
}
module.exports={validate,render,project,validateOwnership,build,projectInfo,infoPages};if(require.main===module)build();
